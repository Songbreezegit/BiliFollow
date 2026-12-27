// ==UserScript==
// @name         B站关注管理器
// @namespace    local.bilifollow.manager
// @version      1.7.2
// @author       Songbreezegit
// @license      GPL-3.0-only
// @homepageURL  https://github.com/Songbreezegit/BiliFollow
// @description  在 B 站关注页分页浏览、搜索、分组、备注、导出，按关注时长和最后投稿时间批量清理关注。
// @match        https://space.bilibili.com/*
// @run-at       document-idle
// @noframes
// @sandbox      DOM
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      api.bilibili.com
// @updateURL    none
// @downloadURL  none
// ==/UserScript==

(() => {
  'use strict';
  if (window !== window.top || location.origin !== 'https://space.bilibili.com') return;
  const id = 'bili-follow-userscript';
  if (document.getElementById(id)) return;
  const pathOwner = () => /^\/([1-9]\d*)\/relation\/follow\/?$/.exec(location.pathname)?.[1];
  const images = /* BUILD:IMAGES */;
  const shellStyles = /* BUILD:SHELL_CSS */;
  const managerStyles = /* BUILD:APP_CSS */;
  const template = /* BUILD:HTML */;

  function style(text) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    return sheet;
  }
  function build(parent, children) {
    for (const child of children) {
      if (typeof child === 'string') { parent.append(child); continue; }
      const [tag, attributes, content] = child;
      const node = document.createElement(tag);
      for (const [key, value] of Object.entries(attributes)) {
        node.setAttribute(key, key === 'src' ? images[value] : value);
      }
      build(node, content);
      parent.append(node);
    }
  }

  // All DOM bindings and account data stay inside this instance. There is no
  // page message bridge, remote code, or shared localStorage.
  function createManager(view, dismiss) {
    const root = view.attachShadow({ mode: 'closed' });
    root.adoptedStyleSheets = [style(managerStyles)];
    const viewport = document.createElement('div');
    viewport.className = 'embedded';
    const pane = document.createElement('div');
    pane.className = 'page';
    build(pane, template);
    viewport.append(pane);
    root.append(viewport);
    const lifecycle = new AbortController();
    let disposed = false;
    let panelVisible = false;
    const storage = {
      get(key) { return { [key]: GM_getValue(key, {}) }; },
      set(entries) {
        for (const [key, value] of Object.entries(entries)) GM_setValue(key, value);
      },
      remove(key) { GM_deleteValue(key); },
    };

    /* BUILD:MODULES */

    for (const placeholder of pane.querySelectorAll('i[data-icon]')) {
      placeholder.replaceWith(icon(placeholder.dataset.icon));
    }
    for (const header of ['.welcome-head', '#toolbar']) {
      $(header + ' .actions').append(glyphButton('close-panel', '关闭关注管理器', 'close'));
    }
    const events = { signal: lifecycle.signal };
    const check = () => {
      if (panelVisible && !document.hidden && state.account && !state.demo) validateSession();
    };
    window.addEventListener('focus', check, events);
    document.addEventListener('visibilitychange', onVisibilityChange, events);
    window.addEventListener('resize', repositionOpenMenu, events);
    window.addEventListener('beforeunload', event => {
      if (writing && !state.demo) { event.preventDefault(); event.returnValue = true; }
    }, events);
    const checkTimer = setInterval(check, 10000);
    function closePanel() {
      if (disposed || !panelVisible || writing || dialog.open) return;
      cancelPrefetch();
      cancelRead();
      restoreControls();
      panelVisible = false;
      $('.row-menu:popover-open')?.hidePopover();
      $('#manager').classList.remove('open');
      state.selected.clear();
      if (syncing || !state.account) {
        syncing?.abort();
        dismiss(false);
      } else {
        drawSelection();
        dismiss(true);
      }
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      panelVisible = false;
      stopRequested = true;
      cancelPrefetch();
      cancelRead();
      syncing?.abort();
      lifecycle.abort();
      clearInterval(checkTimer);
      if (dialog.open) dialog.close();
      view.remove();
    }
    async function show() {
      if (disposed || panelVisible) return;
      panelVisible = true;
      if (!state.account) {
        sync();
      } else {
        pane.inert = true;
        try { if (await validateSession()) queueNextPage(); } finally { pane.inert = false; }
      }
      if (panelVisible) {
        const header = $('#welcome').hidden ? '#toolbar' : '.welcome-head';
        $(header + ' [data-action="close-panel"]')?.focus({ preventScroll: true });
      }
    }
    return { show, closePanel, dispose };
  }

  function mount(owner) {
    const host = document.createElement('div');
    host.id = id;
    host.dataset.version = '1.7.2';
    const root = host.attachShadow({ mode: 'closed' });
    root.adoptedStyleSheets = [style(shellStyles)];
    const open = document.createElement('button');
    open.className = 'launcher';
    open.type = 'button';
    open.title = '打开关注管理器（油猴）';
    open.setAttribute('aria-label', '打开关注管理器');
    open.setAttribute('aria-haspopup', 'dialog');
    open.setAttribute('aria-expanded', 'false');
    const logo = document.createElement('img');
    logo.alt = '';
    logo.src = images['bilibili-tv.ico'];
    const label = document.createElement('span');
    label.textContent = '关注管理器';
    open.append(logo, label);
    const panel = document.createElement('dialog');
    panel.setAttribute('aria-label', 'B站关注管理器');
    const lock = style(':root { overflow: hidden !important; scrollbar-gutter: auto !important; }');
    let manager;
    function dismiss(keep) {
      if (panel.open) panel.close();
      if (document.adoptedStyleSheets.includes(lock)) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== lock);
      }
      open.setAttribute('aria-expanded', 'false');
      if (host.isConnected) open.focus({ preventScroll: true });
      if (!keep) {
        manager?.dispose();
        manager = null;
        panel.replaceChildren();
      }
    }
    function show() {
      if (panel.open || !host.isConnected || owner !== pathOwner()) return;
      if (!document.adoptedStyleSheets.includes(lock)) document.adoptedStyleSheets.push(lock);
      open.setAttribute('aria-expanded', 'true');
      panel.showModal();
      try {
        if (!manager) {
          const view = document.createElement('div');
          view.className = 'view';
          panel.append(view);
          manager = createManager(view, dismiss);
        }
        manager.show().catch(failed);
      } catch (error) { failed(error); }
    }
    function failed(error) {
      console.warn('B站关注管理器未能打开', error?.name);
      manager?.dispose();
      manager = null;
      const box = document.createElement('div');
      box.className = 'pending';
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '关闭';
      close.onclick = () => dismiss(false);
      box.append('无法打开管理器，请刷新关注页后再试。', close);
      panel.replaceChildren(box);
    }
    function close() { if (manager) manager.closePanel(); else dismiss(false); }
    open.addEventListener('click', event => { if (event.isTrusted) show(); });
    panel.addEventListener('cancel', event => { event.preventDefault(); close(); });
    panel.addEventListener('click', event => { if (event.target === panel) close(); });
    root.append(open, panel);
    document.body.append(host);
    const command = typeof GM_registerMenuCommand === 'function'
      ? GM_registerMenuCommand('打开关注管理器', show) : undefined;
    function dispose() {
      if (command !== undefined && typeof GM_unregisterMenuCommand === 'function') {
        GM_unregisterMenuCommand(command);
      }
      host.remove();
      dismiss(false);
    }
    return { host, owner, dispose };
  }

  // Bilibili switches between the profile, fans and follows without reloading.
  // The cheap fallback also repairs a removed host or a replaced document body.
  let active;
  function update() {
    const owner = pathOwner();
    if (active && (owner !== active.owner || !active.host.isConnected ||
        active.host.parentNode !== document.body)) {
      // A cloned body keeps the empty host element but loses its closed shadow tree.
      const clone = document.getElementById(id);
      if (clone && clone !== active.host && clone.parentNode === document.body &&
          clone.dataset.version === active.host.dataset.version && !clone.childNodes.length) {
        clone.remove();
      }
      active.dispose();
      active = null;
    }
    if (!owner || !document.body) return;
    if (!active) {
      const existing = document.getElementById(id);
      if (existing) return;
      active = mount(owner);
    }
    // Leave an existing independent extension untouched if both are present.
    active.host.toggleAttribute('data-offset', !!document.getElementById('bili-follow-launcher'));
  }
  window.navigation?.addEventListener('currententrychange', update);
  window.addEventListener('popstate', update);
  window.addEventListener('pageshow', update);
  window.addEventListener('focus', update);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  setInterval(() => { if (!document.hidden) update(); }, 1000);
  update();
})();
