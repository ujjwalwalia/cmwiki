import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gymUpgradeCost, seatsPayback, academyCost } from '../src/lib/payback';
import { compareSnapshots, departed, addSnapshot, loadSnapshots, duplicateNames, localDay, MAX_SNAPSHOTS } from '../src/lib/tracker';
import { buildPlan } from '../src/lib/bowling';
import { parseSquad, SAMPLE_SQUAD } from '../src/lib/squad';

test('gym: fees and extra upkeep add up', () => {
  const g = gymUpgradeCost(0, 2, 10);
  assert.equal(g.upgrade, 50000);
  assert.equal(g.extraWeekly, 4000);
  assert.equal(g.total, 90000);
  assert.equal(gymUpgradeCost(1, 3, 5).upgrade, 80000);
});

test('seats: upkeep, income and break-even', () => {
  const s = seatsPayback({ extra: { normal: 1000, deluxe: 0, luxury: 0, members: 0 }, weeks: 12, homeMatches: 6, extraSoldPerMatch: 500, ticketPrice: 10, fee: 0 });
  assert.equal(s.upkeep, 12000);
  assert.equal(s.income, 30000);
  assert.equal(s.breakEvenPerMatch, 200);
  // the upgrade fee counts, and sales can't exceed the seats added
  const f = seatsPayback({ extra: { normal: 100, deluxe: 0, luxury: 0, members: 0 }, weeks: 10, homeMatches: 5, extraSoldPerMatch: 600, ticketPrice: 10, fee: 20000 });
  assert.equal(f.soldPerMatch, 100);
  assert.ok(f.capped);
  assert.equal(f.cost, 21000);
  assert.equal(f.net, 5000 - 21000);
  assert.equal(f.breakEvenPerMatch, 420);
  const none = seatsPayback({ extra: { normal: 0, deluxe: 0, luxury: 0, members: 0 }, weeks: 10, homeMatches: 5, extraSoldPerMatch: 0, ticketPrice: 10, fee: 0 });
  assert.equal(none.breakEvenPerMatch, null);
  assert.equal(academyCost(20000, 26000, 0, 10).total, 60000);
});

test('tracker: compares by name and lists departures', () => {
  const squad = parseSquad(SAMPLE_SQUAD);
  const a = { id: 'a', date: '2026-12-01T00:00:00Z', players: squad };
  const later = squad.slice(1).map((p) => (p.name === 'Luke Harrow' ? { ...p, bowl: p.bowl + 2, bat: p.bat + 1 } : p));
  const b = { id: 'b', date: '2026-12-08T00:00:00Z', players: [...later, { ...squad[0], name: 'New Kid' }] };
  const ch = compareSnapshots(a, b);
  assert.equal(ch[0].name, 'Luke Harrow');
  assert.equal(ch[0].total, 3);
  assert.equal(ch.find((c) => c.name === 'New Kid')!.diff, null);
  assert.deepEqual(departed(a, b), ['Arjun Mehta']);
});

test('tracker: same-day snapshot replaces, list is capped, bad data dropped', () => {
  const squad = parseSquad(SAMPLE_SQUAD);
  // the same local day replaces; a new local day is kept even if the UTC date matches
  let list = addSnapshot([], squad, '2026-12-06T04:30:00Z', '2026-12-06');
  list = addSnapshot(list, squad.slice(0, 3), '2026-12-06T18:00:00Z', '2026-12-06');
  assert.equal(list.length, 1);
  assert.equal(list[0].players.length, 3);
  list = addSnapshot(list, squad, '2026-12-06T20:30:00Z', '2026-12-07');
  assert.equal(list.length, 2);
  list = [list[1]];
  for (let d = 2; d < 40; d++) list = addSnapshot(list, squad, `2027-01-${String(d % 28 + 1).padStart(2, '0')}T00:00:00Z`.replace('2027-01', d < 29 ? '2027-01' : '2027-02'));
  assert.ok(list.length <= MAX_SNAPSHOTS);
  assert.deepEqual(loadSnapshots([{ date: 'x' }, null, { date: '2026-12-01', players: [{ age: 3 }] }]), []);
});

test('tracker: same-name players are told apart by age, whatever the table order', () => {
  const [p1, p2] = parseSquad(SAMPLE_SQUAD);
  const young = { ...p1, name: 'R Singh', age: 19.1, bat: 30 };
  const old = { ...p2, name: 'R Singh', age: 31.2, bat: 70 };
  const a = { id: 'a', date: '2026-12-01T00:00:00Z', players: [young, old] };
  // re-sorted, and the young one improved
  const b = { id: 'b', date: '2026-12-08T00:00:00Z', players: [{ ...old, age: 31.3 }, { ...young, age: 19.2, bat: 33 }] };
  const ch = compareSnapshots(a, b);
  assert.deepEqual(ch.map((c) => [c.now.age, c.total]), [[19.2, 3], [31.3, 0]]);
  // one of them leaves
  assert.deepEqual(departed(a, { ...b, players: [b.players[1]] }), ['R Singh']);
  assert.deepEqual(compareSnapshots(a, { ...b, players: [b.players[1]] })[0].total, 3);
});

test('tracker: a date-only string is its own local day; unreadable dates are dropped', () => {
  assert.equal(localDay('2026-12-06'), '2026-12-06');
  const players = parseSquad(SAMPLE_SQUAD);
  assert.deepEqual(loadSnapshots([{ date: 'last week', players }, { date: '2026-12-06', players }]).map((s) => s.date), ['2026-12-06']);
});

test('tracker: a newcomer is not paired with a departed namesake', () => {
  const [p1] = parseSquad(SAMPLE_SQUAD);
  const veteran = { ...p1, name: 'J Patel', age: 31.2 };
  const kid = { ...p1, name: 'J Patel', age: 17.1, bat: 10 };
  const a = { id: 'a', date: '2026-12-01T00:00:00Z', players: [veteran] };
  const b = { id: 'b', date: '2026-12-08T00:00:00Z', players: [kid] };
  assert.equal(compareSnapshots(a, b)[0].diff, null);
  assert.deepEqual(departed(a, b), ['J Patel']);
});

test('tracker: players with the same name are matched in table order', () => {
  const squad = parseSquad(SAMPLE_SQUAD).slice(0, 2).map((p) => ({ ...p, name: 'R Singh' }));
  const a = { id: 'a', date: '2026-12-01T00:00:00Z', players: squad };
  const b = { id: 'b', date: '2026-12-08T00:00:00Z', players: [squad[0], { ...squad[1], bat: squad[1].bat + 2 }] };
  const ch = compareSnapshots(a, b);
  assert.equal(ch.length, 2);
  assert.deepEqual(ch.map((c) => c.total).sort(), [0, 2]);
  assert.deepEqual(departed(a, b), []);
  assert.deepEqual(duplicateNames(a), ['R Singh']);
});

test('bowling: every plan uses only bowlers 1-5', () => {
  for (const overs of [20, 40, 50]) for (const s of ['rotation', 'standard', 'sets', 'short'] as const) {
    assert.ok(buildPlan(s, overs).every((b) => b >= 0 && b <= 4), `${s} ${overs}`);
  }
});
