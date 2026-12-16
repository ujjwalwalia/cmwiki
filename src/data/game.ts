// Game reference numbers, taken from the in-game manual (game v0.48.0, season 17).
// Check these against the manual when a new season starts.

export const GAME_VERSION = '0.48.0';
export const CHECKED_ON = 'December 2026 (season 17)';

export const DIVISIONS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

/** League prize money in $K, index [division][finish position 1-8]. */
export const OD_PRIZES: number[][] = [
  [800, 640, 560, 520, 500, 440, 380, 350],
  [600, 480, 420, 390, 375, 330, 285, 265],
  [450, 360, 315, 295, 280, 250, 215, 200],
  [350, 280, 245, 230, 220, 195, 165, 155],
  [275, 220, 195, 180, 170, 150, 130, 120],
  [200, 160, 140, 130, 125, 110, 95, 90],
  [150, 120, 105, 100, 95, 85, 70, 65],
];

export const T20_PRIZES: number[][] = [
  [640, 512, 448, 416, 400, 352, 304, 280],
  [480, 384, 336, 312, 300, 264, 228, 212],
  [360, 288, 252, 236, 224, 200, 172, 160],
  [280, 224, 196, 184, 176, 156, 132, 124],
  [220, 176, 156, 144, 136, 120, 104, 96],
  [160, 128, 112, 104, 100, 88, 76, 72],
  [120, 96, 84, 80, 76, 68, 56, 52],
];

/** Base weekly sponsorship in $K by division (before fans/finish/morale adjustment). */
export const SPONSORSHIP = {
  t20: [160, 140, 120, 100, 80, 60, 40],
  od: [200, 175, 150, 125, 100, 75, 50],
};

export const CUP_ROUNDS: { round: string; prize: number }[] = [
  { round: 'Round 1', prize: 0 },
  { round: 'Round 2', prize: 15 },
  { round: 'Round 3', prize: 30 },
  { round: 'Round 4', prize: 60 },
  { round: 'Round 5', prize: 100 },
  { round: 'Round of 32', prize: 150 },
  { round: 'Round of 16', prize: 225 },
  { round: 'Quarter final', prize: 300 },
  { round: 'Semi final', prize: 375 },
  { round: 'Runner-up', prize: 500 },
  { round: 'Winner', prize: 750 },
];

/** Weekly stadium upkeep per seat, in $. */
export const SEAT_UPKEEP = { normal: 1, deluxe: 2, luxury: 3, members: 4 };

export const GROUNDSMAN_WEEKLY = 250;
export const ACADEMY_COST = 10_000;

export const GYM_LEVELS = [
  { level: 0, name: 'Locked', upgradeCost: 0, weekly: 0, slots: 0, unlocks: '—' },
  { level: 1, name: 'Level 1', upgradeCost: 20_000, weekly: 2_000, slots: 3, unlocks: 'Treadmill (stamina)' },
  { level: 2, name: 'Level 2', upgradeCost: 30_000, weekly: 4_000, slots: 3, unlocks: 'Weights (strength)' },
  { level: 3, name: 'Level 3', upgradeCost: 50_000, weekly: 6_000, slots: 5, unlocks: '+2 training slots' },
];

export type BowlingStyle = 'pace' | 'seam' | 'finger' | 'wrist' | 'none';

/** Bowling type codes seen in squad lists, grouped by how conditions treat them. */
export const BOWLING_TYPES: Record<string, { label: string; style: BowlingStyle }> = {
  RF: { label: 'Right-arm fast', style: 'pace' },
  LF: { label: 'Left-arm fast', style: 'pace' },
  RFM: { label: 'Right-arm fast-medium', style: 'pace' },
  LFM: { label: 'Left-arm fast-medium', style: 'pace' },
  RMF: { label: 'Right-arm medium-fast', style: 'seam' },
  LMF: { label: 'Left-arm medium-fast', style: 'seam' },
  RM: { label: 'Right-arm medium', style: 'seam' },
  LM: { label: 'Left-arm medium', style: 'seam' },
  RFS: { label: 'Right-arm finger spin', style: 'finger' },
  LFS: { label: 'Left-arm finger spin', style: 'finger' },
  RWS: { label: 'Right-arm wrist spin', style: 'wrist' },
  LWS: { label: 'Left-arm wrist spin', style: 'wrist' },
};

export function bowlingStyle(code: string): BowlingStyle {
  return BOWLING_TYPES[code.toUpperCase()]?.style ?? 'none';
}

export const isSeam = (s: BowlingStyle) => s === 'pace' || s === 'seam';
export const isSpin = (s: BowlingStyle) => s === 'finger' || s === 'wrist';

export type Pitch = 'standard' | 'green' | 'dusty' | 'flat';
export type Weather = 'sunny' | 'overcast' | 'hot';

/**
 * Helper-site estimates of how much each condition favours seam vs spin bowling
 * and batting. These are NOT game formulas (the game doesn't publish them); they
 * only rank players. 1.0 = neutral.
 */
export const CONDITION_WEIGHTS: Record<Pitch | Weather, { seam: number; spin: number; bat: number }> = {
  standard: { seam: 1.0, spin: 1.0, bat: 1.0 },
  green: { seam: 1.12, spin: 0.94, bat: 1.0 },
  dusty: { seam: 0.94, spin: 1.12, bat: 1.0 },
  flat: { seam: 0.9, spin: 0.9, bat: 1.12 },
  sunny: { seam: 1.0, spin: 1.0, bat: 1.06 },
  overcast: { seam: 1.12, spin: 1.0, bat: 0.94 },
  hot: { seam: 0.94, spin: 1.12, bat: 1.0 },
};

export function conditionWeights(pitch: Pitch, weather: Weather) {
  const p = CONDITION_WEIGHTS[pitch];
  const w = CONDITION_WEIGHTS[weather];
  return { seam: p.seam * w.seam, spin: p.spin * w.spin, bat: p.bat * w.bat };
}
