// SamuelJo – Darstellung, Animationen, Bedienung (Antippen + Drag & Drop), Spielablauf gegen KI und online
import * as G from './game.js?v=202612251506';
import * as AI from './ai.js?v=202612251506';
import * as NET from './net.js?v=202612251506';

// Version: muss mit <meta name="build"> in index.html übereinstimmen (scripts/neue-version.mjs setzt beides).
// Hat der Browser eine alte Seite mit neuem Code (oder umgekehrt) im Zwischenspeicher, einmal frisch laden.
const BUILD = '202612251506';
{
  const pageBuild = document.querySelector('meta[name=build]')?.content;
  if (pageBuild !== BUILD && sessionStorage.getItem('samueljo.reload') !== BUILD) {
    sessionStorage.setItem('samueljo.reload', BUILD);
    const u = new URL(location.href); u.searchParams.set('v', BUILD); location.replace(u);
    throw new Error('Alte Version im Zwischenspeicher – lade neu');
  }
}

const $ = id => document.getElementById(id);
let ME = 0;          // eigener Platz im Spiel (Host und Einzelspiel: 0)
let net = null;      // Online: { role:'host'|'client', link, code, ... }
const isClient = () => net?.role === 'client';
const isHostGame = () => net?.role === 'host' && net.inGame;
const HAND_ROT = 6, DISC_ROT = -2;
let s = null, rot = [], prevUp = new Set(), fading = new Set(), endHold = new Set(), endShown = false, aiBusy = false, animating = false, resultShown = false;
let solo = false; // läuft gerade ein Spiel gegen den Computer (nicht online)?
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
    // Vorderseite: oben die Zahl, unten die Katze der Kartenfarbe
    const cat = document.createElement('div'); cat.className = 'cat';
    inner.append(cat);
    const n = document.createElement('div'); n.className = 'n'; n.textContent = G.fmt(v); d.append(n);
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
  // Im Hintergrund-Tab bremst der Browser Animationen und Timer stark: dann sofort fertig,
  // damit Online-Spiele weiterlaufen. Sonst Timeout als Absicherung.
  f.done = document.hidden ? Promise.resolve(f)
    : Promise.race([Promise.all([a1.finished, a2.finished, sh.finished]), sleep(dur + 200)]).then(() => f);
  return f;
}
const rectOf = el => el.getBoundingClientRect();
const posEl = (pi, i) => document.querySelector(`[data-pos="${pi}-${i}"]`);


// Host: Spielzüge an alle Mitspieler melden (vor der Zustandsänderung bzw. direkt danach,
// immer bevor der neue Zustand verschickt wird). Enthält nur Werte, die gerade sichtbar werden.
function emit(ev) {
  if (!isHostGame()) return;
  for (const seat of net.seats) if (seat.kind === 'human' && seat.connected) net.link.send(seat.id, { t: 'ev', ev });
}
function doDraw(pi) { if (!G.drawDeck(s, pi)) return false; emit({ a: 'draw', pi, v: s.hand }); return true; }
function doTake(pi) { if (!G.takeDiscard(s, pi)) return false; emit({ a: 'take', pi }); return true; }

// Karte im Raster umdrehen (Aufdecken beim Start oder nach dem Ablegen)
async function actReveal(pi, i, apply, kind = 'flip') {
  const cell = posEl(pi, i), r = rot[pi][i], cr = rectOf(cell), v = s.players[pi].grid[i].v;
  emit({ a: kind, pi, i, v });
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
  if (!doDraw(pi)) return false;
  src?.el?.remove();
  hide = { hand: true }; render();
  const f = fly({ from, to, v: s.hand, fromUp: false, toUp: true, fromRot: src ? 5 : 1, toRot: HAND_ROT });
  await f.done; hide = {}; render(); f.remove();
  return true;
}

