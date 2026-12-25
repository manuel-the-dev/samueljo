// SamuelJo – Online-Verbindung über einen öffentlichen Nachrichten-Dienst (MQTT über WebSocket, wss://).
// Warum nicht direkt von Browser zu Browser (WebRTC/PeerJS)? Zwischen zwei Geräten in Schul-/Firmen-WLANs
// oder im Mobilfunk sind Direktverbindungen oft blockiert, und es gibt keinen kostenlosen Relay-Server (TURN),
// der zuverlässig läuft. Eine WebSocket-Verbindung sieht aus wie eine normale Webseite und klappt überall.
//
// Der Host hält den ganzen Spielzustand; Clients schicken nur Aktionen. Kein eigener Server, keine Secrets.
// Themen (Topics) pro Raum:   samueljo/v2/<CODE>/host        Raum vorhanden (behalten, "retained")
//                             samueljo/v2/<CODE>/up/<id>     Client -> Host
//                             samueljo/v2/<CODE>/down/<id>   Host -> Client
// Hinweis: Die Dienste sind öffentlich. Wer das Thema kennt, kann mitlesen – es wird aber nur gesendet,
// was die Spieler ohnehin sehen (keine verdeckten Karten, kein Stapel).

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne I, O, 0, 1
const ROOT = 'samueljo/v2/';
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const PING_MS = 2000, LOST_MS = 12000;   // iPhone: Safari pausiert Seiten im Hintergrund kurz
const CONNECT_MS = 6000, FIND_MS = 3500;

export const newCode = () => Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
export const cleanCode = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
export const validCode = c => c.length === 4 && [...c].every(ch => ALPHA.includes(ch));
const randId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Kleiner MQTT-3.1.1-Client (nur QoS 0) ----------
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const varLen = n => { const o = []; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; o.push(x); } while (n); return o; };
const packet = (type, body) => { const a = new Uint8Array(1 + varLen(body.length).length + body.length); const h = [type, ...varLen(body.length)]; a.set(h); a.set(body, h.length); return a; };

class Mqtt {
  constructor(url) { this.url = url; this.subs = []; this.onMessage = () => {}; this.onDown = () => {}; this.buf = new Uint8Array(0); this.pid = 1; this.up = false; }

  connect({ will } = {}) {
    return new Promise((resolve, reject) => {
      let ws;
      try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { reject(e); return; }
      this.ws = ws; ws.binaryType = 'arraybuffer';
      const to = setTimeout(() => { reject(new Error('timeout')); try { ws.close(); } catch { /* egal */ } }, CONNECT_MS);
      ws.onopen = () => {
        let flags = 0x02;   // clean session
        const pl = [...str('sj' + randId())];
        if (will) { flags |= 0x04 | (will.retain ? 0x20 : 0); pl.push(...str(will.topic), ...str(will.payload)); }
        ws.send(packet(0x10, [...str('MQTT'), 4, flags, 0, 20, ...pl]));   // Keepalive 20 s
      };
      ws.onmessage = e => {
        const b = new Uint8Array(e.data), all = new Uint8Array(this.buf.length + b.length);
        all.set(this.buf); all.set(b, this.buf.length); this.buf = all;
        this.parse(code => { clearTimeout(to); if (code === 0) { this.up = true; this.keep = setInterval(() => this.raw(packet(0xC0, [])), 15000); resolve(this); } else reject(new Error('connack ' + code)); });
      };
      ws.onerror = () => { clearTimeout(to); if (!this.up) reject(new Error('ws')); };
      ws.onclose = () => { clearTimeout(to); clearInterval(this.keep); const was = this.up; this.up = false; if (was) this.onDown(); else reject(new Error('closed')); };
    });
  }

