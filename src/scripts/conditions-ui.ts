import { readConditions } from '../lib/conditions';
import type { Pitch, Weather } from '../data/game';

export function initConditions() {
  const root = document.getElementById('ground')!;
  const form = document.getElementById('conditions') as HTMLFormElement;
  const link = document.getElementById('xi-link') as HTMLAnchorElement;
  const href = link.getAttribute('href')!.split('?')[0];
  const set = (id: string, text: string) => { document.getElementById(id)!.textContent = text; };

  function render() {
    const data = new FormData(form);
    const pitch = data.get('pitch') as Pitch;
    const weather = data.get('weather') as Weather;
    const r = readConditions(pitch, weather);
    root.dataset.pitch = pitch;
    root.dataset.weather = weather;
    root.style.setProperty('--seam-turn', `${-r.seamTurn}deg`);
    root.style.setProperty('--spin-turn', `${r.spinTurn}deg`);
    set('verdict', r.verdict);
    set('plan', r.plan);
    set('fx-seam', r.seam);
    set('fx-spin', r.spin);
    set('fx-bat', r.bat);
    link.setAttribute('href', `${href}?pitch=${pitch}&weather=${weather}`);
  }
  form.addEventListener('change', render);
  render(); // browsers can restore earlier radio choices on back/refresh
}
