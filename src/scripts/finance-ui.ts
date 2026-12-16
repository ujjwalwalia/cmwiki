import { computeFinance, type FinanceInput, type Line } from '../lib/finance';
import { SQUAD_KEY, FINANCE_KEY as KEY } from '../lib/storage-keys';

const money = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

export function initFinanceTool() {
  const form = document.getElementById('finance-form') as HTMLFormElement;
  const summary = document.getElementById('fin-summary')!;
  const table = document.getElementById('fin-table')!;
  const advice = document.getElementById('fin-advice')!;
  const wagesStatus = document.getElementById('wages-status')!;

  const val = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement).value;
  const n = (name: string) => Number(val(name)) || 0;
  const div = (name: string) => (val(name) === '' ? null : Number(val(name)));

  function read(): FinanceInput {
    return {
      t20Div: div('t20Div'), odDiv: div('odDiv'),
      sponsorPct: n('sponsorPct'), sponsorActual: n('sponsorActual'), otherIncome: n('otherIncome'), wages: n('wages'),
      seats: { normal: n('seatsNormal'), deluxe: n('seatsDeluxe'), luxury: n('seatsLuxury'), members: n('seatsMembers') },
      academy: n('academy'), staff: n('staff'), gymLevel: n('gymLevel'), otherCosts: n('otherCosts'),
      weeks: n('weeks'), t20Finish: n('t20Finish') || 4, odFinish: n('odFinish') || 4,
      cupRound: Number(val('cupRound')), balance: n('balance'),
    };
  }

  const rows = (title: string, lines: Line[], total: number, sign: 1 | -1) =>
    `<tr><th colspan="2">${title}</th></tr>` +
    lines.map((l) => `<tr><td>${esc(l.label)}</td><td class="num">${money(sign * l.amount)}</td></tr>`).join('') +
    `<tr><td><strong>Total</strong></td><td class="num"><strong>${money(sign * total)}</strong></td></tr>`;

  function render() {
    const input = read();
    const r = computeFinance(input);
    const raw: Record<string, string> = {};
    new FormData(form).forEach((v, k) => { raw[k] = String(v); });
    localStorage.setItem(KEY, JSON.stringify(raw));

    const cls = (x: number) => (x >= 0 ? 'good' : 'bad');
    summary.innerHTML = [
      ['Weekly income', money(r.weeklyIncome), ''],
      ['Weekly costs', money(r.weeklyCosts), ''],
      ['Weekly balance', money(r.weeklyNet), cls(r.weeklyNet)],
      [`Season result (${input.weeks} wks + prizes)`, money(r.seasonNet), cls(r.seasonNet)],
      ['Projected end balance', money(r.endBalance), cls(r.endBalance)],
    ].map(([h, v, c]) => `<div class="card"><h3>${h}</h3><div class="big-number ${c}">${v}</div></div>`).join('');

    const prizeTotal = r.prizes.reduce((s, l) => s + l.amount, 0);
    table.innerHTML = `<tbody>${rows('Weekly income', r.income, r.weeklyIncome, 1)}${rows('Weekly costs', r.costs, r.weeklyCosts, -1)}${
      r.prizes.length ? rows('End-of-season prize money', r.prizes, prizeTotal, 1) : ''}</tbody>`;

    const wageShare = r.weeklyIncome > 0 ? Math.round((input.wages / r.weeklyIncome) * 100) : 0;
    const msgs: string[] = [];
    if (r.weeklyNet < 0) msgs.push(`You lose ${money(-r.weeklyNet)} a week before prize money.`);
    else msgs.push(`You make ${money(r.weeklyNet)} a week before prize money.`);
    if (r.weeklyIncome > 0) msgs.push(`Wages take ${wageShare}% of weekly income.`);
    if (input.weeks > 0) msgs.push(`Over the rest of the season you could afford up to ${money(r.breakEvenWages)} a week in wages and still break even, counting the prize money above.`);
    advice.textContent = msgs.join(' ');
    advice.className = `callout${r.seasonNet < 0 ? ' warn' : ''}`;
  }

  document.getElementById('btn-wages')!.addEventListener('click', () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SQUAD_KEY) ?? 'null');
      if (!saved?.players?.length) { wagesStatus.textContent = 'No saved squad yet. Paste one into the squad analyser first.'; return; }
      const total = saved.players.reduce((s: number, p: { wage: number }) => s + (p.wage || 0), 0);
      (form.elements.namedItem('wages') as HTMLInputElement).value = String(total);
      wagesStatus.textContent = `Used ${saved.players.length} players' wages: ${money(total)} a week.`;
      render();
    } catch { wagesStatus.textContent = 'Could not read the saved squad.'; }
  });

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, string> | null;
    if (saved) for (const [k, v] of Object.entries(saved)) {
      const el = form.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null;
      if (el) el.value = v;
    }
  } catch { /* ignore */ }

  form.addEventListener('input', render);
  form.addEventListener('change', render);
  render();
}
