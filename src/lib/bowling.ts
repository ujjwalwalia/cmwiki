// Over-by-over bowling plans for limited-overs games, modelled on the four
// strategies the game describes. The game's own over sequence on the match orders
// page is the final word (and can be edited over by over); this is for planning.

export type Strategy = 'rotation' | 'standard' | 'sets' | 'short';
export type Phase = 'powerplay' | 'middle' | 'death';

export const STRATEGIES: { id: Strategy; label: string; describe: string }[] = [
  { id: 'standard', label: 'Standard', describe: 'Top-priority bowlers open and close the innings; the rest bowl the middle overs.' },
  { id: 'rotation', label: 'Rotation', describe: 'Every bowler bowls one over in turn, round and round.' },
  { id: 'sets', label: 'Sets', describe: 'Each bowler bowls half their quota in one spell, then the next pair takes over.' },
  { id: 'short', label: 'Short spells', describe: 'Bursts of 2–3 overs, with bowlers coming back for more later.' },
];

export interface FormatInfo { id: string; label: string; overs: number; powerplayEnd: number; deathStart: number }

export const FORMATS: FormatInfo[] = [
  { id: 't20', label: 'T20 (20 overs)', overs: 20, powerplayEnd: 6, deathStart: 16 },
  { id: 'yod', label: 'Youth OD (40 overs)', overs: 40, powerplayEnd: 8, deathStart: 33 },
  { id: 'od', label: 'One-day (50 overs)', overs: 50, powerplayEnd: 10, deathStart: 41 },
];

export function phaseOf(over: number, f: FormatInfo): Phase {
  if (over <= f.powerplayEnd) return 'powerplay';
  if (over >= f.deathStart) return 'death';
  return 'middle';
}

/** Five bowlers always share the overs equally in limited-overs games. */
export const quotaFor = (overs: number) => overs / 5;

/** Returns bowler indexes (0 = priority 1) for each over, 1-based overs at array index 0..n-1. */
export function buildPlan(strategy: Strategy, overs: number): number[] {
  const quota = quotaFor(overs);
  switch (strategy) {
    case 'rotation':
      return Array.from({ length: overs }, (_, i) => i % 5);
    case 'standard': {
      // B1 and B2 share the opening block and the closing block; B3-B5 rotate in the middle.
      const block = quota; // each of B1/B2 bowls half their quota at each end of the innings
      const opening = Array.from({ length: block }, (_, i) => i % 2);
      const closing = Array.from({ length: block }, (_, i) => i % 2);
      const middle = Array.from({ length: overs - 2 * block }, (_, i) => 2 + (i % 3));
      return [...opening, ...middle, ...closing];
    }
    case 'sets':
      return fromSpells(overs, Math.ceil(quota / 2));
    case 'short':
      return fromSpells(overs, overs >= 40 ? 3 : 2);
  }
}

/**
 * Two-ended model: bowlers take spells of `spell` overs, alternating ends, in
 * priority order B1..B5 and round again until everyone's quota is used.
 */
function fromSpells(overs: number, spell: number): number[] {
  const quota = quotaFor(overs);
  const left = [quota, quota, quota, quota, quota];
  const queue: number[] = [];
  for (let round = 0; round < Math.ceil(quota / spell) + 1; round++) queue.push(0, 1, 2, 3, 4);

  const ends: { bowler: number; remaining: number }[] = [{ bowler: -1, remaining: 0 }, { bowler: -1, remaining: 0 }];
  const plan: number[] = [];
  for (let over = 0; over < overs; over++) {
    const end = ends[over % 2];
    const other = ends[(over + 1) % 2];
    const prev = plan[over - 1] ?? -1;
    // Look-ahead: a bowler who needs every other remaining over must come on now,
    // otherwise he'd be left needing back-to-back overs at the end.
    const oversLeft = overs - over;
    const urgent = left.findIndex((n, b) => b !== prev && n > 0 && n >= Math.ceil(oversLeft / 2));
    if (urgent >= 0 && end.bowler !== urgent) {
      const qi = queue.indexOf(urgent);
      if (qi >= 0) queue.splice(qi, 1);
      end.bowler = urgent;
      end.remaining = Math.min(spell, left[urgent]);
    } else if (end.remaining === 0 || left[end.bowler] === 0) {
      // next bowler in the queue who still has overs and isn't bowling at the other end
      const idx = queue.findIndex((b) => left[b] > 0 && b !== other.bowler);
      const b = idx >= 0 ? queue.splice(idx, 1)[0] : left.findIndex((n, i) => n > 0 && i !== other.bowler);
      if (b < 0) throw new Error(`No bowler free for over ${over + 1} (${overs} overs, spells of ${spell})`);
      end.bowler = b;
      end.remaining = Math.min(spell, left[b]);
    }
    plan.push(end.bowler);
    left[end.bowler]--;
    end.remaining--;
  }
  return plan;
}

/** Checks the rules every plan must keep: equal quotas and no bowler twice in a row. */
export function validatePlan(plan: number[], overs: number): string[] {
  const problems: string[] = [];
  const quota = quotaFor(overs);
  if (plan.length !== overs) problems.push(`plan has ${plan.length} overs, expected ${overs}`);
  for (let b = 0; b < 5; b++) {
    const n = plan.filter((x) => x === b).length;
    if (n !== quota) problems.push(`B${b + 1} bowls ${n} overs, expected ${quota}`);
  }
  for (let i = 1; i < plan.length; i++) if (plan[i] === plan[i - 1]) problems.push(`B${plan[i] + 1} bowls overs ${i} and ${i + 1} in a row`);
  return problems;
}

/** Overs per bowler in each phase. */
export function phaseCounts(plan: number[], f: FormatInfo): Record<Phase, number>[] {
  const counts = Array.from({ length: 5 }, () => ({ powerplay: 0, middle: 0, death: 0 }));
  plan.forEach((b, i) => { counts[b][phaseOf(i + 1, f)]++; });
  return counts;
}
