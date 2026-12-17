// Wie oft deckt jede Stufe pro Zug eine verdeckte Karte auf?
// Aufruf: node tests/zuege.mjs
const repo = new URL("..", import.meta.url).href.replace(/\/$/, "");
const G = await import(repo + '/game.js'); const AI = await import(repo + '/ai.js');
for (const lv of ['leicht', 'mittel', 'schwer']) {
  const c = { flip: 0, swapHidden: 0, swapUp: 0, turns: 0 };
  for (let n = 0; n < 300; n++) {
    const s = G.newGame([{ name: 'A' }, { name: 'B' }]);
    s.players.forEach((p, pi) => AI.chooseSetupFlips().forEach(i => G.setupFlip(s, pi, i)));
    while (s.phase === 'play') {
      const pi = s.current;
      AI.chooseSource(s, pi, lv) === 'deck' ? G.drawDeck(s, pi) : G.takeDiscard(s, pi);
      const o = AI.choosePlacement(s, pi, lv); c.turns++;
      if (o.type === 'swap') { s.players[pi].grid[o.i].up ? c.swapUp++ : c.swapHidden++; G.swap(s, pi, o.i); }
      else { c.flip++; G.discardAndFlip(s, pi, o.i); }
    }
  }
  const pc = k => (100 * c[k] / c.turns).toFixed(0) + ' %';
  console.log(lv, 'ablegen+aufdecken', pc('flip'), '| tauschen gegen verdeckte', pc('swapHidden'), '| tauschen gegen offene', pc('swapUp'), '| Züge/Spiel', (c.turns / 300 / 2).toFixed(1));
}
