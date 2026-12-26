// 함께 만들기 연결: 교실 서버(WebSocket) 또는 Claude 페이지(db + room). 둘 다 같은 모양의 함수를 낸다.
const err = m => Object.assign(Error(m), { code: m }), wait = ms => new Promise(r => setTimeout(r, ms));
export class ServerNet {
  kind = 'server'; docs = new Map(); peersM = new Map(); acks = new Map(); n = 0;
  constructor(url) { this.url = url; }
  key(c, v) { try { if (v) localStorage.setItem('ttukttak-key-' + c, v); return localStorage.getItem('ttukttak-key-' + c); } catch { return this.k = v || this.k; } }
  async create(code, title, parts) { const r = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, title, parts: [...parts] }) }); if (!r.ok) throw err(r.status === 409 ? 'taken' : 'fail'); this.key(code, (await r.json()).key); }
  join(code, h) { this.code = code; this.h = h; this.open = true; return new Promise((ok, no) => { this.ok = ok; this.no = no; this.dial(); }); }
  sock() { return new WebSocket(this.url); }
  dial() {
    const ws = this.ws = this.sock(); const late = setTimeout(() => ws.close(), this.late || 10000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', code: this.code, key: this.key(this.code) }));
    ws.onmessage = e => { const m = JSON.parse(e.data), h = this.h;
      if (m.t === 'err') { clearTimeout(late); this.open = false; this.no?.(err(m.e)); this.no = this.ok = null; ws.close(); }
      else if (m.t === 'joined') { clearTimeout(late); this.me = m.me; this.peersM.clear(); const old = this.docs; this.docs = new Map(m.parts); if (this.ok) { this.ok({ teacher: m.teacher, parts: this.docs, room: m.room }); this.ok = this.no = null; } else { h.room(m.room); for (const [k, j] of this.docs) if (old.get(k) !== j) h.part(k, j); for (const k of old.keys()) if (!this.docs.has(k)) h.part(k, null); } if (this.last) this.presence(this.last); h.up(true); }
      else if (m.t === 'set') { m.j === null ? this.docs.delete(m.k) : this.docs.set(m.k, m.j); const a = m.by === this.me && this.acks.get(m.a); if (a) { this.acks.delete(m.a); a.ok(); } else h.part(m.k, m.j); }
      else if (m.t === 'no') { const a = this.acks.get(m.a); this.acks.delete(m.a); a?.no(err(m.e)); }
      else if (m.t === 'fbok') { const a = this.acks.get(m.a); this.acks.delete(m.a); m.ok ? a?.ok() : a?.no(err('slow')); }
      else if (m.t === 'fb') h.fb?.(m.l);
      else if (m.t === 'room') h.room(m.room);
      else if (m.t === 'pres') { for (const [id, d] of m.d) d ? this.peersM.set(id, d) : this.peersM.delete(id); this.tell(); } };
    ws.onclose = () => { clearTimeout(late); for (const a of this.acks.values()) a.no(err('unavailable')); this.acks.clear(); if (!this.open) return; if (this.no) { this.no(err('fail')); this.no = this.ok = null; this.open = false; return; } this.h.up(false); this.peersM.clear(); this.tell(); setTimeout(() => this.open && this.dial(), 1200 + Math.random() * 2000); };
  }
  tell() { this.h.peers([...this.peersM].filter(p => p[0] !== this.me).map(([id, d]) => ({ id, d }))); }
  put(k, j) { return new Promise((ok, no) => { if (this.ws?.readyState !== 1) return no(err('unavailable')); const a = ++this.n; this.acks.set(a, { ok, no }); this.ws.send(JSON.stringify({ t: 'set', k, j, a })); }); }
  say(f) { return new Promise((ok, no) => { if (this.ws?.readyState !== 1) return no(err('unavailable')); const a = ++this.n; this.acks.set(a, { ok, no }); this.ws.send(JSON.stringify({ t: 'fb', f, a })); }); }
  clearSay() { this.ws?.readyState === 1 && this.ws.send(JSON.stringify({ t: 'fbdel' })); }
  peek(k) { return this.docs.get(k) ?? null; }
  async room(p) { this.ws.send(JSON.stringify({ t: 'room', ...p })); }
  presence(d) { this.last = d; if (this.ws?.readyState === 1 && this.me) this.ws.send(JSON.stringify({ t: 'pres', d })); }
  leave() { this.open = false; this.ws?.close(); }
}
export class ClaudeNet {
  kind = 'claude'; docs = new Map();
  constructor(db, room, user, id) { Object.assign(this, { db, rm: room, user, id }); }
  async try(f) { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 4 || !['resource_exhausted', 'unavailable'].includes(e?.code)) throw e; await wait(600 * 2 ** i + Math.random() * 400); } }
  async create(code, title, parts) {
    const d = this.db.doc('rooms/' + code); if ((await d.get()).exists) throw err('taken');
    const q = [...parts], col = this.db.collection('rooms/' + code + '/parts'); await Promise.all([0, 1, 2, 3].map(async () => { let p; while (p = q.pop()) { const [k, j] = p; await this.try(() => col.doc(k).set({ j })); } }));
    await this.try(() => d.set({ title, owner: this.id || '', lock: false, cmd: null, at: Date.now() }));
  }
  async join(code, h) {
    this.code = code; this.h = h; const d = this.db.doc('rooms/' + code), s = await this.try(() => d.get()); if (!s.exists) throw err('none');
    const admin = await this.user?.canEdit?.().catch(() => false), can = await this.user?.can?.('data.write').catch(() => null); this.offs = []; let live = false;
    const parts = await new Promise((ok, no) => { const t = setTimeout(() => no(err('fail')), 12000), dead = () => { clearTimeout(t); no(err('fail')); if (live) h.up(false); };
      this.offs.push(this.db.collection('rooms/' + code + '/parts').onSnapshot(sn => { for (const c of sn.docChanges()) { const k = c.doc.id, j = c.type === 'removed' ? null : c.doc.data()?.j; if (j === null) this.docs.delete(k); else if (typeof j === 'string') this.docs.set(k, j); if (live) h.part(k, j ?? null); } if (!sn.metadata.fromCache && !live) { live = true; clearTimeout(t); ok(new Map(this.docs)); } }, dead)); });
    this.offs.push(d.onSnapshot(s => s.exists && h.room(s.data()), () => {}));
    try { this.nr = await this.rm?.join('ttuk-' + code.toLowerCase()); if (this.nr) { this.offs.push(this.nr.onPeers(c => h.peers(c.peers.filter(p => !p.sameTab && p.kind === 'viewer').map(p => ({ id: p.peer, d: p.presence }))), () => {})); this.offs.push(this.nr.onConnection(v => h.up(v), () => {})); } } catch { this.nr = null; }
    return { teacher: admin === true || !!this.id && s.data().owner === this.id, parts, room: s.data(), ro: can === false, solo: !this.nr };
  }
  async put(k, j) { const d = this.db.doc('rooms/' + this.code + '/parts/' + k); await this.try(() => j === null ? d.delete() : d.set({ j })); }
  peek(k) { return this.docs.get(k) ?? null; }
  room(p) { return this.try(() => this.db.doc('rooms/' + this.code).update(p)); }
  presence(d) { this.nr?.presence(d).catch(() => {}); }
  leave() { this.offs?.forEach(f => f()); this.nr?.leave().catch(() => {}); }
}
