import { gymUpgradeCost, seatsPayback, academyCost } from '../lib/payback';

const KEY = 'cmwiki.payback.v1';
const money = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const card = (h: string, v: string, cls = '') => `<div class="card"><h3>${h}</h3><div class="big-number ${cls}">${v}</div></div>`;

export function initPaybackTool() {
  const form = document.getElementById('payback-form') as HTMLFormElement;
  const n = (name: string) => Number((form.elements.namedItem(name) as HTMLInputElement).value) || 0;

  function render() {
    const raw: Record<string, string> = {};
    new FormData(form).forEach((v, k) => { raw[k] = String(v); });
    localStorage.setItem(KEY, JSON.stringify(raw));
    const weeks = n('weeks');

    const from = n('gymFrom');
    const to = n('gymTo');
    const gymOut = document.getElementById('gym-out')!;
    if (to <= from) {
      gymOut.innerHTML = '<p class="muted">Pick a higher level to upgrade to.</p>';
    } else {
      const g = gymUpgradeCost(from, to, weeks);
      gymOut.innerHTML = card('Upgrade fees', money(g.upgrade)) + card('Extra upkeep per week', money(g.extraWeekly))
        + card(`Total over ${weeks} weeks`, money(g.total), 'bad');
    }

    const a = academyCost(n('acNow'), n('acAfter'), n('acFee'), weeks);
    document.getElementById('ac-out')!.innerHTML = card('Extra per week', money(a.extraWeekly)) + card(`Total over ${weeks} weeks`, money(a.total), a.total > 0 ? 'bad' : '');

    const s = seatsPayback({
      extra: { normal: n('seNormal'), deluxe: n('seDeluxe'), luxury: n('seLuxury'), members: n('seMembers') },
      weeks, homeMatches: n('homeMatches'), extraSoldPerMatch: n('soldPerMatch'), ticketPrice: n('price'), fee: n('seFee'),
    });
    document.getElementById('seat-out')!.innerHTML = card(`Fee + upkeep over ${weeks} weeks`, money(s.cost), 'bad')
      + card('Extra ticket income', money(s.income), 'good') + card('Net', money(s.net), s.net >= 0 ? 'good' : 'bad');
    const notes: string[] = [];
    if (s.seats === 0) notes.push('Enter how many seats the upgrade adds.');
    else if (s.breakEvenPerMatch === null) notes.push('Enter home matches and a ticket price to see the break-even point.');
    else {
      const need = Math.ceil(s.breakEvenPerMatch);
      notes.push(need > s.seats
        ? `Even selling all ${s.seats.toLocaleString('en-US')} new seats every home match won't cover the fee and upkeep this season.`
        : `To cover the fee and upkeep this season the new seats need about ${need.toLocaleString('en-US')} extra tickets per home match.`);
      notes.push(`Seats cost ${money(s.weeklyUpkeep)} a week in upkeep even when they're empty.`);
    }
    if (s.capped && s.seats > 0) notes.push(`Sales are capped at the ${s.seats.toLocaleString('en-US')} seats added.`);
    document.getElementById('seat-note')!.textContent = notes.join(' ');
  }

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
