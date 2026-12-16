// SamuelJo – Darstellung, Animationen, Bedienung (Antippen + Drag & Drop), Spielablauf gegen KI
import * as G from './game.js';
import * as AI from './ai.js';

const $ = id => document.getElementById(id);
const ME = 0;
const HAND_ROT = 6, DISC_ROT = -2;
let s = null, rot = [], prevUp = new Set(), fading = new Set(), aiBusy = false, animating = false, resultShown = false;
let hide = {};   // während einer Animation ausgeblendete Elemente: {hand, discardTop, cell:'pi-i'}
let level = localStorage.getItem('samueljo.level') || 'mittel';
let myName = localStorage.getItem('samueljo.name') || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Karten ----------
const colorClass = v => v < 0 ? 'v-neg' : v === 0 ? 'v-zero' : v <= 4 ? 'v-low' : v <= 8 ? 'v-mid' : 'v-high';
function cardEl(v, faceUp, r = 0) {
  const d = document.createElement('div');
  d.className = 'card ' + (faceUp ? colorClass(v) : 'back');
  d.style.setProperty('--r', r + 'deg');
  const inner = document.createElement('div'); inner.className = 'in'; d.append(inner);
  if (faceUp) {
    const t = G.fmt(v);
    for (const [cls, txt] of [['ov tl', t], ['n', t], ['ov br', t]]) {
      const e = document.createElement('div'); e.className = cls; e.textContent = txt; d.append(e);
    }
  }
  return d;
}

