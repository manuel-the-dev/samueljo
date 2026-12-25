// SamuelJo – KI-Gegner (leicht / mittel / schwer)
import { makeDeck, findLines, topDiscard, hiddenCount, visibleSum } from './game.js?v=202612251501';

// Erwartungswert verdeckter Karten
function estimate(s, level) {
  if (level !== 'schwer') return 5;
  const counts = new Map();
  for (const v of makeDeck()) counts.set(v, (counts.get(v) || 0) + 1);
  const seen = [...s.discard];
  for (const p of s.players) for (const c of p.grid) if (c.up && !c.gone) seen.push(c.v);
  for (const v of seen) counts.set(v, Math.max(0, (counts.get(v) || 0) - 1));
  let n = 0, sum = 0;
  for (const [v, k] of counts) { n += k; sum += v * k; }
  return n ? sum / n : 5;
}

const gridValue = (grid, est) => grid.reduce((a, c) => a + (c.gone ? 0 : c.up ? c.v : est), 0);

function afterPlace(grid, i, v) {
  const g = grid.map(c => ({ ...c }));
  g[i].v = v; g[i].up = true;
  for (;;) { const l = findLines(g); if (!l.length) break; l.flat().forEach(k => (g[k].gone = true)); }
  return g;
}

// Bonus für Karten, die eine Linie vorbereiten (schwer)
function lineSetup(g, i, v) {
  const c = i % 4, r = Math.floor(i / 4);
  let b = 0;
  for (const k of [c, c + 4, c + 8]) if (k !== i && g[k].up && !g[k].gone && g[k].v === v) b += 1.2;
  return v > 0 ? b : 0;
}

function helpsNext(s, pi, v) {
  const np = s.players[(pi + 1) % s.players.length];
  return np.grid.some((c, i) => !c.gone && findLines(afterPlace(np.grid, i, v)).length === 0 &&
    afterPlace(np.grid, i, v).filter(x => x.gone).length > np.grid.filter(x => x.gone).length) || v <= 0;
}

function oppMin(s, pi, est) {
  return Math.min(...s.players.filter((_, k) => k !== pi).map(p => gridValue(p.grid, est)));
}

// Aufdecken kostet etwas: wer zu schnell aufdeckt, beendet das Spiel mit vielen unbekannten Karten.
// Darum lieber offene hohe Karten verbessern und nur aufdecken, wenn es sich lohnt.
const REVEAL = { leicht: 0, mittel: 1.8, schwer: 1.8 };

// Liefert alle möglichen Platzierungen mit Bewertung
function options(s, pi, v, from, level) {
  const p = s.players[pi], est = estimate(s, level), base = gridValue(p.grid, est);
  const opts = [];
  p.grid.forEach((c, i) => {
    if (c.gone) return;
    const g = afterPlace(p.grid, i, v);
    let score = base - gridValue(g, est);
    if (level === 'schwer') {
      score += lineSetup(p.grid, i, v);
      if (c.up && helpsNext(s, pi, c.v)) score -= 2;
    }
    if (!c.up) score -= REVEAL[level];
    const ends = g.every(x => x.gone || x.up);
    opts.push({ type: 'swap', i, score, ends, mine: gridValue(g, est) });
  });
  if (from === 'deck') {
    p.grid.forEach((c, i) => {
      if (c.up || c.gone) return;
      let score = (level === 'leicht' ? 0 : 0.3) - REVEAL[level];
      if (level === 'schwer' && helpsNext(s, pi, v)) score -= 2;
      const ends = hiddenCount(p) === 1;
      opts.push({ type: 'discardAndFlip', i, score, ends, mine: base });
    });
  }
  if (level !== 'leicht') {
    const om = oppMin(s, pi, est);
    for (const o of opts) if (o.ends && o.mine >= om) o.score -= 25;
  }
  return opts;
}

export function chooseSource(s, pi, level) {
  const top = topDiscard(s);
  if (top === undefined) return 'deck';
  // Leicht: nimmt nur ganz kleine Karten von der Ablage, und auch die nicht immer
  if (level === 'leicht') return (top <= 1 && Math.random() < 0.7) || Math.random() < 0.05 ? 'discard' : 'deck';
  const best = Math.max(...options(s, pi, top, 'discard', level).map(o => o.score));
  const completes = s.players[pi].grid.some((c, i) => !c.gone &&
    afterPlace(s.players[pi].grid, i, top).filter(x => x.gone).length > s.players[pi].grid.filter(x => x.gone).length);
  if (level === 'mittel') return (top <= 4 && best > 0) || completes ? 'discard' : 'deck';
  return best >= 5 || completes ? 'discard' : 'deck';
}

// Leicht = Anfänger: schaut nur auf die eigene Karte in der Hand, plant keine Linien,
// tauscht oft blind gegen verdeckte Karten und macht ab und zu einfach irgendwas.
const pick = a => a[Math.floor(Math.random() * a.length)];
const MID_EASY = 0.35;
function easyPlacement(s, pi, opts) {
  const v = s.hand, g = s.players[pi].grid;
  const swaps = opts.filter(o => o.type === 'swap');
  const flips = opts.filter(o => o.type === 'discardAndFlip');
  const hiddenSwaps = swaps.filter(o => !g[o.i].up);
  const worstVisible = swaps.filter(o => g[o.i].up).sort((a, b) => g[b.i].v - g[a.i].v)[0];
  if (Math.random() < 0.15) return pick(flips.length && Math.random() < 0.5 ? flips : swaps);   // Unachtsam
  if (!flips.length) {                         // von der Ablage genommen: muss tauschen
    return worstVisible && g[worstVisible.i].v > v && Math.random() < 0.6 ? worstVisible : pick(hiddenSwaps.length ? hiddenSwaps : swaps);
  }
  const better = worstVisible && g[worstVisible.i].v > v;
  if (v <= 3) return better && Math.random() < 0.7 ? worstVisible : pick(hiddenSwaps.length ? hiddenSwaps : swaps);
  if (v <= 7) {
    if (better && g[worstVisible.i].v > v + 1 && Math.random() < 0.6) return worstVisible;
    return Math.random() < 0.25 && hiddenSwaps.length ? pick(hiddenSwaps) : pick(flips);
  }
  return Math.random() < 0.1 && hiddenSwaps.length ? pick(hiddenSwaps) : pick(flips);
}

export function choosePlacement(s, pi, level) {
  let opts = options(s, pi, s.hand, s.handFrom, level);
  if (level === 'leicht') return easyPlacement(s, pi, opts);
  // Mittel: meistens gut überlegt, aber etwa jeder dritte Zug ist ein Anfängerzug
  // (nie einer, der das Spiel beendet, obwohl man hinten liegt)
  if (level === 'mittel' && Math.random() < MID_EASY) {
    const e = easyPlacement(s, pi, opts);
    if (e.score > -10) return e;
  }
  if (level === 'mittel' && s.hand >= 9 && s.handFrom === 'deck') {
    const flips = opts.filter(o => o.type === 'discardAndFlip' && o.score > -10);
    const lineSwap = opts.find(o => o.type === 'swap' && o.score > 9);
    if (flips.length && !lineSwap) return flips[Math.floor(Math.random() * flips.length)];
  }
  opts.sort((a, b) => b.score - a.score || Math.random() - 0.5);
  return opts[0];
}

export function chooseSetupFlips() {
  const a = [...Array(12).keys()].sort(() => Math.random() - 0.5);
  return a.slice(0, 2);
}

export { visibleSum };
