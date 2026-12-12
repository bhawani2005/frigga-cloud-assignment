import test from 'node:test';
import assert from 'node:assert/strict';

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/unit-tests';
process.env.JWT_SECRET ||= 'unit-test-secret';

const { splitEqually, settlePlan } = await import('../src/services/money.service.js');
const { computeTimeScore, dutyScore } = await import('../src/services/score.service.js');
const { normalizeDuties } = await import('../src/controllers/room.controller.js');

test('splitEqually distributes remainder paise and preserves the exact total', () => {
  const splits = splitEqually(100, ['a', 'b', 'c']);

  assert.deepEqual(splits, [
    { userId: 'a', share: 34 },
    { userId: 'b', share: 33 },
    { userId: 'c', share: 33 },
  ]);
  assert.equal(splits.reduce((sum, split) => sum + split.share, 0), 100);
});

test('settlePlan produces the minimum transfers when one member is owed by two members', () => {
  const plan = settlePlan([
    { userId: 'a', name: 'A', net: -500 },
    { userId: 'b', name: 'B', net: -500 },
    { userId: 'c', name: 'C', net: 1000 },
  ]);

  assert.equal(plan.length, 2);
  assert.deepEqual(
    plan.map(({ from, to, amount }) => ({ from: from.id, to: to.id, amount })),
    [
      { from: 'a', to: 'c', amount: 5 },
      { from: 'b', to: 'c', amount: 5 },
    ]
  );
  assert.equal(plan.reduce((sum, transfer) => sum + transfer.amount, 0), 10);
});

test('computeTimeScore gives full points on time and deducts for lateness', () => {
  const duty = { type: 'cook', slot: 'lunch', date: '2026-01-15' };
  const room = { duties: [{ key: 'cook', deadlines: { lunch: '15:00' } }] };

  assert.equal(computeTimeScore(duty, new Date('2026-01-15T09:30:00.000Z'), room), 100);
  assert.equal(computeTimeScore(duty, new Date('2026-01-15T09:40:00.000Z'), room), 80);
});

test('dutyScore averages time score and star rating scaled to 100', () => {
  assert.equal(dutyScore({ timeScore: 80, ratings: [{ stars: 4 }, { stars: 5 }] }), 85);
});

test('normalizeDuties preserves cleaned labels and generates unique slug keys', () => {
  const duties = normalizeDuties([{ label: '  Mop   Floor ' }, { label: 'Mop Floor' }]);

  assert.deepEqual(duties.map(({ key, label }) => ({ key, label })), [
    { key: 'mop_floor', label: 'Mop Floor' },
    { key: 'mop_floor_2', label: 'Mop Floor' },
  ]);
});

test('normalizeDuties rejects an empty list', () => {
  assert.throws(() => normalizeDuties([]), { status: 400 });
});

test('normalizeDuties rejects the reserved rest key', () => {
  assert.throws(() => normalizeDuties([{ key: 'rest', label: 'Rest day' }]), {
    status: 400,
    message: 'The rest duty key is reserved',
  });
});