async function actTake(pi) {
  const from = rectOf($('discard')), to = rectOf($('hand'));
  if (!doTake(pi)) return false;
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
  emit({ a: 'discardHand', pi });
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
  emit({ a: 'swap', pi, i, old: oldV });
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

async function actSetupFlip(i, pi = ME) {
  const p = s.players[pi], c = p?.grid[i];
  if (s.phase !== 'setup' || !c || p.setupFlips >= 2 || c.up) return false;
  await actReveal(pi, i, () => G.setupFlip(s, pi, i), 'setup');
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
    if (c.gone && !fading.has(key) && !endHold.has(key)) { el = document.createElement('div'); el.className = 'gap'; }
    else {
      el = cardEl(c.v, shown(c), rot[pi][i]);
      if (s.phase === 'over' && c.up && !prevUp.has(key) && (!c.gone || endHold.has(key))) {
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
  if (p.away) nm.append(document.createTextNode(' · getrennt'));
  const pill = document.createElement('span'); pill.className = 'pill';
  pill.append(h('span', { className: 'pl', textContent: 'Summe' })); const sb = document.createElement('b'); sb.textContent = G.fmt(G.visibleSum(p)); pill.append(sb);
  foot.append(nm, pill);
  wrap.append(grid, foot);
  return wrap;
}
const cap = t => t[0].toUpperCase() + t.slice(1);
// Online-Clients kennen verdeckte Werte nicht (null): solche Karten bleiben verdeckt
const shown = c => c.up && c.v !== null && c.v !== undefined;

function myTargets() {
  const t = { cells: new Set(), deck: false, discard: false, hand: false };
  if (!s || animating || pending) return t;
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
  if (s.phase === 'setup') return me.setupFlips >= 2 ? 'Warte, bis alle 2 Karten aufgedeckt haben …'
    : `${me.name}, decke ${2 - me.setupFlips} Karte${me.setupFlips === 1 ? '' : 'n'} auf`;
  if (s.phase === 'over') return 'Spiel beendet';
  if (s.current !== ME) return s.players[s.current].away
    ? `Warte auf ${s.players[s.current].name} – Verbindung unterbrochen …`
    : `${s.players[s.current].name} ist dran …`;
  if (s.mustFlip) return `${me.name}, decke eine verdeckte Karte auf`;
  if (s.hand === null) return `${me.name}, du bist dran: Karte ziehen`;
  return s.handFrom === 'deck' ? 'In der Hand – auf eine Karte ziehen oder ablegen' : 'In der Hand – auf eine Karte ziehen';
}

// Spielende: Linien, die erst durch das Umdrehen entstehen, kurz zeigen und dann ausblenden
function endLinesStep() {
  if (s?.phase !== 'over' || endShown || !s.endLines?.length) return;
  endShown = true;
  endHold = new Set(s.endLines.map(x => x.pi + '-' + x.k));
  setTimeout(() => { fading = endHold; endHold = new Set(); render();
    setTimeout(() => { fading = new Set(); render(); }, 650); }, 1100);
}

function render() {
  endLinesStep();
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

  updDiff();

  prevUp = new Set();
  s.players.forEach((p, pi) => p.grid.forEach((c, i) => shown(c) && prevUp.add(pi + '-' + i)));

  if (s.phase === 'over' && !resultShown) { resultShown = true; setTimeout(showResult, s.endLines?.length ? 2600 : 1600); }
  sendStates();
}

// ---------- KI ----------
// Getrennte Online-Spieler: das Spiel wartet, bis sie zurück sind (kein Computer-Ersatz)
const isBot = p => p.isAI;
const botLevel = p => p.level;
const wait = () => sleep(800 + Math.random() * 400);
async function runAI() {
  if (isClient() || aiBusy || animating || !s) return;
  if (s.phase !== 'play' || !isBot(s.players[s.current])) return;
  aiBusy = true; render();
  const game = s;
  while (s === game && s.phase === 'play' && isBot(s.players[s.current])) {
    const pi = s.current, p = s.players[pi];
    await wait(); if (s !== game) break;
    const src = AI.chooseSource(s, pi, botLevel(p));
    src === 'deck' ? await actDraw(pi) : await actTake(pi);
    await wait(); if (s !== game) break;
    const o = AI.choosePlacement(s, pi, botLevel(p));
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
const myMove = () => s && s.phase === 'play' && s.current === ME && !aiBusy && !animating && !pending;

// Online-Client: Züge nicht selbst ausführen, sondern an den Host schicken.
// Bis die Antwort kommt, ist die Bedienung gesperrt (pending).
let pending = false, pendingTimer = 0;
function sendAct(...acts) {
  for (const a of acts) net.link.send({ t: 'act', ...a });
  pending = true; clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => { pending = false; s && render(); }, 4000);
  render();
}
function clearPending() { pending = false; clearTimeout(pendingTimer); }

function onCell(i) {
  if (!s || animating || pending) return;
  if (s.phase === 'setup') {
    if (isClient()) { const c = s.players[ME].grid[i]; if (!c.up && s.players[ME].setupFlips < 2) sendAct({ a: 'setup', i }); return; }
    return guard(() => actSetupFlip(i));
  }
  if (!myMove()) return;
  if (s.mustFlip) return isClient() ? sendAct({ a: 'flip', i }) : guard(() => actFlip(ME, i));
  if (s.hand !== null) return isClient() ? sendAct({ a: 'swap', i }) : guard(() => actSwap(ME, i));
}
function onSource(src) {
  if (!myMove()) return;
  if (src === 'deck' && s.hand === null && !s.mustFlip) return isClient() ? sendAct({ a: 'draw' }) : guard(() => actDraw(ME));
  if (src === 'discard') {
    if (s.hand !== null) return isClient() ? sendAct({ a: 'discardHand' }) : guard(() => actDiscardHand(ME));
    if (!s.mustFlip) return isClient() ? sendAct({ a: 'take' }) : guard(() => actTake(ME));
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
    if (isClient()) {
      // Online: Aktionen an den Host; die Animation kommt mit seiner Antwort
      const acts = d.kind === 'deck' ? (validCell ? [{ a: 'draw' }, { a: 'swap', i }] : onDisc ? [{ a: 'draw' }, { a: 'discardHand' }] : null)
        : d.kind === 'discard' ? (validCell ? [{ a: 'take' }, { a: 'swap', i }] : null)
        : validCell ? [{ a: 'swap', i }] : onDisc && s.handFrom === 'deck' ? [{ a: 'discardHand' }] : null;
      d.ghost.remove();
      if (acts) sendAct(...acts); else render();
      return;
    }
    if (d.kind === 'deck') {
      if (validCell) guard(async () => { doDraw(ME); hide = { hand: true }; render(); await actSwap(ME, i, src); });
      else if (onDisc) guard(async () => { doDraw(ME); hide = { hand: true }; render(); await actDiscardHand(ME, src); });
      else cancel();
    } else if (d.kind === 'discard') {
      if (validCell) guard(async () => { doTake(ME); hide = { hand: true }; render(); await actSwap(ME, i, src); });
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
  const o = $('overlay'); o.replaceChildren(); o.onclick = null;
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
      myName = v.slice(0, 16); localStorage.setItem('samueljo.name', myName);
      if (inviteCode) { const c = inviteCode; inviteCode = ''; joinRoom(c); } else menuScreen();
    };
    input.addEventListener('keydown', e => e.key === 'Enter' && go());
    const sub = h('p');
    sub.textContent = inviteCode ? `Du wurdest in den Raum ${inviteCode} eingeladen. Wie heisst du?` : 'Skyjo von Samuel Harisch Manuel';
    box.append(h('h1', { textContent: 'SamuelJo' }), sub,
      h('label', { htmlFor: 'nameInput', textContent: 'Dein Name' }), input, err,
      h('button', { className: 'primary', textContent: inviteCode ? 'Beitreten' : 'Weiter', onclick: go }));
    setTimeout(() => input.focus(), 50);
  });
}

// Schwierigkeit nur zeigen, wenn ein Computer mitspielt (oder mitspielen kann): nicht in Räumen ohne Computer
function updDiff() {
  let show = true;
  if (net) show = net.role === 'host' && (net.inGame ? !!s?.players.some(p => p.isAI) : !!net.seats?.some(x => x.kind === 'ai'));
  const box = $('diffBox'); if (box) box.hidden = !show;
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
      h('button', { textContent: 'Online mit Freunden', onclick: onlineScreen }));
    // Läuft ein Spiel: zuerst „Zurück zum Tisch“, Verlauf und Raum-Code, danach die Optionen für ein neues Spiel
    const top = [], mine = s && (solo || net), running = mine && s.phase !== 'over';   // verlassene Online-Spiele zählen nicht
    if (running) top.push(h('button', { className: 'primary', textContent: 'Zurück zum Tisch', onclick: closeOverlay }));
    top.push(h('h3', { className: 'mh', textContent: 'Wer ist online' }), h('div', { className: 'who' }));
    if (mine && s.log.length) {
      // Verlauf: was bisher passiert ist (neuestes oben)
      const log = h('ul', { className: 'log menulog' });
      for (const l of s.log.slice(0, 40)) { const li = document.createElement('li'); li.textContent = l; log.append(li); }
      top.push(h('h3', { className: 'mh', textContent: 'Verlauf' }), log);
    }
    if (net?.code) {
      const code = h('div', { className: 'roomcode' }); code.textContent = net.code;
      top.push(h('h3', { className: 'mh', textContent: 'Raum-Code' }), code);
      if (net.role === 'host') { const b = h('button', { textContent: inviteLabel() }); b.onclick = () => copyInvite(b); top.push(b); }
    }
    if (running) {
      // Läuft ein Spiel: nur „Zurück zum Tisch“ ist grün, und Tippen neben das Blatt schliesst das Menü
      box.querySelector('button.primary').className = '';
      $('overlay').onclick = e => e.target === e.currentTarget && closeOverlay();
    }
    box.querySelector('.row').before(...top, h('h3', { className: 'mh', textContent: 'Neues Spiel' }));
    if (net) box.append(h('button', { className: 'ghost', textContent: 'Raum verlassen', onclick: () => { leaveOnline(); menuScreen(); } }));
    box.append(h('button', { className: 'ghost', textContent: 'Name ändern', onclick: nameScreen }));
    renderWho();
  });
}

