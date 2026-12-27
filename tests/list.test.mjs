import test from "node:test";
import assert from "node:assert/strict";
import { countsFor, exportCsv, exportJson, filterItems, groupNames, cleanupCandidates, cleanupDefaults, byLastPost } from "../extension/list.js";

const groups = [
  { id: "-10", name: "特别关注" }, { id: "0", name: "默认分组" },
  { id: "7", name: "摄影" }, { id: "8", name: "旅行" },
];
const longId = "1234567890123456789";
const notes = { [longId]: "周末 Vlog", "112": "   ", "999": "其他人的备注" };
const items = Object.freeze([
  { id: "112", name: "UP10", mtime: 0, groups: ["0", "-10"], mutual: true, special: true },
  { id: longId, name: "Up2", mtime: 1700000000, groups: ["7", "0", "8", "7"], sign: "山中的街景", mutual: true },
  { id: "113", name: "UP3", mtime: 1700000100, groups: [7], special: true },
  { id: "114", name: "UP1", mtime: null },
]);
const queryIds = options => filterItems(items, { groups, notes, ...options }).map(item => item.id);

test("cleanup keeps the current order and skips special, mutual and noted accounts independently", () => {
  const data = [...items, {id:"200",groups:["0"]}, {id:"201",groups:[7]}, {id:"202"}];
  const ids = overrides => cleanupCandidates(data, {notes: {...notes, "202":"备注"},
    skip: {...cleanupDefaults,...overrides}}).map(person=>person.id);
  assert.deepEqual(ids({}), ["114","200","201"]);
  assert.deepEqual(ids({grouped:true}), ["114","200"]);
  assert.deepEqual(ids({noted:false}), ["114","200","201","202"]);
  assert.deepEqual(ids({special:false}), ["113","114","200","201"]);
  assert.deepEqual(ids({mutual:false}), ["114","200","201"]);
  assert.deepEqual(ids({special:false,mutual:false,noted:false}), data.map(p=>p.id));
  assert.deepEqual(cleanupCandidates(items, {notes}), [items[3]]);
});

test("last public submission is independent of follow date and excludes unknown, empty and invalid dates", () => {
  const today = new Date(2026, 11, 27, 9);
  const time = (y, m, d) => new Date(y, m - 1, d, 23, 59, 59).getTime() / 1000;
  const posts = new Map([["A",time(2026,6,27)],["B",time(2026,6,28)],["C",time(2025,12,27)],["D",null],
    ["E",undefined],["F",0],["G",NaN],["H",time(2025,12,28)]]);
  const people = Array.from("ABCDEFGHI", id=>({id, mtime:id==="A"?time(2026,12,26):time(2018,1,1)}));
  const ids = (n, data = people) => byLastPost(data,posts,n,today).map(p=>p.id).join("");
  assert.equal(ids(0), "ABCDEFGHI");
  assert.equal(ids(6), "ACH");
  assert.equal(ids(12), "C");
  assert.equal(ids(24), "");
  assert.equal(ids(6, cleanupCandidates(people, {months:12,today})), "CH");
  const leap = new Map([["A",time(2024,2,29)],["B",time(2024,3,1)]]);
  assert.deepEqual(byLastPost(people,leap,6,new Date(2024,7,31)),[people[0]]);
});

test("minimum follow duration uses calendar days, including leap day, and excludes unknown dates", () => {
  const feb = new Date(2024,1,29,23,59,59).getTime()/1000;
  const data = [feb-86400,feb,feb+1,0,null,'bad'].map(mtime=>({mtime}));
  for (const [months, today] of [[3,new Date(2024,4,31)], [12,new Date(2025,1,28)]]) {
    assert.deepEqual(cleanupCandidates(data, {months,today}), data.slice(0,months===3?2:1));
  }
  assert.deepEqual(cleanupCandidates(data), data);
});

