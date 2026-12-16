import {
  OD_PRIZES, T20_PRIZES, SPONSORSHIP, CUP_ROUNDS, SEAT_UPKEEP, GYM_LEVELS,
} from '../data/game';

export interface FinanceInput {
  t20Div: number | null; // 0-based division index, null = not in the league
  odDiv: number | null;
  sponsorPct: number; // adjustment for fans/finish/morale, 100 = base
  sponsorActual: number; // weekly figure from the Finance page; > 0 replaces the estimate
  otherIncome: number; // weekly, e.g. gate receipts
  wages: number; // weekly
  seats: { normal: number; deluxe: number; luxury: number; members: number };
  academy: number; // weekly
  staff: number; // weekly
  gymLevel: number; // 0-3
  otherCosts: number; // weekly
  weeks: number;
  t20Finish: number; // 1-8
  odFinish: number;
  cupRound: number; // index into CUP_ROUNDS, -1 = not in cup
  balance: number;
}

export interface Line { label: string; amount: number }

export interface FinanceResult {
  income: Line[];
  costs: Line[];
  weeklyIncome: number;
  weeklyCosts: number;
  weeklyNet: number;
  prizes: Line[];
  seasonNet: number;
  endBalance: number;
  breakEvenWages: number;
}

const sum = (ls: Line[]) => ls.reduce((s, l) => s + l.amount, 0);

export function computeFinance(f: FinanceInput): FinanceResult {
  const pct = f.sponsorPct / 100;
  const income: Line[] = [];
  if (f.sponsorActual > 0) {
    income.push({ label: 'Sponsorship (your Finance page figure)', amount: f.sponsorActual });
  } else {
    // Estimate from the manual's table. The manual doesn't say whether both leagues pay,
    // so this assumes they do; the actual figure above is more reliable.
    if (f.t20Div !== null) income.push({ label: `T20 sponsorship estimate (Div ${f.t20Div + 1})`, amount: SPONSORSHIP.t20[f.t20Div] * 1000 * pct });
    if (f.odDiv !== null) income.push({ label: `OD sponsorship estimate (Div ${f.odDiv + 1})`, amount: SPONSORSHIP.od[f.odDiv] * 1000 * pct });
  }
  if (f.otherIncome) income.push({ label: 'Other income (gate etc.)', amount: f.otherIncome });

  const seatCost = f.seats.normal * SEAT_UPKEEP.normal + f.seats.deluxe * SEAT_UPKEEP.deluxe
    + f.seats.luxury * SEAT_UPKEEP.luxury + f.seats.members * SEAT_UPKEEP.members;
  const gym = GYM_LEVELS[f.gymLevel]?.weekly ?? 0;
  const costs: Line[] = [
    { label: 'Player wages', amount: f.wages },
    { label: 'Stadium upkeep', amount: seatCost },
    { label: 'Staff salaries', amount: f.staff },
    { label: 'Academy', amount: f.academy },
  ];
  if (gym) costs.push({ label: `Gym (level ${f.gymLevel})`, amount: gym });
  if (f.otherCosts) costs.push({ label: 'Other costs', amount: f.otherCosts });

  const prizes: Line[] = [];
  if (f.t20Div !== null) prizes.push({ label: `T20 League, finishing ${f.t20Finish}`, amount: T20_PRIZES[f.t20Div][f.t20Finish - 1] * 1000 });
  if (f.odDiv !== null) prizes.push({ label: `OD League, finishing ${f.odFinish}`, amount: OD_PRIZES[f.odDiv][f.odFinish - 1] * 1000 });
  if (f.cupRound >= 0) prizes.push({ label: `Cup: ${CUP_ROUNDS[f.cupRound].round}`, amount: CUP_ROUNDS[f.cupRound].prize * 1000 });

  const weeklyIncome = sum(income);
  const weeklyCosts = sum(costs);
  const weeklyNet = weeklyIncome - weeklyCosts;
  const seasonNet = weeklyNet * f.weeks + sum(prizes);
  const otherWeeklyCosts = weeklyCosts - f.wages;
  // wages at which the season (including prizes) exactly breaks even
  const breakEvenWages = f.weeks > 0 ? weeklyIncome - otherWeeklyCosts + sum(prizes) / f.weeks : 0;

  return { income, costs, weeklyIncome, weeklyCosts, weeklyNet, prizes, seasonNet, endBalance: f.balance + seasonNet, breakEvenWages };
}