const AI_NAMES = ['Computer', 'Robi', 'Kalkulus'];
function start(n) {
  leaveOnline();
  const players = [{ name: myName }];
  for (let k = 0; k < n; k++) players.push({ name: n === 1 ? 'Computer' : AI_NAMES[k], isAI: true, level });
  solo = true;
  begin(G.newGame(players));
  s.players.forEach((p, pi) => p.isAI && AI.chooseSetupFlips().forEach(i => G.setupFlip(s, pi, i)));
  render();
}
// Neues Spiel auf den Tisch legen (lokal, als Host oder als Client)
function begin(state, rotation = null) {
  document.querySelectorAll('.flyer, .ghostcard').forEach(f => f.remove());
  s = state;
  rot = rotation || s.players.map(() => Array.from({ length: 12 }, () => +(Math.random() * 3 - 1.5).toFixed(2)));
  prevUp = new Set(); endHold = new Set(); endShown = false; resultShown = false; aiBusy = false; animating = false; hide = {}; drag = null;
  clearPending();
  closeOverlay(); fitPhone(); render();
}

// ---------- Tisch-Deko ----------
// Der ganze Tisch voller Katzen: Raster mit Zufallsversatz, alle 10 Katzen gemischt, passt sich der Grösse an
const DEKO_N = 10;
function placeDeko() {
  const box = $('deko'), W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  const step = W < 600 ? 70 : 95;
  const cols = Math.ceil(W / step) + 1, rows = Math.ceil(H / step) + 1;
  const frag = document.createDocumentFragment();
  let bag = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    // Katze 1 (die sabbernde) kommt doppelt in den Beutel, damit man sie öfter sieht
    if (!bag.length) bag = [0, ...Array(DEKO_N).keys()].sort(() => Math.random() - .5);
    const i = document.createElement('i');
    const size = step * (0.85 + Math.random() * 0.5);
    const x = (c - 0.5 + (r % 2) * 0.5) * step + (Math.random() - .5) * step * .35;
    const y = (r - 0.5) * step + (Math.random() - .5) * step * .35;
    Object.assign(i.style, { left: x + 'px', top: y + 'px', width: size + 'px', height: size + 'px',
      backgroundImage: `url(katzen/deko-${bag.pop() + 1}.png)`, transform: `rotate(${(Math.random() * 50 - 25).toFixed(1)}deg)` });
    frag.append(i);
  }
  box.replaceChildren(frag);
}
let dekoW = 0, dekoH = 0;
function refitDeko() {
  const b = $('deko');
  // nur neu legen, wenn der Tisch deutlich grösser wurde (sonst flackert es beim Scrollen am Handy)
  if (b.clientWidth > dekoW + 40 || b.clientHeight > dekoH + 40) { dekoW = b.clientWidth; dekoH = b.clientHeight; placeDeko(); }
}
refitDeko();
addEventListener('resize', refitDeko);
new ResizeObserver(refitDeko).observe($('table'));

