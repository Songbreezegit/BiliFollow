import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGroup, getAccount, getFollowings, getFollowingPage, getFollowingCount, getGroups, setGroups, unfollow, readLatestPosts,
} from '../extension/api.js';

const host = 'https://api.bilibili.com';
const owner = '42';
const account = { isLogin: true, mid: 42, uname: '小舟', face: '//i2.hdslb.com/bfs/face/photo.jpg' };
const profile = (mid, fields = {}) => ({ mid, uname: 'UP' + mid, attribute: 2, tag: null, ...fields });
const ok = data => ({ code: 0, data });

// Every API test uses a finite response queue and a private, fake cookie jar.
function mockApi(t, responses) {
  const calls = [];
  const cookies = { DedeUserID: owner, bili_jct: 'test-csrf' };
  const reads = [];
  const previous = globalThis.chrome;
  globalThis.chrome = { cookies: { get: async ({ name, url }) => {
    reads.push({ name, url });
    return cookies[name] ? { value: cookies[name] } : null;
  } } };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    const reply = responses.shift();
    if (reply instanceof Error) throw reply;
    if (reply instanceof Response) return reply;
    return new Response(typeof reply === 'string' ? reply : JSON.stringify(reply));
  });
  t.after(() => {
    if (previous === undefined) delete globalThis.chrome;
    else globalThis.chrome = previous;
    assert.equal(responses.length, 0, 'all expected requests consumed');
    for (const { url, credentials, cache, redirect } of calls) {
      assert.equal(url.origin, host);
      assert.equal(credentials, 'include');
      assert.equal(cache, 'no-store');
      assert.equal(redirect, 'error');
      assert.equal(url.searchParams.has('csrf'), false);
    }
    for (const { name, url } of reads) {
      assert.equal(url, host + '/');
      assert.ok(['DedeUserID', 'bili_jct'].includes(name));
    }
    if (!calls.some(call => call.method === 'POST') && !calls.some(call => call.url.pathname.endsWith('/nav'))) {
      assert.ok(reads.every(read => read.name === 'DedeUserID'));
    }
  });
  return { calls, cookies, reads };
}

test('最后投稿仅读取空间最新一条视频，包括列在该空间的合作视频', async t => {
  const { calls } = mockApi(t, [ok({media_list:[{index:0,type:2,upper:{mid:77},pubtime:1700000000}], total_count:12})]);
  const rows = [];
  await readLatestPosts(owner, ['999','999'], {signal:new AbortController().signal, onResult:(...args)=>rows.push(args)});
  assert.deepEqual(rows,[['999',1700000000]]);
  assert.equal(calls.length,1);
  const [{url,method,body}] = calls;
  assert.equal(method,'GET');
  assert.equal(body,undefined);
  assert.equal(url.pathname,'/x/v2/medialist/resource/list');
  assert.deepEqual(Object.fromEntries(url.searchParams), {type:'1',desc:'true',mobi_app:'web',tid:'0',ps:'1',
    with_current:'false',biz_id:'999'});
});

test('无稿件、未来时间、非视频及错误时间均不视为长期未投稿', async t => {
  const sample = {type:2,index:0,pubtime:1700000000};
  const invalid = [{pubtime:0},{pubtime:-1},{pubtime:1700000000000},{pubtime:1},{pubtime:undefined},
    {type:12},{index:12},{pubtime:Math.floor(Date.now()/1000)+86400}];
  mockApi(t,[ok({media_list:null,total_count:0}),ok({media_list:[],total_count:0}),ok({media_list:[],total_count:9}),
    ...invalid.map(fields=>ok({media_list:[{...sample,...fields}]}))]);
  const rows = [];
  for(let i=0;i<3+invalid.length;i++) await readLatestPosts(owner,['23'],{
    signal:new AbortController().signal,onResult:(_,date)=>rows.push(date)});
  assert.deepEqual(rows,[null,null,...Array(1+invalid.length).fill(undefined)]);
});

test('暂停、限流和切换账号都停止查询，绝不请求后续投稿', async t => {
  const row = ok({media_list:[{index:0,type:2,pubtime:1700000000}]});
  const { calls, cookies } = mockApi(t, [row, {code:-412}]);
  const controller = new AbortController();
  await assert.rejects(readLatestPosts(owner,['70','80'],{signal:controller.signal,onResult:()=>controller.abort()}),{name:'AbortError'});
  const opts = {signal:new AbortController().signal,onResult:()=>assert.fail('must not return stale data')};
  await assert.rejects(readLatestPosts(owner,['70','80'],opts),{code:-412});
  cookies.DedeUserID='43';
  await assert.rejects(readLatestPosts(owner,['70','80'],opts),{code:'ACCOUNT_CHANGED'});
  assert.deepEqual(calls.map(c=>[c.method,c.url.searchParams.get('biz_id')]),[['GET','70'],['GET','70']]);
});

