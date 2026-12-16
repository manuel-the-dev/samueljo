// SamuelJo – KI-Gegner (leicht / mittel / schwer)
import { makeDeck, findLines, topDiscard, hiddenCount, visibleSum } from './game.js?v=202612170054';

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
    const ends = g.every(x => x.gone || x.up);
    opts.push({ type: 'swap', i, score, ends, mine: gridValue(g, est) });
  });
  if (from === 'deck') {
    p.grid.forEach((c, i) => {
      if (c.up || c.gone) return;
      let score = level === 'leicht' ? 0 : 0.3;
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
  if (level === 'leicht') return top <= 0 || Math.random() < 0.05 ? 'discard' : 'deck';
  const best = Math.max(...options(s, pi, top, 'discard', level).map(o => o.score));
  const completes = s.players[pi].grid.some((c, i) => !c.gone &&
    afterPlace(s.players[pi].grid, i, top).filter(x => x.gone).length > s.players[pi].grid.filter(x => x.gone).length);
  if (level === 'mittel') return (top <= 4 && best > 0) || completes ? 'discard' : 'deck';
  return best >= 3 || completes ? 'discard' : 'deck';
}

export function choosePlacement(s, pi, level) {
  let opts = options(s, pi, s.hand, s.handFrom, level);
  if (level === 'leicht') {
    const swaps = opts.filter(o => o.type === 'swap').sort((a, b) => b.score - a.score);
    const flips = opts.filter(o => o.type === 'discardAndFlip');
    if (swaps[0] && (swaps[0].score >= 5 || !flips.length)) return swaps[0];
    return flips[Math.floor(Math.random() * flips.length)];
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
