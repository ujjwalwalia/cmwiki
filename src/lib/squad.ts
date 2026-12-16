import {
  BOWLING_TYPES, bowlingStyle, conditionWeights, isSeam, isSpin,
  type BowlingStyle, type Pitch, type Weather,
} from '../data/game';

export interface Player {
  name: string;
  age: number;
  wage: number;
  rating: number;
  hand: string; // RH / LH
  bowlType: string; // e.g. RFM, LWS
  bat: number;
  bowl: number;
  wk: number;
  exp: number;
  fld: number;
  stam: number;
  str: number;
  fit: number;
}

export type Format = 't20' | 'od' | 'fc';
export type Role = 'Keeper' | 'Batter' | 'Bowler' | 'All-rounder' | 'Prospect';

const SKILL_KEYS = ['bat', 'bowl', 'wk', 'exp', 'fld', 'stam', 'str', 'fit'] as const;

const isNum = (s: string) => /^-?\d[\d,]*(\.\d+)?$/.test(s.trim().replace(/^\$/, ''));
const num = (s: string) => Number(s.trim().replace(/[$,]/g, ''));
const isHand = (s: string) => /^(RH|LH)$/i.test(s.trim());
const isBowlCode = (s: string) => /^[RL][A-Z]{1,3}$/i.test(s.trim());
/** Role icons on the squad page copy as words like "Bowler" or "AllRounder". */
const isRoleLabel = (s: string) => /^(bats(wo)?m[ae]n|batter|bowler|all[- ]?rounder|(wicket[- ]?)?keeper|wk)$/i.test(s.trim());
/** Players picked for their country carry a crest that copies as this sentence. */
const isCallUp = (s: string) => /^called up to the .+ squad$/i.test(s.trim());

/**
 * Finds the player's name in the cells before their age. The squad page copies as
 * Name, [national call-up crest], [role icon], [nationality flag], Age, ... with the
 * icons turned into their text, so the name isn't always the cell right before the age.
 */
function nameBefore(cells: string[], ageIndex: number, floor: number): string {
  let k = ageIndex - 1;
  if (k - 1 >= floor && isRoleLabel(cells[k - 1])) k -= 2; // role icon, then flag
  else if (isRoleLabel(cells[k])) k -= 1; // role icon without a flag
  if (k >= floor && isCallUp(cells[k])) k -= 1;
  return k >= floor ? cells[k] : '';
}

/**
 * Header aliases for CSV/TSV input with a header row. Squad lists show "Bat"/"Bowl"
 * twice (batting hand + bowling type, then the skills); hand and type columns are
 * recognised from their values instead, so these aliases map to skills.
 */
const HEADER_ALIASES: Record<string, keyof Player> = {
  name: 'name', player: 'name',
  age: 'age',
  wage: 'wage', salary: 'wage',
  rtg: 'rating', rating: 'rating',
  bat: 'bat', batting: 'bat',
  bowl: 'bowl', bowling: 'bowl',
  wk: 'wk', keeping: 'wk', wicketkeeping: 'wk', 'wicket keeping': 'wk',
  exp: 'exp', experience: 'exp',
  fld: 'fld', fielding: 'fld',
  stam: 'stam', stamina: 'stam',
  str: 'str', strength: 'str',
  fit: 'fit', fitness: 'fit',
  hand: 'hand', 'batting hand': 'hand', 'bat hand': 'hand',
  'bowling type': 'bowlType', 'bowl type': 'bowlType', 'bowling style': 'bowlType', style: 'bowlType',
};

