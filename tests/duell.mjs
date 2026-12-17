// Duell-Simulation: Stufe A gegen Stufe B, je N Spiele, Siegquote und Durchschnittspunkte
// Aufruf: node tests/duell.mjs [Anzahl Spiele]
const repo = new URL("..", import.meta.url).href.replace(/\/$/, "");
const G = await import(repo + '/game.js');
const AI = await import(repo + '/ai.js');
const N = +(process.argv[2] || 600);
function play(levels) {
  const s = G.newGame(levels.map((l, k) => ({ name: 'K' + k, isAI: true })));
  s.players.forEach((p, pi) => AI.chooseSetupFlips().forEach(i => G.setupFlip(s, pi, i)));
  let t = 0;
  while (s.phase === 'play' && t++ < 3000) {
    const pi = s.current, lv = levels[pi];
    AI.chooseSource(s, pi, lv) === 'deck' ? G.drawDeck(s, pi) : G.takeDiscard(s, pi);
    const o = AI.choosePlacement(s, pi, lv);
    o.type === 'swap' ? G.swap(s, pi, o.i) : G.discardAndFlip(s, pi, o.i);
  }
  return s.result.ranking;
}
for (const [a, b] of [['leicht', 'leicht'], ['leicht', 'mittel'], ['mittel', 'schwer'], ['leicht', 'schwer']]) {
  let winA = 0, sa = 0, sb = 0;
  for (let n = 0; n < N; n++) {
    const lv = n % 2 ? [a, b] : [b, a];            // abwechselnd wer Platz 0 hat
    const r = play(lv);
    const ia = n % 2 ? 0 : 1;
    if (r[0].i === ia) winA++;
    sa += r.find(x => x.i === ia).score; sb += r.find(x => x.i !== ia).score;
  }
  console.log(`${a} vs ${b}: ${a} gewinnt ${(100 * winA / N).toFixed(0)} %  Ø Punkte ${(sa / N).toFixed(1)} / ${(sb / N).toFixed(1)}`);
}
