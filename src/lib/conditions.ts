// Wording for the home page's conditions picker. The strengths come from this
// site's own estimates (CONDITION_WEIGHTS), not from game formulas.
import { conditionWeights, type Pitch, type Weather } from '../data/game';

export const PITCHES: { id: Pitch; label: string }[] = [
  { id: 'standard', label: 'Standard' }, { id: 'green', label: 'Green' },
  { id: 'dusty', label: 'Dusty' }, { id: 'flat', label: 'Flat' },
];
export const WEATHERS: { id: Weather; label: string }[] = [
  { id: 'sunny', label: 'Sunny' }, { id: 'overcast', label: 'Overcast' }, { id: 'hot', label: 'Hot' },
];

const ADVICE: Record<Pitch, Record<Weather, { verdict: string; plan: string }>> = {
  standard: {
    sunny: { verdict: 'An even contest', plan: 'Pick your best players. The sun gives batters a small edge, and neither kind of bowler gains.' },
    overcast: { verdict: 'Clouds bring seam into it', plan: 'Lean towards seamers when a bowling place is close. Runs come a little harder.' },
    hot: { verdict: 'The heat suits spin', plan: 'Lean towards spinners when a bowling place is close. Seamers lose a little.' },
  },
  green: {
    sunny: { verdict: 'Seamers get movement', plan: 'Give the extra bowling place to a seamer, and bat with confidence in the sun.' },
    overcast: { verdict: 'The best seam conditions there are', plan: 'Play an extra seamer, keep spin to a minimum, and think about bowling first.' },
    hot: { verdict: 'Mixed signals: watch the ball', plan: 'Open with seam while the ball is new, then bring the spinners on as it gets older.' },
  },
  dusty: {
    sunny: { verdict: 'A surface for spinners', plan: 'Find room for a second spinner. Seamers do their work with the new ball.' },
    overcast: { verdict: 'Mixed signals: stay balanced', plan: 'The pitch helps spin and the clouds help seam. Seamers take the new ball, spinners the old one.' },
    hot: { verdict: 'The spinners’ day', plan: 'Two or three spinners can share most of the overs. Seamers are for the new ball only.' },
  },
  flat: {
    sunny: { verdict: 'A run-fest', plan: 'Bat deep, value your best batters above a marginal bowler, and expect par to be high.' },
    overcast: { verdict: 'Clouds rescue the seamers', plan: 'The flat pitch still suits batting, but cloud cover makes seam the better bowling choice.' },
    hot: { verdict: 'Runs on offer, spin holds up best', plan: 'Bat deep. If a bowling place is close, the heat makes a spinner the safer pick.' },
  },
};

const effect = (w: number) =>
  w > 1.15 ? 'strongly helped' : w > 1.02 ? 'helped' : w < 0.88 ? 'badly hurt' : w < 0.98 ? 'hurt' : 'neutral';

/** Degrees the ball deviates after pitching: about 4 when neutral, none when badly hurt. */
const turn = (w: number) => Math.round(Math.max(0, (w - 0.84) * 28) * 10) / 10;

export function readConditions(pitch: Pitch, weather: Weather) {
  const w = conditionWeights(pitch, weather);
  return {
    ...ADVICE[pitch][weather],
    seam: effect(w.seam), spin: effect(w.spin), bat: effect(w.bat),
    seamTurn: turn(w.seam), spinTurn: turn(w.spin),
  };
}
