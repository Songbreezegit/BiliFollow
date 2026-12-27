import { icon } from './icons.js';
import { $, el, button, glyphButton, avatar, checkbox, clipped, external, dialog, showDialog, toast } from './dom.js';
import * as api from './api.js';
import { filterItems, countsFor, groupNames, cleanupCandidates, cleanupDefaults, byLastPost, exportCsv, exportJson } from './list.js';
import { planGroups, runQueue, memberships } from './operations.js';
import { createPageCache, pageSource } from './paging.js';
import { demoData } from './demo.js';

const extension = location.protocol === 'chrome-extension:' && Boolean(globalThis.chrome?.runtime?.id);
const embedded = extension && window !== window.top;
let panelPort;
let panelVisible = !embedded;
const home = 'https://www.bilibili.com/';
const scopes = [
  ['all', '全部关注', 'users'], ['following', '单向关注', 'following'], ['mutual', '互相关注', 'mutual'],
  ['special', '特别关注', 'star'], ['noted', '有备注', 'note'],
];
const state = {
  account: null, items: [], groups: [], notes: {}, demo: false, scope: 'all', page: 1,
  selected: new Set(), results: [], visible: [], cards: false, warning: '', locked: false,
  cache: null, pageRows: [], size: 20, query: '', sort: 'recent', resultCount: 0,
};
let syncing;
let reading;
let prefetch;
let postScan;
const lastPosts = new Map();
let requestedPage;
let writing = false;
let stopRequested = false;
let sessionChanged = false;
const noteKey = id => 'notes:' + id;
const customGroups = () => state.groups.filter(g => Number(g.id) > 0);
const dateText = seconds => {
  const date = new Date(seconds * 1000);
  if (!seconds || Number.isNaN(date.getTime())) return '时间未知';
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
const timeText = () => new Date().toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' });
const noteOf = p => state.notes[p.id] || '';

function welcome(title, text, loading = false) {
  $('#welcome').hidden = false;
  $('#manager').hidden = true;
  $('#intro-title').textContent = title;
  $('#intro-note').textContent = text;
  const actions = $('#intro-actions');
  actions.replaceChildren();
  if (loading) {
    actions.append(button('cancel-sync', '停止同步'));
  } else if (extension) {
    const login = external(home, '前往 B 站登录', 'btn primary');
    login.append(icon('external'));
    actions.append(login, button('sync', '重新同步', 'sync'));
  }
  $('#demo').hidden = loading;
}

function resetSelection() {
  state.selected.clear();
  state.page = 1;
}
function clearSession() {
  cancelPrefetch();
  cancelRead();
  lastPosts.clear();
  dialog.close();
  state.account = null;
  state.demo = false;
  state.groups = [];
  state.cache = null;
  state.items = state.results = state.visible = state.pageRows = [];
  state.notes = {};
  state.locked = false;
  state.warning = '';
  state.scope = 'all';
  resetSelection();
  $('#query').value = state.query = '';
  $('#sort').value = state.sort = 'recent';
  for (const id of ['account', 'rows', 'groups', 'selection', 'scopes', 'modal', 'title', 'subtitle']) {
    $('#' + id).replaceChildren();
  }
  $('#manager').classList.remove('open');
}
function includeGroups() {
  const known = new Set(state.groups.map(g => g.id));
  for (const p of state.items) {
    for (const id of p.groups) {
      if (!known.has(id)) {
        known.add(id);
        state.groups.push({ id, name: '分组 ' + id });
      }
    }
  }
}
function openManager(data, demo = false) {
  clearSession();
  Object.assign(state, data, { demo });
  includeGroups();
  $('#welcome').hidden = true;
  $('#manager').hidden = false;
  $('#manager').classList.toggle('demo', demo);
  const info = el('div', 'identity', clipped(state.account.name, 'account-name'));
  if (!demo) info.append(el('small', '', 'UID ' + state.account.id));
  $('#account').replaceChildren(avatar(state.account), info);
  $('#sync').replaceChildren(...(demo ? ['退出演示'] : [icon('sync'), '同步关注']));
  $('#subtitle').textContent = demo ? '演示模式' : '上次同步 ' + timeText();
  render();
}

async function sync() {
  if (writing || syncing) return;
  cancelPrefetch();
  cancelRead();
  const previous = state.demo ? null : state.account?.id;
  const controller = new AbortController();
  const { signal } = controller;
  syncing = controller;
  if (!previous) clearSession();
  welcome('正在连接 B 站', '正在确认当前浏览器的登录状态…', true);
  try {
    const account = await api.getAccount({ signal });
    if (previous && account.id !== previous) clearSession();
    $('#intro-title').textContent = '正在加载关注';
    $('#intro-note').textContent = '正在读取第 1 页…';
    const key = noteKey(account.id);
    const [groups, total, saved] = await Promise.all([
      api.getGroups({ signal, ownerId: account.id }),
      api.getFollowingCount(account.id, { signal }),
      chrome.storage.local.get(key),
    ]);
    const cache = createPageCache(total);
    const pageRows = await cache.load({ tagId: '-20', total }, 1, state.size,
      options => api.getFollowingPage(account.id, options), signal);
    signal.throwIfAborted();
    openManager({ account, groups, notes: saved[key] || {}, pageRows,
      items: cache.items, cache: cache.complete ? null : cache });
    queueNextPage();
  } catch (error) {
    if (state.account && ![-101, 'ACCOUNT_CHANGED'].includes(error.code) && !sessionChanged) {
      $('#welcome').hidden = true;
      $('#manager').hidden = false;
      state.warning = (signal.aborted ? '已停止同步。' : error.message) + ' 当前仍为上次的名单，请重新同步后再操作。';
      state.locked = true;
      render();
    } else {
      clearSession();
      if (error.code === -101) {
        welcome('整理你的 B 站关注', '请在当前浏览器登录 B 站，回来点击「重新同步」即可管理关注。');
      } else if (sessionChanged) {
        welcome('登录状态已变化', '请确认当前 B 站账号，再重新同步。');
      } else {
        welcome(signal.aborted ? '已停止同步' : '暂时无法同步', signal.aborted ? '需要时可以重新同步关注。' : error.message);
      }
    }
  } finally {
    controller.abort();
    syncing = null;
    sessionChanged = false;
  }
}

function onAccountChange(change) {
  if (state.demo || change.cookie.name !== 'DedeUserID' || !/(^|\.)bilibili\.com$/.test(change.cookie.domain)) return;
  if (!change.removed && state.account?.id === change.cookie.value) return;
  expireSession();
}

function expireSession() {
  if (writing || syncing) {
    sessionChanged = true;
    stopRequested = true;
    syncing?.abort();
  } else if (state.account) {
    clearSession();
    welcome('登录状态已变化', '请确认当前 B 站账号，再重新同步。');
  }
}

// A parent-domain cookie change may not produce an event with API-only host access.
// Re-read the account ID locally, without requesting extra host permissions.
async function validateSession() {
  const current = state.account;
  if (!current || syncing) return false;
  if (state.demo) return true;
  try {
    await api.checkOwner(current.id);
    return current === state.account && !syncing;
  } catch {
    if (current === state.account && !syncing) expireSession();
    return false;
  }
}

function restoreControls() {
  if ($('#query').value !== state.query) $('#query').value = state.query;
  $('#sort').value = state.sort;
  $('#size').value = String(state.size);
}
function cancelPostScan() {
  const job = postScan;
  postScan = null;
  job?.abort();
}
dialog.addEventListener('close', () => {
  if (!dialog.open) cancelPostScan();
});
function cancelRead() {
  cancelPostScan();
  if (!reading) return;
  const request = reading;
  reading = null;
  requestedPage = null;
  request.abort();
  $('#results').removeAttribute('aria-busy');
  $('#total').textContent = '共 ' + state.resultCount + ' 位';
  if (dialog.open) dialog.close();
}
function sourceFor(view) {
  return state.cache && pageSource(state.cache.total, state.groups, view);
}
function cancelPrefetch() {
  const next = prefetch;
  if (!next) return;
  prefetch = null;
  cancelAnimationFrame(next.frame);
  clearTimeout(next.timer);
  next.controller.abort();
}

// Give the current page a paint before fetching one adjacent page. Completing
// a speculative request must never advance the cursor or schedule another.
function queueNextPage() {
  cancelPrefetch();
  const source = sourceFor(state);
  if (!source || !panelVisible || document.hidden || reading || postScan || writing || state.locked ||
      state.page * state.size >= source.total) return;
  const { cache, size, account } = state;
  const page = state.page + 1;
  const next = { cache, source, page, size, controller: new AbortController() };
  prefetch = next;
  next.frame = requestAnimationFrame(() => {
    next.timer = setTimeout(async () => {
      if (prefetch !== next) return;
      if (document.hidden || !panelVisible || reading || writing || syncing || state.cache !== cache) {
        cancelPrefetch();
        return;
      }
      try {
        next.promise = cache.load(source, page, size,
          options => api.getFollowingPage(account.id, options), next.controller.signal);
        await next.promise;
        if (prefetch !== next) return;
        // Search and selection can use these profiles. Do not redraw visible
        // rows, move focus or reset the user's scroll position.
        state.items = cache.items;
        includeGroups();
        state.results = filterItems(state.items, state);
      } catch (error) {
        // Failed prefetch is retried only on demand. A changed login still
        // invalidates the entire snapshot immediately.
        if (prefetch === next && [-101, 'ACCOUNT_CHANGED'].includes(error.code)) expireSession();
      } finally {
        if (prefetch === next) prefetch = null;
      }
    }, 350);
  });
}

function takePrefetch(source, view) {
  const next = prefetch;
  if (source && next?.promise && next.cache === state.cache && next.size === view.size && next.page === view.page &&
      next.source.tagId === source.tagId && next.source.reverse === source.reverse && next.source.total === source.total) {
    prefetch = null;
    return next;
  }
  cancelPrefetch();
  return null;
}
async function onVisibilityChange() {
  if (document.hidden) return cancelPrefetch();
  if (panelVisible && await validateSession()) queueNextPage();
}
function readError(error) {
  if ([-101, 'ACCOUNT_CHANGED'].includes(error.code)) expireSession();
  else toast(error.message || '读取失败，请重试。');
}
async function changeView(changes, reset = false) {
  if (syncing || writing || !state.account || !panelVisible) return;
  cancelRead();
  const view = { page: 1, size: state.size, scope: state.scope, sort: state.sort, query: state.query, ...changes };
  const source = sourceFor(view);
  const next = takePrefetch(source, view);
  if (source) {
    const controller = next?.controller ?? new AbortController();
    const { signal } = controller;
    const cache = state.cache;
    const owner = state.account.id;
    reading = controller;
    requestedPage = changes.page;
    // A cached page or nearly finished prefetch should never flash a loader.
    const loadingTimer = setTimeout(() => {
      if (reading !== controller) return;
      $('#results').setAttribute('aria-busy', 'true');
      $('#total').textContent = '正在读取第 ' + view.page + ' 页…';
    }, 140);
    try {
      await api.checkOwner(owner);
      signal.throwIfAborted();
      const rows = await (next?.promise ?? cache.load(source, view.page, view.size,
        options => api.getFollowingPage(owner, options), signal));
      signal.throwIfAborted();
      state.items = cache.items;
      state.pageRows = rows;
      includeGroups();
    } catch (error) {
      if (!signal.aborted) {
        restoreControls();
        readError(error);
      }
      return;
    } finally {
      clearTimeout(loadingTimer);
      if (reading === controller) cancelRead();
    }
  }
  if (state.cache?.complete) state.cache = null;
  if (reset) state.selected.clear();
  Object.assign(state, view);
  restoreControls();
  render();
  window.scrollTo(0, 0);
  queueNextPage();
}

// Only a deliberate whole-list action can start a scan. Typing, opening the
// export menu, switching views and refreshing the manager never call this.
async function readAll(title) {
  cancelPrefetch();
  const cache = state.cache;
  if (!cache) return true;
  const owner = state.account.id;
  const group = sourceFor({ scope: state.scope, query: '', sort: 'recent' });
  const tagId = group?.tagId || '-20';
  const controller = new AbortController();
  const { signal } = controller;
  reading = controller;
  const progress = el('progress');
  const status = el('p', '', '正在读取关注…');
  const footer = showDialog(title, el('div', 'stack', status, progress), { busy: true });
  const stop = button('stop-read', '停止读取');
  stop.onclick = cancelRead;
  footer.append(stop);
  dialog.oncancel = event => { event.preventDefault(); cancelRead(); };
  try {
    const result = await api.getFollowings(owner, {
      signal, tagId, groupCount: group?.total,
      onProgress({ loaded, total }) {
        status.textContent = '已读取 ' + loaded + ' / ' + total + ' 位';
        progress.max = total || 1;
        progress.value = loaded;
      },
    });
    signal.throwIfAborted();
    if (!result.complete) throw new Error('未能读完关注，请重新同步。');
    if (tagId === '-20') {
      state.items = result.items;
      state.cache = null;
      $('#subtitle').textContent = '上次同步 ' + timeText();
    } else {
      for (let pos = 0; pos < result.total; pos += 50) {
        await cache.load(group, pos / 50 + 1, 50, () => result.items.slice(pos, pos + 50), signal);
      }
      state.items = cache.items;
    }
    includeGroups();
    render();
    return true;
  } catch (error) {
    if (!signal.aborted) readError(error);
    return false;
  } finally {
    if (reading === controller) cancelRead();
  }
}

async function selectAll() {
  const total = state.resultCount;
  if (total > state.results.length && !await readAll('正在选择全部关注')) return;
  if (total !== state.results.length) return toast('关注人数有变化，请重新选择。');
  updateSelection(state.results, true);
}

function navItem(id, name, glyph, count) {
  const node = button('scope', '', glyph, 'nav-item');
  node.dataset.scope = id;
  node.append(clipped(name));
  if (count != null) node.append(el('small', '', String(count)));
  if (id === state.scope) {
    node.setAttribute('aria-current', 'page');
    $('#title').textContent = name;
    $('#title-count').textContent = count ?? '';
  }
  return node;
}
function render() {
  const loaded = countsFor(state.items, state.notes);
  let counts = loaded;
  if (state.cache) {
    // Totals for relationships such as mutuals are unknown until all pages
    // are present. Never label a sample from the first page as the total.
    counts = { all: state.cache.total };
    if (!customGroups().length) counts.ungrouped = counts.all;
    if (loaded.noted === Object.keys(state.notes).length) counts.noted = loaded.noted;
    for (const group of state.groups) {
      if (group.id === '-10') counts.special = group.count;
      else if (Number(group.id) > 0) counts['group:' + group.id] = group.count;
    }
  }
  $('#scopes').replaceChildren(...scopes.map(([id, name, glyph]) => navItem(id, name, glyph, counts[id])));
  $('#groups').replaceChildren(navItem('ungrouped', '未分组', 'ungrouped', counts.ungrouped),
    ...customGroups().map(group => navItem('group:' + group.id, group.name, 'folder',
      counts['group:' + group.id] ?? (state.cache ? null : 0))));
  $('#warning').hidden = !state.warning;
  $('#warning').textContent = state.warning;
  $('[data-action="new-group"]').disabled = state.locked;
  state.results = filterItems(state.items, state);
  const source = sourceFor(state);
  state.resultCount = source?.total ?? state.results.length;
  const partial = state.cache && !source && (loaded[state.scope] ?? 0) !== counts[state.scope];
  $('#coverage').hidden = !partial;
  if (partial) {
    const group = sourceFor({ scope: state.scope, query: '', sort: 'recent' });
    const grouped = group && group.tagId !== '-20';
    const loadedCount = grouped ? loaded[state.scope] ?? 0 : state.items.length;
    $('#coverage span').textContent = '已加载 ' + loadedCount + ' / ' + (group?.total ?? state.cache.total) + ' 位';
    const action = state.query.trim() ? '搜索' : state.sort === 'name' ? '排序' : '筛选';
    $('#coverage button').textContent = action + (grouped ? '整个分组' : '全部关注');
  }
  const ids = new Set(state.results.map(p => p.id));
  if (source) state.pageRows = state.pageRows.filter(p => ids.has(p.id));
  for (const id of state.selected) if (!ids.has(id)) state.selected.delete(id);
  drawRows();
}
function profile(p, review = false) {
  const name = state.demo || review ? el('span', 'name clip', p.name) :
    external('https://space.bilibili.com/' + p.id, p.name, 'name clip');
  name.title = p.name + '  UID ' + p.id;
  const first = el('div', 'person-line', name);
  if (p.verified) {
    const badge = el('span', 'verified', icon('check'));
    badge.title = p.verified;
    first.append(badge);
  }
  if (p.mutual) {
    const mutual = el('span', 'mutual', icon('mutual'));
    mutual.title = '互相关注';
    first.append(mutual);
  }
  if (p.special) {
    const star = el('span', 'special', icon('star'));
    star.title = '特别关注';
    first.append(star);
  }
  const sub = review ? clipped(['UID ' + p.id, noteOf(p)].filter(Boolean).join(' · '), 'sign') :
    noteOf(p) ? el('span', 'remark clip', icon('note'), noteOf(p)) : clipped(p.sign || 'UID ' + p.id, 'sign');
  sub.title = [noteOf(p), p.sign, 'UID ' + p.id].filter(Boolean).join('\n');
  return el('div', 'profile', avatar(p), el('div', 'who', first, sub));
}
// Keep each disclosure in its own row so actions always resolve to the same UID.
function rowActions(p) {
  const toggle = glyphButton('more', p.name + ' 的更多操作', 'more');
  const menu = el('div', 'row-menu');
  menu.popover = 'auto';
  menu.id = 'actions-' + p.id;
  toggle.popoverTargetElement = menu;
  toggle.setAttribute('aria-controls', menu.id);
  const note = button('note', noteOf(p) ? '编辑备注' : '添加备注', 'note', 'plain');
  const edit = button('edit-groups', '调整分组', 'folder', 'plain');
  const remove = button('unfollow', '取消关注', 'unfollow', 'plain');
  edit.disabled = remove.disabled = state.locked;
  menu.append(note, edit, remove);
  menu.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') positionRowMenu(menu);
  });
  return el('div', 'row-actions', toggle, menu);
}
function row(p) {
  const check = checkbox('选择 ' + p.name, p.id);
  check.checked = state.selected.has(p.id);
  const node = el('article', 'row columns', check, profile(p));
  node.dataset.id = p.id;
  const tags = el('div', 'tags');
  const names = groupNames(p, state.groups);
  tags.title = names.join('、');
  if (!names.length) tags.append(el('span', 'ungrouped', '未分组'));
  if (names.length) tags.append(clipped(names.join(' / '), 'tag'));
  const date = el('time', '', dateText(p.mtime));
  node.append(tags, date, rowActions(p));
  return node;
}
function drawRows() {
  const { size, resultCount: total } = state;
  const partial = !$('#coverage').hidden;
  const pages = Math.max(1, Math.ceil(total / size));
  state.page = Math.min(state.page, pages);
  const page = state.page;
  state.visible = sourceFor(state) ? state.pageRows : state.results.slice((page - 1) * size, page * size);
  const cards = state.cards;
  $('#results').classList.toggle('cards', cards);
  for (const mode of ['list', 'cards']) $('[data-action="' + mode + '"]').setAttribute('aria-pressed', (mode === 'cards') === cards);
  $('#rows').replaceChildren(...state.visible.map(row));
  $('#export').disabled = !total;
  $('#cleanup').disabled = state.locked || (!total && !partial);
  $('#empty').hidden = total > 0;
  if (total) $('#empty').replaceChildren();
  $('.table-head').hidden = !total;
  $('#pagination').hidden = !total;
  if (!total) {
    const search = Boolean($('#query').value);
    const label = partial ? '已加载的关注中没有匹配项' : search ? '没有匹配的 UP 主'
      : state.scope === 'noted' ? '还没有添加备注' : '这里还没有关注的 UP 主';
    const empty = $('#empty');
    empty.replaceChildren(icon(search ? 'search' : 'users'), el('h3', '', label));
    if (search || state.scope !== 'all') {
      empty.append(button(search ? 'reset-search' : 'all', search ? '清除搜索' : '查看全部关注', '', 'link'));
    } else {
      empty.append(external(home, '去 B 站逛逛'));
    }
  }
  $('#total').textContent = '共 ' + total + ' 位';
  $('#result-count').textContent = '共 ' + total + ' 位';
  $('.up-label').textContent = $('#query').value ? 'UP 主（' + total + '）' : 'UP 主';
  const pager = $('#pages');
  pager.replaceChildren();
  function addPage(n, glyph, label) {
    const b = glyph ? glyphButton('page', label, glyph) : button('page', String(n), '', 'icon');
    b.dataset.page = n;
    b.disabled = n < 1 || n > pages;
    if (n === page) b.setAttribute('aria-current', 'page');
    pager.append(b);
  }
  addPage(page - 1, 'left', '上一页');
  let last = 0;
  for (let i = 1; i <= pages; i++) {
    if (i !== 1 && i !== pages && Math.abs(i - page) > 1) continue;
    if (last && i - last > 1) pager.append(el('small', '', '…'));
    addPage(i);
    last = i;
  }
  addPage(page + 1, 'right', '下一页');
  drawSelection();
}

