// SamuelJo – Regeln und Spielzustand (ohne DOM)
export const ROWS = 3, COLS = 4, SIZE = 12;

export function makeDeck() {
  const d = [];
  for (let i = 0; i < 5; i++) d.push(-2);
  for (let i = 0; i < 10; i++) d.push(-1);
  for (let i = 0; i < 15; i++) d.push(0);
  for (let v = 1; v <= 12; v++) for (let i = 0; i < 10; i++) d.push(v);
  return d;
}

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(players, rng = Math.random) {
  const deck = shuffle(makeDeck(), rng);
  const s = {
    players: players.map(p => ({
      name: p.name, isAI: !!p.isAI, level: p.level || 'mittel',
      grid: Array.from({ length: SIZE }, () => ({ v: deck.pop(), up: false, gone: false })),
      setupFlips: 0,
    })),
    deck, discard: [], current: 0, phase: 'setup',
    hand: null, handFrom: null, mustFlip: false,
    log: [], result: null, rng, lastLines: [],
  };
  s.discard.push(deck.pop());
  return s;
}

export const visibleSum = p => p.grid.reduce((a, c) => a + (c.up && !c.gone ? c.v : 0), 0);
export const totalSum = p => p.grid.reduce((a, c) => a + (c.gone ? 0 : c.v), 0);
export const hiddenCount = p => p.grid.filter(c => !c.up && !c.gone).length;
export const topDiscard = s => s.discard[s.discard.length - 1];
const log = (s, t) => { s.log.unshift(t); if (s.log.length > 60) s.log.pop(); };

export function setupFlip(s, pi, i) {
  const p = s.players[pi], c = p.grid[i];
  if (s.phase !== 'setup' || p.setupFlips >= 2 || c.up) return false;
  c.up = true; p.setupFlips++;
  if (s.players.every(q => q.setupFlips >= 2)) {
    let best = 0;
    s.players.forEach((q, k) => { if (visibleSum(q) > visibleSum(s.players[best])) best = k; });
    s.current = best; s.phase = 'play';
    log(s, `${s.players[best].name} hat die höhere Summe und beginnt.`);
  }
  return true;
}

function refillDeck(s) {
  if (s.deck.length) return;
  const top = s.discard.pop();
  s.deck = shuffle(s.discard, s.rng);
  s.discard = [top];
  log(s, 'Der Stapel ist leer – die Ablage wird neu gemischt.');
}

export function drawDeck(s, pi) {
  if (s.phase !== 'play' || s.current !== pi || s.hand !== null) return false;
  refillDeck(s);
  s.hand = s.deck.pop(); s.handFrom = 'deck';
  log(s, `${s.players[pi].name} zieht eine ${fmt(s.hand)} vom Stapel.`);
  return true;
}

export function takeDiscard(s, pi) {
  if (s.phase !== 'play' || s.current !== pi || s.hand !== null || !s.discard.length) return false;
  s.hand = s.discard.pop(); s.handFrom = 'discard';
  log(s, `${s.players[pi].name} nimmt die ${fmt(s.hand)} von der Ablage.`);
  return true;
}

export function swap(s, pi, i) {
  const c = s.players[pi]?.grid[i];
  if (s.phase !== 'play' || s.current !== pi || s.hand === null || s.mustFlip || !c || c.gone) return false;
  const old = c.v;
  c.v = s.hand; c.up = true;
  s.discard.push(old);
  log(s, `${s.players[pi].name} tauscht ${fmt(s.hand)} gegen ${fmt(old)}.`);
  s.hand = null; s.handFrom = null;
  endTurn(s, pi);
  return true;
}

// Gezogene Karte ablegen (danach muss eine verdeckte Karte aufgedeckt werden)
export function discardHand(s, pi) {
  if (s.phase !== 'play' || s.current !== pi || s.handFrom !== 'deck' || s.mustFlip) return false;
  s.discard.push(s.hand);
  log(s, `${s.players[pi].name} legt die ${fmt(s.hand)} ab.`);
  s.hand = null; s.handFrom = null; s.mustFlip = true;
  return true;
}

export function flip(s, pi, i) {
  const c = s.players[pi]?.grid[i];
  if (s.phase !== 'play' || s.current !== pi || !s.mustFlip || !c || c.up || c.gone) return false;
  c.up = true; s.mustFlip = false;
  log(s, `${s.players[pi].name} deckt eine ${fmt(c.v)} auf.`);
  endTurn(s, pi);
  return true;
}

export function discardAndFlip(s, pi, i) {
  const c = s.players[pi]?.grid[i];
  if (!c || c.up || c.gone || s.handFrom !== 'deck') return false;
  return discardHand(s, pi) && flip(s, pi, i);
}

// Linie = Spalte oder Reihe, deren noch liegende Karten alle offen und gleich sind – egal, wie viele es noch sind.
// Einzige Ausnahme: eine einzelne übrige Karte ist keine Linie (sonst verschwände sie beim Aufdecken immer).
export function findLines(grid) {
  const lines = [];
  const check = all => {
    const idx = all.filter(k => !grid[k].gone);
    if (idx.length >= 2 && idx.every(k => grid[k].up && grid[k].v === grid[idx[0]].v)) lines.push(idx);
  };
  for (let c = 0; c < COLS; c++) check([c, c + 4, c + 8]);
  for (let r = 0; r < ROWS; r++) check([r * 4, r * 4 + 1, r * 4 + 2, r * 4 + 3]);
  return lines;
}

export function clearLines(grid, discard) {
  const removed = [];
  for (;;) {
    const lines = findLines(grid);
    if (!lines.length) break;
    const set = new Set(lines.flat());
    for (const k of set) { discard?.push(grid[k].v); grid[k].gone = true; removed.push(k); }
  }
  return removed;
}

function endTurn(s, pi) {
  const p = s.players[pi];
  const removed = clearLines(p.grid, s.discard);
  s.lastLines = removed.map(k => ({ pi, k }));
  if (removed.length) log(s, `${p.name}: Linie mit ${fmt(topDiscard(s))} abgeräumt.`);
  if (hiddenCount(p) === 0) { finish(s, pi); return; }
  s.current = (pi + 1) % s.players.length;
}

function finish(s, closer) {
  for (const p of s.players) for (const c of p.grid) if (!c.gone) c.up = true;
  // Nach dem Umdrehen werden Linien weiterhin abgeräumt (zählen dann nicht mehr)
  s.endLines = [];
  s.players.forEach((p, pi) => {
    const removed = clearLines(p.grid, s.discard);
    if (removed.length) { s.endLines.push(...removed.map(k => ({ pi, k }))); log(s, `${p.name}: Linie mit ${fmt(topDiscard(s))} abgeräumt.`); }
  });
  s.phase = 'over';
  const ranking = s.players.map((p, i) => ({ i, name: p.name, score: totalSum(p) }))
    .sort((a, b) => a.score - b.score);
  s.result = { closer, ranking };
  log(s, `${s.players[closer].name} hat alles aufgedeckt. ${ranking[0].name} gewinnt mit ${ranking[0].score}.`);
}

export const fmt = v => (v < 0 ? '−' + Math.abs(v) : String(v));