test('账号和分组保留有效信息，只接受 B 站头像域名', async t => {
  const { calls, reads } = mockApi(t, [
    ok(account), ok([
      { tagid: -20, name: '全部' },
      { tagid: -10, name: '特别关注', count: 2 },
      { tagid: 0, name: '默认分组', count: 5 },
      { tagid: 17, name: '科技', count: 1 },
    ]), ok({ ...account, face: 'https://i1.hdslb.com.invalid/p.jpg' }),
  ]);
  assert.deepEqual(await getAccount(), { id: owner, name: '小舟', face: 'https://i2.hdslb.com/bfs/face/photo.jpg' });
  assert.deepEqual(await getGroups({ownerId: owner}), [
    { id: '-10', name: '特别关注', count: 2 },
    { id: '0', name: '默认分组', count: 5 },
    { id: '17', name: '科技', count: 1 },
  ]);
  assert.equal((await getAccount()).face, '');
  assert.deepEqual(calls.map(c => c.url.pathname), ['/x/web-interface/nav', '/x/relation/tags', '/x/web-interface/nav']);
  assert.ok(reads.every(read => read.name !== 'bili_jct'));
});

test('直达尾页，只读取指定页的资料和关系，不请求中间页', async t => {
  const { calls } = mockApi(t, [
    ok({ following: 1429 }), ok([profile(8), profile(9, {attribute:0})]),
    ok({9:profile(9)}), ok([profile(12,{tag:[41]})]),
  ]);
  assert.equal(await getFollowingCount(owner), 1429);
  assert.deepEqual((await getFollowingPage(owner, {page:72})).map(p=>p.id), ['8','9']);
  await getFollowingPage(owner, {page:3, size:30, tagId:'41'});
  assert.deepEqual(calls.map(c=>c.url.pathname),
    ['/x/web-interface/nav/stat','/x/relation/tag','/x/relation/relations','/x/relation/tag']);
  assert.equal(calls[1].url.search, '?tagid=-20&pn=72&ps=20&order_type=');
  assert.equal(calls[2].url.search, '?fids=9');
  assert.equal(calls[3].url.search, '?tagid=41&pn=3&ps=30&order_type=');
  assert.ok(calls.every(c=>c.method==='GET'));
});

test('无效页码、分组号和页数上限均不会发起读取', async t => {
  const { calls } = mockApi(t, []);
  for (const opts of [{page:0},{page:1.2},{page:-3},{size:0},{size:100},{tagId:'1&x=2'}]) {
    await assert.rejects(getFollowingPage(owner, opts), {code:'INVALID_RESPONSE'});
  }
  assert.equal(calls.length,0);
});

test('分页去重，整页补全关系，保留特别关注、互关、认证、时间和多分组', async t => {
  const { calls } = mockApi(t, [
    ok({ following: 3 }),
    ok([profile(8, {attribute: 0, sign: ' 摄影师 ', official_verify: { type: 0, desc: '个人认证' }}),
      profile(9, {attribute: 0})]),
    ok({ 8: { mid: 8, attribute: 6, tag: [-10, 2, 2, 3], special: 0, mtime: 1700000000 },
      9: { mid: 9, attribute: 2, tag: null, special: 1, mtime: 1600000000 } }),
    ok([profile(9), profile('10')]),
  ]);
  const progress = [];
  const result = await getFollowings(owner, { onProgress: status => progress.push(status) });
  assert.deepEqual(result.items.map(row => row.id), ['8', '9', '10']);
  assert.deepEqual(result.items[0], {
    id: '8', name: 'UP8', face: '', sign: '摄影师', mtime: 1700000000, mutual: true,
    groups: ['2', '3'], special: true, verified: '个人认证',
  });
  assert.equal(result.items[1].special, true);
  assert.equal(result.items[2].mutual, false);
  assert.equal(result.complete, true);
  assert.equal(result.total, 3);
  assert.deepEqual(progress, [{ loaded: 2, total: 3, page: 1 }, { loaded: 3, total: 3, page: 2 }]);
  assert.deepEqual(calls.map(c => c.url.pathname), [
    '/x/web-interface/nav/stat', '/x/relation/tag', '/x/relation/relations', '/x/relation/tag',
  ]);
  assert.equal(calls[1].url.searchParams.get('tagid'), '-20');
  assert.equal(calls[1].url.searchParams.get('ps'), '50');
  assert.equal(calls[2].url.searchParams.get('fids'), '8,9');
  assert.equal(calls[3].url.searchParams.get('pn'), '2');
});

