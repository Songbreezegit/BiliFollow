// Page coordinates are scoped to a single account snapshot. A tag's positions
// are independent from the main list, but both refer to the same profiles.
export function pageSource(total, groups, { scope, sort, query }) {
  if (query.trim() || sort === 'name') return null;
  const reverse = sort === 'oldest';
  if (scope === 'all' || (scope === 'ungrouped' && !groups.some(g => Number(g.id) > 0))) {
    return { tagId: '-20', total, reverse };
  }
  const tagId = scope === 'special' ? '-10' : scope.startsWith('group:') ? scope.slice(6) : null;
  const group = groups.find(g => g.id === tagId);
  if (group?.count == null) return null;
  return { tagId, total: group.count, reverse };
}

export function createPageCache(total) {
  const profiles = new Map();
  const indexes = new Map();
  const changed = () => new Error('关注列表有变化，请重新同步。');

  async function load(source, page, size, read, signal) {
    const { tagId, reverse } = source;
    const offset = (page - 1) * size;
    const count = Math.min(size, source.total - offset);
    if (!Number.isSafeInteger(offset) || offset < 0 || count < 0 || ![20, 30, 50].includes(size)) throw changed();
    signal.throwIfAborted();
    if (!count) return [];
    const start = reverse ? source.total - offset - count : offset;
    const end = start + count;
    const index = indexes.get(tagId) || { ids: new Map(), positions: new Map() };
    const pending = new Map();
    const positions = new Map();
    // Oldest-first can straddle two server pages when the final page is short.
    // Skip ranges already read, even if the user changed the page size.
    for (let pos = start; pos < end; pos++) {
      if (index.ids.has(pos) || pending.has(pos)) continue;
      const pn = Math.floor(pos / size) + 1;
      const base = (pn - 1) * size;
      const rows = await read({ tagId, page: pn, size, signal });
      signal.throwIfAborted();
      if (rows.length !== Math.min(size, source.total - base)) throw changed();
      for (const [n, row] of rows.entries()) {
        const at = base + n;
        const prior = index.positions.get(row.id) ?? positions.get(row.id);
        if ((prior != null && prior !== at) || (index.ids.has(at) && index.ids.get(at) !== row.id)) throw changed();
        if (tagId === '-10' && !row.special) throw changed();
        if (Number(tagId) > 0 && !row.groups.includes(tagId)) throw changed();
        pending.set(at, row);
        positions.set(row.id, at);
      }
    }
    // Commit only when every required response passed validation.
    for (const [pos, row] of pending) {
      const existing = profiles.get(row.id);
      if (existing) Object.assign(existing, row);
      else profiles.set(row.id, row);
      index.ids.set(pos, row.id);
      index.positions.set(row.id, pos);
    }
    indexes.set(tagId, index);
    const rows = Array.from({ length: count }, (_, n) => profiles.get(index.ids.get(start + n)));
    return reverse ? rows.reverse() : rows;
  }

  return {
    load,
    get total() { return total; },
    invalidateGroup(id) { indexes.delete(id); },
    remove(id) {
      if (!profiles.delete(id)) return;
      total--;
      // Removing a follow shifts offsets of every later page.
      indexes.delete('-20');
    },
    get complete() { return total === 0 || indexes.get('-20')?.ids.size === total; },
    get items() {
      if (!this.complete) return [...profiles.values()];
      const index = indexes.get('-20');
      return Array.from({ length: total }, (_, n) => profiles.get(index.ids.get(n)));
    },
  };
}
