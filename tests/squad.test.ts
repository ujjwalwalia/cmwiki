import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSquad, pickXI, role, isAllRounder, batScore, trainingSuggestion, normalizePlayer, squadToTSV, SAMPLE_SQUAD, type Player } from '../src/lib/squad';
import { computeFinance } from '../src/lib/finance';

const LINE_FORMAT = `Name\nType\nNed Carver\n26.5\n27100\n14200\nRH\nRM\n25\n80\n5\n35\n36\n55\n12\n100\nOwen Pike\n23.7\n20400\n12800\nRH\nLMF\n12\n77\n6\n9\n45\n53\n24\n100\n`;

test('parses one-value-per-line squad text', () => {
  const s = parseSquad(LINE_FORMAT);
  assert.equal(s.length, 2);
  assert.deepEqual([s[0].name, s[0].age, s[0].bowlType, s[0].bat, s[0].bowl, s[0].exp, s[0].fit], ['Ned Carver', 26.5, 'RM', 25, 80, 35, 100]);
});

test('parses tab-separated rows without header', () => {
  const s = parseSquad('Ned Carver\t26.5\t27,100\t14,200\tRH\tRM\t25\t80\t5\t35\t36\t55\t12\t100');
  assert.equal(s.length, 1);
  assert.equal(s[0].wage, 27100);
});

test('parses header TSV with duplicate Bat/Bowl columns', () => {
  const s = parseSquad(SAMPLE_SQUAD);
  assert.equal(s.length, 15);
  const p = s.find((x) => x.name === 'Pieter Vos')!;
  assert.deepEqual([p.hand, p.bowlType, p.bat, p.bowl, p.wk, p.exp], ['RH', 'RM', 62, 12, 71, 81]);
});

test('picks a valid XI and shifts with conditions', () => {
  const s = parseSquad(SAMPLE_SQUAD);
  const dusty = pickXI(s, { pitch: 'dusty', weather: 'hot', format: 't20', minFitness: 0 })!;
  const green = pickXI(s, { pitch: 'green', weather: 'overcast', format: 't20', minFitness: 0 })!;
  for (const xi of [dusty, green]) {
    assert.equal(new Set([xi.keeper, ...xi.bowlers, ...xi.batters]).size, 11);
    assert.equal(xi.battingOrder.length, 11);
  }
  assert.equal(dusty.keeper.name, 'Pieter Vos');
  const spin = (xi: typeof dusty) => xi.bowlers.filter((p) => /S$/.test(p.bowlType)).length;
  assert.ok(spin(dusty) >= spin(green), `dusty spinners ${spin(dusty)} vs green ${spin(green)}`);
  assert.equal(pickXI(s, { pitch: 'standard', weather: 'sunny', format: 't20', minFitness: 101 }), null);
});

test('picks one all-rounder plus four bowlers, or five bowlers if none', () => {
  const s = parseSquad(SAMPLE_SQUAD);
  const c = { pitch: 'standard', weather: 'sunny', format: 't20', minFitness: 0 } as const;
  const xi = pickXI(s, c)!;
  assert.ok(xi.allRounder, 'expected an all-rounder');
  assert.ok(xi.bowlers.includes(xi.allRounder!));
  assert.equal(xi.bowlers.length, 5);
  const noAR = s.map((p) => (p.bat >= 40 && p.bowl >= 40 ? { ...p, bowl: 39 } : p));
  const xi2 = pickXI(noAR, c)!;
  assert.equal(xi2.allRounder, null);
  assert.equal(xi2.bowlers.length, 5);
  assert.equal(new Set([xi2.keeper, ...xi2.bowlers, ...xi2.batters]).size, 11);
});

const mk = (name: string, o: Partial<Player>): Player => ({ name, age: 26, wage: 1000, rating: 10000, hand: 'RH', bowlType: 'RM', bat: 20, bowl: 20, wk: 0, exp: 20, fld: 40, stam: 50, str: 20, fit: 100, ...o });