// ---------- Handy-Layout ----------
// Auf schmalen Bildschirmen (iPhone hochkant) die Kartengrössen so wählen, dass Gegner, Stapel und
// eigenes Raster zusammen genau in die sichtbare Höhe passen (Safari-Leisten abgezogen).
const phoneMQ = matchMedia('(max-width: 600px)');
const VARS = ['--cw', '--ch', '--sw', '--sh', '--pw', '--ph', '--tableH', '--oppW'];
function fitPhone() {
  const root = document.documentElement.style;
  if (!phoneMQ.matches) { VARS.forEach(k => root.removeProperty(k)); return; }
  const vh = window.visualViewport?.height || innerHeight;
  const head = document.querySelector('.top').getBoundingClientRect().height;
  const H = vh - head, W = innerWidth - 24;
  const n = Math.max(1, (s?.players.length || 2) - 1);
  const cwWidth = W / 4.55;                                 // 4 Karten + Abstände in der Breite
  const swWidth = (W - (n - 1) * 10) / n / 4.45;            // Gegner nebeneinander
  const k = 0.55;                                           // Gegnerkarten höchstens 55 % so gross
  // Höhe: Gegner 4.49·sw + Stapel 1.12·cw + eigenes Raster 4.55·cw + Namen/Abstände ≈ 120 px
  let cw = Math.min(cwWidth, (H - 120) / (5.67 + 4.49 * k));
  const sw = Math.min(k * cw, swWidth);
  cw = Math.max(44, Math.min(cwWidth, (H - 120 - 4.49 * sw) / 5.67));
  const px = v => v.toFixed(1) + 'px';
  root.setProperty('--cw', px(cw)); root.setProperty('--ch', px(cw / 0.712));
  root.setProperty('--sw', px(sw)); root.setProperty('--sh', px(sw / 0.712));
  root.setProperty('--pw', px(cw * 0.8)); root.setProperty('--ph', px(cw * 0.8 / 0.712));
  root.setProperty('--tableH', px(H));
  // Gegner-Spalte: so breit wie die Karten, aber Platz für den Namen, wenn genug Breite da ist
  root.setProperty('--oppW', px(Math.max(sw * 4.42, Math.min(170, (W - (n - 1) * 10) / n))));
}
let fitTimer = 0;
const refit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { fitPhone(); s && !animating && render(); }, 120); };
addEventListener('resize', refit);
window.visualViewport?.addEventListener('resize', refit);
addEventListener('orientationchange', refit);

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
    box.append(title, sub, list);
    if (isClient()) {
      const w = h('p'); w.textContent = `Warte, bis ${s.players[0].name} eine neue Runde startet …`; box.append(w);
    } else {
      box.append(h('button', { className: 'primary', textContent: 'Nochmal spielen',
        onclick: () => (net ? hostStartGame() : start(s.players.length - 1)) }));
    }
    box.append(h('button', { className: 'ghost', textContent: 'Zum Tisch', onclick: closeOverlay }),
      h('button', { className: 'ghost', textContent: 'Menü', onclick: menuScreen }));
  });
}

function setLevel(l) {
  level = l; localStorage.setItem('samueljo.level', l);
  document.querySelectorAll('#diff button').forEach(b => b.classList.toggle('on', b.dataset.l === l));
  if (s && !isClient()) { s.players.forEach(p => p.isAI && (p.level = l)); render(); }
  if (net?.role === 'host' && !net.inGame) lobbyScreen();
}

// ================= Online =================
// Ablauf: Host erstellt Raum (4-stelliger Code) → Freunde treten per Code oder Link bei → Lobby
// → Host startet. Der Host prüft jeden Zug und schickt jedem nur, was er sehen darf.
let inviteCode = '';
const clientId = sessionStorage.getItem('samueljo.cid') || Math.random().toString(36).slice(2, 12);
sessionStorage.setItem('samueljo.cid', clientId);
const inviteLink = code => location.origin + location.pathname + '?raum=' + code;

function leaveOnline() {
  if (!net) return;
  net.link?.destroy();
  waitingForCode.forEach(id => people.post(id, { t: 'no', busy: true })); waitingForCode = [];
  net = null; ME = 0; clearPending();
  if (location.search.includes('raum=')) history.replaceState(null, '', location.pathname);
  renderOnlinePanel();
}

function onlineScreen() {
  overlay(box => {
    const input = h('input', { id: 'codeInput', maxLength: 4, autocomplete: 'off', placeholder: 'z. B. K7QF' });
    input.style.textTransform = 'uppercase'; input.style.letterSpacing = '.3em'; input.style.textAlign = 'center';
    const err = h('div', { className: 'err' });
    const go = () => {
      const c = NET.cleanCode(input.value);
      if (!NET.validCode(c)) { err.textContent = 'Der Code hat 4 Zeichen (Buchstaben und Ziffern).'; return; }
      joinRoom(c);
    };
    input.addEventListener('keydown', e => e.key === 'Enter' && go());
    box.append(h('h1', { textContent: 'Online' }),
      h('p', { textContent: 'Erstelle einen Raum und schick deinen Freunden den Code oder den Link.' }),
      h('button', { className: 'primary', textContent: 'Raum erstellen', onclick: createRoom }),
      h('div', { className: 'or', textContent: 'oder einem Raum beitreten' }),
      h('label', { htmlFor: 'codeInput', textContent: 'Raum-Code' }), input, err,
      h('button', { textContent: 'Beitreten', onclick: go }),
      h('button', { className: 'ghost', textContent: 'Zurück', onclick: menuScreen }),
      h('h3', { className: 'mh', textContent: 'Wer ist online' }), h('div', { className: 'who' }));
    renderWho();
  });
}

function messageScreen(title, text, buttons = [['Zum Menü', () => { leaveOnline(); menuScreen(); }]]) {
  overlay(box => {
    const p = h('p'); p.textContent = text;
    box.append(h('h1', { textContent: title }), p,
      ...buttons.map(([t, fn], k) => h('button', { className: k ? 'ghost' : 'primary', textContent: t, onclick: fn })));
  });
}

