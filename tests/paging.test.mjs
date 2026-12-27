import test from 'node:test';
import assert from 'node:assert/strict';
import { createPageCache, pageSource } from '../extension/paging.js';

const view = { scope: 'all', sort: 'recent', query: '' };
const profile = n => ({id: String(n), groups: n % 2 ? ['41'] : []});
function fixture(total) {
  const cache = createPageCache(total);
  const calls = [];
  const rows = Array.from({length:total}, (_,i) => profile(i+1));
  const source = pageSource(total, [], view);
  const controller = new AbortController();
  function read({page, size, tagId}) {
    calls.push([page,size,tagId]);
    const list = tagId === '-20' ? rows : rows.filter(p=>p.groups.includes(tagId));
    return list.slice((page-1)*size,page*size);
  }
  const load = (page, size=20, from=source, get=read) => cache.load(from,page,size,get,controller.signal);
  return {cache, load, rows, calls, source, read, controller};
}

test('空列表不请求额外页面，整页尾部不出现空页', async () => {
  const empty = fixture(0);
  assert.deepEqual(await empty.load(1),[]);
  assert.equal(empty.cache.complete,true);
  assert.deepEqual(empty.calls,[]);
  const {load,cache,rows,calls} = fixture(40);
  assert.deepEqual(await load(2),rows.slice(20));
  assert.equal(cache.complete,false);
  await load(1);
  assert.equal(cache.complete,true);
  assert.deepEqual(cache.items,rows);
  await load(1,30);
  assert.equal(calls.length,2);
});

test('稀疏页、末页和更换页大小都按真实偏移复用', async () => {
  const {load,cache,rows,calls} = fixture(1429);
  await load(1);
  assert.deepEqual(await load(72),rows.slice(1420));
  assert.equal(cache.items.length, 29);
  await load(1);
  await load(2);
  await load(1,30);
  assert.deepEqual(calls,[[1,20,'-20'],[72,20,'-20'],[2,20,'-20']]);
  assert.equal(cache.items.length,49);
  assert.equal(cache.complete,false);
});

test('最近和最早顺序分页都不漏人、不重复，允许不同页大小交叉读取', async () => {
  for (const n of [1,19,20,21,29,30,31,40,41,60,73,1429]) {
    const {load,cache,rows,source} = fixture(n);
    for (const size of [20,30]) {
      for (const reverse of [true,false]) {
        const result = [];
        for (let page=1; page<=Math.ceil(n/size); page++) result.push(...await load(page,size,{...source,reverse}));
        assert.deepEqual(result, reverse ? [...rows].reverse() : rows);
        assert.deepEqual(cache.items,rows);
        assert.equal(cache.complete,true);
      }
    }
  }
});

test('跨页加载失败不提交半页，切换账号或取消不污染缓存', async () => {
  const {load,cache,source,read,controller} = fixture(45);
  await load(1);
  await assert.rejects(load(1,20,{...source,reverse:true}, opts => {
    if (opts.page===3) throw new Error('network');
    return read(opts);
  }), /network/);
  assert.equal(cache.items.length,20);
  await assert.rejects(load(2,20,source,opts=>{
    controller.abort();
    return read(opts);
  }), {name:'AbortError'});
  assert.equal(cache.items.length,20);
});

test('重复页或异常短页不挤占真正的下一页', async () => {
  const {load,cache,source,rows} = fixture(45);
  await load(1);
  await assert.rejects(load(2,20,source,()=>rows.slice(0,20)), /重新同步/);
  await assert.rejects(load(2,20,source,()=>rows.slice(20,36)), /重新同步/);
  assert.equal(cache.items.length,20);
  assert.deepEqual(await load(2),rows.slice(20,40));
});

test('分组单独分页，成员资料去重，变更后失效的页重新读', async () => {
  const {cache,load,rows,calls} = fixture(83);
  const groups = [{id:'41',count:42},{id:'-10',count:5}];
  const group = pageSource(83,groups,{...view,scope:'group:41'});
  await load(1);
  const filtered = await load(1,20,group);
  assert.equal(filtered.length,20);
  assert.equal(filtered[0],cache.items[0]);
  assert.equal(cache.items.length,30);
  cache.invalidateGroup('41');
  await load(1,20,group);
  cache.remove('1');
  rows.shift();
  assert.equal(cache.total,82);
  assert.equal((await load(1,20,{...view,tagId:'-20',total:82}))[0].id,'2');
  assert.equal(calls.length,4);
  assert.equal(pageSource(83,groups,{...view,scope:'special'}).total,5);
  for (const change of [{query:'照片'},{sort:'name'},{scope:'mutual'},{scope:'group:9'}]) {
    assert.equal(pageSource(83,groups,{...view,...change}),null);
  }
});