test('keeper must have real keeping skill', () => {
  const squad = [
    mk('Real Keeper', { wk: 45, bat: 10 }),
    mk('Big Hitter', { wk: 0, bat: 80 }),
    ...Array.from({ length: 10 }, (_, i) => mk(`P${i}`, { bat: 30 + i, bowl: 50 + i })),
  ];
  const xi = pickXI(squad, { pitch: 'standard', weather: 'sunny', format: 't20', minFitness: 0 })!;
  assert.equal(xi.keeper.name, 'Real Keeper');
});

test('dusty + overcast counts as balanced, matching the guide', () => {
  const xi = pickXI(parseSquad(SAMPLE_SQUAD), { pitch: 'dusty', weather: 'overcast', format: 't20', minFitness: 0 })!;
  assert.ok(xi.notes.some((n) => n.startsWith('Conditions are balanced')), xi.notes.join(' | '));
});

test('no spinner-priority tip when a spinner is already priority 1 or 2', () => {
  const xi = pickXI(parseSquad(SAMPLE_SQUAD), { pitch: 'dusty', weather: 'hot', format: 't20', minFitness: 0 })!;
  const spinnerTop2 = xi.bowlers.slice(0, 2).some((p) => /S$/.test(p.bowlType));
  assert.ok(spinnerTop2);
  assert.ok(!xi.notes.some((n) => n.includes('Consider giving')));
});

test('weak players are not labelled all-rounders', () => {
  assert.equal(role(mk('Weak', { bat: 12, bowl: 18 })), 'Bowler');
  assert.equal(role(mk('Real AR', { bat: 55, bowl: 50 })), 'All-rounder');
});

test('labels agree with the XI rules', () => {
  const s = parseSquad(SAMPLE_SQUAD);
  for (const p of s) {
    if (role(p) === 'All-rounder') assert.ok(isAllRounder(p), p.name);
  }
  assert.equal(role(mk('Part-timer', { bat: 35, bowl: 45 })), 'Bowler');
  assert.equal(role(mk('Gloveman', { wk: 35, bat: 60, bowl: 5 })), 'Keeper');
});

test('keeper fallback is explained and prefers a non-bowler', () => {
  const squad = [
    mk('Strike Bowler', { wk: 8, bowl: 85 }),
    mk('Batter WK8', { wk: 8, bat: 70, bowl: 5 }),
    ...Array.from({ length: 10 }, (_, i) => mk(`P${i}`, { bat: 30 + i, bowl: 50 + i, wk: 2 })),
  ];
  const xi = pickXI(squad, { pitch: 'standard', weather: 'sunny', format: 't20', minFitness: 0 })!;
  assert.equal(xi.keeper.name, 'Batter WK8');
  assert.ok(xi.bowlers.some((p) => p.name === 'Strike Bowler'));
  assert.ok(xi.notes.some((n) => n.startsWith('No player has keeping')));
});

test('CSV handles escaped quotes', () => {
  const csv = 'Name,Age,Wage,Rtg,Bat,Bowl,WK,Exp,Fld,Stam,Str,Fit\n"Joe ""Rocket"" Smith, Jr",25,1000,9000,50,40,5,10,40,50,30,100';
  const s = parseSquad(csv);
  assert.equal(s.length, 1);
  assert.equal(s[0].name, 'Joe "Rocket" Smith, Jr');
  assert.equal(s[0].bat, 50);
});

test('saved squads are validated and round-trip through TSV', () => {
  assert.equal(normalizePlayer(null), null);
  assert.equal(normalizePlayer({ age: 20 }), null);
  const p = normalizePlayer({ name: 'Old Save', bat: '55', rating: 'oops' })!;
  assert.equal(p.bat, 55);
  assert.equal(p.rating, 0);
  const s = parseSquad(SAMPLE_SQUAD);
  assert.deepEqual(parseSquad(squadToTSV(s)), s);
});

test('actual sponsorship replaces the estimate', () => {
  const r = computeFinance({ t20Div: 6, odDiv: 6, sponsorPct: 100, sponsorActual: 488769, otherIncome: 0, wages: 0,
    seats: { normal: 0, deluxe: 0, luxury: 0, members: 0 }, academy: 0, staff: 0, gymLevel: 0, otherCosts: 0,
    weeks: 1, t20Finish: 1, odFinish: 1, cupRound: -1, balance: 0 });
  assert.equal(r.weeklyIncome, 488769);
  assert.equal(r.income.length, 1);
});