// Auf Handys (Touch) das Teilen-Menü öffnen (WhatsApp, Nachrichten …), sonst Link kopieren
const canShare = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
const inviteLabel = () => (canShare() ? 'Einladung teilen' : 'Einladungslink kopieren');
function copyInvite(btn) {
  const url = inviteLink(net.code);
  if (canShare()) {
    navigator.share({ title: 'SamuelJo', text: `Spiel SamuelJo mit mir! Raum-Code: ${net.code}`, url }).catch(() => {});
    return;
  }
  const done = () => { const t = btn.textContent; btn.textContent = 'Link kopiert'; setTimeout(() => (btn.textContent = t), 1600); };
  navigator.clipboard?.writeText(url).then(done, () => window.prompt('Link kopieren:', url)) ?? window.prompt('Link kopieren:', url);
}

// Seitenleiste "Mit Freunden spielen"
function renderOnlinePanel() {
  const box = $('online'); box.replaceChildren();
  updDiff();
  if (!net) {
    box.append(h('div', { className: 'note', textContent: 'Spiel mit bis zu 3 Freunden über einen 4-stelligen Code oder Link.' }),
      h('button', { className: 'wide', textContent: 'Raum erstellen', onclick: createRoom }),
      h('button', { className: 'wide ghost', textContent: 'Mit Code beitreten', onclick: onlineScreen }));
    return;
  }
  if (!net.code) { box.append(h('div', { className: 'note', textContent: 'Verbinde …' })); return; }
  const code = h('div', { className: 'roomcode' }); code.textContent = net.code;
  const info = h('div', { className: 'note' });
  if (net.role === 'host') {
    const n = net.seats.filter(x => x.kind !== 'ai' && x.connected !== false).length;
    info.textContent = `Raum-Code · ${n} ${n === 1 ? 'Person' : 'Personen'} verbunden`;
    const b = h('button', { className: 'wide primary', textContent: inviteLabel() });
    b.onclick = () => copyInvite(b);
    box.append(info, code, b);
  } else {
    info.textContent = 'Verbunden mit Raum';
    box.append(info, code);
  }
}

// ---------- Host ----------
function createRoom() {
  leaveOnline();
  net = { role: 'host', code: null, inGame: false, seats: [{ kind: 'me', name: myName, connected: true }] };
  overlay(box => box.append(h('h1', { textContent: 'Online' }), h('p', { textContent: 'Raum wird erstellt …' })));
  renderOnlinePanel();
  try {
    const mine = net;
    net.link = NET.host({
      onReady: code => { if (net !== mine) return; net.code = code; renderOnlinePanel(); if (!net.inGame) lobbyScreen(); sendCodes(); },
      onJoin: () => {},
      onData: (id, d) => net === mine && hostData(id, d),
      onLeave: id => net === mine && hostLeave(id),
      onError: text => net === mine && messageScreen('Fehler', text),
    });
  } catch (e) { messageScreen('Fehler', e.message); }
}

function lobbySeats() {
  return net.seats.map(x => ({ name: x.kind === 'ai' ? `${x.name} (Computer)` : x.name, host: x.kind === 'me' }));
}
function broadcastLobby() {
  net.seats.forEach((x, k) => x.kind === 'human' && net.link.send(x.id, { t: 'lobby', code: net.code, players: lobbySeats(), you: k }));
  if (!net.inGame) lobbyScreen();
  renderOnlinePanel();
}

function lobbyScreen() {
  updDiff();
  if (!net) return;
  overlay(box => {
    const code = h('div', { className: 'roomcode big' }); code.textContent = net.code || '····';
    const link = h('input', { value: net.code ? inviteLink(net.code) : '', readOnly: true, id: 'inviteInput' });
    link.addEventListener('focus', () => link.select());
    const copy = h('button', { className: 'primary', textContent: inviteLabel() }); copy.onclick = () => copyInvite(copy);
    const list = h('ul', { className: 'plist' });
    net.seats.forEach((x, k) => {
      const li = h('li'); const nm = h('span');
      nm.textContent = x.kind === 'ai' ? `${x.name} · Computer (${cap(level)})` : x.name + (x.kind === 'me' ? ' (du, Host)' : '');
      li.append(nm);
      if (x.kind === 'ai') li.append(h('button', { className: 'mini', textContent: 'Entfernen', onclick: () => { net.seats.splice(k, 1); broadcastLobby(); } }));
      list.append(li);
    });
    for (let k = net.seats.length; k < 4; k++) list.append(h('li', { className: 'free', textContent: 'Freier Platz – warte auf Mitspieler …' }));
    const addAI = h('button', { textContent: 'Computer hinzufügen', disabled: net.seats.length >= 4,
      onclick: () => {
        const used = new Set(net.seats.map(x => x.name));
        net.seats.push({ kind: 'ai', name: AI_NAMES.find(n => !used.has(n)) || 'Computer' }); broadcastLobby();
      } });
    const go = h('button', { className: 'primary', textContent: 'Spiel starten', disabled: net.seats.length < 2, onclick: hostStartGame });
    box.append(h('h1', { textContent: 'Dein Raum' }),
      h('p', { textContent: 'Schick deinen Freunden den Code oder den Link. Sie erscheinen hier, sobald sie beitreten.' }),
      code, h('label', { htmlFor: 'inviteInput', textContent: 'Einladungslink' }), link, copy, list,
      h('div', { className: 'row' }, addAI, go),
      h('button', { className: 'ghost', textContent: 'Raum schliessen', onclick: () => { leaveOnline(); menuScreen(); } }));
  });
}

function snapFor() {
  return {
    players: s.players.map(p => ({ name: p.name, isAI: p.isAI, level: p.level, away: !!p.away, setupFlips: p.setupFlips,
      grid: p.grid.map(c => ({ v: c.up || c.gone ? c.v : null, up: c.up, gone: c.gone })) })),
    deckN: s.deck.length, discard: s.discard, current: s.current, phase: s.phase,
    hand: s.hand, handFrom: s.handFrom, mustFlip: s.mustFlip, log: s.log.slice(0, 40), result: s.result, endLines: s.endLines || [],
  };
}
// Nach jeder Darstellung: geänderten Zustand an alle verbundenen Mitspieler schicken
function sendStates() {
  if (!isHostGame()) return;
  const str = JSON.stringify(snapFor());
  for (const x of net.seats) {
    if (x.kind !== 'human' || !x.connected || x.last === str) continue;
    x.last = str; net.link.send(x.id, { t: 'state', state: JSON.parse(str) });
  }
}