  parse(onConnack) {
    for (;;) {
      const b = this.buf; if (b.length < 2) return;
      let len = 0, mul = 1, i = 1, byte;
      do { if (i >= b.length) return; byte = b[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128);
      if (b.length < i + len) return;
      const type = b[0] >> 4, body = b.subarray(i, i + len);
      this.buf = b.slice(i + len);
      if (type === 2) onConnack(body[1]);
      else if (type === 3) {
        const tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl));
        const qos = (b[0] >> 1) & 3, start = 2 + tl + (qos ? 2 : 0);
        this.onMessage(topic, dec.decode(body.subarray(start)), !!(b[0] & 1));
      }
    }
  }

  raw(p) { if (this.ws?.readyState === 1) this.ws.send(p); }
  subscribe(topic) { const id = this.pid++ & 0xffff || 1; this.raw(packet(0x82, [id >> 8, id & 255, ...str(topic), 0])); }
  publish(topic, payload, retain = false) { this.raw(packet(0x30 | (retain ? 1 : 0), [...str(topic), ...enc.encode(payload)])); }
  // Ohne Abschied trennen: dann löscht der Dienst den Eintrag zusätzlich selbst (Testament), falls das Löschen nicht mehr ankam
  drop() { this.up = false; clearInterval(this.keep); try { this.ws?.close(); } catch { /* egal */ } }
  close() { this.up = false; clearInterval(this.keep); this.raw(packet(0xE0, [])); try { this.ws?.close(); } catch { /* egal */ } }
}

async function connectAny(will, startAt = 0) {
  for (let k = 0; k < BROKERS.length; k++) {
    const url = BROKERS[(startAt + k) % BROKERS.length];
    try { return await new Mqtt(url).connect({ will: will?.(url) }); } catch { /* nächsten Dienst probieren */ }
  }
  return null;
}

// Prüft, ob auf diesem Dienst ein Raum mit dem Code offen ist (behaltene Nachricht des Hosts)
function roomOpen(m, code, ms) {
  return new Promise(res => {
    const topic = ROOT + code + '/host';
    const t = setTimeout(() => res(false), ms);
    const prev = m.onMessage;
    m.onMessage = (tp, data, retained) => {
      if (tp === topic) { clearTimeout(t); m.onMessage = prev; res(data.length > 0); return; }
      prev(tp, data, retained);
    };
    m.subscribe(topic);
  });
}

const parseJson = t => { try { return JSON.parse(t); } catch { return null; } };

// ---------- Host: Raum erstellen ----------
// Callbacks: onReady(code), onJoin(id), onData(id, msg), onLeave(id), onError(text)
export function host(cb) {
  let m = null, code = '', dead = false, timer = null;
  const conns = new Map();        // id -> letzte Nachricht (Zeit)
  const gone = new Set();         // getrennte / abgewiesene ids
  const base = () => ROOT + code;

  const drop = id => {
    if (!conns.has(id)) return;
    conns.delete(id); gone.add(id);
    if (!dead) cb.onLeave(id);
  };
  const send = (id, msg) => { if (m?.up && conns.has(id)) m.publish(`${base()}/down/${id}`, JSON.stringify(msg)); };

  const start = async () => {
    // Freien Code suchen und Raum anmelden
    for (let tries = 0; tries < 6 && !dead; tries++) {
      code = newCode();
      const c = code;
      m = await connectAny(() => ({ topic: ROOT + c + '/host', payload: '', retain: true }));
      if (dead) { m?.close(); return; }
      if (!m) { cb.onError('Keine Verbindung zum Vermittlungsdienst. Bist du online?'); return; }
      if (!(await roomOpen(m, code, 1200))) break;
      m.close(); m = null;
    }
    if (dead || !m) return;
    m.onMessage = (topic, data) => {
      const pre = base() + '/up/';
      if (!topic.startsWith(pre)) return;
      const id = topic.slice(pre.length), d = parseJson(data);
      if (!d || gone.has(id)) return;
      if (d.t === 'bye') { drop(id); return; }
      if (!conns.has(id)) { conns.set(id, Date.now()); cb.onJoin(id); }
      conns.set(id, Date.now());
      if (d.t !== 'ping') cb.onData(id, d);
    };
    m.onDown = () => { if (!dead) reconnect(); };
    m.subscribe(base() + '/up/+');
    m.publish(base() + '/host', JSON.stringify({ t: 'room', at: Date.now() }), true);
    timer = setInterval(() => {
      const now = Date.now();
      for (const [id, last] of conns) {
        if (now - last > LOST_MS) drop(id);
        else send(id, { t: 'ping' });
      }
    }, PING_MS);
    cb.onReady(code);
  };

  // Verbindung zum Dienst verloren (z. B. WLAN-Wechsel): gleichen Raum wieder anmelden
  const reconnect = async () => {
    for (let k = 0; k < 5 && !dead; k++) {
      await sleep(1000 + k * 1000);
      const c = code;
      const n = await connectAny(() => ({ topic: ROOT + c + '/host', payload: '', retain: true }), BROKERS.indexOf(m?.url));
      if (dead) { n?.close(); return; }
      if (!n) continue;
      n.onMessage = m.onMessage; n.onDown = m.onDown; m = n;
      for (const id of conns.keys()) conns.set(id, Date.now());
      m.subscribe(base() + '/up/+');
      m.publish(base() + '/host', JSON.stringify({ t: 'room', at: Date.now() }), true);
      return;
    }
    if (!dead) cb.onError('Verbindung zum Vermittlungsdienst verloren.');
  };

  start();
  return {
    send,
    kick(id, msg) { if (msg) send(id, msg); setTimeout(() => drop(id), 300); },
    destroy() {
      dead = true; clearInterval(timer);
      if (!m) return;
      for (const id of conns.keys()) send(id, { t: 'bye' });
      m.publish(base() + '/host', '', true);   // Raum abmelden
      const mm = m; setTimeout(() => mm.close(), 300);
    },
  };
}

