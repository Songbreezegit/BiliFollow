// Calls originate from the extension page. The browser sends the session cookie
// directly to Bilibili. Neither cookies nor raw API responses go into storage.
const ORIGIN = 'https://api.bilibili.com';
const BULK_PAGE_SIZE = 50;
const PAGE_DELAY = 700;
const messages = new Map([
  [-101, '请先在当前浏览器登录 B 站，再同步关注。'],
  [-102, '当前 B 站账号状态异常，请到 B 站查看。'],
  [-111, '登录凭证已失效，请重新登录 B 站后再同步。'],
  [-352, 'B 站要求安全验证，请到 B 站完成验证后再同步。'],
  [-403, 'B 站拒绝了请求，请在网页端检查登录和账号状态。'],
  [22007, 'B 站限制了可查看的页数，请确认登录账号后再同步。'],
  [22101, '分组名含有 B 站不允许的字符。'],
  [22102, '分组数量已达 B 站上限。'],
  [22103, '分组名太长，请缩短后再试。'],
  [22104, 'B 站未找到该分组，请重新同步。'],
  [22105, '当前账号已不再关注这位 UP 主，请重新同步。'],
  [22106, '已有同名分组，请换一个名称。'],
  ['ACCOUNT_CHANGED', 'B 站账号已切换，请重新同步后再操作。'],
  ['GROUPS_CHANGED', '这位 UP 主的关注关系或分组已有变化，请重新同步后再编辑。'],
  ['INVALID_RESPONSE', 'B 站返回的数据不完整，请稍后重新同步。'],
  ['COOKIE_ACCESS', '无法核对 B 站登录状态，请检查扩展的网站访问权限。'],
  ['NETWORK', '连接 B 站失败，请检查网络和扩展的网站访问权限。'],
  ['TIMEOUT', '连接 B 站超时，请稍后重新同步。'],
]);

class BiliError extends Error {}

function problem(code, message) {
  if ([-412, -509, -799, 412, 429, 509].includes(code)) {
    message = 'B 站暂时限制了请求频率，请稍后再同步。';
  }
  return Object.assign(new BiliError(message || messages.get(code) || 'B 站请求失败（' + code + '）。'), { code });
}

function positiveId(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) ? value : null;
}

function requireId(value) {
  const id = positiveId(value);
  if (!id) throw problem('INVALID_ID', '用户 UID 无效，请重新同步。');
  return id;
}

function avatar(value) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value, ORIGIN);
    const allowed = url.hostname.endsWith('.hdslb.com') || url.hostname.endsWith('.biliimg.com');
    if (!['https:', 'http:'].includes(url.protocol) || !allowed ||
        url.username || url.password || url.port) return '';
    url.protocol = 'https:';
    return url.href;
  } catch {
    return '';
  }
}

async function request(path, { query, form, signal } = {}) {
  signal?.throwIfAborted();
  const url = new URL(path, ORIGIN);
  if (query) url.search = new URLSearchParams(query);
  const timeout = AbortSignal.timeout(15000);
  let payload;
  try {
    const response = await fetch(url, {
      method: form ? 'POST' : 'GET',
      body: form ? new URLSearchParams(form) : undefined,
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok) throw problem(response.status, 'B 站请求失败（HTTP ' + response.status + '）。');
    payload = JSON.parse(await response.text(), (key, value, context) => {
      // Preserve numeric UIDs even if Bilibili starts returning >53-bit IDs.
      if ((key === 'mid' || key === 'tagid') && typeof value === 'number' && !Number.isSafeInteger(value)) {
        return positiveId(context?.source);
      }
      return value;
    });
    if (!Number.isSafeInteger(payload?.code)) throw problem('INVALID_RESPONSE');
  } catch (error) {
    signal?.throwIfAborted();
    let failure = error;
    if (timeout.aborted) failure = problem('TIMEOUT');
    else if (error instanceof SyntaxError) failure = problem('INVALID_RESPONSE');
    else if (!(error instanceof BiliError)) failure = problem('NETWORK');
    // A lost acknowledgement does not imply the write failed. Never retry it.
    if (form) failure.message += ' 操作结果待确认，请先重新同步。';
    throw failure;
  }
  if (payload.code !== 0) throw problem(payload.code);
  return payload.data;
}

async function cookie(name) {
  try {
    const entry = await chrome.cookies.get({ url: ORIGIN + '/', name });
    return entry?.value;
  } catch {
    throw problem('COOKIE_ACCESS');
  }
}

export async function checkOwner(ownerId) {
  const uid = await cookie('DedeUserID');
  if (!uid) throw problem(-101);
  if (uid !== requireId(ownerId)) throw problem('ACCOUNT_CHANGED');
}

export async function getAccount({ signal } = {}) {
  const account = await request('/x/web-interface/nav', { signal });
  if (!account?.isLogin) throw problem(-101);
  const id = requireId(account.mid);
  return { id, name: username(account, id), face: avatar(account.face) };
}

function username(profile, id) {
  return typeof profile.uname === 'string' && profile.uname ? profile.uname : 'UID ' + id;
}

export async function getGroups({ signal, ownerId } = {}) {
  if (ownerId !== undefined) await checkOwner(ownerId);
  const data = await request('/x/relation/tags', { signal });
  if (ownerId !== undefined) await checkOwner(ownerId);
  if (!Array.isArray(data)) throw problem('INVALID_RESPONSE');
  const groups = new Map();
  for (const group of data) {
    const id = String(group?.tagid);
    if (id === '-20') continue; // Synthetic "all" group, never a write target.
    if ((!['-10', '0'].includes(id) && !positiveId(group?.tagid)) || typeof group.name !== 'string') {
      throw problem('INVALID_RESPONSE');
    }
    const count = group.count == null ? null : Number(group.count);
    groups.set(id, { id, name: group.name, count: Number.isSafeInteger(count) && count >= 0 ? count : null });
  }
  return [...groups.values()];
}

function pause(signal) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      resolve();
    }, PAGE_DELAY);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal?.addEventListener('abort', cancel, { once: true });
  });
}

