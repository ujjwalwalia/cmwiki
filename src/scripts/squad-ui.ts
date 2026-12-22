import {
  parseSquad, pickXI, role, trainingSuggestion, bowlTypeLabel,
  SAMPLE_SQUAD, normalizePlayer, squadToTSV, type Player, type Conditions,
} from '../lib/squad';
import type { Pitch, Weather } from '../data/game';

import { SQUAD_KEY, COND_KEY } from '../lib/storage-keys';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

type Col = { key: string; label: string; num?: boolean; get: (p: Player) => string | number; show?: (p: Player) => string };

export function initSquadTool() {
  const input = $<HTMLTextAreaElement>('squad-input');
  const status = $<HTMLSpanElement>('parse-status');
  const results = $<HTMLElement>('results');
  const fields = {
    format: $<HTMLSelectElement>('c-format'),
    pitch: $<HTMLSelectElement>('c-pitch'),
    weather: $<HTMLSelectElement>('c-weather'),
    fit: $<HTMLInputElement>('c-fit'),
  };

  let squad: Player[] = [];
  let sortKey = 'rating';
  let sortDesc = true;

  const conditions = (): Conditions => ({
    format: fields.format.value as Conditions['format'],
    pitch: fields.pitch.value as Pitch,
    weather: fields.weather.value as Weather,
    minFitness: Number(fields.fit.value) || 0,
  });

  function render() {
    if (squad.length === 0) { results.hidden = true; return; }
    const c = conditions();
    localStorage.setItem(COND_KEY, JSON.stringify(c));
    const xi = pickXI(squad, c);
    results.hidden = false;

    const summary = $<HTMLDivElement>('xi-summary');
    const notes = $<HTMLUListElement>('xi-notes');
    const xiTable = $<HTMLTableElement>('xi-table');
    if (!xi) {
      summary.innerHTML = '';
      notes.innerHTML = '<li>Fewer than 11 players meet the fitness limit, so no XI can be picked. Lower the limit.</li>';
      xiTable.innerHTML = '';
    } else {
      const wages = squad.reduce((s, p) => s + p.wage, 0);
      summary.innerHTML = [
        ['Captain', xi.captain.name, `Experience ${xi.captain.exp}`],
        ['Keeper', xi.keeper.name, `Keeping ${xi.keeper.wk}, batting ${xi.keeper.bat}`],
        ['Bowling priority 1', xi.bowlers[0].name, bowlTypeLabel(xi.bowlers[0].bowlType)],
        ['Weekly wage bill', money(wages), `${squad.length} players`],
      ].map(([h, v, sub]) => `<div class="card"><h3>${esc(h)}</h3><div><strong>${esc(v)}</strong></div><p>${esc(sub)}</p></div>`).join('');
      notes.innerHTML = xi.notes.map((n) => `<li>${esc(n)}</li>`).join('');

      const bowlRank = new Map(xi.bowlers.map((p, i) => [p, i + 1]));
      xiTable.innerHTML = `<thead><tr><th class="num">#</th><th>Player</th><th>Job</th><th>Type</th><th class="num">Bat</th><th class="num">Bowl</th><th class="num">WK</th><th class="num">Bowling priority</th></tr></thead><tbody>${
        xi.battingOrder.map((p, i) => {
          const job = p === xi.keeper ? 'Keeper' : p === xi.allRounder ? 'All-rounder' : bowlRank.has(p) ? 'Bowler' : 'Batter';
          const tags = (p === xi.captain ? '<span class="tag">C</span>' : '') + (p === xi.keeper ? '<span class="tag">WK</span>' : '');
          return `<tr><td class="num">${i + 1}</td><td>${esc(p.name)}${tags}</td><td>${job}</td><td>${esc(p.bowlType || '—')}</td><td class="num">${p.bat}</td><td class="num">${p.bowl}</td><td class="num">${p.wk}</td><td class="num">${bowlRank.get(p) ?? ''}</td></tr>`;
        }).join('')
      }</tbody>`;
    }
    renderSquadTable(xi ? new Set([xi.keeper, ...xi.bowlers, ...xi.batters]) : new Set());
    renderTrainingPlan();
  }

  /** One suggested academy focus per player, grouped by focus. */
  function renderTrainingPlan() {
    const plan = squad.map((p) => ({ p, t: trainingSuggestion(p) }))
      .sort((a, b) => a.t.focus.localeCompare(b.t.focus) || b.p.age - a.p.age || a.p.name.localeCompare(b.p.name));
    $<HTMLTableElement>('training-table').innerHTML = `<thead><tr><th>Suggested focus</th><th>Player</th><th class="num">Age</th><th>Role</th><th>Why</th></tr></thead><tbody>${
      plan.map(({ p, t }) => `<tr><td><strong>${esc(t.focus)}</strong></td><td>${esc(p.name)}</td><td class="num">${p.age}</td><td>${esc(role(p))}</td><td class="muted">${esc(t.why)}</td></tr>`).join('')
    }</tbody>`;
  }

  function renderSquadTable(inXI: Set<Player>) {
    const cols: Col[] = [
      { key: 'name', label: 'Player', get: (p) => p.name },
      { key: 'age', label: 'Age', num: true, get: (p) => p.age },
      { key: 'role', label: 'Role', get: (p) => role(p) },
      { key: 'type', label: 'Type', get: (p) => p.bowlType, show: (p) => `<abbr title="${esc(bowlTypeLabel(p.bowlType))}">${esc(p.bowlType || '—')}</abbr>` },
      { key: 'rating', label: 'Rtg', num: true, get: (p) => p.rating, show: (p) => p.rating.toLocaleString('en-US') },
      { key: 'wage', label: 'Wage', num: true, get: (p) => p.wage, show: (p) => money(p.wage) },
      { key: 'bat', label: 'Bat', num: true, get: (p) => p.bat },
      { key: 'bowl', label: 'Bowl', num: true, get: (p) => p.bowl },
      { key: 'wk', label: 'WK', num: true, get: (p) => p.wk },
      { key: 'exp', label: 'Exp', num: true, get: (p) => p.exp },
      { key: 'fld', label: 'Fld', num: true, get: (p) => p.fld },
      { key: 'stam', label: 'Stam', num: true, get: (p) => p.stam },
      { key: 'str', label: 'Str', num: true, get: (p) => p.str },
      { key: 'fit', label: 'Fit', num: true, get: (p) => p.fit },
    ];
    const col = cols.find((x) => x.key === sortKey) ?? cols[4];
    const rows = [...squad].sort((a, b) => {
      const va = col.get(a), vb = col.get(b);
      const d = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return sortDesc ? -d : d;
    });
    const table = $<HTMLTableElement>('squad-table');
    table.innerHTML = `<thead><tr>${cols.map((x) => `<th class="sortable${x.num ? ' num' : ''}" aria-sort="${x.key === sortKey ? (sortDesc ? 'descending' : 'ascending') : 'none'}"><button type="button" class="th-btn" data-key="${x.key}">${x.label}${x.key === sortKey ? (sortDesc ? ' ▾' : ' ▴') : ''}</button></th>`).join('')}</tr></thead><tbody>${
      rows.map((p) => `<tr class="${inXI.has(p) ? 'in-xi' : ''}">${cols.map((x) => `<td class="${x.num ? 'num' : ''}">${x.show ? x.show(p) : esc(String(x.get(p)))}</td>`).join('')}</tr>`).join('')
    }</tbody>`;
    table.querySelectorAll<HTMLButtonElement>('th.sortable .th-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.key!;
        if (k === sortKey) sortDesc = !sortDesc; else { sortKey = k; sortDesc = k !== 'name' && k !== 'role' && k !== 'type'; }
        render();
      });
    });
  }

  function analyse(text: string, save: boolean) {
    squad = parseSquad(text);
    if (squad.length === 0) {
      status.textContent = 'No players found. Copy the whole squad table, including names and all skill columns.';
      results.hidden = true;
      return;
    }
    status.textContent = `Read ${squad.length} players.${squad.length < 11 ? ' You need at least 11 for an XI.' : ''}`;
    if (save) localStorage.setItem(SQUAD_KEY, JSON.stringify({ savedAt: new Date().toISOString(), players: squad }));
    render();
  }

  $('btn-analyse').addEventListener('click', () => {
    if (!input.value.trim()) {
      status.textContent = squad.length
        ? 'The box is empty, so your current squad is kept. Paste a new squad to replace it.'
        : 'Paste your squad into the box first.';
      return;
    }
    analyse(input.value, true);
  });
  $('btn-sample').addEventListener('click', () => { input.value = SAMPLE_SQUAD; analyse(SAMPLE_SQUAD, false); status.textContent += ' (example squad, not saved)'; });
  $('btn-clear').addEventListener('click', () => {
    localStorage.removeItem(SQUAD_KEY);
    input.value = ''; squad = []; results.hidden = true;
    status.textContent = 'Saved squad cleared from this browser.';
  });
  Object.values(fields).forEach((f) => f.addEventListener('change', render));

  // restore
  try {
    const cond = JSON.parse(localStorage.getItem(COND_KEY) ?? 'null');
    if (cond) {
      fields.format.value = cond.format; fields.pitch.value = cond.pitch;
      fields.weather.value = cond.weather; fields.fit.value = String(cond.minFitness ?? 0);
    }
    // the home page's conditions picker links here with ?pitch=…&weather=…
    const params = new URLSearchParams(location.search);
    for (const f of [fields.pitch, fields.weather]) {
      const v = params.get(f.id.slice(2));
      if (v && [...f.options].some((o) => o.value === v)) f.value = v;
    }
    const saved = JSON.parse(localStorage.getItem(SQUAD_KEY) ?? 'null');
    const restored: Player[] = Array.isArray(saved?.players)
      ? saved.players.map(normalizePlayer).filter((p: Player | null): p is Player => p !== null)
      : [];
    if (saved && restored.length === 0) localStorage.removeItem(SQUAD_KEY); // unusable data
    if (restored.length) {
      squad = restored;
      input.value = squadToTSV(squad);
      status.textContent = `Loaded your saved squad (${squad.length} players, saved ${new Date(saved.savedAt).toLocaleDateString()}).`;
      render();
    }
  } catch { /* ignore bad storage */ }
}
