const byName = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
const isCustom = id => /^[1-9]\d*$/.test(id);
const noteOf = (item, notes) => Object.hasOwn(notes, item.id) ? String(notes[item.id] ?? "") : "";
const normalize = value => String(value ?? "").normalize("NFKC").toLowerCase();
const spaceUrl = item => "https://space.bilibili.com/" + encodeURIComponent(item.id);

function customIds(item) {
  return [...new Set((item.groups ?? []).map(String).filter(isCustom))];
}

function groupIndex(groups) {
  return new Map(groups.map(group => [String(group.id), group.name]));
}

function labels(ids, index) {
  return ids.map(id => index.get(id) || `分组 ${id}`);
}

export function groupNames(item, groups = []) {
  return labels(customIds(item), groupIndex(groups));
}

// Filtering and sidebar counts must agree, including when one UP belongs to many groups.
function scopesFor(item, ids, note) {
  const scopes = ["all"];
  scopes.push(item.mutual ? "mutual" : "following");
  if (item.special) scopes.push("special");
  if (note.trim()) scopes.push("noted");
  if (!ids.length) scopes.push("ungrouped");
  for (const id of ids) scopes.push(`group:${id}`);
  return scopes;
}

export function countsFor(items, notes = {}) {
  const counts = { all: 0, mutual: 0, following: 0, special: 0, ungrouped: 0, noted: 0 };
  for (const item of items) {
    for (const scope of scopesFor(item, customIds(item), noteOf(item, notes))) {
      counts[scope] = (counts[scope] ?? 0) + 1;
    }
  }
  return counts;
}

function timestamp(item) {
  const seconds = Number(item.mtime);
  return seconds > 0 && seconds <= 8640000000000 ? seconds : 0;
}

export function filterItems(items, {
  scope = "all", query = "", sort = "recent", notes = {}, groups = [],
} = {}) {
  const words = normalize(query).split(/\s+/u).filter(Boolean);
  const index = groupIndex(groups);
  const results = items.filter(item => {
    const ids = customIds(item);
    const note = noteOf(item, notes);
    if (!scopesFor(item, ids, note).includes(scope)) return false;
    if (!words.length) return true;
    const text = normalize([item.name, item.id, item.sign, note, ...labels(ids, index)].join("\n"));
    return words.every(word => text.includes(word));
  });
  if (sort === "name") return results.sort((a, b) => byName.compare(a.name, b.name));
  return results.sort((a, b) => {
    const left = timestamp(a), right = timestamp(b);
    if (!left || !right) return Number(!left) - Number(!right);
    return sort === "oldest" ? left - right : right - left;
  });
}

export const cleanupDefaults = Object.freeze({ special: true, mutual: true, noted: true, grouped: false });

// Compare calendar dates inclusively and clamp May 31 minus three months
// to the last day of February. Midnight on the next day is excluded.
function cutoff(months, today) {
  const limit = new Date(today.getFullYear(), today.getMonth() - months + 1, 0);
  limit.setDate(Math.min(today.getDate(), limit.getDate()) + 1);
  return limit.getTime() / 1000;
}

export function byLastPost(items, posts, months, today = new Date()) {
  if (!months) return items;
  const limit = cutoff(months, today);
  return items.filter(item => {
    const published = posts.get(item.id);
    return Number.isSafeInteger(published) && published > 0 && published < limit;
  });
}

export function cleanupCandidates(items, { skip = cleanupDefaults, notes = {}, months = 0, today = new Date() } = {}) {
  const limit = cutoff(months, today);
  return items.filter(item => {
    if (skip.special && item.special || skip.mutual && item.mutual) return false;
    if (skip.noted && noteOf(item, notes).trim() || skip.grouped && customIds(item).length) return false;
    const time = timestamp(item);
    return !months || (time > 0 && time < limit);
  });
}

function localTime(item) {
  const seconds = timestamp(item);
  if (!seconds) return "";
  const date = new Date(seconds * 1000);
  const pad = value => String(value).padStart(2, "0");
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-")
    + " " + [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(":");
}

function csvField(value) {
  let text = String(value ?? "");
  // Quoting alone does not prevent spreadsheets from evaluating a formula.
  if (/^(?:[\t\r\n]|[\s\p{Cc}\p{Cf}]*[=+@-])/u.test(text.normalize("NFKC"))) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function exportCsv(items, groups = [], notes = {}) {
  const index = groupIndex(groups);
  const rows = [["UID", "昵称", "个人空间", "分组", "互相关注", "特别关注", "关注时间", "签名", "认证", "备注"]];
  for (const item of items) {
    const id = String(item.id);
    // Preserve leading zeros and IDs exceeding Excel's 15 significant digits.
    const uid = /^(?:0\d+|\d{16,})$/.test(id) ? "'" + id : id;
    rows.push([
      uid, item.name, spaceUrl(item), labels(customIds(item), index).join("、"),
      item.mutual ? "是" : "否", item.special ? "是" : "否", localTime(item), item.sign,
      item.verified, noteOf(item, notes),
    ]);
  }
  return "\uFEFF" + rows.map(row => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}

export function exportJson(items, groups = [], notes = {}) {
  const index = groupIndex(groups);
  const used = new Set();
  const entries = items.map(item => {
    const ids = customIds(item);
    for (const id of ids) used.add(id);
    return {
      id: String(item.id), name: item.name, url: spaceUrl(item), face: item.face,
      sign: item.sign, verified: item.verified, mtime: timestamp(item),
      mutual: Boolean(item.mutual), special: Boolean(item.special),
      groups: (item.groups ?? []).map(String), groupNames: labels(ids, index),
      note: noteOf(item, notes),
    };
  });
  return JSON.stringify({
    version: 1,
    groups: [...used].map(id => ({ id, name: index.get(id) || `分组 ${id}` })),
    items: entries,
  }, null, 2);
}
