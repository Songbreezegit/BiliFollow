import test from 'node:test';
import assert from 'node:assert/strict';
import { planGroups, runQueue } from '../extension/operations.js';

const people = [
  { id: '1', groups: ['2'], special: true },
  { id: '2', groups: ['5'], special: false },
  { id: '3', groups: ['5', '2'], special: false },
];

test('only changed memberships are written, implicit groups and special follows survive', () => {
  const jobs = planGroups(people, new Map([['5', true]]));
  assert.deepEqual(jobs, [{ person: people[0], previous: ['2', '-10'], next: ['2', '-10', '5'] }]);
  assert.deepEqual(people[0].groups, ['2']);
  assert.deepEqual(planGroups(people, new Map()), []);
});

test('removal changes only explicitly cleared memberships', () => {
  const jobs = planGroups(people, new Map([['2', false], ['-10', false]]));
  assert.deepEqual(jobs.map(job => job.next), [[], ['5']]);
  assert.deepEqual(jobs.map(job => job.person.id), ['1', '3']);
});

test('a failed operation stops the queue without retry or marking the failure complete', async () => {
  const calls = [];
  const failure = new Error('network');
  const result = await runQueue(people, async person => {
    calls.push(person.id);
    if (person.id === '2') throw failure;
  }, { stop: () => false, onStep: () => {}, delay: 0 });
  assert.deepEqual(calls, ['1', '2']);
  assert.deepEqual(result, { count: 1, error: failure });
});

test('manual stop during processing finishes only the current request', async () => {
  let stopped = false;
  const calls = [];
  const result = await runQueue(people, async person => {
    stopped = true;
    await Promise.resolve();
    calls.push(person.id);
  }, { stop: () => stopped, onStep: () => {}, delay: 0 });
  assert.deepEqual(calls, ['1']);
  assert.equal(result.count, 1);
  assert.equal(result.error, undefined);
});
