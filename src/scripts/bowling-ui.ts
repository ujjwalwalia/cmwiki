import { buildPlan, phaseCounts, phaseOf, FORMATS, STRATEGIES, type Strategy } from '../lib/bowling';
import { BOWLING_TYPES, bowlingStyle, conditionWeights, isSeam, isSpin, type Pitch, type Weather } from '../data/game';
import { normalizePlayer, pickXI, type Player } from '../lib/squad';
import { SQUAD_KEY, COND_KEY } from '../lib/storage-keys';

const KEY = 'cmwiki.bowling.v1';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const family = (code: string) => {
  const s = bowlingStyle(code);
  return isSpin(s) ? 'spin' : isSeam(s) ? 'seam' : 'other';
};

export function initBowlingTool() {
  const form = document.getElementById('bowling-form') as HTMLFormElement;
  const status = document.getElementById('bowling-status')!;
  const names = [...form.querySelectorAll<HTMLInputElement>('input[name^="name"]')];
  const types = [...form.querySelectorAll<HTMLSelectElement>('select[name^="type"]')];
  const get = (n: string) => (form.elements.namedItem(n) as HTMLSelectElement).value;

  function render() {
    const fmt = FORMATS.find((f) => f.id === get('format')) ?? FORMATS[0];
    const strategy = get('strategy') as Strategy;
    const w = conditionWeights(get('pitch') as Pitch, get('weather') as Weather);
    const bowlers = names.map((n, i) => ({ name: n.value.trim() || `Bowler ${i + 1}`, type: types[i].value, fam: family(types[i].value) }));
    const raw: Record<string, string> = {};
    new FormData(form).forEach((v, k) => { raw[k] = String(v); });
    localStorage.setItem(KEY, JSON.stringify(raw));

    // over-by-over grid for the chosen strategy
    let plan: number[];
    try {
      plan = buildPlan(strategy, fmt.overs);
      STRATEGIES.forEach((s) => buildPlan(s.id, fmt.overs)); // the comparison table needs them all
    } catch (e) {
      status.textContent = `Couldn't build a bowling plan: ${e instanceof Error ? e.message : String(e)}`;
      for (const id of ['plan-grid', 'plan-table', 'compare-table', 'plan-tips']) document.getElementById(id)!.innerHTML = '';
      return;
    }
    if (status.textContent?.startsWith("Couldn't build")) status.textContent = '';
    document.getElementById('plan-grid')!.innerHTML = plan.map((b, i) => {
      const bw = bowlers[b];
      const ph = phaseOf(i + 1, fmt);
      return `<div class="over ${bw.fam} ${ph}" title="Over ${i + 1}: ${esc(bw.name)} (${esc(bw.type)}), ${ph}"><span class="ov">${i + 1}</span><span class="who">B${b + 1}</span></div>`;
    }).join('');

    // per-bowler phase table
    const counts = phaseCounts(plan, fmt);
    document.getElementById('plan-table')!.innerHTML = `<thead><tr><th>Priority</th><th>Bowler</th><th>Type</th><th class="num">Powerplay (1–${fmt.powerplayEnd})</th><th class="num">Middle</th><th class="num">Death (${fmt.deathStart}–${fmt.overs})</th></tr></thead><tbody>${
      bowlers.map((bw, i) => `<tr><td>B${i + 1}</td><td>${esc(bw.name)}</td><td><span class="fam ${bw.fam}">${esc(bw.type)}</span></td><td class="num">${counts[i].powerplay}</td><td class="num">${counts[i].middle}</td><td class="num">${counts[i].death}</td></tr>`).join('')
    }</tbody>`;

    // compare all strategies: seam vs spin overs per phase
    const famOvers = (s: Strategy) => {
      const p = buildPlan(s, fmt.overs);
      const out = { powerplay: { seam: 0, spin: 0 }, death: { seam: 0, spin: 0 }, deathNames: new Set<string>() };
      p.forEach((b, i) => {
        const ph = phaseOf(i + 1, fmt);
        const fam = bowlers[b].fam;
        if (ph === 'middle') return;
        if (fam === 'seam' || fam === 'spin') out[ph][fam]++;
        if (ph === 'death') out.deathNames.add(bowlers[b].name);
      });
      return out;
    };
    document.getElementById('compare-table')!.innerHTML = `<thead><tr><th>Strategy</th><th class="num">Powerplay seam / spin</th><th class="num">Death seam / spin</th><th>Bowls at the death</th></tr></thead><tbody>${
      STRATEGIES.map((s) => {
        const f = famOvers(s.id);
        return `<tr class="${s.id === strategy ? 'in-xi' : ''}"><td><strong>${s.label}</strong><br><span class="muted">${s.describe}</span></td><td class="num">${f.powerplay.seam} / ${f.powerplay.spin}</td><td class="num">${f.death.seam} / ${f.death.spin}</td><td>${[...f.deathNames].map(esc).join(', ')}</td></tr>`;
      }).join('')
    }</tbody>`;

    // advice for the conditions
    const chosen = famOvers(strategy);
    const tips: string[] = [];
    const spinDay = w.spin > w.seam + 0.08;
    const seamDay = w.seam > w.spin + 0.08;
    if (spinDay && chosen.death.seam > chosen.death.spin) tips.push(`Conditions favour spin, but this plan gives seamers ${chosen.death.seam} of the ${fmt.overs - fmt.deathStart + 1} death overs. Moving a spinner up to B1 or B2 (with Standard) puts spin at the death.`);
    if (seamDay && chosen.powerplay.spin > 0) tips.push(`Conditions favour seam, and spinners bowl ${chosen.powerplay.spin} powerplay over(s) in this plan. Seamers at B1 and B2 make the most of the new ball.`);
    if (!bowlers.some((b) => b.fam === 'spin') && spinDay) tips.push('Conditions favour spin and there is no spinner in this attack.');
    if (!bowlers.some((b) => b.fam === 'seam') && seamDay) tips.push('Conditions favour seam and there is no seamer in this attack.');
    if (!tips.length) tips.push('No clashes between this plan and the conditions.');
    document.getElementById('plan-tips')!.innerHTML = tips.map((t) => `<li>${esc(t)}</li>`).join('');
  }

  // Swapping two bowlers: drag a handle onto another row (mouse or touch), or use the arrow keys.
  const rows = [...form.querySelectorAll<HTMLElement>('.bowler-row')];
  function swap(a: number, b: number) {
    if (a === b) return;
    [names[a].value, names[b].value] = [names[b].value, names[a].value];
    [types[a].value, types[b].value] = [types[b].value, types[a].value];
    status.textContent = `Swapped B${Math.min(a, b) + 1} and B${Math.max(a, b) + 1}.`;
    render();
  }
  const rowAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.bowler-row');
    return el && rows.includes(el) ? rows.indexOf(el) : -1;
  };
  let from = -1;
  let over = -1;
  const clearDrag = () => {
    rows.forEach((r) => r.classList.remove('dragging', 'drag-over'));
    from = -1; over = -1;
  };
  form.querySelectorAll<HTMLButtonElement>('.drag-handle').forEach((h) => {
    const slot = Number(h.dataset.slot);
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      from = slot;
      rows[slot].classList.add('dragging');
    });
    h.addEventListener('pointermove', (e) => {
      if (from < 0) return;
      const i = rowAt(e.clientX, e.clientY);
      if (i === over) return;
      if (over >= 0) rows[over].classList.remove('drag-over');
      over = i !== from ? i : -1;
      if (over >= 0) rows[over].classList.add('drag-over');
    });
    h.addEventListener('pointerup', () => {
      const target = over;
      const source = from;
      clearDrag();
      if (source >= 0 && target >= 0) swap(source, target);
    });
    h.addEventListener('pointercancel', clearDrag);
    h.addEventListener('keydown', (e) => {
      const to = e.key === 'ArrowUp' ? slot - 1 : e.key === 'ArrowDown' ? slot + 1 : -1;
      if (to < 0 || to >= rows.length) return;
      e.preventDefault();
      swap(slot, to);
      form.querySelector<HTMLButtonElement>(`.drag-handle[data-slot="${to}"]`)!.focus();
    });
  });

  document.getElementById('btn-from-squad')!.addEventListener('click', () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SQUAD_KEY) ?? 'null');
      const squad: Player[] = Array.isArray(saved?.players) ? saved.players.map(normalizePlayer).filter(Boolean) : [];
      if (squad.length < 11) { status.textContent = 'No saved squad with 11+ players yet. Analyse your squad in the squad analyser first.'; return; }
      const cond = JSON.parse(localStorage.getItem(COND_KEY) ?? 'null') ?? {};
      const fmt = get('format') === 't20' ? 't20' : 'od';
      const xi = pickXI(squad, { pitch: get('pitch') as Pitch, weather: get('weather') as Weather, format: fmt, minFitness: Number(cond.minFitness) || 0 });
      if (!xi) { status.textContent = 'Could not pick an XI from the saved squad (check the fitness limit in the squad analyser).'; return; }
      xi.bowlers.forEach((p, i) => {
        names[i].value = p.name;
        types[i].value = BOWLING_TYPES[p.bowlType] ? p.bowlType : 'RM';
      });
      status.textContent = 'Filled in the five bowlers from the squad analyser\'s suggested XI for these conditions.';
      render();
    } catch { status.textContent = 'Could not read the saved squad.'; }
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