function hostStartGame() {
  if (!net || net.role !== 'host') return;
  net.seats = net.seats.filter(x => x.kind !== 'human' || x.connected);
  if (net.seats.length < 2) { lobbyScreen(); return; }
  net.inGame = true; solo = false;
  begin(G.newGame(net.seats.map(x => ({ name: x.name, isAI: x.kind === 'ai', level }))));
  s.players.forEach((p, pi) => p.isAI && AI.chooseSetupFlips().forEach(i => G.setupFlip(s, pi, i)));
  s.log.unshift('Online-Spiel gestartet.');
  net.seats.forEach((x, k) => { x.last = null; if (x.kind === 'human') net.link.send(x.id, { t: 'start', me: k, rot, state: snapFor() }); });
  renderOnlinePanel(); render();
}

function hostData(id, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hello') {
    const name = String(d.name || '').trim().slice(0, 16) || 'Gast';
    const cid = String(d.cid || '').slice(0, 20);
    // Wiederverbinden: gleicher Browser-Tab (cid) bekommt seinen alten Platz zurück
    const back = net.seats.findIndex(x => x.kind === 'human' && x.cid === cid);
    if (back >= 0 && net.inGame && s) {
      const x = net.seats[back]; x.id = id; x.connected = true; x.last = null;
      s.players[back].away = false;
      s.log.unshift(`${x.name} ist wieder da.`);
      net.link.send(id, { t: 'start', me: back, rot, state: snapFor() });
      x.last = JSON.stringify(snapFor());
      render(); renderOnlinePanel();
      return;
    }
    if (net.inGame) return net.link.kick(id, { t: 'reject', text: 'Das Spiel in diesem Raum läuft schon.' });
    if (back < 0 && net.seats.length >= 4) return net.link.kick(id, { t: 'reject', text: 'Der Raum ist voll (4 Spieler).' });
    if (back >= 0) Object.assign(net.seats[back], { id, name, connected: true });
    else net.seats.push({ kind: 'human', id, cid, name, connected: true });
    return broadcastLobby();
  }
  if (d.t === 'act') {
    const pi = net.seats.findIndex(x => x.kind === 'human' && x.id === id);
    if (pi >= 0 && net.inGame) queueRemote(pi, d);
  }
}

// Züge der Mitspieler der Reihe nach ausführen (mit denselben Animationen wie lokal)
let remoteQ = Promise.resolve();
function queueRemote(pi, d) {
  const game = s;
  remoteQ = remoteQ.then(async () => {
    while ((animating || aiBusy) && s === game) await sleep(40);
    if (s !== game || !net?.inGame) return;
    animating = true;
    let ok = false;
    try { ok = await remoteAct(pi, d); } catch (e) { console.error(e); }
    finally { animating = false; render(); runAI(); }
    if (!ok) net.link.send(net.seats[pi].id, { t: 'nope' });
  });
}
async function remoteAct(pi, d) {
  const i = Number.isInteger(d.i) && d.i >= 0 && d.i < 12 ? d.i : -1;
  switch (d.a) {
    case 'setup': return i >= 0 && actSetupFlip(i, pi);
    case 'draw': return s.current === pi && actDraw(pi);
    case 'take': return s.current === pi && actTake(pi);
    case 'discardHand': return s.current === pi && actDiscardHand(pi);
    case 'swap': return i >= 0 && actSwap(pi, i);
    case 'flip': return i >= 0 && actFlip(pi, i);
    default: return false;
  }
}

function hostLeave(id) {
  const k = net.seats.findIndex(x => x.kind === 'human' && x.id === id);
  if (k < 0) return;
  const x = net.seats[k];
  if (!net.inGame) { net.seats.splice(k, 1); broadcastLobby(); return; }
  x.connected = false;
  if (s && s.phase !== 'over') {
    s.players[k].away = true;
    s.log.unshift(`${x.name} hat die Verbindung verloren. Das Spiel wartet, bis ${x.name} zurück ist.`);
    render();
  }
  renderOnlinePanel();
}

// ---------- Client ----------
function joinRoom(code, again = false) {
  leaveOnline();
  net = { role: 'client', code, inGame: false };
  history.replaceState(null, '', location.pathname + '?raum=' + code);
  overlay(box => {
    const p = h('p'); p.textContent = again ? 'Verbindung unterbrochen – verbinde neu …' : `Verbinde mit Raum ${code} …`;
    box.append(h('h1', { textContent: 'Online' }), p,
      h('button', { className: 'ghost', textContent: 'Abbrechen', onclick: () => { leaveOnline(); menuScreen(); } }));
  });
  renderOnlinePanel();
  const mine = net;
  try {
    net.link = NET.join(code, {
      onOpen: () => net === mine && net.link.send({ t: 'hello', name: myName, cid: clientId }),
      onData: d => net === mine && clientData(d),
      onClose: () => net === mine && hostGone(),
      onError: text => net === mine && messageScreen('Keine Verbindung', text, [
        ['Nochmal versuchen', () => joinRoom(code)], ['Zum Menü', () => { leaveOnline(); menuScreen(); }]]),
    });
  } catch (e) { messageScreen('Fehler', e.message); }
}
// Automatisch neu verbinden (z. B. nach kurzem App-Wechsel auf dem iPhone), höchstens 2-mal hintereinander
let autoRetries = 0;
function hostGone() {
  const name = s && net?.inGame ? s.players[0].name : 'Der Host';
  net.link = null;
  if (net.inGame && autoRetries < 2) { autoRetries++; const c = net.code; setTimeout(() => joinRoom(c, true), 1500); return; }
  messageScreen('Verbindung beendet', `${name} hat das Spiel verlassen oder die Verbindung ist abgebrochen.`, [
    ['Erneut verbinden', () => joinRoom(net.code)], ['Zum Menü', () => { leaveOnline(); menuScreen(); }]]);
}