// ---------- Client: Raum beitreten ----------
// Callbacks: onOpen(), onData(msg), onClose(), onError(text)
export function join(code, cb) {
  const id = randId(), base = ROOT + code;
  let m = null, dead = false, opened = false, last = Date.now(), timer = null;

  const fail = text => { if (dead) return; dead = true; clearInterval(timer); m?.close(); cb.onError(text); };
  const lost = () => { if (dead) return; if (!opened) return fail('Keine Verbindung zum Raum.'); dead = true; clearInterval(timer); m?.close(); cb.onClose(); };
  const send = msg => { if (m?.up) m.publish(`${base}/up/${id}`, JSON.stringify(msg)); };

  (async () => {
    let reached = false;
    for (let k = 0; k < BROKERS.length && !dead; k++) {
      const n = await connectAny(() => ({ topic: `${base}/up/${id}`, payload: JSON.stringify({ t: 'bye' }) }), k);
      if (dead) { n?.close(); return; }
      if (!n) break;
      reached = true;
      if (await roomOpen(n, code, FIND_MS)) { m = n; break; }
      n.close();
      if (BROKERS.indexOf(n.url) !== k) break;   // connectAny ist schon ausgewichen
    }
    if (dead) return;
    if (!m) return fail(reached ? 'Raum nicht gefunden. Stimmt der Code?' : 'Keine Verbindung zum Vermittlungsdienst. Bist du online?');
    m.onMessage = (topic, data) => {
      if (topic === base + '/host') { if (!data) lost(); return; }   // Host hat den Raum geschlossen
      if (topic !== `${base}/down/${id}`) return;
      const d = parseJson(data); if (!d) return;
      last = Date.now();
      if (d.t !== 'ping') cb.onData(d);
    };
    m.onDown = () => lost();
    m.subscribe(`${base}/down/${id}`);
    await sleep(150);   // Abo aktiv, bevor der Host antwortet
    if (dead) return;
    opened = true; last = Date.now();
    timer = setInterval(() => {
      if (Date.now() - last > LOST_MS) { lost(); return; }
      send({ t: 'ping' });
    }, PING_MS);
    cb.onOpen();
  })();

  return {
    send,
    destroy() { if (dead) return; dead = true; clearInterval(timer); send({ t: 'bye' }); const mm = m; setTimeout(() => mm?.close(), 200); },
  };
}