function splitRow(line: string): string[] {
  if (line.includes('\t')) return line.split('\t');
  // simple CSV with optional quotes
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } // escaped quote ""
      else q = !q;
    } else if (ch === ',' && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function emptyPlayer(): Player {
  return { name: '', age: 0, wage: 0, rating: 0, hand: '', bowlType: '', bat: 0, bowl: 0, wk: 0, exp: 0, fld: 0, stam: 0, str: 0, fit: 100 };
}

/** CSV/TSV with a header row naming the columns. Returns null if no usable header. */
function parseWithHeader(lines: string[]): Player[] | null {
  const header = splitRow(lines[0]).map((h) => h.trim().toLowerCase());
  const rows = lines.slice(1).map(splitRow).filter((r) => r.length >= header.length - 1);
  if (header.length < 6 || rows.length === 0) return null;

  const map: (keyof Player | null)[] = header.map(() => null);
  const used = new Set<keyof Player>();
  header.forEach((h, i) => {
    const values = rows.map((r) => (r[i] ?? '').trim()).filter(Boolean);
    if (values.length && values.every(isHand)) { map[i] = 'hand'; return; }
    if (values.length && values.every((v) => isBowlCode(v) && !isHand(v))) { map[i] = 'bowlType'; return; }
    const key = HEADER_ALIASES[h];
    if (key && !used.has(key)) { map[i] = key; used.add(key); }
  });
  if (!map.includes('name') || !map.includes('bat') || !map.includes('bowl')) return null;

  return rows.map((r) => {
    const p = emptyPlayer();
    map.forEach((key, i) => {
      if (!key) return;
      const v = (r[i] ?? '').trim();
      if (key === 'name' || key === 'hand' || key === 'bowlType') (p[key] as string) = key === 'name' ? v : v.toUpperCase();
      else if (isNum(v)) (p[key] as number) = num(v);
    });
    return p;
  }).filter((p) => p.name);
}

/**
 * Scans a flat list of cells copied from the squad page:
 * name, age, wage, rating, hand, type, bat, bowl, wk, exp, fld, stam, str, fit.
 * Works for one-value-per-line text and for tab-separated table rows.
 */
function parseByScan(text: string): Player[] {
  const cells = text.split(/[\t\n\r]+/).map((s) => s.trim()).filter(Boolean);
  const players: Player[] = [];
  let floor = 0; // cells before this belong to the previous player
  for (let i = 4; i + 9 < cells.length; i++) {
    if (!isHand(cells[i])) continue;
    const before = cells.slice(i - 3, i);
    const skills = cells.slice(i + 2, i + 10);
    if (!before.every(isNum) || !skills.every(isNum)) continue;
    const name = nameBefore(cells, i - 3, floor);
    if (!name || isNum(name) || isRoleLabel(name) || isCallUp(name)) continue;
    const p = emptyPlayer();
    p.name = name;
    [p.age, p.wage, p.rating] = before.map(num);
    p.hand = cells[i].toUpperCase();
    p.bowlType = cells[i + 1].toUpperCase();
    SKILL_KEYS.forEach((k, j) => { p[k] = num(skills[j]); });
    players.push(p);
    i += 9;
    floor = i + 1;
  }
  return players;
}

export function parseSquad(text: string): Player[] {
  const lines = text.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim());
  if (lines.length === 0) return [];
  const viaHeader = lines.length > 1 && /[,\t]/.test(lines[0]) ? parseWithHeader(lines) : null;
  return viaHeader && viaHeader.length ? viaHeader : parseByScan(text);
}

/** Rebuilds a player from stored data, or returns null if it isn't usable. */
export function normalizePlayer(raw: unknown): Player | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  const p = emptyPlayer();
  p.name = r.name;
  p.hand = typeof r.hand === 'string' ? r.hand : '';
  p.bowlType = typeof r.bowlType === 'string' ? r.bowlType : '';
  for (const k of ['age', 'wage', 'rating', ...SKILL_KEYS] as const) {
    const v = Number(r[k]);
    if (Number.isFinite(v)) p[k] = v;
  }
  return p;
}

const TSV_HEADER = ['Name', 'Age', 'Wage', 'Rtg', 'Bat', 'Bowl', 'Bat', 'Bowl', 'WK', 'Exp', 'Fld', 'Stam', 'Str', 'Fit'];

/** Writes a squad back out in the same tab-separated shape the parser reads. */
export function squadToTSV(squad: Player[]): string {
  const rows = squad.map((p) => [p.name, p.age, p.wage, p.rating, p.hand, p.bowlType, ...SKILL_KEYS.map((k) => p[k])].join('\t'));
  return [TSV_HEADER.join('\t'), ...rows].join('\n');
}

// ---------- analysis ----------