function drawSelection() {
  const n = state.selected.size;
  const all = $('#page-check');
  const selectedHere = state.visible.filter(p => state.selected.has(p.id)).length;
  all.checked = selectedHere > 0 && selectedHere === state.visible.length;
  all.indeterminate = !all.checked && selectedHere > 0;
  for (const box of $('#rows').querySelectorAll('input')) box.checked = state.selected.has(box.value);
  const tray = $('#selection');
  tray.hidden = !n;
  $('#workspace').classList.toggle('selecting', n > 0);
  tray.replaceChildren();
  if (!n) return;
  const info = el('div', 'chosen', el('span', '', '已选 ', el('strong', '', String(n)), ' 位'));
  if (state.resultCount > n) info.append(button('select-all', '全选 ' + state.resultCount + ' 位', '', 'link'));
  const edit = button('edit-groups', '批量分组', 'folder', 'btn primary');
  const remove = button('unfollow', '取消关注', 'unfollow', 'btn destructive');
  edit.disabled = remove.disabled = state.locked;
  const exportButton = glyphButton('export-selected', '导出所选', 'download');
  tray.append(info, exportButton, edit, remove, glyphButton('clear', '取消选择', 'close'));
}

function editNote(person) {
  const input = el('textarea');
  input.rows = 4;
  input.maxLength = 200;
  input.placeholder = '写下关注原因、关键词或下次想看的内容';
  input.setAttribute('aria-label', '备注');
  input.value = noteOf(person);
  const owner = state.account.id;
  const body = el('div', 'stack', profile(person), input);
  showDialog(noteOf(person) ? '编辑备注' : '添加备注', body, {
    submit: '保存备注', onSubmit: async () => {
      if (!await validateSession()) return;
      const key = noteKey(owner);
      const notes = state.demo ? { ...state.notes } : (await chrome.storage.local.get(key))[key] || {};
      if (input.value.trim()) notes[person.id] = input.value.trim();
      else delete notes[person.id];
      if (!state.demo) await chrome.storage.local.set({ [key]: notes });
      if (state.account?.id !== owner) return;
      state.notes = notes;
      dialog.close();
      render();
      toast(notes[person.id] ? '备注已保存' : '备注已清除');
    },
  });
  input.focus();
}
function newGroup() {
  const input = el('input');
  input.type = 'text';
  input.maxLength = 16;
  input.placeholder = '输入分组名称';
  input.setAttribute('aria-label', '分组名称');
  const body = el('div', 'stack', input, el('p', 'hint', '分组名最多 16 个字符。'));
  showDialog('新建分组', body, {
    submit: '创建分组', onSubmit: async () => {
      const name = input.value.trim();
      if (!name) throw new Error('请输入分组名称。');
      if (state.groups.some(g => g.name === name)) throw new Error('已有同名分组，请换一个名称。');
      await processJobs([{ name }], '创建分组', async () => {
        const group = state.demo ? { name, id: String(state.groups.length + 1) } : await api.createGroup(state.account.id, name);
        state.groups.push({ ...group, count: 0 });
      });
    },
  });
  input.focus();
}
function updateGroupCounts(previous, next) {
  if (!state.cache) return;
  for (const group of state.groups) {
    const delta = Number(next.includes(group.id)) - Number(previous.includes(group.id));
    if (!delta) continue;
    if (group.count != null) group.count = Math.max(0, group.count + delta);
    state.cache.invalidateGroup(group.id);
  }
}
function editGroups(people) {
  const box = el('div', 'choices');
  const changes = new Map();
  const choices = [{ id: '-10', name: '特别关注' }, ...customGroups()];
  for (const { id, name } of choices) {
    const num = people.filter(p => memberships(p).includes(id)).length;
    const input = checkbox(name, id);
    const mixed = num > 0 && num < people.length;
    input.indeterminate = mixed;
    input.checked = num === people.length;
    const desc = el('small', '', mixed ? '部分已选' : '');
    input.onchange = () => {
      if (mixed && changes.get(id) === false) {
        input.indeterminate = true;
        input.checked = false;
        changes.delete(id);
        desc.textContent = '部分已选';
      } else {
        changes.set(id, input.checked);
        desc.textContent = input.checked ? '加入' : '移出';
      }
    };
    box.append(el('label', 'choice', input, clipped(name), desc));
  }
  const summary = people.length === 1 ? profile(people[0]) : el('p', '', '已选 ' + people.length + ' 位 UP 主。部分选中的分组保持各自原状。');
  const body = el('div', 'stack', summary, box);
  showDialog(people.length === 1 ? '调整分组' : '批量调整分组', body, {
    submit: '保存分组', onSubmit: async () => {
      const jobs = planGroups(people, changes);
      if (!jobs.length) throw new Error('分组没有变化。');
      await processJobs(jobs, '调整分组', async ({ person, previous, next }) => {
        if (!state.demo) await api.setGroups(state.account.id, person.id, next, previous);
        updateGroupCounts(previous, next);
        person.special = next.includes('-10');
        person.groups = next.filter(id => id !== '-10');
        state.selected.delete(person.id);
      });
    },
  });
}
function openCleanup() {
  if (state.locked) return;
  const account = state.account;
  const picked = new Set(state.selected);
  const checked = new Set(picked);
  const skip = { ...cleanupDefaults };
  const today = new Date();
  const pageSize = 20;
  let range = picked.size ? 'picked' : 'page';
  let months = 0;
  let inactive = 0;
  let paused = false;
  let failure = '';
  let page = 1;
  let scroll = 0;

  function field(name, label, value, options) {
    const select = el('select');
    select.id = 'cleanup-' + name;
    select.setAttribute('aria-label', label);
    for (const [key, text] of options) {
      const option = el('option', '', text);
      option.value = key;
      select.append(option);
    }
    select.value = value;
    return select;
  }

  function open() {
    if (!panelVisible || state.account !== account || state.locked) return;
    const incomplete = state.cache && (!$('#coverage').hidden || state.results.length < state.resultCount);
    const options = [['page', '本页 ' + state.visible.length + ' 位']];
    if (picked.size) options.unshift(['picked', '已勾选 ' + picked.size + ' 位']);
    const scope = state.query.trim() ? '全部搜索结果' : $('#title').textContent;
    const count = $('#coverage').hidden ? ' ' + state.resultCount + ' 位' : '';
    if (incomplete || state.resultCount > state.visible.length || range === 'list') {
      options.push(['list', scope + count]);
    }
    const area = field('range', '清理范围', range, options);
    const age = field('age', '关注时长', months, [
      [0, '不限'], [3, '满 3 个月'], [6, '满半年'], [12, '满 1 年'], [24, '满 2 年'], [36, '满 3 年'],
    ]);
    const activity = field('inactive', '最后投稿', inactive, [
      [0, '不限'], [3, '3 个月未更新'], [6, '半年未更新'], [12, '1 年未更新'], [24, '2 年未更新'], [36, '3 年未更新'],
    ]);
    const fields = el('div', 'cleanup-fields', el('label', '', '清理范围', area),
      el('label', '', '关注时长', age), el('label', '', '最后投稿', activity));
    const omit = el('div', 'cleanup-skip', el('span', '', '跳过'));
    for (const [key, name] of [['special', '特别关注'], ['mutual', '互相关注'], ['noted', '有备注'], ['grouped', '已分组']]) {
      const input = checkbox('跳过' + name, key);
      input.checked = skip[key];
      input.onchange = () => { skip[key] = input.checked; filter(true); };
      omit.append(el('label', '', input, name));
    }
    const all = checkbox('全选符合条件的 UP 主', 'all');
    const total = el('span');
    const prev = glyphButton('cleanup-prev', '上一批', 'left');
    const next = glyphButton('cleanup-next', '下一批', 'right');
    const position = el('span');
    const pager = el('div', 'cleanup-pager', prev, position, next);
    const dateLabel = el('span', 'cleanup-date-label');
    const header = el('div', 'cleanup-head', el('label', '', all, total), pager, dateLabel);
    const status = el('span');
    status.setAttribute('role', 'status');
    const toggle = button('toggle-scan', '', '', 'link');
    const progress = el('progress');
    progress.setAttribute('aria-label', '查询最后投稿时间');
    const scanNote = el('div', 'cleanup-scan', status, toggle, progress);
    const rows = el('div', 'cleanup-rows');
    const body = el('div', 'cleanup', fields, omit, scanNote, header, rows);
    const selected = el('span', 'cleanup-count');
    selected.setAttribute('role', 'status');
    let candidates = [];
    let eligible = [];
    let shown = [];
    const footer = showDialog('批量清理', body, {
      submit: '核对名单', onSubmit: () => {
        const list = candidates.filter(person => checked.has(person.id));
        if (!list.length || postScan || state.account !== account) return;
        scroll = rows.scrollTop;
        confirmRemoval(list, open, inactive ? lastPosts : null);
      },
    });
    footer.prepend(selected);
    const submit = footer.querySelector('[data-action=confirm]');

    function update() {
      const count = candidates.filter(person => checked.has(person.id)).length;
      all.disabled = !!postScan || !candidates.length;
      all.checked = count > 0 && count === candidates.length;
      all.indeterminate = count > 0 && !all.checked;
      submit.disabled = !!postScan || !count;
      selected.replaceChildren('已选 ', el('strong', '', String(count)), ' 位');
    }
    function draw(progressOnly = false) {
      const pages = Math.max(1, Math.ceil(candidates.length / pageSize));
      page = Math.max(1, Math.min(page, pages));
      pager.hidden = pages <= 1;
      prev.disabled = page === 1;
      next.disabled = page === pages;
      position.textContent = page + ' / ' + pages;
      const visible = candidates.slice((page - 1) * pageSize, page * pageSize);
      // A long lookup should not recreate twenty avatars on each response
      // when only the counts or another page of results have changed.
      if (progressOnly && visible.length === shown.length && visible.every((p, i) => p === shown[i])) {
        update();
        return;
      }
      shown = visible;
      rows.replaceChildren();
      for (const person of visible) {
        const input = checkbox('选择 ' + person.name, person.id);
        input.checked = checked.has(person.id);
        input.disabled = !!postScan;
        input.onchange = () => {
          if (input.checked) checked.add(person.id);
          else checked.delete(person.id);
          update();
        };
        const groups = groupNames(person, state.groups).join(' / ') || '未分组';
        const date = dateText(inactive ? lastPosts.get(person.id) : person.mtime);
        const time = el('time', '', date);
        time.title = dateLabel.textContent + ' ' + date;
        time.setAttribute('aria-label', time.title);
        rows.append(el('label', 'cleanup-row', input, profile(person, true),
          clipped(groups, 'cleanup-group'), time));
      }
      if (!candidates.length) {
        const empty = postScan ? '正在查询最后投稿时间…' : inactive && paused ?
          '已查到的 UP 主中没有匹配项' : '没有符合条件的 UP 主，试试调整筛选条件。';
        rows.append(el('p', 'cleanup-empty', empty));
      }
      rows.scrollTop = scroll;
      update();
    }

    function refresh(keepScroll = false) {
      if (keepScroll) scroll = rows.scrollTop;
      dateLabel.textContent = inactive ? '最后投稿' : '关注日期';
      scanNote.hidden = !inactive || !eligible.length;
      if (!scanNote.hidden) {
        const done = eligible.filter(p => lastPosts.has(p.id));
        const empty = done.filter(p => lastPosts.get(p.id) === null).length;
        const unknown = done.filter(p => lastPosts.get(p.id) === undefined).length;
        const summary = ['已查 ' + done.length + ' / ' + eligible.length + ' 位'];
        if (empty) summary.push(empty + ' 位暂无公开视频');
        if (unknown) summary.push(unknown + ' 位日期未知');
        if (failure && done.length < eligible.length) summary.push(failure);
        status.textContent = summary.join(' · ');
        progress.max = eligible.length;
        progress.value = done.length;
        toggle.hidden = progress.hidden = !postScan && done.length === eligible.length;
        toggle.textContent = postScan ? '暂停查询' : '继续查询';
      }
      candidates = byLastPost(eligible, lastPosts, inactive, today);
      // Pending rows are not selectable. Preserve existing picks only while
      // their dates are being checked, then intersect with the actual result.
      if (checked.size) {
        const ids = new Set(candidates.map(person => person.id));
        if (postScan) for (const p of eligible) if (!lastPosts.has(p.id)) ids.add(p.id);
        for (const id of checked) if (!ids.has(id)) checked.delete(id);
      }
      total.textContent = '全选符合条件的 ' + candidates.length + ' 位';
      draw(keepScroll && !!postScan);
    }

    async function scan(ids) {
      cancelPrefetch();
      const job = new AbortController();
      postScan = job;
      const active = () => postScan === job && state.account === account && panelVisible && dialog.open && body.isConnected;
      refresh();
      try {
        await api.readLatestPosts(account.id, ids, {
          signal: job.signal,
          onResult(id, date) {
            if (!active()) return job.abort();
            lastPosts.set(id, date);
            refresh(true);
          },
        });
      } catch (error) {
        if (!active()) return;
        if ([-101, 'ACCOUNT_CHANGED'].includes(error.code)) return expireSession();
        paused = true;
        failure = error.message;
      } finally {
        if (postScan === job) {
          const visible = active();
          postScan = null;
          if (visible) refresh(true);
        }
      }
    }

    function filter(reset) {
      cancelPostScan();
      if (reset) { page = 1; scroll = 0; }
      const people = range === 'page' ? state.visible :
        range === 'picked' ? state.results.filter(person => picked.has(person.id)) : state.results;
      eligible = cleanupCandidates(people, { skip, months, notes: state.notes, today });
      if (inactive && state.demo) {
        for (const person of eligible) lastPosts.set(person.id, person.lastPost);
      }
      if (inactive && !paused) {
        const missing = eligible.filter(person => !lastPosts.has(person.id)).map(person => person.id);
        if (missing.length) return scan(missing);
      }
      refresh();
    }
    area.onchange = async () => {
      const value = area.value;
      cancelPostScan();
      if (value === 'list' && incomplete) {
        if (!await readAll('正在读取' + scope)) return;
        range = value;
        page = 1;
        scroll = 0;
        open();
        return;
      }
      range = value;
      filter(true);
    };
    age.onchange = () => { months = Number(age.value); filter(true); };
    activity.onchange = () => {
      inactive = Number(activity.value);
      if (!inactive) { paused = false; failure = ''; }
      if (inactive && postScan) {
        page = 1;
        scroll = 0;
        refresh();
      } else filter(true);
    };
    toggle.onclick = () => {
      paused = !!postScan;
      failure = '';
      scroll = rows.scrollTop;
      filter(false);
    };
    all.onchange = () => {
      checked.clear();
      if (all.checked) for (const person of candidates) checked.add(person.id);
      for (const input of rows.querySelectorAll('input')) input.checked = all.checked;
      update();
    };
    prev.onclick = () => { page--; scroll = 0; draw(); };
    next.onclick = () => { page++; scroll = 0; draw(); };
    filter(false);
  }
  open();
}