test("counts match filtered rows for every scope with duplicate, default and special group IDs", () => {
  const counts = countsFor(items, notes);
  assert.deepEqual(counts, {
    all: 4, mutual: 2, following: 2, special: 2, ungrouped: 2, noted: 1, "group:7": 2, "group:8": 1,
  });
  for (const [scope, count] of Object.entries(counts)) assert.equal(queryIds({ scope }).length, count);
  assert.deepEqual(queryIds({ scope: "noted" }), [longId]);
  assert.deepEqual(queryIds({ scope: "ungrouped" }), ["112", "114"]);
  assert.deepEqual(queryIds({ scope: "group:0" }), []);
  assert.deepEqual(queryIds({ scope: "group:999" }), []);
  assert.deepEqual(queryIds({ scope: "following" }), ["113", "114"]);
  assert.deepEqual(countsFor([]), { all: 0, mutual: 0, following: 0, special: 0, ungrouped: 0, noted: 0 });
});

test("group names preserve the original order, ignore system groups and keep unknown IDs visible", () => {
  assert.deepEqual(groupNames(items[0], groups), []);
  assert.deepEqual(groupNames(items[1], groups), ["摄影", "旅行"]);
  assert.deepEqual(groupNames({ groups: [9, 8, "9", -2] }, groups), ["分组 9", "旅行"]);
});

test("all words must match within the scope, across UID, name, sign, note and custom groups", () => {
  const query = "  ＵＰ２  6789\n 街景　vLOG 摄影 ";
  assert.deepEqual(queryIds({ query, scope: "mutual" }), [longId]);
  assert.deepEqual(queryIds({ query, scope: "special" }), []);
  assert.deepEqual(queryIds({ query: "旅行 风景" }), []);
  assert.deepEqual(queryIds({ query: "摄影", scope: "special" }), ["113"]);
  assert.deepEqual(queryIds({ query: ".*" }), []);
  assert.deepEqual(queryIds({ query: " \n " }), queryIds({}));
});

test("sort is stable without mutating the input, with missing times last in both directions", () => {
  assert.deepEqual(queryIds({}), ["113", longId, "112", "114"]);
  assert.deepEqual(queryIds({ sort: "oldest" }), [longId, "113", "112", "114"]);
  assert.deepEqual(queryIds({ sort: "name" }), ["114", longId, "113", "112"]);
  assert.notEqual(filterItems(items), items);
});

test("CSV includes a BOM, escaped quotes, CRLF, exact UIDs, links, names, time and notes", () => {
  const row = { ...items[1], name: '中文,"昵称"', sign: "第一行\n第二行" };
  const csv = exportCsv([row], groups, notes);
  assert.ok(csv.startsWith('\uFEFF"UID","昵称"'));
  assert.ok(csv.split('\r\n')[0].endsWith('"关注时间","签名","认证","备注"'));
  assert.ok(csv.endsWith('\r\n'));
  assert.ok(csv.includes(`"'${longId}","中文,""昵称""","https://space.bilibili.com/${longId}","摄影、旅行"`));
  assert.match(csv, /"2023-11-\d{2} \d{2}:\d{2}:\d{2}","第一行\n第二行","","周末 Vlog"/);
  assert.ok(!csv.includes(notes["999"]));
  assert.ok(exportCsv([{ id: "00123" }]).includes(`"'00123"`));
});

test("CSV neutralizes formulas across user-controlled fields, including whitespace and full-width forms", () => {
  for (const unsafe of ["=1+1", "+1", "-1", "@SUM()", "  =1", "\t1", "\n+1", "＝1", "\u200B@A"]) {
    const item = { id: "11", name: unsafe, sign: unsafe, verified: unsafe, groups: ["3"] };
    const csv = exportCsv([item], [{ id: "3", name: unsafe }], { 11: unsafe });
    assert.equal(csv.split(`"'${unsafe}"`).length - 1, 5);
  }
});

test("JSON preserves raw values and excludes unrelated notes, groups and private extra fields", () => {
  const row = { ...items[1], groups: ["7"], sign: "=1+1", extraField: "hidden" };
  const json = JSON.parse(exportJson([row], groups, notes));
  assert.equal(json.version, 1);
  assert.deepEqual(json.groups, [{ id: "7", name: "摄影" }]);
  assert.equal(json.items.length, 1);
  assert.deepEqual(json.items[0], {
    id: longId, name: row.name, url: `https://space.bilibili.com/${longId}`, sign: row.sign,
    groups: ["7"], groupNames: ["摄影"], mutual: true, special: false, mtime: row.mtime, note: notes[longId],
  });
  assert.deepEqual(JSON.parse(exportJson([], groups, notes)), { version: 1, groups: [], items: [] });
});