export function role(p: Player): Role {
  const top = Math.max(p.bat, p.bowl, p.wk);
  if (top < 30 && p.age < 21) return 'Prospect';
  // Same thresholds as the XI pick, so labels and picks always agree.
  if (p.wk >= KEEPER_MIN && p.wk >= p.bowl) return 'Keeper';
  if (isAllRounder(p)) return 'All-rounder';
  return p.bowl > p.bat ? 'Bowler' : 'Batter';
}

/** Minimum batting and bowling for a player to count as an all-rounder in the XI pick. */
export const AR_MIN = 40;

export function isAllRounder(p: Player): boolean {
  return p.bat >= AR_MIN && p.bowl >= AR_MIN;
}

export function styleOf(p: Player): BowlingStyle {
  return bowlingStyle(p.bowlType);
}

export interface Conditions { pitch: Pitch; weather: Weather; format: Format; minFitness: number }

/**
 * How much experience adds to batting and bowling value, per point. Experience is one
 * of the most important skills (it decides who survives a tough spell or bowls a good
 * line under pressure), so a 20-point experience gap is worth 2.5 points of skill.
 */
export const EXP_WEIGHT = 0.125;

/** Helper-site estimate of batting value in these conditions (not a game formula). */
export function batScore(p: Player, c: Conditions): number {
  const w = conditionWeights(c.pitch, c.weather);
  const power = c.format === 'fc' ? 0 : p.str * (c.format === 't20' ? 0.12 : 0.06);
  return p.bat * w.bat + power + p.exp * EXP_WEIGHT;
}

/** Helper-site estimate of bowling value in these conditions (not a game formula). */
export function bowlScore(p: Player, c: Conditions): number {
  const w = conditionWeights(c.pitch, c.weather);
  const s = styleOf(p);
  const factor = isSeam(s) ? w.seam : isSpin(s) ? w.spin : 0.85;
  const strWeight = c.format === 'fc' ? 0 : s === 'pace' ? 0.1 : s === 'seam' ? 0.06 : 0.02;
  const stamina = c.format === 'fc' ? p.stam * 0.05 : 0;
  return p.bowl * factor + p.str * strWeight + stamina + p.exp * EXP_WEIGHT;
}

/** Minimum keeping skill for a player to be considered as the XI's keeper. */
export const KEEPER_MIN = 30;

/** Seam/spin weight gap below which conditions count as balanced. */
const BALANCE_MARGIN = 0.08;

export function keeperScore(p: Player): number {
  return p.wk * 0.6 + p.bat * 0.4;
}

export interface XI {
  keeper: Player;
  bowlers: Player[]; // bowling priority order, best first
  batters: Player[];
  allRounder: Player | null; // also in `bowlers`
  battingOrder: Player[];
  captain: Player;
  notes: string[];
}