test('重复页及时停下并报告列表不完整', async t => {
  mockApi(t, [ok({ following: 10 }), ok([profile(8)]), ok([profile(8)])]);
  const result = await getFollowings(owner);
  assert.equal(result.items.length, 1);
  assert.equal(result.complete, false);
  assert.equal(result.total, 10);
});

test('无关注与关系无法核实两种情况严格区分', async t => {
  mockApi(t, [ok({ following: 0 }), ok(null),
    ok({ following: 1 }), ok([profile(88, { attribute: 0 })]), ok({ 88: profile(89) })]);
  assert.deepEqual(await getFollowings(owner), { items: [], total: 0, complete: true });
  assert.deepEqual(await getFollowings(owner), { items: [], total: 1, complete: false });
});

test('异常响应不能被当成成功同步的空列表', async t => {
  mockApi(t, [ok({}), ok({ following: 10 }), ok({ list: 'invalid' }), ok({ tags: [] })]);
  await assert.rejects(getFollowings(owner), { code: 'INVALID_RESPONSE' });
  await assert.rejects(getFollowings(owner), { code: 'INVALID_RESPONSE' });
  await assert.rejects(getGroups({ ownerId: owner }), { code: 'INVALID_RESPONSE' });
});

test('超出 JS 安全整数范围的相邻 UID 不发生合并', async t => {
  mockApi(t, [ok({ following: 2 }),
    '{"code":0,"data":[{"mid":9007199254740992,"attribute":2,"tag":null},{"mid":9007199254740993,"attribute":2,"tag":null}]}',
  ]);
  const result = await getFollowings(owner);
  assert.deepEqual(result.items.map(row => row.id), ['9007199254740992', '9007199254740993']);
});

test('同步中更换账号，停止后续读取', async t => {
  const { cookies, calls } = mockApi(t, [ok({ following: 2 }), ok([profile(12)])]);
  await assert.rejects(getFollowings(owner, { onProgress() { cookies.DedeUserID = '43'; } }),
    { code: 'ACCOUNT_CHANGED' });
  assert.equal(calls.length, 2);
});

test('取消分页会保留 AbortError 且不请求下一页', async t => {
  const controller = new AbortController();
  const { calls } = mockApi(t, [ok({ following: 2 }), ok([profile(8)])]);
  await assert.rejects(getFollowings(owner, {
    signal: controller.signal, onProgress() { controller.abort(); },
  }), { name: 'AbortError' });
  assert.equal(calls.length, 2);
});

test('取消关注只按给定 UID 操作，写请求前重新核对账号', async t => {
  const { calls } = mockApi(t, [ok(account), ok()]);
  await unfollow(owner, '99');
  assert.deepEqual(calls.map(c => [c.method, c.url.pathname]),
    [['GET', '/x/web-interface/nav'], ['POST', '/x/relation/modify']]);
  assert.deepEqual(Object.fromEntries(calls[1].body),
    { fid: '99', act: '2', re_src: '11', csrf: 'test-csrf' });
});

test('替换分组保留明确指定的特别关注，空数组恢复默认分组', async t => {
  const { calls } = mockApi(t, [ok(account), ok(), ok(account), ok()]);
  await setGroups(owner, '99', ['-10', '8', '8', '9']);
  await setGroups(owner, '99', []);
  assert.equal(calls[1].url.pathname, '/x/relation/tags/addUsers');
  assert.deepEqual(Object.fromEntries(calls[1].body), { fids: '99', tagids: '-10,8,9', csrf: 'test-csrf' });
  assert.deepEqual(Object.fromEntries(calls[3].body), { fids: '99', tagids: '0', csrf: 'test-csrf' });
});

test('编辑前按集合核对完整分组，忽略顺序，特别关注标记也在核对范围内', async t => {
  const { calls } = mockApi(t, [
    ok(account), ok({ 99: profile(99, { tag: [8, 9], special: 1 }) }), ok(),
    ok(account), ok({ 99: profile(99, { tag: null, special: 0 }) }), ok(),
  ]);
  await setGroups(owner, '99', ['9', '-10'], ['9', '-10', '8']);
  await setGroups(owner, '99', ['5'], []);
  assert.deepEqual(calls.map(c => c.url.pathname), [
    '/x/web-interface/nav', '/x/relation/relations', '/x/relation/tags/addUsers',
    '/x/web-interface/nav', '/x/relation/relations', '/x/relation/tags/addUsers',
  ]);
  assert.equal(calls[1].url.searchParams.get('fids'), '99');
  assert.equal(calls[2].body.get('tagids'), '9,-10');
  assert.equal(calls[5].body.get('tagids'), '5');
});