test('finance projection', () => {
  const r = computeFinance({ t20Div: 6, odDiv: 6, sponsorPct: 100, sponsorActual: 0, otherIncome: 0, wages: 50000,
    seats: { normal: 1000, deluxe: 0, luxury: 0, members: 0 }, academy: 10000, staff: 250, gymLevel: 1, otherCosts: 0,
    weeks: 10, t20Finish: 1, odFinish: 8, cupRound: -1, balance: 0 });
  assert.equal(r.weeklyIncome, 90000);
  assert.equal(r.weeklyCosts, 50000 + 1000 + 250 + 10000 + 2000);
  assert.equal(r.seasonNet, (90000 - 63250) * 10 + 120000 + 65000);
});

test('squad page copy: flags, role icons and call-up crests are not taken as names', () => {
  // As copied from the game's squad page: each cell on its own line, icons as their text.
  const copied = [
    'Name', 'Type', 'Nat', 'Age', 'Wage', 'Rtg', 'Bat', 'Bowl', 'Bat', 'Bowl', 'WK', 'Exp', 'Fld', 'Stam', 'Str', 'Fit',
    'Ned Carver', 'Called up to the Afghanistan squad', 'Bowler', 'Afghanistan', '27.6', '28233', '14750', 'RH', 'RM', '25', '80', '5', '35', '36', '55', '12', '100',
    'Owen Pike', 'AllRounder', 'India', '31.5', '18090', '18872', 'RH', 'RF', '56', '62', '4', '75', '40', '71', '40', '100',
    'Milo Grant', 'Batsman', 'Netherlands', '29.0', '24383', '13609', 'LH', 'RMF', '75', '10', '1', '41', '68', '63', '18', '100',
  ].join('\n');
  const squad = parseSquad(copied);
  assert.deepEqual(squad.map((p) => p.name), ['Ned Carver', 'Owen Pike', 'Milo Grant']);
  assert.equal(squad[0].bowl, 80);
  assert.equal(squad[2].hand, 'LH');
});

test('experience tips a close call between two similar players', () => {
  const [base] = parseSquad(SAMPLE_SQUAD);
  const c = { pitch: 'standard' as const, weather: 'sunny' as const, format: 'od' as const, minFitness: 0 };
  const raw = { ...base, bat: 72, exp: 10 };
  const seasoned = { ...base, bat: 70, exp: 60 };
  assert.ok(batScore(seasoned, c) > batScore(raw, c));
  // but experience doesn't outweigh a big gap in the main skill
  assert.ok(batScore({ ...seasoned, bat: 50 }, c) < batScore(raw, c));
});

test('training: a lopsided player with both skills 35+ trains the weaker one', () => {
  const [base] = parseSquad(SAMPLE_SQUAD);
  const p = (bat: number, bowl: number, age = 26) => trainingSuggestion({ ...base, bat, bowl, wk: 2, age });
  assert.equal(p(40, 78).focus, 'Batting all-rounder');   // batting 38 behind
  assert.equal(p(80, 45).focus, 'Bowling all-rounder');   // bowling 35 behind
  assert.equal(p(40, 78, 33).focus, 'Batting all-rounder'); // veterans too
  assert.notEqual(p(50, 70).focus, 'Batting all-rounder'); // gap of 20: not lopsided enough
  assert.equal(p(35, 78).focus, 'Batting all-rounder');   // batting exactly 35 counts
  assert.equal(p(34, 78).focus, 'Bowling');               // batting under 35: stay a specialist
});

test('training: a strong, even all-rounder leans on the better skill', () => {
  const [base] = parseSquad(SAMPLE_SQUAD);
  const p = (bat: number, bowl: number) => trainingSuggestion({ ...base, bat, bowl, wk: 2, age: 26 }).focus;
  assert.equal(p(65, 58), 'Batting all-rounder');
  assert.equal(p(58, 65), 'Bowling all-rounder');
  assert.equal(p(60, 60), 'All-rounder');
  assert.equal(p(50, 55), 'All-rounder'); // batting not above 50: the usual all-rounder rule
  assert.equal(p(70, 58), 'All-rounder'); // gap of 12: not close enough
});
