// 서버 없이 함께 만들기: 방을 만든 선생님의 브라우저가 방을 맡고, 학생들과 WebRTC로 바로 잇는다.
// 서로를 찾을 때만 공개 연결 서버(PeerJS)를 쓰고, 작품과 위치는 브라우저끼리 주고받는다.
import { ServerNet } from './net.js';
const MAX = 60, PARTS = 3000, PART = 300000, KEY = /^(title|[so]-[\w-]{1,20})$/, okPart = (k, j) => typeof k === 'string' && KEY.test(k) && typeof j === 'string' && j.length <= PART, err = m => Object.assign(Error(m), { code: m }), wait = ms => new Promise(r => setTimeout(r, ms)), NAME = c => 'makeground-v1-' + c.toLowerCase(), rid = () => Math.random().toString(36).slice(2, 10);
let lib; const load = () => lib ||= new Promise((ok, no) => { if (window.Peer) return ok(window.Peer); const s = document.createElement('script'); s.src = './vendor/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(err('net')); }; document.head.append(s); });
// 방 내용은 선생님 브라우저에 남겨, 새로고침하거나 다음 시간에 다시 열 수 있다
const idb = f => new Promise((ok, no) => { const q = indexedDB.open('makeground', 1); q.onupgradeneeded = () => q.result.createObjectStore('rooms'); q.onerror = () => no(q.error); q.onsuccess = () => { const db = q.result, t = db.transaction('rooms', 'readwrite'), r = f(t.objectStore('rooms')); t.oncomplete = () => { db.close(); ok(r?.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }; });
const keepRoom = (c, r) => idb(s => s.put(r, c)).catch(() => {}), readRoom = c => idb(s => s.get(c)).catch(() => null);

// 큰 글은 잘라 보내고, 받는 쪽이 느리면 기다린다
function pipe(dc, onmsg) {
  let q = [], buf = '', t = null; const go = () => { t = null; while (q.length && dc.readyState === 'open') { if (dc.bufferedAmount > 1e6) { t = setTimeout(go, 40); return; } try { dc.send(q[0]); q.shift(); } catch { t = setTimeout(go, 120); return; } } };
  return { send(s) { if (q.length > 4000) return dc.close(); for (let i = 0; i < s.length; i += 5000) q.push((i + 5000 < s.length ? '+' : '.') + s.slice(i, i + 5000)); if (!t) go(); }, busy: () => q.length > 40 || dc.bufferedAmount > 3e5, take(d) { if (typeof d !== 'string') return; buf += d.slice(1); if (buf.length > 8e6) { buf = ''; return dc.close(); } if (d[0] === '.') { const s = buf; buf = ''; onmsg(s); } } };
}
// 교실 서버와 같은 규칙으로 방을 맡는다
class Hub {
  constructor(code, o) { this.code = code; this.title = o.title; this.lock = !!o.lock; this.cmd = o.cmd || null; this.fb = o.fb || []; this.parts = new Map(o.parts); this.cl = new Map(); this.pres = new Map(); this.ch = new Set(); this.last = 0; this.iv = setInterval(() => this.flush(), 100); this.hb = setInterval(() => this.all({ t: 'hi' }), 2500); this.bye = () => this.save(true); addEventListener('pagehide', this.bye); }
  save(now) { clearTimeout(this.t); const w = () => keepRoom(this.code, { fb: this.fb, title: this.title, lock: this.lock, cmd: this.cmd, at: Date.now(), parts: [...this.parts] }); if (now) w(); else this.t = setTimeout(w, 1200); }
  all(m) { const s = JSON.stringify(m); for (const c of this.cl.values()) c.send(s); }
  flush() { if (!this.ch.size || !this.cl.size) return; const now = Date.now(); if (now - this.last < 90) return; this.last = now; const s = JSON.stringify({ t: 'pres', d: [...this.ch].map(i => [i, this.pres.get(i) || null]) }); for (const c of this.cl.values()) if (!c.busy?.()) c.send(s); this.ch.clear(); }
  add(c, teacher) { // c: { send, close, busy }
    let id = null, n = 0, fbAt = 0, t0 = Date.now(); const hub = this, tell = m => c.send(JSON.stringify(m));
    return { msg(raw) { const now = Date.now(); if (now - t0 > 1000) { t0 = now; n = 0; } if (++n > 300) return c.close(); let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
      if (!id) { if (m.t !== 'join') return; if (hub.cl.size >= MAX && !teacher) return tell({ t: 'err', e: 'full' }); id = rid(); hub.cl.set(id, c); tell({ t: 'joined', me: id, teacher, parts: [...hub.parts], room: { lock: hub.lock, cmd: hub.cmd } }); tell({ t: 'pres', d: [...hub.pres] }); if (teacher) { hub.boss = c; if (hub.fb.length) tell({ t: 'fb', l: hub.fb }); } return; }
      if (m.t === 'set') { const no = e => tell({ t: 'no', a: m.a, e }); if (hub.lock && !teacher) return no('locked'); if (m.j === null ? !KEY.test(m.k) : !okPart(m.k, m.j)) return no('bad'); if (m.j === null) hub.parts.delete(m.k); else { if (!hub.parts.has(m.k) && hub.parts.size >= PARTS) return no('bad'); hub.parts.set(m.k, m.j); } hub.save(); hub.all({ t: 'set', k: m.k, j: m.j, by: id, a: m.a }); }
      else if (m.t === 'pres') { if (m.d && typeof m.d === 'object' && JSON.stringify(m.d).length < 1500) { hub.pres.set(id, m.d); hub.ch.add(id); hub.flush(); } }
      else if (m.t === 'fb' && m.f && typeof m.f.x === 'string' && m.f.x.trim()) { const ok = now - fbAt > 2000 && hub.fb.length < 200; tell({ t: 'fbok', a: m.a, ok }); if (!ok) return; fbAt = now; hub.fb.push({ at: Date.now(), n: String(m.f.n || '').slice(0, 12), k: String(m.f.k || '').slice(0, 20), x: m.f.x.trim().slice(0, 1000), v: String(m.f.v || '').slice(0, 120) }); hub.save(); hub.boss?.send(JSON.stringify({ t: 'fb', l: hub.fb })); }
      else if (m.t === 'fbdel' && teacher) { hub.fb = []; hub.save(); tell({ t: 'fb', l: [] }); }
      else if (m.t === 'room' && teacher) { if (typeof m.lock === 'boolean') hub.lock = m.lock; if (m.cmd && typeof m.cmd === 'object') hub.cmd = { t: String(m.cmd.t).slice(0, 40), scene: String(m.cmd.scene).slice(0, 20), play: !!m.cmd.play }; hub.save(); hub.all({ t: 'room', room: { lock: hub.lock, cmd: hub.cmd } }); } },
      gone() { if (!id) return; hub.cl.delete(id); hub.pres.delete(id); hub.ch.add(id); id = null; } };
  }
  stop() { clearInterval(this.iv); clearInterval(this.hb); this.save(true); removeEventListener('pagehide', this.bye); for (const c of [...this.cl.values()]) c.close(); this.cl.clear(); }
}
export class PeerNet extends ServerNet {
  kind = 'p2p'; late = 25000;
  opt() { return { debug: 0, ...(window.TTUK_PEER || {}) }; }
  // 방 이름으로 연결 서버에 등록한다. 방금 새로고침했다면 앞 이름이 풀릴 때까지 다시 해 본다.
  async host(code, hub, fresh) {
    const Peer = await load(); for (let i = 0; ; i++) { try { await new Promise((ok, no) => { const p = this.peer = new Peer(NAME(code), this.opt()), t = setTimeout(() => { p.destroy(); no(err('net')); }, 12000); p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { if (e.type === 'unavailable-id') { clearTimeout(t); p.destroy(); no(err('taken')); } else if (!p.open) { clearTimeout(t); p.destroy(); no(err('net')); } }); }); break; } catch (e) { if (e.code !== 'taken' || fresh || i > 11) throw e; await wait(2500); } }
    const p = this.peer; p.on('disconnected', () => { const again = () => { if (p.destroyed || !p.disconnected || this.hub !== hub) return; try { p.reconnect(); } catch { /* 다음에 */ } setTimeout(again, 4000); }; setTimeout(again, 800); });
    p.on('connection', c => { let g = null, pp = null; c.on('open', () => { pp = pipe(c.dataChannel, s => g.msg(s)); g = hub.add({ send: s => pp.send(s), close: () => c.close(), busy: () => pp.busy() }, false); }); c.on('data', d => pp?.take(d)); const end = () => { g?.gone(); g = null; }; c.on('close', end); c.on('error', end); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') { end(); c.close(); } }); });
  }
  async create(code, title, parts) { const o = { title, lock: false, cmd: null, parts: [...parts] }, hub = new Hub(code, o); this.hub = hub; try { await this.host(code, hub, true); } catch (e) { this.end(); throw e; } await keepRoom(code, { ...o, at: Date.now() }); }
  async join(code, h) { if (this.hub?.code !== code) { this.end(); const o = await readRoom(code); if (o) { this.hub = new Hub(code, o); try { await this.host(code, this.hub); } catch (e) { this.end(); throw e; } } } for (let i = 0; ; i++) try { return await super.join(code, h); } catch (e) { if (this.hub || i > 2 || !['block', 'net', 'fail'].includes(e.code)) throw e; this.peer?.destroy(); this.peer = null; await wait(400 + Math.random() * 1600); } }
  // ServerNet이 쓰는 WebSocket과 같은 모양
  sock() {
    const s = { readyState: 0, onopen: null, onmessage: null, onclose: null }; let shut = false; const end = () => { if (shut) return; shut = true; clearInterval(s.hb); s.readyState = 3; setTimeout(() => s.onclose?.()); };
    if (this.hub) { const hub = this.hub; let g; const c = { send: d => setTimeout(() => !shut && s.onmessage?.({ data: d })), close: () => { g.gone(); end(); } }; g = hub.add(c, true); s.send = d => queueMicrotask(() => !shut && g.msg(d)); s.close = c.close; setTimeout(() => { s.readyState = 1; s.onopen?.(); }); return s; }
    let conn = null, pp = null; s.send = d => pp?.send(d); s.close = () => { conn?.close(); end(); };
    const none = e => { if (this.no) s.onmessage?.({ data: JSON.stringify({ t: 'err', e }) }); end(); };
    (async () => { try { const Peer = await load(); if (!this.peer || this.peer.destroyed || this.peer.disconnected) { this.peer?.destroy(); await new Promise((ok, no) => { const p = this.peer = new Peer(this.opt()), t = setTimeout(() => no(err('net')), 12000); p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { this.bad?.(e.type); if (!p.open) { clearTimeout(t); no(err('net')); } }); }); } if (shut) return;
      this.bad = t => { if (t === 'peer-unavailable') none('none'); else if (t === 'webrtc' || t === 'negotiation-failed') none('block'); }; conn = this.peer.connect(NAME(this.code), { reliable: true, serialization: 'raw' }); const slow = setTimeout(() => { if (!s.readyState) { conn.close(); none('block'); } }, 12000);
      conn.on('open', () => { clearTimeout(slow); if (shut) return; let heard = Date.now(); pp = pipe(conn.dataChannel, d => { heard = Date.now(); s.onmessage?.({ data: d }); }); const dc = conn.dataChannel; dc.addEventListener('message', () => heard = Date.now()); s.hb = setInterval(() => { if (Date.now() - heard > 9000) s.close(); }, 1500); s.readyState = 1; s.onopen?.(); }); conn.on('data', d => pp?.take(d)); conn.on('close', () => { clearTimeout(slow); end(); }); conn.on('error', () => none('block')); conn.on('iceStateChanged', v => { if (v === 'failed') none('block'); }); } catch (e) { none(e.code || 'net'); } })(); return s;
  }
  end() { this.hub?.stop(); this.hub = null; this.peer?.destroy(); this.peer = null; }
  leave() { super.leave(); this.end(); }
  hosting() { return !!this.hub; }
  async past() { const L = await idb(s => { const o = {}, q = s.openCursor(); o.result = []; q.onsuccess = () => { const c = q.result; if (c) { o.result.push({ code: c.key, title: c.value.title, at: c.value.at }); c.continue(); } }; return o; }).catch(() => []); const old = L.filter(r => Date.now() - r.at > 60 * 864e5); if (old.length) idb(s => { old.forEach(r => s.delete(r.code)); }).catch(() => {}); return L.filter(r => !old.includes(r)).sort((a, b) => b.at - a.at); }
}