function confirmRemoval(people, onBack, posts) {
  const many = people.length > 1;
  const list = el('div', 'review');
  for (const p of people) {
    const flags = [p.mutual && '互关', p.special && '特别关注'].filter(Boolean).join(' · ');
    const detail = el('small', '', 'UID ' + p.id);
    if (posts) detail.append(el('span', 'review-date', '最后投稿 ' + dateText(posts.get(p.id))));
    list.append(el('div', 'review-item', clipped(p.name), flags ? el('span', 'relationship', flags) : null, detail));
  }
  const body = el('div', 'stack', el('p', '', '将从「' + state.account.name + '」的关注列表中移除以下 UP 主。'), list);
  const ack = checkbox('已核对名单', 'checked');
  if (many) body.append(el('label', 'ack', ack, '已核对名单，确认取消关注这 ' + people.length + ' 位 UP 主'));
  const footer = showDialog('取消关注 ' + people.length + ' 位 UP 主？', body, {
    submit: '确认取消关注', danger: true, cancel: '返回', onSubmit: async () => {
      if (many && !ack.checked) return;
      await processJobs(people, '取消关注', async p => {
        if (!state.demo) await api.unfollow(state.account.id, p.id);
        updateGroupCounts(memberships(p), []);
        state.cache?.remove(p.id);
        state.items = state.items.filter(other => p.id !== other.id);
        state.selected.delete(p.id);
      });
    },
  });
  if (onBack) footer.querySelector('[data-action=cancel]').onclick = onBack;
  if (many) {
    const confirm = $('#modal [data-action="confirm"]');
    confirm.disabled = true;
    ack.onchange = () => { confirm.disabled = !ack.checked; };
  }
}
async function processJobs(jobs, action, perform) {
  if (writing || state.locked || !jobs.length) return;
  cancelPrefetch();
  writing = true;
  stopRequested = sessionChanged = false;
  const progress = el('progress');
  progress.max = jobs.length;
  const status = el('p');
  const body = el('div', 'stack', status, progress);
  const footer = showDialog('正在' + action, body, { busy: true });
  if (jobs.length > 1) {
    const stop = button('stop', '停止剩余操作');
    stop.onclick = () => {
      stopRequested = true;
      stop.disabled = true;
      stop.textContent = '正在停止…';
    };
    footer.append(stop);
  }
  const { count, error } = await runQueue(jobs, perform, {
    stop: () => stopRequested,
    delay: state.demo ? 150 : 1500,
    onStep: (job, i) => {
      status.textContent = (i + 1) + ' / ' + jobs.length + '　' + (job.person || job).name;
      progress.value = i;
    },
  });
  writing = false;
  dialog.close();
  const result = action + '已完成 ' + count + ' / ' + jobs.length + ' 项';
  if (sessionChanged || [-101, 'ACCOUNT_CHANGED'].includes(error?.code)) {
    sessionChanged = false;
    clearSession();
    welcome('登录状态已变化', result + '，请重新同步核对结果。');
    return;
  }
  if (error) {
    state.locked = true;
    state.warning = result + '，剩余操作已停止。' + error.message + ' 请重新同步后核对结果。';
    window.scrollTo(0, 0);
  } else {
    toast(count === jobs.length ? (action === '创建分组' ? '分组已创建' : result) : '已停止，' + result);
  }
  render();
  // Refill only the affected slice after a confirmed change. A failed queue
  // must not trigger more requests, even when earlier jobs have succeeded.
  const source = sourceFor(state);
  if (!error && count && source && (action === '取消关注' || (action === '调整分组' && source.tagId !== '-20'))) {
    await changeView({ page: state.page });
  }
}
function chooseExport(people, selected) {
  if (!people.length) return;
  const total = selected ? people.length : state.resultCount;
  const scope = selected ? '勾选的 ' : $('#coverage').hidden ? '当前列表中的 ' : '已匹配的 ';
  const hint = '导出' + scope + total + ' 位 UP 主。';
  const body = el('div', 'stack', el('p', 'hint', hint));
  for (const [name, description, save] of [
    ['csv', 'CSV 表格', exportCsv], ['json', 'JSON 数据', exportJson],
  ]) {
    const btn = button('export-' + name, description, name, 'choice export-option');
    btn.append(icon('download'));
    btn.onclick = async () => {
      if (!await validateSession()) return;
      if (total > people.length) {
        if (!await readAll('正在准备导出')) return;
        people = state.results;
        if (people.length !== total) return toast('关注人数有变化，请重新导出。');
      }
      const data = save(people, state.groups, state.notes);
      const type = name === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
      const url = URL.createObjectURL(new Blob([data], { type }));
      const link = el('a');
      link.href = url;
      link.download = (state.demo ? '演示-' : '') + 'B站关注-' + dateText(Date.now() / 1000) + '.' + name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      dialog.close();
    };
    body.append(btn);
  }
  showDialog('导出关注', body);
}
function help() {
  const body = el('div', 'help');
  for (const [title, text] of [
    ['如何同步关注？', '点击关注页右下角的「关注管理器」，也可以使用浏览器工具栏图标。点击「同步关注」刷新列表。'],
    ['如何整理分组？', '点击「我的分组」右侧的加号创建分组。点击 UP 主右侧的「…」，选择「调整分组」即可设置分组和特别关注。批量编辑时，横线代表部分已选。'],
    ['如何批量操作？', '表头勾选当前页，底部可全选筛选结果。翻页保留选择，更改搜索或分类会清空选择。'],
    ['如何批量清理？', '选好范围和关注时长，可按「最后投稿」筛出长期未更新的 UP 主。以空间的最新公开视频为准，没有可核实日期的账号会跳过。勾选后点击「核对名单」，可以返回调整。'],
    ['如何使用演示？', '在登录页点击「体验演示版」。'],
  ]) body.append(el('h3', '', title), el('p', 'hint', text));
  if (state.account && !state.demo) {
    const remove = button('clear-notes', '清空全部备注', '', 'link');
    remove.onclick = () => {
      const owner = state.account.id;
      showDialog('清空全部备注？', el('p', '', '将删除「' + state.account.name + '」的所有备注，包括已取消关注的 UP 主。此操作无法撤销。'), {
        danger: true, submit: '全部清空', onSubmit: async () => {
          if (!await validateSession()) return;
          await chrome.storage.local.remove(noteKey(owner));
          if (state.account?.id !== owner) return;
          state.notes = {};
          dialog.close();
          render();
          toast('备注已清空');
        },
      });
    };
    body.append(remove);
  }
  showDialog('使用帮助', body);
}
function updateSelection(people, checked) {
  for (const p of people) {
    if (checked) state.selected.add(p.id);
    else state.selected.delete(p.id);
  }
  drawSelection();
}

