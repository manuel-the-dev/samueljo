import assert from 'node:assert/strict';
import * as G from '../game.js';
import * as AI from '../ai.js';

const cell = (v, up = true) => ({ v, up, gone: false });
// Spalte
let g = [5,1,2,3, 5,4,6,7, 5,8,9,10].map(v => cell(v));
assert.deepEqual(G.clearLines(g, []).sort((a,b)=>a-b), [0,4,8]);
// Reihe + Spalte gleichzeitig
g = [7,7,7,7, 7,1,2,3, 7,4,6,8].map(v => cell(v));
assert.equal(G.clearLines(g, []).length, 6);
// verdeckt zählt nicht
g = [5,1,2,3, 5,4,6,7, 5,8,9,10].map(v => cell(v)); g[8].up = false;
assert.equal(G.clearLines(g, []).length, 0);
// Reihe mit nur noch 3 Karten (eine Spalte schon weg) wird abgeräumt
g = [1,6,6,6, 2,3,4,5, 9,8,7,0].map(v => cell(v)); [0,4,8].forEach(k => (g[k].gone = true));
assert.deepEqual(G.clearLines(g, []).sort((a,b)=>a-b), [1,2,3]);
// … aber nicht, solange eine davon verdeckt ist
g = [1,6,6,6, 2,3,4,5, 9,8,7,0].map(v => cell(v)); [0,4,8].forEach(k => (g[k].gone = true)); g[2].up = false;
assert.equal(G.clearLines(g, []).length, 0);
// Spalte mit nur noch 2 gleichen Karten wird abgeräumt
g = [4,1,2,3, 4,5,6,7, 9,9,9,9].map(v => cell(v)); [8,9,10,11].forEach(k => (g[k].gone = true));
assert.deepEqual(G.clearLines(g, []).sort((a,b)=>a-b), [0,4]);
// Reihe mit nur noch 2 gleichen Karten auch
g = [1,2,6,6, 1,2,4,5, 1,2,7,0].map(v => cell(v)); [0,4,8,1,5,9].forEach(k => (g[k].gone = true));
assert.deepEqual(G.clearLines(g, []).sort((a,b)=>a-b), [2,3]);
// … eine einzelne übrige Karte bleibt liegen
g = [1,2,3,6, 1,2,3,5, 1,2,3,0].map(v => cell(v)); [0,4,8,1,5,9,2,6,10].forEach(k => (g[k].gone = true));
assert.equal(G.clearLines(g, []).length, 0);
// Spielende: nach dem Umdrehen werden Linien noch abgeräumt und zählen nicht
{
  const st = G.newGame([{ name: 'A' }, { name: 'B' }]);
  st.phase = 'play'; st.current = 0;
  st.players[0].grid = [1,1,1,1, 2,2,2,2, 3,3,3,0].map(v => cell(v)); st.players[0].grid[11].up = false;
  st.players[1].grid = [9,5,6,7, 9,5,6,8, 9,4,3,2].map(v => cell(v, false));   // Spalte 9-9-9 verdeckt
  st.players[1].grid[1].up = true;
  st.deck.push(12);
  assert.ok(G.drawDeck(st, 0)); assert.ok(G.discardAndFlip(st, 0, 11));
  assert.equal(st.phase, 'over');
  assert.deepEqual(st.players[1].grid.filter(c => c.gone).length, 3);
  assert.equal(st.result.ranking.find(r => r.i === 1).score, 5+6+7+5+6+8+4+3+2);
  assert.deepEqual(st.endLines.map(x => x.k).sort((a,b)=>a-b), [0,4,8]);
}
// Deck
assert.equal(G.makeDeck().length, 150);
// Neumischen
let s = G.newGame([{ name: 'A' }, { name: 'B' }]);
s.phase = 'play'; s.current = 0; s.discard.push(...s.deck.splice(0)); const top = G.topDiscard(s);
assert.ok(G.drawDeck(s, 0)); assert.equal(s.discard.length, 1); assert.equal(s.discard[0], top);

// KI gegen KI auf allen Stufen
for (const level of ['leicht', 'mittel', 'schwer']) {
  for (let n = 0; n < 20; n++) {
    const s = G.newGame([{ name: 'K1', isAI: true }, { name: 'K2', isAI: true }, { name: 'K3', isAI: true }]);
    s.players.forEach((p, pi) => AI.chooseSetupFlips().forEach(i => G.setupFlip(s, pi, i)));
    let turns = 0;
    while (s.phase === 'play') {
      const pi = s.current;
      const src = AI.chooseSource(s, pi, level);
      assert.ok(src === 'deck' ? G.drawDeck(s, pi) : G.takeDiscard(s, pi));
      const o = AI.choosePlacement(s, pi, level);
      assert.ok(o, 'no option');
      assert.ok(o.type === 'swap' ? G.swap(s, pi, o.i) : G.discardAndFlip(s, pi, o.i), JSON.stringify(o));
      assert.ok(++turns < 2000, 'endless');
    }
    const all = s.deck.length + s.discard.length + s.players.reduce((a, p) => a + p.grid.filter(c => !c.gone).length, 0);
    assert.equal(all, 150);
    if (n === 0) console.log(level, 'Züge', turns, s.result.ranking.map(r => r.score).join('/'));
  }
}
console.log('Alle Tests ok');

// Versionsnummer überall gleich (sonst mischt der Browser alte und neue Dateien)
{
  const { readFileSync } = await import('node:fs');
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const all = ['index.html', 'ui.js', 'ai.js'].flatMap(f => [...read(f).matchAll(/\?v=(\d+)/g)].map(m => m[1]));
  all.push(read('index.html').match(/<meta name="build" content="(\d+)">/)[1], read('ui.js').match(/const BUILD = '(\d+)';/)[1]);
  assert.equal(new Set(all).size, 1, 'Versionsnummern unterschiedlich – node scripts/neue-version.mjs ausführen');
  assert.ok(all.length >= 6);
}