export function pickXI(squad: Player[], c: Conditions): XI | null {
  const pool = squad.filter((p) => p.fit >= c.minFitness);
  if (pool.length < 11) return null;

  // Only real keepers are considered; if nobody reaches KEEPER_MIN, take the best gloveman.
  const keepers = pool.filter((p) => p.wk >= KEEPER_MIN);
  // Fallback prefers the weaker bowler on ties so the attack isn't stripped.
  const keeper = keepers.length
    ? [...keepers].sort((a, b) => keeperScore(b) - keeperScore(a))[0]
    : [...pool].sort((a, b) => b.wk - a.wk || a.bowl - b.bowl || b.bat - a.bat)[0];
  const rest = pool.filter((p) => p !== keeper);
  // One all-rounder (best combined value) plus the four best bowlers; if the squad
  // has no all-rounder, the five best bowlers instead.
  const allRounder = rest
    .filter(isAllRounder)
    .sort((a, b) => batScore(b, c) + bowlScore(b, c) - (batScore(a, c) + bowlScore(a, c)))[0] ?? null;
  const specialistBowlers = rest
    .filter((p) => p !== allRounder)
    .sort((a, b) => bowlScore(b, c) - bowlScore(a, c))
    .slice(0, allRounder ? 4 : 5);
  const bowlers = [...specialistBowlers, ...(allRounder ? [allRounder] : [])]
    .sort((a, b) => bowlScore(b, c) - bowlScore(a, c));
  const batters = rest.filter((p) => !bowlers.includes(p)).sort((a, b) => batScore(b, c) - batScore(a, c)).slice(0, 5);
  const xi = [keeper, ...bowlers, ...batters];
  const battingOrder = [...xi].sort((a, b) => batScore(b, c) - batScore(a, c));
  const captain = [...xi].sort((a, b) => b.exp - a.exp || b.rating - a.rating)[0];

  const notes: string[] = [];
  if (!keepers.length) notes.push(`No player has keeping ${KEEPER_MIN} or more, so ${keeper.name} keeps (keeping ${keeper.wk}). A proper keeper would strengthen this XI.`);
  if (allRounder) notes.push(`${allRounder.name} picked as the all-rounder (bat ${allRounder.bat}, bowl ${allRounder.bowl}), alongside four specialist bowlers.`);
  else notes.push(`No all-rounder in the squad (batting and bowling both ${AR_MIN} or more), so five specialist bowlers are picked.`);
  const w = conditionWeights(c.pitch, c.weather);
  const spinners = bowlers.filter((p) => isSpin(styleOf(p)));
  const seamers = bowlers.filter((p) => isSeam(styleOf(p)));
  if (w.spin > w.seam + BALANCE_MARGIN) {
    notes.push(`Conditions favour spin. ${spinners.length} spinner(s) picked.`);
    // Only suggest it when the best spinner isn't already one of the top two priorities.
    if (c.format !== 'fc' && spinners.length && bowlers.indexOf(spinners[0]) >= 2) {
      notes.push(`With the Standard strategy your priority-1 and 2 bowlers bowl the death overs. Consider giving ${spinners[0].name} a top priority rather than a seamer.`);
    }
  } else if (w.seam > w.spin + BALANCE_MARGIN) {
    notes.push(`Conditions favour seam. ${seamers.length} seamer(s) picked. Bowling first is worth considering if you win the toss.`);
  } else {
    notes.push('Conditions are balanced between seam and spin; the pick is mostly on skill.');
  }
  if (w.bat > 1.05) notes.push('A batting day: expect a high par score. Batting first and setting a big total is a reasonable toss choice.');
  if (w.bat < 0.96) notes.push('A tough day to bat: a steady top order matters more than hitters.');
  if (squad.length - pool.length > 0) notes.push(`${squad.length - pool.length} player(s) left out for fitness below ${c.minFitness}.`);
  const weakBowler = bowlers[bowlers.length - 1];
  if (c.format !== 'fc' && weakBowler && weakBowler.bowl < 40) notes.push(`Your fifth bowler (${weakBowler.name}, bowling ${weakBowler.bowl}) is weak and must bowl a full quota. A better fifth bowler would help most.`);

  return { keeper, bowlers, batters, allRounder, battingOrder, captain, notes };
}

/** Both skills at least this high, and further apart than LOPSIDED_GAP, means: train the weaker one. */
const LOPSIDED_MIN = 35;
const LOPSIDED_GAP = 25;
/** Both skills above this, and closer than BALANCED_GAP, means: semi all-rounder training led by the stronger one. */
const BALANCED_MIN = 50;
const BALANCED_GAP = 10;