// Nachrichten des Hosts strikt der Reihe nach abarbeiten (Animationen nacheinander)
let clientQ = Promise.resolve();
function clientData(d) {
  if (d.t === 'bye') { net.link?.destroy(); return hostGone(); }
  if (d.t === 'reject') { const c = net.code; leaveOnline(); return messageScreen('Beitreten nicht möglich', `${d.text} (Raum ${c})`); }
  if (d.t === 'nope') { clearPending(); return s && render(); }
  const mine = net;
  clientQ = clientQ.then(() => net === mine && clientStep(d)).catch(e => console.error(e));
}
const fromSnap = st => ({ ...st, deck: Array(st.deckN).fill(null), lastLines: [], rng: Math.random });

async function clientStep(d) {
  if (d.t === 'lobby') { if (!net.inGame) clientLobby(d); return; }
  if (d.t === 'start') {
    net.inGame = true; solo = false; ME = d.me; autoRetries = 0;
    begin(fromSnap(d.state), d.rot);
    renderOnlinePanel();
    return;
  }
  if (!s) return;
  if (d.t === 'state') {
    s = fromSnap(d.state); clearPending(); render();
    return;
  }
  if (d.t === 'ev') {
    clearPending();
    animating = true;
    try { await replay(d.ev); } finally { animating = false; }
  }
}

// Zug des Hosts nachspielen: fehlende (bisher verdeckte) Werte eintragen, dann dieselbe Animation
async function replay(ev) {
  const p = s.players[ev.pi];
  if (!p) return;
  switch (ev.a) {
    case 'draw':
      if (!s.deck.length) { const top = s.discard.pop(); s.deck = s.discard.map(() => null); s.discard = [top]; }
      if (!s.deck.length) s.deck = [null];
      s.deck[s.deck.length - 1] = ev.v;
      return actDraw(ev.pi);
    case 'take': return actTake(ev.pi);
    case 'discardHand': return actDiscardHand(ev.pi);
    case 'swap': p.grid[ev.i].v = ev.old; return actSwap(ev.pi, ev.i);
    case 'flip': p.grid[ev.i].v = ev.v; return actFlip(ev.pi, ev.i);
    case 'setup': p.grid[ev.i].v = ev.v; return actSetupFlip(ev.i, ev.pi);
  }
}

function clientLobby(d) {
  overlay(box => {
    const code = h('div', { className: 'roomcode big' }); code.textContent = d.code;
    const list = h('ul', { className: 'plist' });
    d.players.forEach((x, k) => {
      const li = h('li'); const nm = h('span');
      nm.textContent = x.name + (x.host ? ' (Host)' : '') + (k === d.you ? ' (du)' : '');
      li.append(nm); list.append(li);
    });
    const host = d.players.find(x => x.host)?.name || 'der Host';
    if (net) net.hostName = host;
    const p = h('p'); p.textContent = `Du bist drin! Warte, bis ${host} das Spiel startet.`;
    box.append(h('h1', { textContent: 'Raum' }), p, code, list,
      h('button', { className: 'ghost', textContent: 'Raum verlassen', onclick: () => { leaveOnline(); menuScreen(); } }));
  });
}

// ---------- Wer ist online: Liste, Anfragen, Annehmen/Ablehnen ----------
const ASK_MS = 45000;            // so lange bleibt eine Anfrage offen
let online = [];                 // alle anderen Verbindungen: { id, n, st, p, mit }
let who = [];                    // davon angezeigt: ohne den eigenen Namen (zweiter Tab, eigenes Handy …)
const asked = new Map();         // von mir gestellte Anfragen: id -> 'wait' | Text der Antwort
const askTimers = new Map();
let incoming = [];               // Anfragen an mich: { id, n, timer }
let waitingForCode = [];         // angenommen, Raum wird noch erstellt

const people = NET.presence({ onList: l => { online = l; renderWho(); }, onPost });

function myStatus() {
  const others = () => (s?.players || []).filter((_, k) => k !== ME).map(p => p.name).join(', ').slice(0, 60);
  if (net?.role === 'host') return net.inGame ? { st: 'spiel', p: 0, mit: others() } : { st: 'raum', p: net.seats.length, mit: '' };
  if (net) return net.inGame ? { st: 'spiel', p: 0, mit: others() } : { st: 'gast', p: 0, mit: net.hostName || '' };
  return { st: solo && s && s.phase !== 'over' ? 'ki' : 'menu', p: 0, mit: '' };
}
const canBeAsked = () => !net || (net.role === 'host' && !net.inGame && net.seats.length < 4);
const statusText = x => ({
  ki: 'spielt gegen den Computer', raum: `hat einen Raum offen (${x.p} von 4)`,
  spiel: x.mit ? `spielt online mit ${x.mit}` : 'spielt online', gast: x.mit ? `wartet im Raum von ${x.mit}` : 'wartet in einem Raum',
}[x.st] || 'ist im Menü');

let lastStatus = '', away = false, awayTimer = null;
const goAway = () => { away = true; people.stop(); lastStatus = ''; online = []; renderWho(); };
function tellStatus() {
  if (!myName || away) return;
  const me = { n: myName, ...myStatus() }, str = JSON.stringify(me);
  if (str === lastStatus) return;
  lastStatus = str; people.set(me); renderWho();
}
setInterval(tellStatus, 1000);
addEventListener('pagehide', goAway);
addEventListener('pageshow', () => { away = false; tellStatus(); });
// Seite länger als 1 Minute im Hintergrund (anderer Tab, App gewechselt): nicht mehr als online zeigen
document.addEventListener('visibilitychange', () => {
  clearTimeout(awayTimer);
  if (document.hidden) awayTimer = setTimeout(goAway, 60000);
  else { away = false; tellStatus(); }
});