function positionRowMenu(menu) {
  const rect = menu.previousElementSibling.getBoundingClientRect();
  if (menu.matches(':popover-open') && (rect.bottom <= 0 || rect.top >= innerHeight)) {
    menu.hidePopover();
    return;
  }
  const below = innerHeight - rect.bottom;
  const above = below < 158 && rect.top > below;
  menu.style.maxHeight = Math.max(48, (above ? rect.top : below) - 10) + 'px';
  menu.style.right = Math.max(10, innerWidth - rect.right) + 'px';
  menu.style.top = above ? 'auto' : rect.bottom + 4 + 'px';
  menu.style.bottom = above ? innerHeight - rect.top + 4 + 'px' : 'auto';
}
function repositionOpenMenu() {
  const menu = $('.row-menu:popover-open');
  if (menu) positionRowMenu(menu);
}
window.addEventListener('scroll', repositionOpenMenu, { passive: true });
window.addEventListener('resize', repositionOpenMenu);
document.addEventListener('click', event => {
  const btn = event.target.closest('button[data-action]');
  if (!panelVisible || !btn || btn.disabled || writing) return;
  const action = btn.dataset.action;
  if (action === 'close-panel') return closePanel();
  if (action === 'page' && requestedPage === Number(btn.dataset.page)) return;
  if (reading && !dialog.open) {
    cancelRead();
    restoreControls();
  }
  if (action === 'more') return;
  if (btn.closest('.row-menu')) {
    const trigger = btn.closest('.row-actions').querySelector('[data-action="more"]');
    btn.closest('.row-menu').hidePopover();
    trigger.focus({ preventScroll: true });
  }
  if (action === 'help') return help();
  if (action === 'demo') return openManager(demoData(), true);
  if (action === 'cancel-sync') return syncing?.abort();
  if (action === 'sync') {
    if (state.demo) {
      clearSession();
      return welcome('整理你的 B 站关注', extension ? '登录 B 站后，点击「重新同步」加载你的关注。' : '请在 Chrome 或 Edge 加载扩展，连接你的 B 站账号。');
    }
    if (extension) return sync();
  }
  if (!state.account || syncing || dialog.open) return;
  const id = btn.closest('.row')?.dataset.id;
  const people = state.results.filter(p => id ? p.id === id : state.selected.has(p.id));
  switch (action) {
    case 'open-nav': $('#manager').classList.add('open'); break;
    case 'close-nav': $('#manager').classList.remove('open'); break;
    case 'scope': case 'all':
      $('#manager').classList.remove('open');
      changeView({ scope: btn.dataset.scope || 'all', query: '' }, true);
      break;
    case 'reset-search':
      $('#query').focus();
      changeView({ query: '' }, true);
      break;
    case 'cards': case 'list': state.cards = action === 'cards'; drawRows(); break;
    case 'page': changeView({ page: Number(btn.dataset.page) }); break;
    case 'read-all': readAll(btn.textContent); break;
    case 'select-all': selectAll(); break;
    case 'cleanup': openCleanup(); break;
    case 'clear': state.selected.clear(); drawSelection(); break;
    case 'new-group': $('#manager').classList.remove('open'); newGroup(); break;
    case 'edit-groups': if (people.length) editGroups(people); break;
    case 'note': if (id && people.length) editNote(people[0]); break;
    case 'unfollow': if (people.length) confirmRemoval(people); break;
    case 'export': chooseExport(state.results, false); break;
    case 'export-selected': chooseExport(people, true); break;
  }
});
$('#query').oninput = e => changeView({ query: e.target.value }, true);
$('#sort').onchange = e => changeView({ sort: e.target.value });
$('#size').onchange = e => changeView({ size: Number(e.target.value) });
$('#page-check').onchange = e => updateSelection(state.visible, e.target.checked);
$('#rows').onchange = e => updateSelection([{ id: e.target.value }], e.target.checked);
document.addEventListener('keydown', event => {
  if (dialog.open) {
    if (event.key === 'Enter' && event.target.matches('input[type="text"]') && !event.isComposing) {
      event.preventDefault();
      $('#modal [data-action="confirm"]')?.click();
    }
    return;
  }
  if (event.key === 'Escape' && !event.isComposing) {
    if ($('.row-menu:popover-open') || (event.target === $('#query') && $('#query').value)) return;
    if ($('#manager').classList.contains('open')) {
      event.preventDefault();
      $('#manager').classList.remove('open');
    } else if (embedded) {
      event.preventDefault();
      closePanel();
    }
    return;
  }
  if (!state.account || syncing) return;
  if (event.key === '/' && !event.target.matches('input,textarea,select') && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    $('#query').focus();
  }
});
window.addEventListener('beforeunload', event => {
  if (writing && !state.demo) { event.preventDefault(); event.returnValue = true; }
});
function startManager() {
  chrome.cookies.onChanged.addListener(onAccountChange);
  const check = () => {
    if (panelVisible && !document.hidden && state.account && !state.demo) validateSession();
  };
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', onVisibilityChange);
  // Covers a login change in a second, side-by-side window without a focus event.
  setInterval(check, 10000);
  sync();
}

