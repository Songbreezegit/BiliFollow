// A partially selected group is left unchanged on each member until explicitly edited.
export const memberships = person => [...person.groups, ...(person.special ? ['-10'] : [])];

export function planGroups(people, changes) {
  const result = [];
  for (const person of people) {
    const previous = memberships(person);
    const next = new Set(previous);
    for (const [id, active] of changes) {
      if (active) next.add(id);
      else next.delete(id);
    }
    if (next.size !== previous.length || previous.some(id => !next.has(id))) {
      result.push({ person, previous, next: [...next] });
    }
  }
  return result;
}

// A stop request only affects future jobs. Never abort or repeat an in-flight write.
export async function runQueue(jobs, write, { onStep, stop, delay = 1500 }) {
  let count = 0;
  let error;
  for (const job of jobs) {
    if (stop()) break;
    if (count && delay) await new Promise(resolve => setTimeout(resolve, delay));
    if (stop()) break;
    try {
      onStep(job, count);
      await write(job);
      count++;
    } catch (failure) {
      error = failure;
      break;
    }
  }
  return { count, error };
}
