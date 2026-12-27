// Isolated-world launcher. No account data or API calls belong in the host page.
(() => {
  if (window !== window.top || location.origin !== 'https://space.bilibili.com') return;
  // Static injection and a worker repair can race. They share this extension's
  // isolated world, so neither the observers nor the closed shadow tree duplicate.
  if (globalThis.__biliFollowUpdate) {
    globalThis.__biliFollowUpdate();
    return;
  }
  const launcherId = 'bili-follow-launcher';
  const styles = new CSSStyleSheet();
  styles.replaceSync(`
    :host {
      all: initial !important;
      position: fixed !important;
      display: block !important;
      right: clamp(20px, 2vw, 40px) !important;
      bottom: clamp(92px, 12vh, 148px) !important;
      z-index: 2147483646 !important;
      font: 14px/1.4 "Segoe UI", "Microsoft YaHei UI", "PingFang SC", "Microsoft YaHei", sans-serif !important;
      color-scheme: light !important;
    }
    button {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      height: 46px; padding: 0 18px 0 13px; background: #fff;
      border: 1px solid #dddf; border-radius: 24px;
      color: #202020; font: inherit; font-weight: 600; white-space: nowrap;
      box-shadow: 0 3px 7px #18192009, 0 6px 22px #18192014; cursor: pointer;
      transition: color .16s, border-color .16s, transform .16s, box-shadow .16s;
    }
    button img { height: 25px; width: 25px; }
    button:hover, button:focus-visible {
      color: #c41b35; border-color: #e72d4860; transform: translateY(-2px);
      box-shadow: 0 3px 7px #18192008, 0 7px 24px #e72d481a;
    }
    button:focus-visible { outline: 2px solid #e72d48; outline-offset: 3px; }
    button:active { transform: none; }
    dialog {
      position: fixed; inset: 0; margin: auto; padding: 0; overflow: hidden;
      width: min(1240px, 92vw); height: min(880px, 89dvh);
      max-width: none; max-height: none; border: 0; border-radius: 16px;
      background: #fff; color: #202020; font: inherit;
      box-shadow: 0 20px 70px #10111c30, 0 4px 18px #10111c12;
    }
    dialog::backdrop { background: #15172259; backdrop-filter: blur(2px); animation: enter .17s ease-out; }
    .launcher[aria-expanded=true] { visibility: hidden; }
    iframe { display: block; border: 0; width: 100%; height: 100%; }
    .pending {
      position: absolute; inset: 0; display: grid; justify-items: center;
      align-content: center; padding: 24px; gap: 22px; background: white; color: #606060;
    }
    .pending button { height: 36px; padding: 0 18px; border-radius: 6px; box-shadow: none; }
    [hidden] { display: none !important; }
    @keyframes enter { from { opacity: 0; } }
    @media (max-width: 1599px) {
      .launcher { padding: 0 10px; gap: 0; flex-direction: row-reverse; }
      .launcher span { overflow: hidden; max-width: 0; transition: max-width .16s; }
      .launcher:is(:hover, :focus-visible) span { max-width: 100px; }
      .launcher span::after { content: ""; display: inline-block; width: 8px; }
    }
    @media (max-width: 1100px) {
      dialog { width: calc(100vw - 40px); height: calc(100dvh - 48px); }
    }
    @media (max-width: 600px), (max-height: 480px) {
      dialog { width: calc(100vw - 16px); height: calc(100dvh - 24px); border-radius: 12px; }
      :host { right: 14px !important; bottom: 86px !important; }
    }
    @media (prefers-reduced-motion: reduce) {
      button, .launcher span { transition: none; }
      dialog::backdrop { animation: none; }
    }
  `);

  function mount() {
    const host = document.createElement('div');
    host.id = launcherId;
    const root = host.attachShadow({ mode: 'closed' });
    root.adoptedStyleSheets = [styles];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'launcher';
    button.title = '打开我的 B 站关注管理器';
    button.setAttribute('aria-label', '打开关注管理器');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    const logo = document.createElement('img');
    logo.src = chrome.runtime.getURL('assets/logo.svg');
    logo.alt = '';
    const label = document.createElement('span');
    label.textContent = '关注管理器';
    button.append(logo, label);

    const panel = document.createElement('dialog');
    panel.setAttribute('aria-label', 'B站关注管理器');
    const pending = document.createElement('div');
    pending.className = 'pending';
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = '关闭';
    pending.append(status, cancel);
    panel.append(pending);
    root.append(button, panel);
    document.body.append(host);

    // A temporary sheet lets the page keep its own inline styles and scroll position.
    const lock = new CSSStyleSheet();
    lock.replaceSync(':root { overflow: hidden !important; scrollbar-gutter: auto !important; }');
    let frame, channel, invitation, timer;
    function discard() {
      clearTimeout(timer);
      invitation = null;
      channel?.disconnect();
      channel = null;
      frame?.remove();
      frame = null;
    }
    function close(keep) {
      clearTimeout(timer);
      host.removeAttribute('aria-busy');
      if (document.adoptedStyleSheets.includes(lock)) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== lock);
      }
      if (panel.open) {
        panel.close();
        button.setAttribute('aria-expanded', 'false');
        if (host.isConnected) button.focus({ preventScroll: true });
      }
      if (!keep) discard();
    }
    function dismiss() {
      if (!channel || !pending.hidden) close(false);
      else channel.postMessage('dismiss');
    }
    function unavailable() {
      discard();
      host.removeAttribute('aria-busy');
      pending.hidden = false;
      status.textContent = '管理器未能打开，请刷新关注页后重试。';
    }

    // Only a frame created by a real launcher click receives the invitation.
    // No window messages, public DOM events or website-provided URLs are used.
    function connect(port) {
      if (!invitation || port.name !== invitation || port.sender?.id !== chrome.runtime.id) return;
      invitation = null;
      channel = port;
      port.onDisconnect.addListener(() => {
        if (channel === port) close(false);
      });
      port.onMessage.addListener(message => {
        if (channel !== port) return;
        if (message === 'ready') {
          clearTimeout(timer);
          pending.hidden = true;
          frame.focus({ preventScroll: true });
          host.removeAttribute('aria-busy');
        } else if (message === 'hide' || message === 'discard') {
          close(message === 'hide');
        }
      });
      port.postMessage('show');
    }
    chrome.runtime.onConnect.addListener(connect);
    button.addEventListener('click', event => {
      if (!event.isTrusted || panel.open) return;
      if (!chrome.runtime?.id) return host.remove();
      status.textContent = '正在打开关注管理器…';
      host.setAttribute('aria-busy', 'true');
      pending.hidden = false;
      document.adoptedStyleSheets.push(lock);
      button.setAttribute('aria-expanded', 'true');
      panel.showModal();
      timer = setTimeout(unavailable, 8000);
      if (channel) {
        channel.postMessage('show');
        return;
      }
      invitation = crypto.randomUUID();
      frame = document.createElement('iframe');
      frame.title = 'B站关注管理器';
      frame.referrerPolicy = 'no-referrer';
      frame.src = chrome.runtime.getURL('index.html') + '#' + invitation;
      panel.prepend(frame);
    });
    cancel.addEventListener('click', dismiss);
    panel.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    panel.addEventListener('click', event => { if (event.target === panel) dismiss(); });

    function dispose() {
      if (chrome.runtime?.id) chrome.runtime.onConnect.removeListener(connect);
      close(false);
      host.remove();
    }
    return { host, dispose };
  }

  // Watch only the two parents of the launcher, never the followers' list.
  // A site render can replace the body or remove its children without a URL change.
  let active, owner, repairTimer;
  const observer = new MutationObserver(() => {
    if (active?.host.isConnected && active.host.parentNode === document.body) return;
    // Let the page finish replacing nodes. Never race a second observer in
    // a synchronous remove / reinsert loop that would block the host page.
    if (repairTimer === undefined) repairTimer = setTimeout(update, 100);
  });
  function update() {
    clearTimeout(repairTimer);
    repairTimer = undefined;
    const uid = chrome.runtime?.id && /^\/([1-9]\d*)\/relation\/follow\/?$/.exec(location.pathname)?.[1];
    if (uid && uid === owner && active?.host.isConnected && active.host.parentNode === document.body) {
      return true;
    }
    observer.disconnect();
    active?.dispose();
    active = null;
    owner = uid;
    if (!uid) return false;
    observer.observe(document.documentElement, { childList: true });
    if (!document.body) return false;
    // An old extension context can leave its inert host in an already-open tab.
    document.body.querySelector(':scope > div#' + launcherId)?.remove();
    active = mount();
    observer.observe(document.body, { childList: true });
    return true;
  }
  globalThis.__biliFollowUpdate = update;
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id === chrome.runtime.id && message?.type === 'check-follow-launcher') reply(update());
  });
  window.navigation?.addEventListener('currententrychange', update);
  window.addEventListener('popstate', update);
  window.addEventListener('pageshow', update);
  window.addEventListener('focus', update);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  update();
})();
