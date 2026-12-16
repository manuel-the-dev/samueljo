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