function hasRelation(row) {
  return [2, 6].includes(Number(row?.attribute)) && (row.tag === null || Array.isArray(row.tag));
}

function membership(relation) {
  const tags = new Set();
  for (const tag of relation.tag ?? []) {
    if (tag === 0 || tag === '0') continue;
    if (tag !== -10 && tag !== '-10' && !positiveId(tag)) throw problem('INVALID_RESPONSE');
    tags.add(String(tag));
  }
  if (Number(relation.special) === 1) tags.add('-10');
  return tags;
}

function following(id, row, relation) {
  const tags = membership(relation);
  const verification = row.official_verify;
  const desc = typeof verification?.desc === 'string' ? verification.desc : '';
  const seconds = Number(relation.mtime ?? row.mtime);
  return {
    id,
    name: username(row, id),
    face: avatar(row.face),
    sign: typeof row.sign === 'string' ? row.sign.trim() : '',
    mtime: Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0,
    mutual: Number(relation.attribute) === 6,
    groups: [...tags].filter(positiveId),
    special: tags.has('-10'),
    verified: verification?.type >= 0 ? desc || '已认证' : '',
  };
}

// The owner's "all" group can return just profiles, with attribute=0 and
// tag=null as placeholders. Resolve membership for the entire page in one GET.
async function pageItems(rows, owner, seen, signal) {
  const profiles = new Map();
  for (const row of rows) {
    const id = positiveId(row?.mid);
    if (id && id !== owner && !seen.has(id)) profiles.set(id, row);
  }
  const missing = [...profiles.keys()].filter(id => !hasRelation(profiles.get(id)));
  let relations;
  if (missing.length) {
    relations = await request('/x/relation/relations', { query: { fids: missing.join(',') }, signal });
    if (!relations || typeof relations !== 'object') throw problem('INVALID_RESPONSE');
  }
  const items = [];
  for (const [id, row] of profiles) {
    const relation = hasRelation(row) ? row : relations[id];
    // Don't expose an unverifiable user as ungrouped or non-mutual.
    if (hasRelation(relation) && positiveId(relation.mid) === id) items.push(following(id, row, relation));
  }
  return items;
}

export async function getFollowingCount(ownerId, { signal } = {}) {
  signal?.throwIfAborted();
  const owner = requireId(ownerId);
  await checkOwner(owner);
  const stats = await request('/x/web-interface/nav/stat', { signal });
  const total = stats?.following;
  if (!Number.isSafeInteger(total) || total < 0) throw problem('INVALID_RESPONSE');
  await checkOwner(owner);
  signal?.throwIfAborted();
  return total;
}

// The creator's video playlist is sorted newest first, including co-authored
// submissions listed on that space. The primary uploader can be a collaborator.
export async function readLatestPosts(ownerId, ids, { signal, onResult }) {
  const owner = requireId(ownerId);
  let first = true;
  for (const value of new Set(ids)) {
    signal.throwIfAborted();
    const id = target(owner, value);
    if (!first) await pause(signal);
    first = false;
    await checkOwner(owner);
    const data = await request('/x/v2/medialist/resource/list', {
      query: { type: 1, desc: true, mobi_app: 'web', tid: 0, ps: 1, with_current: false, biz_id: id },
      signal,
    });
    await checkOwner(owner);
    signal.throwIfAborted();
    // Only a positive publication time qualifies. Empty and unavailable lists
    // must never look like a video published at the Unix epoch.
    const videos = data?.media_list;
    if (!Array.isArray(videos) && !(videos == null && data?.total_count === 0)) throw problem('INVALID_RESPONSE');
    const row = videos?.[0];
    const time = row?.pubtime;
    const known = row?.type === 2 && (row.index == null || row.index === 0) &&
      Number.isSafeInteger(time) && time >= 1000000000 && time * 1000 <= Date.now();
    const empty = !videos?.length && data?.total_count === 0;
    onResult(id, known ? time : empty ? null : undefined);
  }
}

