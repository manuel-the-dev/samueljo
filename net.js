// SamuelJo – Online-Verbindung per PeerJS (WebRTC, direkt von Browser zu Browser).
// Der Host hält den ganzen Spielzustand; Clients schicken nur Aktionen.
// PeerJS wird in index.html als globales "Peer" geladen. Ohne eigenen Server: der kostenlose
// PeerJS-Vermittlungsdienst stellt nur den Kontakt her, danach laufen die Daten direkt.

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne I, O, 0, 1
const PREFIX = 'samueljo-';
const PING_MS = 2000, LOST_MS = 12000;   // iPhone: Safari pausiert Seiten im Hintergrund kurz

export const newCode = () => Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
export const cleanCode = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
export const validCode = c => c.length === 4 && [...c].every(ch => ALPHA.includes(ch));

function errText(e) {
  switch (e?.type) {
    case 'peer-unavailable': return 'Raum nicht gefunden. Stimmt der Code?';
    case 'browser-incompatible': return 'Dein Browser unterstützt keine Direktverbindungen (WebRTC).';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
      return 'Keine Verbindung zum Vermittlungsdienst. Bist du online?';
    default: return 'Verbindungsfehler' + (e?.type ? ` (${e.type})` : '') + '.';
  }
}

// Herzschlag: erkennt abgebrochene Verbindungen schneller als WebRTC selbst
function watch(conn, onLost) {
  let last = Date.now();
  conn.on('data', () => { last = Date.now(); });
  const t = setInterval(() => {
    if (!conn.open) return;
    if (Date.now() - last > LOST_MS) { clearInterval(t); onLost(); return; }
    try { conn.send({ t: 'ping' }); } catch { /* ignorieren */ }
  }, PING_MS);
  return () => clearInterval(t);
}

function ensurePeerLib() {
  if (typeof Peer === 'undefined') throw new Error('PeerJS konnte nicht geladen werden. Bist du online?');
}

// Raum erstellen. Callbacks: onReady(code), onJoin(id), onData(id, msg), onLeave(id), onError(text)
export function host(cb) {
  ensurePeerLib();
  let peer = null, tries = 0, dead = false;
  const conns = new Map();
  const drop = id => {
    const c = conns.get(id); if (!c) return;
    conns.delete(id); c.stop(); try { c.conn.close(); } catch { /* egal */ }
    if (!dead) cb.onLeave(id);
  };
  const open = () => {
    const code = newCode();
    peer = new Peer(PREFIX + code, { debug: 0 });
    peer.on('open', () => { tries = 0; cb.onReady(code); });
    peer.on('connection', conn => {
      conn.on('open', () => {
        const stop = watch(conn, () => drop(conn.peer));
        conns.set(conn.peer, { conn, stop });
        cb.onJoin(conn.peer);
      });
      conn.on('data', d => { if (d && d.t !== 'ping') cb.onData(conn.peer, d); });
      conn.on('close', () => drop(conn.peer));
      conn.on('error', () => drop(conn.peer));
    });
    peer.on('disconnected', () => { if (!dead && !peer.destroyed) setTimeout(() => !dead && peer.reconnect(), 1000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && tries++ < 5) { peer.destroy(); open(); return; }
      if (e.type === 'peer-unavailable') return;   // betrifft nur einzelne Clients
      if (!dead) cb.onError(errText(e));
    });
  };
  open();
  return {
    send(id, msg) { const c = conns.get(id); if (c?.conn.open) c.conn.send(msg); },
    kick(id, msg) { const c = conns.get(id); if (c?.conn.open && msg) c.conn.send(msg); setTimeout(() => drop(id), 300); },
    destroy() {
      dead = true;
      for (const { conn, stop } of conns.values()) { stop(); try { conn.send({ t: 'bye' }); } catch { /* egal */ } }
      setTimeout(() => peer?.destroy(), 200);
    },
  };
}

// Einem Raum beitreten. Callbacks: onOpen(), onData(msg), onClose(), onError(text)
export function join(code, cb) {
  ensurePeerLib();
  const peer = new Peer({ debug: 0 });
  let conn = null, dead = false, opened = false, stop = () => {};
  const fail = text => { if (dead) return; dead = true; stop(); peer.destroy(); cb.onError(text); };
  const timer = setTimeout(() => !opened && fail('Keine Verbindung zum Raum. Ist der Host noch online?'), 15000);
  peer.on('open', () => {
    conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    conn.on('open', () => {
      opened = true; clearTimeout(timer);
      stop = watch(conn, () => lost());
      cb.onOpen();
    });
    conn.on('data', d => { if (d && d.t !== 'ping') cb.onData(d); });
    conn.on('close', () => lost());
    conn.on('error', () => lost());
  });
  peer.on('error', e => fail(errText(e)));
  const lost = () => {
    if (dead) return;
    if (!opened) return fail('Keine Verbindung zum Raum.');
    dead = true; stop(); peer.destroy(); cb.onClose();
  };
  return {
    send(msg) { if (conn?.open) conn.send(msg); },
    destroy() { dead = true; clearTimeout(timer); stop(); peer.destroy(); },
  };
}
