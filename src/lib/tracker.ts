import { normalizePlayer, type Player } from './squad';

export const TRACKED_SKILLS = ['bat', 'bowl', 'wk', 'fld', 'exp', 'stam', 'str'] as const;
export type TrackedSkill = (typeof TRACKED_SKILLS)[number];

export interface Snapshot { id: string; date: string; day?: string; players: Player[] }

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Most a player can age between two snapshots and still be the same player. */
export const MAX_AGE_GAP = 1;

/** A Date for display: a plain YYYY-MM-DD is taken as that local day, not UTC midnight. */
export const toLocalDate = (iso: string) => {
  if (DATE_ONLY.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(iso);
};

/** The user's local calendar day (YYYY-MM-DD) for an ISO timestamp. */
export const localDay = (iso: string) => {
  if (DATE_ONLY.test(iso)) return iso;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Pairs each player in `later` with the same player in `earlier`. Names usually
 * settle it; when several players share a name they're paired by age, since a
 * player's age only creeps up between snapshots (table order can change).
 */
export function pairPlayers(earlier: Player[], later: Player[]): { pairs: Map<Player, Player | null>; gone: Player[] } {
  const byName = (list: Player[]) => {
    const m = new Map<string, Player[]>();
    for (const p of list) m.set(p.name, [...(m.get(p.name) ?? []), p]);
    return m;
  };
  const before = byName(earlier);
  const pairs = new Map<Player, Player | null>(later.map((p) => [p, null]));
  const gone: Player[] = [];
  for (const [name, nowList] of byName(later)) {
    const oldList = [...(before.get(name) ?? [])];
    before.delete(name);
    // every plausible old/new combination, closest age first; a player can't get
    // younger or age more than a season's worth between snapshots
    const options = nowList.flatMap((n) => oldList.map((o) => ({ n, o, cost: Math.abs(n.age - o.age) })))
      .filter(({ n, o }) => !(n.age > 0 && o.age > 0) || (n.age >= o.age - 0.05 && n.age - o.age <= MAX_AGE_GAP))
      .sort((x, y) => x.cost - y.cost);
    const used = new Set<Player>();
    for (const { n, o } of options) {
      if (pairs.get(n) || used.has(o)) continue;
      pairs.set(n, o);
      used.add(o);
    }
    gone.push(...oldList.filter((o) => !used.has(o)));
  }
  for (const list of before.values()) gone.push(...list);
  return { pairs, gone };
}

/** Names that appear more than once in a snapshot. */
export function duplicateNames(s: Snapshot): string[] {
  const counts = new Map<string, number>();
  for (const p of s.players) counts.set(p.name, (counts.get(p.name) ?? 0) + 1);
  return [...counts].filter(([, n]) => n > 1).map(([name]) => name);
}

export const MAX_SNAPSHOTS = 30;

export interface PlayerChange {
  name: string;
  now: Player;
  diff: Record<TrackedSkill, number> | null; // null = player not in the earlier snapshot
  total: number;
}

/** Skill changes for every player in `later`, compared with `earlier` (matched by name). */
export function compareSnapshots(earlier: Snapshot, later: Snapshot): PlayerChange[] {
  const { pairs } = pairPlayers(earlier.players, later.players);
  return later.players.map((p) => {
    const old = pairs.get(p);
    if (!old) return { name: p.name, now: p, diff: null, total: 0 };
    const diff = Object.fromEntries(TRACKED_SKILLS.map((k) => [k, p[k] - old[k]])) as Record<TrackedSkill, number>;
    const total = TRACKED_SKILLS.reduce((s, k) => s + diff[k], 0);
    return { name: p.name, now: p, diff, total };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/** Players in `earlier` who are gone from `later` (sold, released). */
export function departed(earlier: Snapshot, later: Snapshot): string[] {
  const { gone } = pairPlayers(earlier.players, later.players);
  return earlier.players.filter((p) => gone.includes(p)).map((p) => p.name);
}

/** Reads stored snapshots, dropping anything unusable. Oldest first. */
export function loadSnapshots(raw: unknown): Snapshot[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((s) => {
    if (!s || typeof s !== 'object' || typeof s.date !== 'string' || !Array.isArray(s.players)) return [];
    if (Number.isNaN(toLocalDate(s.date).getTime())) return [];
    const players = s.players.map(normalizePlayer).filter((p: Player | null): p is Player => p !== null);
    const day = typeof s.day === 'string' ? s.day : undefined;
    return players.length ? [{ id: String(s.id ?? s.date), date: s.date, ...(day ? { day } : {}), players }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Adds a snapshot, replacing one taken the same local day, and keeps the newest
 * MAX_SNAPSHOTS. `day` defaults to the browser's local day for `date`.
 */
export function addSnapshot(list: Snapshot[], players: Player[], date: string, day = localDay(date)): Snapshot[] {
  const kept = list.filter((s) => (s.day ?? localDay(s.date)) !== day);
  return [...kept, { id: date, date, day, players }].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_SNAPSHOTS);
}