// A normal page turn reads exactly one slice, including any missing relations
// for those profiles. Explicit list-wide operations can reuse the same reader.
export async function getFollowingPage(ownerId, {
  page = 1, size = 20, tagId = '-20', signal, seen = new Set(),
} = {}) {
  signal?.throwIfAborted();
  const owner = requireId(ownerId);
  if (!Number.isSafeInteger(page) || page < 1 || ![20, 30, BULK_PAGE_SIZE].includes(size) ||
      (!['-20', '-10'].includes(tagId) && !positiveId(tagId))) throw problem('INVALID_RESPONSE');
  await checkOwner(owner);
  const data = await request('/x/relation/tag', {
    query: { tagid: tagId, pn: page, ps: size, order_type: '' },
    signal,
  });
  const rows = Array.isArray(data) ? data : data === null ? [] : data?.list;
  if (!Array.isArray(rows) || rows.length > size) throw problem('INVALID_RESPONSE');
  await checkOwner(owner);
  const items = await pageItems(rows, owner, seen, signal);
  await checkOwner(owner);
  signal?.throwIfAborted();
  return items;
}

export async function getFollowings(ownerId, { signal, onProgress, tagId = '-20', groupCount } = {}) {
  const total = tagId === '-20' ? await getFollowingCount(ownerId, { signal }) : groupCount;
  if (!Number.isSafeInteger(total) || total < 0) throw problem('INVALID_RESPONSE');
  const seen = new Map();
  for (let page = 1; ; page++) {
    if (page > 1) await pause(signal);
    const items = await getFollowingPage(ownerId, { tagId, page, size: BULK_PAGE_SIZE, signal, seen });
    for (const item of items) seen.set(item.id, item);
    onProgress?.({ loaded: seen.size, total, page });
    // Some responses use a smaller page size than requested. Continue while
    // there is progress, but stop immediately on duplicate or empty pages.
    if (!items.length || seen.size >= total) break;
  }
  return { items: [...seen.values()], total, complete: seen.size === total };
}

async function write(ownerId, path, fields, verify) {
  const owner = requireId(ownerId);
  const current = await getAccount();
  if (current.id !== owner) throw problem('ACCOUNT_CHANGED');
  if (verify) await verify();
  const csrf = await cookie('bili_jct');
  await checkOwner(owner);
  if (!csrf) throw problem(-111);
  return request(path, { form: { ...fields, csrf } });
}

function target(ownerId, targetId) {
  const id = requireId(targetId);
  if (requireId(ownerId) === id) throw problem('SELF', '无法对自己执行此操作。');
  return id;
}

export async function unfollow(ownerId, targetId) {
  await write(ownerId, '/x/relation/modify', { fid: target(ownerId, targetId), act: 2, re_src: 11 });
}

function groupSet(groupIds) {
  if (!Array.isArray(groupIds) || ![...groupIds].every(id => id === '-10' || id === -10 || positiveId(id))) {
    throw problem('INVALID_GROUP', '分组编号无效，请重新同步。');
  }
  return new Set(groupIds.map(String));
}

async function verifyGroups(id, expected) {
  const relations = await request('/x/relation/relations', { query: { fids: id } });
  const relation = relations?.[id];
  if (!hasRelation(relation) || positiveId(relation.mid) !== id) throw problem('GROUPS_CHANGED');
  const actual = membership(relation);
  if (actual.size !== expected.size || [...expected].some(tag => !actual.has(tag))) {
    throw problem('GROUPS_CHANGED');
  }
}

// Replaces all memberships. Pass '-10' to preserve special follows, [] to reset.
// Compare against a snapshot just before writing. The API has no atomic CAS.
export async function setGroups(ownerId, targetId, groupIds, expectedIds) {
  const fids = target(ownerId, targetId);
  const tagids = [...groupSet(groupIds)].join(',') || '0';
  const expected = expectedIds === undefined ? null : groupSet(expectedIds);
  await write(ownerId, '/x/relation/tags/addUsers', { fids, tagids },
    expected && (() => verifyGroups(fids, expected)));
}

export async function createGroup(ownerId, name) {
  const tag = typeof name === 'string' ? name.trim() : '';
  if (!tag || [...tag].length > 16) throw problem('INVALID_NAME', '分组名应为 1 到 16 个字符。');
  const data = await write(ownerId, '/x/relation/tag/create', { tag });
  const id = positiveId(data?.tagid);
  if (!id) throw problem('INVALID_RESPONSE', '未收到新分组的编号，请先重新同步。');
  return { id, name: tag };
}