export function trainingSuggestion(p: Player): { focus: string; why: string } {
  const r = role(p);
  const young = p.age < 23;
  const veteran = p.age >= 30;
  if (r === 'Keeper') return { focus: p.bat < 40 ? 'Batting keeper' : 'Keeping', why: p.bat < 40 ? 'Keeper who needs runs' : 'Keeper already bats well' };
  // Useful with bat and ball but lopsided: bring the weaker skill up.
  if (p.bat >= LOPSIDED_MIN && p.bowl >= LOPSIDED_MIN && Math.abs(p.bat - p.bowl) > LOPSIDED_GAP) {
    return p.bat < p.bowl
      ? { focus: 'Batting all-rounder', why: `Batting is ${p.bowl - p.bat} behind bowling: build it up` }
      : { focus: 'Bowling all-rounder', why: `Bowling is ${p.bat - p.bowl} behind batting: build it up` };
  }
  // Strong and even with bat and ball: lean the training towards the better skill.
  if (p.bat > BALANCED_MIN && p.bowl > BALANCED_MIN && Math.abs(p.bat - p.bowl) < BALANCED_GAP) {
    if (p.bat > p.bowl) return { focus: 'Batting all-rounder', why: 'Strong, even all-rounder: lean on the better skill (batting)' };
    if (p.bowl > p.bat) return { focus: 'Bowling all-rounder', why: 'Strong, even all-rounder: lean on the better skill (bowling)' };
    return { focus: 'All-rounder', why: 'Strong all-rounder with equal skills' };
  }
  if (veteran) {
    if (r === 'All-rounder') return { focus: 'All-rounder', why: 'Veteran: broad training keeps both skills useful' };
    return { focus: p.fld < 50 ? 'Fielding' : r === 'Bowler' ? 'Bowling' : 'Batting', why: p.fld < 50 ? 'Veteran: cheap gains in the field' : 'Veteran: maintain the main skill' };
  }
  if (r === 'Bowler') return { focus: young ? 'Bowling' : p.bat >= 35 ? 'Bowling all-rounder' : 'Bowling', why: young ? 'Young bowler: specialise' : 'Main skill first' };
  if (r === 'Batter') return { focus: young ? 'Batting' : p.bowl >= 35 ? 'Batting all-rounder' : 'Batting', why: young ? 'Young batter: specialise' : 'Main skill first' };
  if (r === 'Prospect') {
    return p.bowl > p.bat
      ? { focus: 'Bowling', why: 'Prospect leaning to bowling' }
      : { focus: 'Batting', why: 'Prospect leaning to batting' };
  }
  return { focus: 'All-rounder', why: 'Both skills already useful' };
}

export function bowlTypeLabel(code: string): string {
  return BOWLING_TYPES[code.toUpperCase()]?.label ?? (code || '—');
}

export const SAMPLE_SQUAD = `Name\tAge\tWage\tRtg\tBat\tBowl\tBat\tBowl\tWK\tExp\tFld\tStam\tStr\tFit
Arjun Mehta\t28.1\t24500\t15200\tRH\tRM\t31\t78\t4\t44\t40\t58\t20\t100
Tom Whitcombe\t26.4\t22100\t14100\tLH\tLMF\t18\t74\t6\t30\t47\t61\t35\t100
Ravi Iyer\t31.0\t21800\t15800\tRH\tRF\t22\t73\t5\t62\t38\t66\t48\t96
Danny Okafor\t24.2\t19400\t12900\tRH\tRWS\t14\t71\t3\t21\t44\t40\t15\t100
Samir Qureshi\t29.7\t18800\t15300\tRH\tRFS\t35\t68\t7\t55\t52\t59\t22\t100
Luke Harrow\t22.3\t11200\t11500\tLH\tLFS\t40\t59\t9\t14\t49\t42\t18\t100
Kabir Sethi\t27.9\t26900\t17600\tRH\tRM\t79\t24\t8\t58\t61\t60\t52\t100
Ollie Brandt\t25.5\t23200\t16100\tLH\tRFS\t74\t30\t5\t39\t55\t57\t44\t92
Nikhil Rao\t30.6\t22400\t17900\tRH\tRM\t71\t18\t10\t70\t48\t63\t39\t100
Jamie Calloway\t23.8\t17300\t13300\tRH\tRMF\t66\t41\t6\t25\t57\t50\t47\t100
Pieter Vos\t33.2\t19900\t18100\tRH\tRM\t62\t12\t71\t81\t44\t60\t31\t100
Sunil Pandey\t20.1\t5200\t8900\tRH\tLWS\t24\t52\t4\t3\t41\t30\t12\t100
Marcus Lee\t19.4\t3100\t7600\tLH\tRFM\t28\t44\t6\t1\t35\t28\t26\t100
Faisal Anwar\t21.6\t8800\t11000\tRH\tRMF\t57\t46\t22\t9\t50\t38\t40\t100
Henry Dalton\t34.8\t16200\t17200\tRH\tRFS\t58\t49\t12\t88\t39\t55\t27\t74`;