function closePanel() {
  if (!panelPort || !panelVisible || writing || dialog.open) return;
  cancelPrefetch();
  cancelRead();
  restoreControls();
  panelVisible = false;
  if (syncing || !state.account) {
    syncing?.abort();
    panelPort.postMessage('discard');
    return;
  }
  // Keep the user's place, but never carry a batch selection into the next visit.
  $('.row-menu:popover-open')?.hidePopover();
  $('#manager').classList.remove('open');
  state.selected.clear();
  drawSelection();
  document.body.inert = true;
  panelPort.postMessage('hide');
}

async function connectPanel() {
  // Being web-accessible does not authorize a page-created iframe to start a
  // sync. Only our isolated launcher in the same tab can accept this port.
  document.body.inert = true;
  const invitation = location.hash.slice(1);
  if (!invitation || window.parent !== window.top) return;
  const tab = await chrome.tabs.getCurrent();
  if (!tab?.id) return;
  const port = chrome.tabs.connect(tab.id, { frameId: 0, name: invitation });
  port.onDisconnect.addListener(() => {
    panelVisible = false;
    stopRequested = true;
    cancelPrefetch();
    cancelRead();
    syncing?.abort();
    document.body.inert = true;
  });
  port.onMessage.addListener(async message => {
    if (message === 'dismiss') return closePanel();
    if (message !== 'show' || panelVisible) return;
    if (!panelPort) {
      panelPort = port;
      document.documentElement.classList.add('embedded');
      for (const header of ['.welcome-head', '#toolbar']) {
        $(header + ' .actions').append(glyphButton('close-panel', '关闭关注管理器', 'close'));
      }
      startManager();
    } else {
      await validateSession();
    }
    document.body.inert = false;
    panelVisible = true;
    if (!syncing) queueNextPage();
    port.postMessage('ready');
  });
}

for (const placeholder of document.querySelectorAll('i[data-icon]')) placeholder.replaceWith(icon(placeholder.dataset.icon));
if (embedded) {
  connectPanel();
} else if (extension) {
  startManager();
} else {
  openManager(demoData(), true);
}