// ---------- Wer ist online? ----------
// Jeder Spieler meldet sich mit Name und Status (behaltene Nachricht, wird beim Weggehen automatisch gelöscht):
//   samueljo/v2/_online/<id>   { n: Name, st: Status, p: Plätze belegt, mit: Mitspieler, at: Zeit }
//   samueljo/v2/_post/<id>     Anfragen und Antworten an genau diesen Spieler
// Läuft auf allen Diensten gleichzeitig, damit sich alle sehen, auch wenn ein Dienst irgendwo gesperrt ist.
// Der Raum-Code steht nie in der Liste; ihn bekommt nur, wessen Anfrage angenommen wurde.
// Lebenszeichen alle 20 s; ohne Lebenszeichen verschwindet jemand nach 50 s. Behaltene Einträge, die schon älter
// als 60 s sind, stammen von geschlossenen Seiten: gar nicht erst zeigen und nach 2 Minuten beim Dienst löschen.
const BEAT_MS = 20000, STALE_MS = 50000, OLD_MS = 60000, PURGE_MS = 120000;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// Callbacks: onList([{ id, n, st, p, mit }]), onPost(from, msg)
export function presence(cb) {
  const id = randId(), links = new Map(), people = new Map(), seenPosts = new Set();
  let me = null, stopped = true, run = 0, beat = null, tick = null;

  const list = () => {
    const now = Date.now(), out = [];
    for (const [pid, per] of people) {
      for (const [url, x] of per) if (now - x.seen > STALE_MS) per.delete(url);
      if (!per.size) { people.delete(pid); continue; }
      out.push({ id: pid, ...[...per.values()].sort((a, b) => b.info.at - a.info.at)[0].info });
    }
    return out.sort((a, b) => a.n.localeCompare(b.n)).slice(0, 50);
  };
  const changed = () => cb.onList(list());
  const say = m => me && m.publish(ROOT + '_online/' + id, JSON.stringify({ ...me, at: Date.now() }), true);

  const onMessage = url => (topic, data, retained) => {
    if (topic === ROOT + '_post/' + id) {
      const d = parseJson(data);
      if (!d || typeof d.from !== 'string' || typeof d.mid !== 'string' || seenPosts.has(d.mid)) return;
      seenPosts.add(d.mid); cb.onPost(d.from.slice(0, 40), d);
      return;
    }
    const pre = ROOT + '_online/';
    if (!topic.startsWith(pre)) return;
    const pid = topic.slice(pre.length);
    if (pid === id) return;
    const d = data && parseJson(data);
    if (d && retained && Date.now() - d.at > PURGE_MS) links.get(url)?.publish(topic, '', true);
    if (!d || !clip(d.n, 16) || (retained && Math.abs(Date.now() - d.at) > OLD_MS)) {
      if (people.get(pid)?.delete(url)) { if (!people.get(pid).size) people.delete(pid); changed(); }
      return;
    }
    if (!people.has(pid)) { if (people.size >= 200) return; people.set(pid, new Map()); }
    people.get(pid).set(url, { seen: Date.now(),
      info: { n: clip(d.n, 16), st: clip(d.st, 10), p: Math.min(4, Math.max(0, d.p | 0)), mit: clip(d.mit, 60), at: +d.at || 0 } });
    changed();
  };

  const keepLink = async (url, mine) => {
    for (let k = 0; !stopped && run === mine; k++) {
      const m = new Mqtt(url);
      try {
        await m.connect({ will: { topic: ROOT + '_online/' + id, payload: '', retain: true } });
        if (stopped || run !== mine) { m.close(); return; }
        k = 0;
        const down = new Promise(res => (m.onDown = res));
        m.onMessage = onMessage(url); links.set(url, m);
        m.subscribe(ROOT + '_post/' + id); m.subscribe(ROOT + '_online/+'); say(m);
        await down;
        links.delete(url);
        for (const per of people.values()) per.delete(url);
        if (!stopped && run === mine) changed();
      } catch { /* später nochmal */ }
      await sleep(Math.min(30000, 2000 * (k + 1)));
    }
  };

  return {
    id,
    // Eigenen Status setzen; der erste Aufruf meldet an
    set(info) {
      me = info;
      if (!stopped) { links.forEach(say); return; }
      stopped = false; const mine = ++run;
      BROKERS.forEach(u => keepLink(u, mine));
      beat = setInterval(() => { links.forEach(say); }, BEAT_MS);
      tick = setInterval(changed, 5000);
    },
    post(to, msg) {
      const p = JSON.stringify({ ...msg, from: id, mid: randId() });
      links.forEach(m => m.publish(ROOT + '_post/' + to, p));
    },
    // Abmelden (Seite wird geschlossen)
    stop() {
      if (stopped) return;
      stopped = true; clearInterval(beat); clearInterval(tick);
      links.forEach(m => { m.publish(ROOT + '_online/' + id, '', true); m.drop(); });
      links.clear(); people.clear();
    },
  };
}
