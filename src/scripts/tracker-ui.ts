import { parseSquad, normalizePlayer, trainingSuggestion, type Player } from '../lib/squad';
import { addSnapshot, compareSnapshots, departed, duplicateNames, loadSnapshots, toLocalDate, TRACKED_SKILLS, type Snapshot } from '../lib/tracker';
import { SQUAD_KEY } from '../lib/storage-keys';

const KEY = 'cmwiki.tracker.v1';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const LABELS: Record<string, string> = { bat: 'Bat', bowl: 'Bowl', wk: 'WK', fld: 'Fld', exp: 'Exp', stam: 'Stam', str: 'Str' };
const fmtDate = (iso: string) => toLocalDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function initTrackerTool() {
  const input = document.getElementById('tracker-input') as HTMLTextAreaElement;
  const status = document.getElementById('tracker-status')!;
  const results = document.getElementById('tracker-results')!;
  const fromSel = document.getElementById('snap-from') as HTMLSelectElement;
  const toSel = document.getElementById('snap-to') as HTMLSelectElement;
  const delBtn = document.getElementById('btn-delete') as HTMLButtonElement;

  let snaps: Snapshot[] = [];
  try { snaps = loadSnapshots(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { snaps = []; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(snaps));

  function fillSelects(fromId?: string, toId?: string) {
    const opts = snaps.map((s, i) => `<option value="${esc(s.id)}">${fmtDate(s.date)} · ${s.players.length} players${i === snaps.length - 1 ? ' (latest)' : ''}</option>`).join('');
    fromSel.innerHTML = opts;
    toSel.innerHTML = opts;
    fromSel.value = fromId && snaps.some((s) => s.id === fromId) ? fromId : snaps[Math.max(0, snaps.length - 2)]?.id ?? '';
    toSel.value = toId && snaps.some((s) => s.id === toId) ? toId : snaps[snaps.length - 1]?.id ?? '';
  }

  function render() {
    // The delete button names the snapshot it will remove (the one in the "to" box).
    const target = snaps.find((s) => s.id === toSel.value);
    delBtn.textContent = target ? `Delete the ${fmtDate(target.date)} snapshot` : 'Delete snapshot';
    if (snaps.length === 0) { results.hidden = true; return; }
    results.hidden = false;
    let a = snaps.find((s) => s.id === fromSel.value) ?? snaps[0];
    let b = snaps.find((s) => s.id === toSel.value) ?? snaps[snaps.length - 1];
    // Always compare older → newer, whichever way round the boxes are set.
    const swapped = a.date > b.date;
    if (swapped) [a, b] = [b, a];
    const summary = document.getElementById('tracker-summary')!;
    const table = document.getElementById('tracker-table')!;
    const gone = document.getElementById('tracker-departed')!;

    if (snaps.length === 1 || a.id === b.id) {
      summary.innerHTML = '';
      table.innerHTML = '';
      gone.textContent = snaps.length === 1
        ? 'One snapshot saved. Save another next week to see the changes.'
        : 'Pick two different snapshots to compare.';
      return;
    }
    const changes = compareSnapshots(a, b);
    const tracked = changes.filter((c) => c.diff);
    const improved = tracked.filter((c) => c.total > 0);
    const netChange = tracked.reduce((s, c) => s + c.total, 0);
    const best = improved[0];
    const card = (h: string, v: string, sub = '') => `<div class="card"><h3>${h}</h3><div class="big-number">${v}</div>${sub ? `<p>${sub}</p>` : ''}</div>`;
    summary.innerHTML = card('Players improved', `${improved.length} / ${tracked.length}`, tracked.length < changes.length ? `${changes.length - tracked.length} new player(s) not counted` : '')
      + card('Net skill change', `${netChange > 0 ? '+' : ''}${netChange}`, 'all tracked skills, every player in both snapshots')
      + (best ? card('Most improved', esc(best.name), `+${best.total}`) : '');

    const cell = (d: number) => `<td class="num ${d > 0 ? 'good' : d < 0 ? 'bad' : 'muted'}">${d > 0 ? `+${d}` : d === 0 ? '·' : d}</td>`;
    table.innerHTML = `<thead><tr><th>Player</th><th class="num">Age</th><th>Suggested focus</th>${TRACKED_SKILLS.map((k) => `<th class="num">${LABELS[k]}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>${
      changes.map((c) => `<tr><td>${esc(c.name)}</td><td class="num">${c.now.age}</td><td class="muted">${esc(trainingSuggestion(c.now).focus)}</td>${
        c.diff ? TRACKED_SKILLS.map((k) => cell(c.diff![k])).join('') + `<td class="num"><strong>${c.total > 0 ? '+' : ''}${c.total}</strong></td>`
          : `<td colspan="${TRACKED_SKILLS.length + 1}" class="muted">new since ${fmtDate(a.date)}</td>`
      }</tr>`).join('')
    }</tbody>`;
    const left = departed(a, b);
    const dupes = [...new Set([...duplicateNames(a), ...duplicateNames(b)])];
    gone.textContent = [
      swapped ? `Showing changes from ${fmtDate(a.date)} to ${fmtDate(b.date)} (older snapshot first).` : '',
      left.length ? `No longer in the squad: ${left.join(', ')}.` : '',
      dupes.length ? `More than one player called ${dupes.join(', ')}: they're told apart by age, so check their rows.` : '',
    ].filter(Boolean).join(' ');
  }

  function snapshot(players: Player[], source: string) {
    if (players.length === 0) { status.textContent = 'No players found. Copy the whole squad table, including names and all skill columns.'; return; }
    const now = new Date().toISOString();
    snaps = addSnapshot(snaps, players, now);
    save();
    fillSelects();
    status.textContent = `Saved a snapshot of ${players.length} players (${source}).`;
    render();
  }

  document.getElementById('btn-snapshot')!.addEventListener('click', () => {
    if (!input.value.trim()) { status.textContent = 'Paste your squad into the box first.'; return; }
    snapshot(parseSquad(input.value), 'pasted');
  });
  document.getElementById('btn-from-analyser')!.addEventListener('click', () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SQUAD_KEY) ?? 'null');
      const players = Array.isArray(saved?.players) ? saved.players.map(normalizePlayer).filter((p: Player | null): p is Player => p !== null) : [];
      if (!players.length) { status.textContent = 'No squad saved in the squad analyser yet.'; return; }
      snapshot(players, 'from the squad analyser');
    } catch { status.textContent = 'Could not read the analyser\'s saved squad.'; }
  });
  delBtn.addEventListener('click', () => {
    const target = snaps.find((s) => s.id === toSel.value);
    if (!target || !confirm(`Delete the snapshot from ${fmtDate(target.date)}? This can't be undone.`)) return;
    snaps = snaps.filter((s) => s.id !== toSel.value);
    save(); fillSelects(); render();
    status.textContent = 'Snapshot deleted.';
  });
  document.getElementById('btn-clear-all')!.addEventListener('click', () => {
    if (!snaps.length || !confirm(`Delete all ${snaps.length} snapshots from this browser? This can't be undone.`)) return;
    snaps = []; save(); fillSelects(); render();
    status.textContent = 'All snapshots deleted from this browser.';
  });
  fromSel.addEventListener('change', render);
  toSel.addEventListener('change', render);

  fillSelects();
  render();
}
