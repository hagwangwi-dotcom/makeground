// Makeground 교실 서버. 로그인 없이 방 코드로 들어온다. 실행: node server.js
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public'), DATA = process.env.DATA_DIR || path.join(__dirname, 'data'), PORT = +process.env.PORT || 3000, SPORT = +process.env.HTTPS_PORT || 3443, MAX = 60, PARTS = 3000, PART = 300000, ROOMS = 200;
fs.mkdirSync(DATA, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' }, rooms = new Map(), CODE = /^[A-Z0-9]{6}$/, KEY = /^(title|[so]-[\w-]{1,20})$/, okPart = (k, j) => typeof k === 'string' && KEY.test(k) && typeof j === 'string' && j.length <= PART;
const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js', '/vendor/three.module.min.js').replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/', '/vendor/').replace('<script type="importmap">', '<script>window.TTUK_SERVER=1</script><script type="importmap">');
for (const f of fs.readdirSync(DATA)) if (/^[A-Z0-9]{6}\.json$/.test(f)) try { const r = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); rooms.set(f.slice(0, 6), { ...r, parts: new Map(r.parts), cl: new Map(), pres: new Map() }); } catch { console.log('읽지 못한 방 파일:', f); }
function save(code, now) { const r = rooms.get(code); if (!r) return; clearTimeout(r.timer); const w = () => { r.timer = null; const f = path.join(DATA, code + '.json'), s = JSON.stringify({ fb: r.fb, key: r.key, lock: r.lock, cmd: r.cmd, at: Date.now(), parts: [...r.parts] }); if (now) return fs.writeFileSync(f, s); fs.writeFile(f + '.tmp', s, e => e ? console.log('저장 실패', e.message) : fs.rename(f + '.tmp', f, () => {})); }; now ? w() : r.timer = setTimeout(w, 1500); }
const made = new Map();
function handler(q, s) {
  const u = decodeURIComponent(q.url.split('?')[0].replace(/%(?![0-9a-f]{2})/gi, ''));
  if (q.method === 'POST' && u === '/api/rooms') {
    const ip = q.socket.remoteAddress, now = Date.now(), l = (made.get(ip) || []).filter(t => now - t < 60000), bad = c => { s.writeHead(c); s.end(); }; if (l.length > 40) return bad(429); made.set(ip, [...l, now]);
    let b = '', big = false; q.setEncoding('utf8'); q.on('data', d => { if ((b += d).length > 8e6) { big = true; q.destroy(); } }); q.on('end', () => { if (big) return; let m; try { m = JSON.parse(b); } catch { return bad(400); }
      if (!CODE.test(m?.code) || !Array.isArray(m.parts) || m.parts.length > PARTS || !m.parts.every(p => Array.isArray(p) && okPart(p[0], p[1]))) return bad(400); if (rooms.has(m.code)) return bad(409); if (rooms.size >= ROOMS) return bad(507);
      const key = crypto.randomBytes(18).toString('base64url'); rooms.set(m.code, { key, lock: false, cmd: null, parts: new Map(m.parts), cl: new Map(), pres: new Map() }); save(m.code); s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify({ key })); }); return;
  }
  if (q.method !== 'GET') { s.writeHead(405); return s.end(); }
  if (u === '/' || u === '/index.html') { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return s.end(html); }
  const f = path.join(PUB, path.normalize(u)); if (!f.startsWith(PUB + path.sep) || !TYPE[path.extname(f)]) { s.writeHead(404); return s.end(); }
  fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] + '; charset=utf-8', 'cache-control': u.startsWith('/vendor/') ? 'max-age=86400' : 'no-cache' }); s.end(e ? '' : d); });
}
const wss = new WebSocketServer({ noServer: true, maxPayload: 1000000, perMessageDeflate: false }), send = (ws, m) => ws.readyState === 1 && ws.send(typeof m === 'string' ? m : JSON.stringify(m)), all = (r, m) => { const s = JSON.stringify(m); for (const c of r.cl.values()) send(c, s); };
wss.on('connection', ws => {
  let fbAt = 0, r = null, id = null, code = null, teacher = false, n = 0, t0 = Date.now(); ws.alive = true; ws.on('pong', () => ws.alive = true); ws.on('error', () => {});
  ws.on('message', raw => {
    const now = Date.now(); if (now - t0 > 1000) { t0 = now; n = 0; } if (++n > 300) return ws.close(); let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (!r) { if (m.t !== 'join') return; const g = rooms.get(m.code); if (!g) return send(ws, { t: 'err', e: 'none' }); teacher = typeof m.key === 'string' && m.key === g.key; if (g.cl.size >= MAX && !teacher) return send(ws, { t: 'err', e: 'full' }); r = g; code = m.code; id = crypto.randomBytes(6).toString('hex'); r.cl.set(id, ws); ws.teacher = teacher; send(ws, { t: 'joined', me: id, teacher, parts: [...r.parts], room: { lock: r.lock, cmd: r.cmd } }); send(ws, { t: 'pres', d: [...r.pres] }); if (teacher && r.fb?.length) send(ws, { t: 'fb', l: r.fb }); return; }
    if (m.t === 'set') { const no = e => send(ws, { t: 'no', a: m.a, e }); if (r.lock && !teacher) return no('locked'); if (m.j === null ? !KEY.test(m.k) : !okPart(m.k, m.j)) return no('bad'); if (m.j === null) r.parts.delete(m.k); else { if (!r.parts.has(m.k) && r.parts.size >= PARTS) return no('bad'); r.parts.set(m.k, m.j); } save(code); all(r, { t: 'set', k: m.k, j: m.j, by: id, a: m.a }); }
    else if (m.t === 'pres') { if (m.d && typeof m.d === 'object' && JSON.stringify(m.d).length < 1500) { r.pres.set(id, m.d); (r.ch ||= new Set()).add(id); } }
    else if (m.t === 'fb' && m.f && typeof m.f.x === 'string' && m.f.x.trim()) { const ok = now - fbAt > 2000 && (r.fb ||= []).length < 200; send(ws, { t: 'fbok', a: m.a, ok }); if (!ok) return; fbAt = now; r.fb.push({ at: Date.now(), n: String(m.f.n || '').slice(0, 12), k: String(m.f.k || '').slice(0, 20), x: m.f.x.trim().slice(0, 1000), v: String(m.f.v || '').slice(0, 120) }); save(code); for (const c of r.cl.values()) if (c.teacher) send(c, { t: 'fb', l: r.fb }); }
    else if (m.t === 'fbdel' && teacher) { r.fb = []; save(code); for (const c of r.cl.values()) if (c.teacher) send(c, { t: 'fb', l: [] }); }
    else if (m.t === 'room' && teacher) { if (typeof m.lock === 'boolean') r.lock = m.lock; if (m.cmd && typeof m.cmd === 'object') r.cmd = { t: String(m.cmd.t).slice(0, 40), scene: String(m.cmd.scene).slice(0, 20), play: !!m.cmd.play }; save(code); all(r, { t: 'room', room: { lock: r.lock, cmd: r.cmd } }); }
  });
  ws.on('close', () => { if (!r) return; r.cl.delete(id); r.pres.delete(id); (r.ch ||= new Set()).add(id); });
});
// 위치 정보는 0.1초마다 한 묶음으로 보내 30명 이상이 움직여도 가볍다
setInterval(() => { for (const r of rooms.values()) if (r.ch?.size) { all(r, { t: 'pres', d: [...r.ch].map(i => [i, r.pres.get(i) || null]) }); r.ch.clear(); } }, 100);
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 20000);
const up = srv => srv.on('upgrade', (q, s, h) => q.url === '/ws' ? wss.handleUpgrade(q, s, h, ws => wss.emit('connection', ws)) : s.destroy()).on('error', e => console.log(e.code === 'EADDRINUSE' ? '이미 켜져 있거나 포트를 다른 프로그램이 쓰고 있어요.' : e.message));
const ips = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);
up(http.createServer(handler)).listen(PORT, () => { console.log('\nMakeground 교실 서버가 켜졌어요.\n\n이 컴퓨터:      http://localhost:' + PORT); for (const i of ips) console.log('학생 접속:      http://' + i + ':' + PORT); });
if (!process.env.PORT) { let c, f = path.join(DATA, 'cert.json'); try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { c = require('selfsigned').generate([{ name: 'commonName', value: 'ttukttak.local' }], { days: 800, keySize: 2048, algorithm: 'sha256' }); fs.writeFileSync(f, JSON.stringify(c), { mode: 0o600 }); }
  up(https.createServer({ key: c.private, cert: c.cert }, handler)).listen(SPORT, () => { for (const i of ips) console.log('VR·AR용 접속:   https://' + i + ':' + SPORT + '  (처음에 보안 경고가 나와요)'); console.log('\n끄려면 Ctrl+C를 누르세요.'); }); }
for (const e of ['SIGINT', 'SIGTERM']) process.on(e, () => { for (const c of rooms.keys()) if (rooms.get(c).timer) save(c, true); process.exit(); });
