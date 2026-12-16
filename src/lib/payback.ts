import { GYM_LEVELS, SEAT_UPKEEP } from '../data/game';

/** Upgrade fees from one gym level to another, plus the extra weekly upkeep over `weeks`. */
export function gymUpgradeCost(from: number, to: number, weeks: number) {
  const steps = GYM_LEVELS.filter((g) => g.level > from && g.level <= to);
  const upgrade = steps.reduce((s, g) => s + g.upgradeCost, 0);
  const weeklyNow = GYM_LEVELS[from]?.weekly ?? 0;
  const weeklyAfter = GYM_LEVELS[to]?.weekly ?? weeklyNow;
  const extraWeekly = weeklyAfter - weeklyNow;
  return { upgrade, extraWeekly, upkeep: extraWeekly * weeks, total: upgrade + extraWeekly * weeks };
}

export interface SeatsInput {
  extra: { normal: number; deluxe: number; luxury: number; members: number };
  weeks: number;
  homeMatches: number;
  extraSoldPerMatch: number; // how many of the new seats you expect to sell per home match
  ticketPrice: number; // average price of those tickets
  fee: number; // one-off stadium upgrade fee for the new seats
}

export function seatsPayback(s: SeatsInput) {
  const weeklyUpkeep = s.extra.normal * SEAT_UPKEEP.normal + s.extra.deluxe * SEAT_UPKEEP.deluxe
    + s.extra.luxury * SEAT_UPKEEP.luxury + s.extra.members * SEAT_UPKEEP.members;
  const seats = s.extra.normal + s.extra.deluxe + s.extra.luxury + s.extra.members;
  // You can't sell more new seats than you add.
  const soldPerMatch = Math.min(s.extraSoldPerMatch, seats);
  const upkeep = weeklyUpkeep * s.weeks;
  const cost = s.fee + upkeep;
  const income = soldPerMatch * s.ticketPrice * s.homeMatches;
  const breakEvenPerMatch = seats > 0 && s.homeMatches > 0 && s.ticketPrice > 0 ? cost / (s.homeMatches * s.ticketPrice) : null;
  return { seats, soldPerMatch, capped: soldPerMatch < s.extraSoldPerMatch, weeklyUpkeep, upkeep, cost, income, net: income - cost, breakEvenPerMatch };
}

export function academyCost(weeklyNow: number, weeklyAfter: number, upgrade: number, weeks: number) {
  const extraWeekly = weeklyAfter - weeklyNow;
  return { extraWeekly, total: upgrade + extraWeekly * weeks };
}