function renderWho() {
  const own = myName.trim().toLowerCase();
  who = online.filter(x => x.n.toLowerCase() !== own);
  const badge = $('whoCount'); badge.hidden = !who.length; badge.textContent = who.length;
  // Nur neu zeichnen, wenn sich etwas geändert hat (sonst verschwindet ein Knopf unter dem Finger)
  const sig = JSON.stringify([who.map(x => [x.id, x.n, x.st, x.p, x.mit]), [...asked], !!net]);
  document.querySelectorAll('.who').forEach(box => {
    if (box.sig === sig) return;
    box.sig = sig;
    if (!who.length) { box.replaceChildren(h('div', { className: 'note', textContent: 'Gerade ist sonst niemand online.' })); return; }
    box.replaceChildren(...who.map(x => {
      const name = h('b'); name.textContent = x.n;
      const st = h('small'); st.textContent = asked.has(x.id) && asked.get(x.id) !== 'wait' ? asked.get(x.id) : statusText(x);
      const row = h('div', { className: 'person' }, h('div', { className: 'pinfo' }, name, st));
      const free = ['menu', 'ki'].includes(x.st) || (x.st === 'raum' && x.p < 4);
      if (asked.get(x.id) === 'wait') row.append(h('button', { className: 'mini', textContent: 'Abbrechen', onclick: () => cancelAsk(x.id) }));
      else if (free && !net) row.append(h('button', { className: 'mini primary', textContent: x.st === 'raum' ? 'Beitreten' : 'Anfragen', onclick: () => ask(x.id) }));
      if (asked.get(x.id) === 'wait') st.textContent = 'Warte auf Antwort …';
      return row;
    }));
  });
}

// --- Ich frage an ---
function ask(id) {
  // Immer nur eine offene Anfrage, sonst könnten zwei gleichzeitig angenommen werden
  for (const [k, v] of asked) if (v === 'wait') cancelAsk(k);
  asked.set(id, 'wait'); people.post(id, { t: 'ask', n: myName });
  clearTimeout(askTimers.get(id));
  askTimers.set(id, setTimeout(() => { people.post(id, { t: 'cancel' }); answer(id, 'hat nicht geantwortet'); }, ASK_MS + 10000));
  renderWho();
}
function cancelAsk(id) { clearTimeout(askTimers.get(id)); asked.delete(id); people.post(id, { t: 'cancel' }); renderWho(); }
function answer(id, text) {
  clearTimeout(askTimers.get(id)); asked.set(id, text); renderWho();
  askTimers.set(id, setTimeout(() => { asked.delete(id); renderWho(); }, 6000));
}

// --- Post von anderen (nie als HTML einfügen, nur erwartete Nachrichten annehmen) ---
function onPost(from, d) {
  if (d.t === 'ask') {
    const n = String(d.n || '').trim().slice(0, 16) || 'Gast';
    if (!canBeAsked()) return people.post(from, { t: 'no', busy: true });
    if (incoming.some(x => x.id === from) || incoming.length >= 5) return;
    incoming.push({ id: from, n, timer: setTimeout(() => dropAsk(from), ASK_MS) });
    return renderAsks();
  }
  if (d.t === 'cancel') { waitingForCode = waitingForCode.filter(x => x !== from); return dropAsk(from); }
  if (asked.get(from) !== 'wait') return;
  if (d.t === 'no') return answer(from, d.busy ? 'ist gerade besetzt' : 'hat abgelehnt');
  if (d.t === 'yes') {
    const code = NET.cleanCode(d.code);
    clearTimeout(askTimers.get(from)); asked.delete(from);
    if (NET.validCode(code) && !net) joinRoom(code);
    renderWho();
  }
}

// --- Ich werde angefragt ---
function dropAsk(id) {
  incoming = incoming.filter(x => { if (x.id === id) clearTimeout(x.timer); return x.id !== id; });
  renderAsks();
}
function renderAsks() {
  $('asks').replaceChildren(...incoming.map(x => {
    const t = h('p'); const b = h('b'); b.textContent = x.n;
    t.append(b, net ? ' möchte deinem Raum beitreten.' : ' möchte mit dir spielen.');
    if (!net && myStatus().st === 'ki') t.append(h('small', { textContent: 'Wenn du annimmst, endet dein Spiel gegen den Computer.' }));
    return h('div', { className: 'ask' }, t, h('div', { className: 'row' },
      h('button', { textContent: 'Ablehnen', onclick: () => { people.post(x.id, { t: 'no' }); dropAsk(x.id); } }),
      h('button', { className: 'primary', textContent: 'Annehmen', onclick: () => accept(x.id) })));
  }));
}
function accept(id) {
  dropAsk(id);
  if (!canBeAsked()) return people.post(id, { t: 'no', busy: true });
  waitingForCode.push(id);
  if (!net) { for (const [k, v] of asked) if (v === 'wait') cancelAsk(k); createRoom(); } else sendCodes();
  renderAsks();
}
function sendCodes() {
  if (net?.role !== 'host' || !net.code) return;
  waitingForCode.forEach(id => people.post(id, { t: 'yes', code: net.code }));
  waitingForCode = [];
}

// ---------- Start ----------
document.querySelectorAll('#diff button').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.l)));
$('btnMenu').addEventListener('click', menuScreen);
setLevel(level);
fitPhone();
renderOnlinePanel();
inviteCode = NET.cleanCode(new URLSearchParams(location.search).get('raum'));
if (!NET.validCode(inviteCode)) inviteCode = '';
inviteCode || !myName ? nameScreen() : menuScreen();
