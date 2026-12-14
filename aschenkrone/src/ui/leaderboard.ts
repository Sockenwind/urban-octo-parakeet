import type { BoardEntry } from '../game/leaderboard';
import { T } from '../i18n/de';
import { clockText } from '../i18n/deShafts';

/**
 * The leaderboard of the Glutschächte (title screen, pause menu, lift in the settlement): rank, depth, time,
 * level and day of the best runs; the current run is marked.
 */
export function buildLeaderboard(entries: readonly BoardEntry[], current: string | null, onBack: () => void): HTMLElement {
  const L = T.shafts.leaderboard;
  const d = document.createElement('div');
  d.className = 'board-list ach-list ui-block';
  const rows = entries.map((e, i) => {
    const day = new Date(e.date);
    const mine = e.id === current;
    return `<tr class="${mine ? 'mine' : ''}"><td>${i + 1}.</td><td><b>${e.depth}</b></td><td>${clockText(e.time)}</td><td>${e.level}</td><td>${day.getDate()}.${day.getMonth() + 1}.${day.getFullYear()}${mine ? ` <small>${L.current}</small>` : ''}</td></tr>`;
  });
  const table = entries.length
    ? `<table class="board"><tr><th>${L.rank}</th><th>${L.depth}</th><th>${L.time}</th><th>${L.level}</th><th>${L.date}</th></tr>${rows.join('')}</table>`
    : `<p class="board-empty">${L.empty}</p>`;
  d.innerHTML = `<div class="ach-count">${L.intro}</div>${table}<div class="buttons"><button class="btn ach-back">${L.close}</button></div>`;
  d.querySelector('.ach-back')!.addEventListener('click', (e) => {
    e.stopPropagation();
    onBack();
  });
  d.addEventListener('click', (e) => e.stopPropagation());
  return d;
}