test('分组、特别关注或账号关系变化时停止，不覆盖、不读取写入凭证', async t => {
  const { calls, reads } = mockApi(t, [
    ok(account), ok({ 99: profile(99, { tag: [7] }) }),
    ok(account), ok({ 99: profile(99, { tag: [8, -10] }) }),
    ok(account), ok({ 99: profile(99, { attribute: 0 }) }),
    ok(account), ok({}),
    ok(account), { code: -352 },
  ]);
  for (const expected of [['8'], ['8'], [], []]) {
    await assert.rejects(setGroups(owner, '99', ['9'], expected), { code: 'GROUPS_CHANGED' });
  }
  await assert.rejects(setGroups(owner, '99', ['9'], []), { code: -352 });
  assert.equal(calls.length, 10);
  assert.ok(calls.every(c => c.method === 'GET'));
  assert.equal(reads.length, 0);
});

test('创建分组使用表单编码，返回服务器分组 ID', async t => {
  const { calls } = mockApi(t, [ok(account), ok({ tagid: 133 })]);
  assert.deepEqual(await createGroup(owner, '  A & 文学  '), { id: '133', name: 'A & 文学' });
  assert.equal(calls[1].url.pathname, '/x/relation/tag/create');
  assert.deepEqual(Object.fromEntries(calls[1].body), { tag: 'A & 文学', csrf: 'test-csrf' });
});

test('创建回执没有有效分组 ID 时要求同步，不补发写请求', async t => {
  const { calls } = mockApi(t, [ok(account), ok({})]);
  await assert.rejects(createGroup(owner, '科技'), { code: 'INVALID_RESPONSE', message: /重新同步/ });
  assert.equal(calls.filter(c => c.method === 'POST').length, 1);
});

test('拒绝非法目标、多 UID 拼接、错误分组号、空名称与长名称，不访问网络', async t => {
  const { calls } = mockApi(t, []);
  for (const id of [owner, '0', '-1', '1,2', '1.1', ' 1', [], 2 ** 53]) {
    await assert.rejects(unfollow(owner, id));
  }
  for (const groups of [['-20'], ['0'], ['1,2'], '8', undefined]) {
    await assert.rejects(setGroups(owner, 12, groups));
  }
  await assert.rejects(createGroup(owner, '   '));
  await assert.rejects(createGroup(owner, '名'.repeat(17)));
  assert.equal(calls.length, 0);
});

test('账号切换时即使同时缺少凭证，仍优先要求清除原账号列表', async t => {
  const { calls, cookies } = mockApi(t, [ok(account)]);
  cookies.DedeUserID = '98';
  delete cookies.bili_jct;
  await assert.rejects(unfollow(owner, '8'), { code: 'ACCOUNT_CHANGED' });
  assert.deepEqual(calls.map(c => c.method), ['GET']);
});

test('账号切换、登录过期、缺少 CSRF 均不发送任何 POST', async t => {
  const { calls, cookies } = mockApi(t, [
    ok({ ...account, mid: 99 }), ok(account), ok(account), ok({ isLogin: false }), { code: -101 },
  ]);
  await assert.rejects(unfollow(owner, '8'), { code: 'ACCOUNT_CHANGED' });
  cookies.DedeUserID = '98';
  await assert.rejects(setGroups(owner, 8, [10]), { code: 'ACCOUNT_CHANGED' });
  cookies.DedeUserID = owner;
  delete cookies.bili_jct;
  await assert.rejects(createGroup(owner, '游戏'), { code: -111 });
  await assert.rejects(unfollow(owner, '8'), { code: -101 });
  await assert.rejects(unfollow(owner, '8'), { code: -101 });
  assert.ok(calls.every(c => c.method === 'GET'));
});

test('限流、验证、网络断开和格式异常均停止，不自动重试也不泄漏服务器原文', async t => {
  const { calls } = mockApi(t, [
    ok(account), { code: -352, message: 'raw-response' },
    ok(account), new Response('raw-response', { status: 429 }),
    ok(account), new TypeError('raw-response'),
    ok(account), '<html>raw-response',
    ok(account), { code: 22106, message: 'raw-response' },
  ]);
  for (const code of [-352, 429, 'NETWORK', 'INVALID_RESPONSE', 22106]) {
    await assert.rejects(createGroup(owner, '日常'), error => {
      assert.equal(error.code, code);
      assert.doesNotMatch(error.message, /raw-response|test-csrf/);
      return true;
    });
  }
  assert.equal(calls.filter(c => c.method === 'POST').length, 5);
});