// ---------- Animationen ----------
// Eine fliegende Karte mit Vorder- und Rückseite. Fliegt von "from" nach "to" (DOMRects)
// und dreht sich dabei um, wenn fromUp != toUp. Liefert das Element (Aufrufer entfernt es).
function fly({ from, to, v, fromUp, toUp, fromRot = 0, toRot = 0, dur = 440 }) {
  const W = to.width, H = to.height;
  const f = document.createElement('div'); f.className = 'flyer';
  Object.assign(f.style, { left: to.left + 'px', top: to.top + 'px', width: W + 'px', height: H + 'px' });
  const inner = document.createElement('div'); inner.className = 'flip-inner';
  const back = cardEl(0, false), front = cardEl(v, true);
  for (const c of [back, front]) {
    c.classList.add('face');
    c.style.setProperty('--w', W + 'px'); c.style.setProperty('--h', H + 'px'); c.style.setProperty('--r', '0deg');
  }
  front.classList.add('front');
  inner.append(back, front); f.append(inner); document.body.append(f);

  const sx = from.width / W;
  const dx = from.left + from.width / 2 - (to.left + W / 2);
  const dy = from.top + from.height / 2 - (to.top + H / 2);
  const still = Math.abs(dx) < 1 && Math.abs(dy) < 1;
  const lift = still ? 1.1 : 1.06;
  const t = (x, y, sc, r) => `translate(${x}px,${y}px) scale(${sc}) rotate(${r}deg)`;
  const a1 = f.animate([
    { transform: t(dx, dy, sx, fromRot) },
    { transform: t(dx * 0.45, dy * 0.45 - (still ? 0 : 18), ((sx + 1) / 2) * lift, (fromRot + toRot) / 2), offset: 0.5 },
    { transform: t(0, 0, 1, toRot) },
  ], { duration: dur, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
  const p = `perspective(${Math.round(W * 7)}px)`;
  const a2 = inner.animate([
    { transform: `${p} rotateY(${fromUp ? 180 : 0}deg)` },
    { transform: `${p} rotateY(${toUp ? 180 : 0}deg)` },
  ], { duration: dur, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
  const sh = f.animate([
    { boxShadow: '0 2px 6px rgba(20,50,74,.2)' },
    { boxShadow: '0 22px 40px rgba(20,50,74,.35)', offset: 0.5 },
    { boxShadow: '0 2px 6px rgba(20,50,74,.2)' },
  ], { duration: dur, fill: 'forwards' });
  // Timeout als Absicherung, falls der Browser Animationen im Hintergrund-Tab anhält
  f.done = Promise.race([Promise.all([a1.finished, a2.finished, sh.finished]), sleep(dur + 200)]).then(() => f);
  return f;
}
const rectOf = el => el.getBoundingClientRect();
const posEl = (pi, i) => document.querySelector(`[data-pos="${pi}-${i}"]`);


// Karte im Raster umdrehen (Aufdecken beim Start oder nach dem Ablegen)
async function actReveal(pi, i, apply) {
  const cell = posEl(pi, i), r = rot[pi][i], cr = rectOf(cell), v = s.players[pi].grid[i].v;
  cell.style.visibility = 'hidden';
  const f = fly({ from: cr, to: cr, v, fromUp: false, toUp: true, fromRot: r, toRot: r, dur: 420 });
  await f.done;
  apply();
  await settleWith(f);
}
async function settleWith(...flyers) {
  // Neue Ansicht zeichnen, dann Flugkarten entfernen; abgeräumte Linien blenden aus
  const lines = s.lastLines; s.lastLines = [];
  if (lines.length) fading = new Set(lines.map(x => x.pi + '-' + x.k));
  render(); flyers.forEach(f => f.remove());
  if (lines.length) { fading = new Set(); await sleep(650); render(); }
}

async function actDraw(pi, src = null) {
  const from = src?.rect || rectOf($('deck')), to = rectOf($('hand'));
  if (!G.drawDeck(s, pi)) return false;
  src?.el?.remove();
  hide = { hand: true }; render();
  const f = fly({ from, to, v: s.hand, fromUp: false, toUp: true, fromRot: src ? 5 : 1, toRot: HAND_ROT });
  await f.done; hide = {}; render(); f.remove();
  return true;
}

async function actTake(pi) {
  const from = rectOf($('discard')), to = rectOf($('hand'));
  if (!G.takeDiscard(s, pi)) return false;
  hide = { hand: true }; render();
  const f = fly({ from, to, v: s.hand, fromUp: true, toUp: true, fromRot: DISC_ROT, toRot: HAND_ROT, dur: 380 });
  await f.done; hide = {}; render(); f.remove();
  return true;
}

// Karte ablegen (aus der Hand oder direkt vom Stapel per Drag)
async function actDiscardHand(pi, src = null) {
  const from = src?.rect || rectOf($('hand')), to = rectOf($('discard'));
  const v = s.hand, up = src ? src.up : true;
  if (!G.discardHand(s, pi)) return false;
  src?.el?.remove();
  hide = { discardTop: true }; render();
  const f = fly({ from, to, v, fromUp: up, toUp: true, fromRot: src ? 5 : HAND_ROT, toRot: DISC_ROT, dur: 400 });
  await f.done; hide = {}; render(); f.remove();
  return true;
}

// Tauschen: alte Karte dreht sich (falls verdeckt) um und fliegt auf die Ablage,
// gleichzeitig fliegt die neue Karte auf ihren Platz.
async function actSwap(pi, i, src = null) {
  const c = s.players[pi].grid[i];
  if (s.phase !== 'play' || s.current !== pi || s.hand === null || s.mustFlip || c.gone) return false;
  const cell = posEl(pi, i), cr = rectOf(cell), r = rot[pi][i];
  const handR = src?.rect || rectOf($('hand')), discR = rectOf($('discard'));
  const oldV = c.v, wasUp = c.up, newV = s.hand;
  let pre = null;
  if (!wasUp) {
    cell.style.visibility = 'hidden';
    pre = fly({ from: cr, to: cr, v: oldV, fromUp: false, toUp: true, fromRot: r, toRot: r, dur: 420 });
    await pre.done;
    await sleep(140);
  }
  G.swap(s, pi, i);
  const lines = s.lastLines; s.lastLines = [];
  hide = { hand: true, discardTop: true, cell: pi + '-' + i }; render();
  pre?.remove(); src?.el?.remove();
  const out = fly({ from: cr, to: discR, v: oldV, fromUp: true, toUp: true, fromRot: r, toRot: DISC_ROT, dur: 460 });
  const inn = fly({ from: handR, to: cr, v: newV, fromUp: src ? src.up : true, toUp: true, fromRot: src ? 5 : HAND_ROT, toRot: r, dur: 460 });
  await Promise.all([out.done, inn.done]);
  hide = {}; s.lastLines = lines;
  await settleWith(out, inn);
  return true;
}

async function actFlip(pi, i) {
  const c = s.players[pi].grid[i];
  if (s.phase !== 'play' || s.current !== pi || !s.mustFlip || c.up || c.gone) return false;
  await actReveal(pi, i, () => G.flip(s, pi, i));
  return true;
}

async function actSetupFlip(i) {
  const p = s.players[ME], c = p.grid[i];
  if (s.phase !== 'setup' || p.setupFlips >= 2 || c.up) return false;
  await actReveal(ME, i, () => G.setupFlip(s, ME, i));
  return true;
}

// ---------- Rendering ----------
function boardEl(pi, small) {
  const p = s.players[pi];
  const wrap = document.createElement('div');
  wrap.className = 'board' + (small ? ' small' : '') + (s.phase === 'play' && s.current === pi ? ' active' : '');
  const grid = document.createElement('div'); grid.className = 'grid';
  const targets = myTargets();
  p.grid.forEach((c, i) => {
    const key = pi + '-' + i;
    let el;
    if (c.gone && !fading.has(key)) { el = document.createElement('div'); el.className = 'gap'; }
    else {
      el = cardEl(c.v, c.up, rot[pi][i]);
      if (s.phase === 'over' && c.up && !prevUp.has(key) && !c.gone) {
        el.classList.add('flip');
        el.addEventListener('animationend', () => el.classList.remove('flip'), { once: true });
      }
      if (fading.has(key)) el.classList.add('fade');
    }
    if (hide.cell === key) el.style.visibility = 'hidden';
    el.dataset.pos = key;
    if (pi === ME && targets.cells.has(i)) { el.classList.add('target'); el.dataset.drop = 'cell'; }
    if (pi === ME && !c.gone) el.dataset.cell = i;
    grid.append(el);
  });
  const foot = document.createElement('div'); foot.className = 'foot';
  const nm = document.createElement('span');
  const b = document.createElement('b'); b.textContent = p.name; nm.append(b);
  if (p.isAI) nm.append(document.createTextNode(' · ' + cap(p.level)));
  const pill = document.createElement('span'); pill.className = 'pill';
  pill.append('Summe'); const sb = document.createElement('b'); sb.textContent = G.fmt(G.visibleSum(p)); pill.append(sb);
  foot.append(nm, pill);
  wrap.append(grid, foot);
  return wrap;
}
const cap = t => t[0].toUpperCase() + t.slice(1);

function myTargets() {
  const t = { cells: new Set(), deck: false, discard: false, hand: false };
  if (!s || animating) return t;
  const me = s.players[ME];
  if (s.phase === 'setup' && me.setupFlips < 2) me.grid.forEach((c, i) => !c.up && t.cells.add(i));
  if (s.phase !== 'play' || s.current !== ME || aiBusy) return t;
  if (s.mustFlip) me.grid.forEach((c, i) => !c.up && !c.gone && t.cells.add(i));
  else if (s.hand === null) { t.deck = true; t.discard = s.discard.length > 0; }
  else {
    me.grid.forEach((c, i) => !c.gone && t.cells.add(i));
    t.discard = s.handFrom === 'deck'; t.hand = true;
  }
  return t;
}

function hintText() {
  const me = s.players[ME];
  if (s.phase === 'setup') return `${me.name}, decke ${2 - me.setupFlips} Karte${me.setupFlips === 1 ? '' : 'n'} auf`;
  if (s.phase === 'over') return 'Spiel beendet';
  if (s.current !== ME) return `${s.players[s.current].name} ist am Zug …`;
  if (s.mustFlip) return `${me.name}, decke eine verdeckte Karte auf`;
  if (s.hand === null) return `${me.name}, du bist dran: Karte ziehen`;
  return s.handFrom === 'deck' ? 'In der Hand – auf eine Karte ziehen oder ablegen' : 'In der Hand – auf eine Karte ziehen';
}

function render() {
  const t = myTargets();
  const opp = $('opponents'); opp.replaceChildren();
  s.players.forEach((_, pi) => pi !== ME && opp.append(boardEl(pi, true)));
  $('me').replaceChildren(boardEl(ME, false));

  const disc = $('discard'); disc.replaceChildren();
  const top = hide.discardTop ? s.discard[s.discard.length - 2] : G.topDiscard(s);
  disc.className = 'slot' + (top === undefined ? ' empty' : '') + (t.discard ? ' target' : '');
  if (top !== undefined) disc.append(cardEl(top, true, DISC_ROT));
  disc.dataset.drop = t.discard ? 'discard' : '';
  disc.dataset.drag = t.discard && s.hand === null ? 'discard' : '';

  const deck = $('deck'); deck.replaceChildren(cardEl(0, false, 1));
  deck.className = 'slot' + (t.deck ? ' target' : '');
  deck.dataset.drag = t.deck ? 'deck' : '';
  $('deckLbl').textContent = 'Stapel · ' + s.deck.length;

  const hand = $('hand'); hand.replaceChildren();
  hand.className = 'slot hand';
  if (!drag) { hand.style.opacity = ''; disc.style.opacity = ''; }   // Rest eines Drag-Vorgangs entfernen
  if (s.hand !== null && !hide.hand) hand.append(cardEl(s.hand, true, HAND_ROT));
  hand.dataset.drag = t.hand ? 'hand' : '';
  $('hint').textContent = hintText();

  const myTurn = s.phase === 'play' && s.current === ME || (s.phase === 'setup' && s.players[ME].setupFlips < 2);
  $('turnDot').classList.toggle('on', myTurn);
  $('turnInfo').textContent = myTurn ? `${s.players[ME].name}, du bist dran` : s.phase === 'over' ? 'Spiel beendet' : `${s.players[s.current].name} spielt`;

  const log = $('log'); log.replaceChildren();
  for (const l of s.log.slice(0, 40)) { const li = document.createElement('li'); li.textContent = l; log.append(li); }

  prevUp = new Set();
  s.players.forEach((p, pi) => p.grid.forEach((c, i) => c.up && prevUp.add(pi + '-' + i)));

  if (s.phase === 'over' && !resultShown) { resultShown = true; setTimeout(showResult, 1600); }
}

// ---------- KI ----------
const wait = () => sleep(800 + Math.random() * 400);
async function runAI() {
  if (aiBusy || animating || !s || s.phase !== 'play' || !s.players[s.current].isAI) return;
  aiBusy = true; render();
  const game = s;
  while (s === game && s.phase === 'play' && s.players[s.current].isAI) {
    const pi = s.current, p = s.players[pi];
    await wait(); if (s !== game) break;
    const src = AI.chooseSource(s, pi, p.level);
    src === 'deck' ? await actDraw(pi) : await actTake(pi);
    await wait(); if (s !== game) break;
    const o = AI.choosePlacement(s, pi, p.level);
    if (o.type === 'swap') await actSwap(pi, o.i);
    else { await actDiscardHand(pi); await sleep(250); if (s !== game) break; await actFlip(pi, o.i); }
  }
  aiBusy = false;
  if (s === game) render();
}

// ---------- Eingaben ----------
async function guard(fn) {
  if (animating || aiBusy) return;
  animating = true;
  try { await fn(); } finally { animating = false; if (s) render(); runAI(); }
}
const myMove = () => s && s.phase === 'play' && s.current === ME && !aiBusy && !animating;

function onCell(i) {
  if (!s || animating) return;
  if (s.phase === 'setup') return guard(() => actSetupFlip(i));
  if (!myMove()) return;
  if (s.mustFlip) return guard(() => actFlip(ME, i));
  if (s.hand !== null) return guard(() => actSwap(ME, i));
}
function onSource(src) {
  if (!myMove()) return;
  if (src === 'deck' && s.hand === null && !s.mustFlip) return guard(() => actDraw(ME));
  if (src === 'discard') {
    if (s.hand !== null) return guard(() => actDiscardHand(ME));
    if (!s.mustFlip) return guard(() => actTake(ME));
  }
}

let drag = null;
document.addEventListener('pointerdown', e => {
  if (!s || animating) return;
  const src = e.target.closest('[data-drag]');
  const kind = src?.dataset.drag;
  if (kind) { drag = { kind, x: e.clientX, y: e.clientY, ghost: null, el: src }; e.preventDefault(); return; }
  const disc = e.target.closest('#discard');
  if (disc && disc.dataset.drop === 'discard') { drag = { kind: 'discardTarget', x: e.clientX, y: e.clientY }; return; }
  const cell = e.target.closest('[data-cell]');
  if (cell) drag = { kind: 'cell', i: +cell.dataset.cell, x: e.clientX, y: e.clientY };
});
document.addEventListener('pointermove', e => {
  if (!drag || !['deck', 'discard', 'hand'].includes(drag.kind)) return;
  if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
    const v = drag.kind === 'discard' ? G.topDiscard(s) : s.hand;
    drag.ghost = cardEl(v, drag.kind !== 'deck');
    drag.ghost.classList.add('ghostcard'); document.body.append(drag.ghost);
    if (drag.kind !== 'deck') drag.el.style.opacity = '.25';
  }
  if (drag.ghost) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
});
document.addEventListener('pointerup', e => {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.ghost) {
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const cell = under?.closest('[data-cell]');
    const onDisc = under?.closest('#discard');
    const i = cell ? +cell.dataset.cell : -1;
    const validCell = i >= 0 && !s.players[ME].grid[i].gone;
    const src = { rect: rectOf(d.ghost), el: d.ghost, up: d.kind !== 'deck' };
    if (d.el) d.el.style.opacity = '';
    const cancel = () => { d.ghost.remove(); render(); };
    if (!myMove()) return cancel();
    if (d.kind === 'deck') {
      if (validCell) guard(async () => { G.drawDeck(s, ME); hide = { hand: true }; render(); await actSwap(ME, i, src); });
      else if (onDisc) guard(async () => { G.drawDeck(s, ME); hide = { hand: true }; render(); await actDiscardHand(ME, src); });
      else cancel();
    } else if (d.kind === 'discard') {
      if (validCell) guard(async () => { G.takeDiscard(s, ME); hide = { hand: true }; render(); await actSwap(ME, i, src); });
      else cancel();
    } else if (d.kind === 'hand') {
      if (validCell) guard(() => actSwap(ME, i, src));
      else if (onDisc && s.handFrom === 'deck') guard(() => actDiscardHand(ME, src));
      else cancel();
    }
    return;
  }
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
  if (d.kind === 'deck' || d.kind === 'discard') onSource(d.kind);
  else if (d.kind === 'discardTarget') onSource('discard');
  else if (d.kind === 'cell') onCell(d.i);
});
document.addEventListener('pointercancel', () => {
  if (drag?.ghost) { drag.ghost.remove(); if (drag.el) drag.el.style.opacity = ''; }
  drag = null; s && render();
});

// ---------- Bildschirme ----------
function overlay(build) {
  const o = $('overlay'); o.replaceChildren();
  const box = document.createElement('div'); box.className = 'box'; o.append(box);
  build(box); o.classList.add('show');
}
const closeOverlay = () => $('overlay').classList.remove('show');
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e;
}

function nameScreen() {
  overlay(box => {
    const input = h('input', { id: 'nameInput', maxLength: 16, value: myName, autocomplete: 'off' });
    const err = h('div', { className: 'err' });
    const go = () => {
      const v = input.value.trim();
      if (!v) { err.textContent = 'Bitte gib einen Namen ein.'; return; }
      myName = v.slice(0, 16); localStorage.setItem('samueljo.name', myName); menuScreen();
    };
    input.addEventListener('keydown', e => e.key === 'Enter' && go());
    box.append(h('h1', { textContent: 'SamuelJo' }), h('p', { textContent: 'Das Kartenspiel, bei dem die kleinste Summe gewinnt.' }),
      h('label', { htmlFor: 'nameInput', textContent: 'Dein Name' }), input, err,
      h('button', { className: 'primary', textContent: 'Weiter', onclick: go }));
    setTimeout(() => input.focus(), 50);
  });
}

function menuScreen() {
  overlay(box => {
    const count = h('select', { id: 'aiCount' }, ...[1, 2, 3].map(n => h('option', { value: n, textContent: `${n} Computer-Gegner` })));
    const diff = h('select', { id: 'aiLevel' }, ...['leicht', 'mittel', 'schwer'].map(l => h('option', { value: l, textContent: cap(l), selected: l === level })));
    const hello = h('p'); hello.textContent = `Hallo ${myName}! Wie möchtest du spielen?`;
    box.append(h('h1', { textContent: 'SamuelJo' }), hello,
      h('div', { className: 'row' }, h('div', {}, h('label', { htmlFor: 'aiCount', textContent: 'Gegner' }), count),
        h('div', {}, h('label', { htmlFor: 'aiLevel', textContent: 'Schwierigkeit' }), diff)),
      h('button', { className: 'primary', textContent: 'Gegen Computer', onclick: () => { setLevel(diff.value); start(+count.value); } }),
      h('button', { textContent: 'Online spielen (folgt)', disabled: true }),
      h('button', { className: 'ghost', textContent: 'Name ändern', onclick: nameScreen }));
  });
}

const AI_NAMES = ['Computer', 'Robi', 'Kalkulus'];
function start(n) {
  document.querySelectorAll('.flyer').forEach(f => f.remove());
  const players = [{ name: myName }];
  for (let k = 0; k < n; k++) players.push({ name: n === 1 ? 'Computer' : AI_NAMES[k], isAI: true, level });
  s = G.newGame(players);
  rot = s.players.map(() => Array.from({ length: 12 }, () => +(Math.random() * 3 - 1.5).toFixed(2)));
  s.players.forEach((p, pi) => p.isAI && AI.chooseSetupFlips().forEach(i => G.setupFlip(s, pi, i)));
  prevUp = new Set(); resultShown = false; aiBusy = false; animating = false; hide = {};
  closeOverlay(); render();
}

function showResult() {
  overlay(box => {
    const r = s.result;
    const title = h('h1', { textContent: r.ranking[0].i === ME ? 'Gewonnen!' : 'Spiel vorbei' });
    const sub = h('p'); sub.textContent = `${s.players[r.closer].name} hat zuerst alles aufgedeckt.`;
    const list = h('ol', { className: 'rank' });
    r.ranking.forEach((x, k) => {
      const li = h('li'); const a = h('span'); a.textContent = `${k + 1}. ${x.name}`;
      li.append(a, h('b', { textContent: G.fmt(x.score) })); list.append(li);
    });
    box.append(title, sub, list,
      h('button', { className: 'primary', textContent: 'Nochmal spielen', onclick: () => start(s.players.length - 1) }),
      h('button', { className: 'ghost', textContent: 'Zum Tisch', onclick: closeOverlay }),
      h('button', { className: 'ghost', textContent: 'Menü', onclick: menuScreen }));
  });
}

function setLevel(l) {
  level = l; localStorage.setItem('samueljo.level', l);
  document.querySelectorAll('#diff button').forEach(b => b.classList.toggle('on', b.dataset.l === l));
  if (s) { s.players.forEach(p => p.isAI && (p.level = l)); render(); }
}
document.querySelectorAll('#diff button').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.l)));
$('btnMenu').addEventListener('click', menuScreen);
setLevel(level);
myName ? menuScreen() : nameScreen();
