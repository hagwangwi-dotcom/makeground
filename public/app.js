import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { MODELS, CATS, build, dispose, pose, recolor } from './models.js';
import { waterTex, groundTex, groundRelief, shape } from './shapes.js';
import { U, enhance, createPost } from './look.js';
import { BLOCKS, BCATS, EVENTS, ANIMS, defaults, newBlock, Runner } from './blocks.js';
import { SAMPLES } from './samples.js';
import { RIDES, RIDE_KINDS, THEMES, makePark } from './rides.js';
import { fixTrack, unpack, dense, again, trackOf, piece, close, drawn, hills, PIECES, LIMIT, START, layout } from './track.js';
import { ServerNet, ClaudeNet } from './net.js';
import { PeerNet } from './p2p.js';
import { createXR, textBoard } from './xr.js';

const $ = i => document.getElementById(i), R = Math.PI / 180, clone = v => JSON.parse(JSON.stringify(v), (k, x) => x && typeof x === 'object' && typeof x.q === 'string' && 'closed' in x ? unpack(x) : x);
const uid = () => Math.random().toString(36).slice(2, 9);
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'style' ? e.style.cssText = v : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; }
const lsRaw = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 기억만 못 함 */ } } };
let bbusy = false, toastT; const toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 2600); };
const SKIES = { day: ['맑은 낮', '#5f8fb8', '#cfdbe2', 2.7, 1.35], sunset: ['노을', '#6f7fa3', '#e6b48c', 2.2, 1.1], night: ['밤', '#101a3c', '#3b4d85', .9, 1.5], space: ['우주', '#070a1c', '#2b2f5c', 2.6, 2.2], snow: ['눈 오는 날', '#b9c7d6', '#eef3f7', 1.6, 1.7] };
const SIZES = { 60: '아담하게 (120m)', 500: '넓게 (1km)', 2500: '아주 넓게 (5km)' }, CEIL = 5000, hz = v => Math.hypot(v.x, v.z), wr = () => (playing?.s || scn())?.size || 2500; // 세상의 반지름
const CAMS = { walk: '내 눈으로 걷기', third: '캐릭터로 걷기', orbit: '둘러보기' };

// ---------- 작품 데이터 ----------
const num = (v, d, a = -500, b = 500) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d;
const str = (v, d, n = 200) => typeof v === 'string' ? v.slice(0, n) : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const fixBody = (l, dep = 0) => (Array.isArray(l) && dep < 12 ? l : []).filter(b => b && Object.hasOwn(BLOCKS, b.t)).map(b => { const d = BLOCKS[b.t], a = { ...defaults(d) }; for (const k in a) if (b.a && ['string', 'number'].includes(typeof b.a[k])) a[k] = typeof b.a[k] === 'string' ? b.a[k].slice(0, 200) : b.a[k]; return { t: b.t, a, ...(d.b && { b: fixBody(b.b, dep + 1) }), ...(d.e && { e: fixBody(b.e, dep + 1) }) }; });
// 예전 예시 작품의 밝은 땅 색을 새 톤으로
const OLDG = { '#8fcf6a': '#71875a', '#7fc46a': '#71875a', '#8d93a6': '#7e8088', '#c8694a': '#9a6249', '#d9c3a0': '#a99a83', '#f0dca6': '#cdbd98', '#6fae58': '#647d4c', '#eef4f8': '#e6eaed', '#5d6284': '#5c5f69' };
const okId = v => typeof v === 'string' && /^[\w-]{1,20}$/.test(v) && v !== 'player' && v !== 'self' ? v : uid();
function fixObj(o) {
  const m = MODELS[o.kind], t = (v, d, a, b) => [0, 1, 2].map(i => num(v?.[i], d, a, b));
  return { id: okId(o.id), speed: num(o.speed, 1, 0, 5), kind: o.kind, name: str(o.name, m.n, 30), p: t(o.p, 0, -CEIL, CEIL), r: t(o.r, 0, -3600, 3600), s: t(o.s, 1, .05, 50), color: hex(o.color, m.k) === m.old ? m.k : hex(o.color, m.k), opacity: num(o.opacity, 1, .1, 1), anim: ANIMS.some(a => a[0] === o.anim) ? o.anim : 'none', solid: typeof o.solid === 'boolean' ? o.solid : m.solid !== 0, text: str(o.text, m.text || ''), ...(m.track && fixTrack(o.kind, o.track) && { track: fixTrack(o.kind, o.track) }),
    scripts: (Array.isArray(o.scripts) ? o.scripts : []).filter(s => s && Object.hasOwn(EVENTS, s.ev)).map(s => ({ ev: s.ev, a: { ...defaults(EVENTS[s.ev]), ...Object.fromEntries(Object.entries(s.a || {}).filter(e => typeof e[1] === 'string')) }, body: fixBody(s.body) })) };
}
const fixScene = s => ({ id: okId(s.id), name: str(s.name, '새 장면', 20), sky: Object.hasOwn(SKIES, s.sky) ? s.sky : 'day', ground: OLDG[s.ground] || hex(s.ground, '#71875a'), size: Object.hasOwn(SIZES, s.size) ? +s.size : 2500, high: num(s.high, 0, 0, CEIL), hills: s.hills !== false, mist: ['none', 'light', 'mid', 'thick'].includes(s.mist) ? s.mist : 'light', cam: Object.hasOwn(CAMS, s.cam) ? s.cam : 'third', spawn: [num(s.spawn?.[0], 0, -2495, 2495), num(s.spawn?.[1], 8, -2495, 2495), num(s.spawn?.[2], 180, -360, 360)], objects: (Array.isArray(s.objects) ? s.objects : []).filter(o => o && Object.hasOwn(MODELS, o.kind)).slice(0, 800).map(fixObj) });
const fix = p => { if (!Array.isArray(p?.scenes) || !p.scenes.length) throw Error('형식'); const q = { id: okId(p.id), title: str(p.title, '새 작품', 40), scenes: p.scenes.slice(0, 20).map(fixScene) }, seen = new Set(); for (const s of q.scenes) { if (seen.has(s.id)) s.id = uid(); seen.add(s.id); if (s.objects.some(o => seen.has(o.id)) || new Set(s.objects.map(o => o.id)).size < s.objects.length) remap(s); s.objects.forEach(o => seen.add(o.id)); } return q; };
// 물체 번호를 새로 매기고 블록 속 번호도 따라 바꾼다
function remap(s) { const m = new Map(); for (const o of s.objects) { const n = uid(); if (!m.has(o.id)) m.set(o.id, n); o.id = n; } const w = l => l?.forEach(b => { for (const k of ['o', 'to']) if (m.has(b.a[k])) b.a[k] = m.get(b.a[k]); w(b.b); w(b.e); }); s.objects.forEach(o => o.scripts.forEach(c => { if (m.has(c.a.who)) c.a.who = m.get(c.a.who); w(c.body); })); return s; }
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };

let trk = null, P, si = 0, sel = null, tab = 'prop', playing = null, hist = [], hi = 0, base = new Map(), session = null, net = null;
const scn = () => P.scenes[si], obj = id => scn().objects.find(o => o.id === id);

// ---------- 3D 화면 ----------
const view = $('view'), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .1, 16000);
let gl; try { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { $('load').textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요.'; throw Error('WebGL'); }
gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .86; view.prepend(gl.domElement);
const cv = gl.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', '3D 작업 화면');
const hemi = new THREE.HemisphereLight('#fff', '#9a9a88', 1.5), sun = new THREE.DirectionalLight('#fff4e0', 2.6);
sun.position.set(14, 24, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 80 }); sun.shadow.normalBias = .04;
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), enhance(new THREE.MeshStandardMaterial({ roughness: 1, map: groundTex(), normalMap: groundRelief().n, normalScale: new THREE.Vector2(.9, .9), roughnessMap: groundRelief().r }), 'ground')); { const p = ground.geometry.attributes.position, u = ground.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 4.5, p.getZ(i) * 4.5); } ground.receiveShadow = true; ground.scale.setScalar(4.5);
const grid = new THREE.GridHelper(40, 40, '#ffffff', '#ffffff'); grid.material.transparent = true; grid.material.opacity = .07; grid.position.y = .015;
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, sd: { value: new THREE.Vector3(14, 24, 12).normalize() }, cl: { value: 1 }, sg: { value: 1 }, hd: { value: 1 }, t: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 a,b,sd;uniform float cl,sg,t,hd;varying vec3 d;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);vec3 c=mix(b,a,pow(smoothstep(-.05,.75,v.y),.7));float s=max(dot(v,sd),0.);c+=sg*(vec3(1.,.9,.7)*pow(s,900.)*1.6+vec3(1.,.85,.6)*pow(s,24.)*.22);
if(cl>0.&&v.y>.02){vec2 p=v.xz/(v.y+.18)*1.5+t*.006;float f=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;float k=smoothstep(.52,.78,f)*smoothstep(.02,.25,v.y)*cl;c=mix(c,mix(b,vec3(1.),.75)*(.86+.2*f),k*.85);}
gl_FragColor=vec4(hd>1.?pow(c,vec3(1.22))*hd*1.12+sg*vec3(1.,.86,.6)*pow(s,1400.)*7.:c,1.);
#include <colorspace_fragment>
}` }));
// 하늘빛이 금속·유리·물에 비치도록 환경 지도를 만든다
const pm = new THREE.PMREMGenerator(gl), envs = {}; function envOf(k) { if (!envs[k]) { const q = new THREE.Scene(), m = sky.clone(); m.scale.setScalar(1); m.position.set(0, 0, 0); q.add(m, new THREE.Mesh(new THREE.CircleGeometry(290, 24).rotateX(-Math.PI / 2).translate(0, -20, 0), new THREE.MeshBasicMaterial({ color: '#9a9484' }))); envs[k] = pm.fromScene(q, .02, 1, 1000).texture; } return envs[k]; }
// 풀: 초록 땅에만, 물체가 놓인 자리는 비워 두고 심는다
const tuft = (() => { const P = [], C = []; for (let i = 0; i < 5; i++) { const a = i * 1.3, x = Math.sin(a) * .06, z = Math.cos(a) * .06, h = .16 + (i % 3) * .05, l = Math.sin(a) * .07, m = Math.cos(a) * .07; for (const f of [1, -1]) { const w = .016 * f; P.push(x - w * Math.cos(a), 0, z + w * Math.sin(a), x + w * Math.cos(a), 0, z - w * Math.sin(a), x + l, h, z + m); C.push(.8, .82, .75, .8, .82, .75, 1.2, 1.25, .95); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; })();
// 세상 둘레의 언덕: 걸어갈 수 없는 먼 풍경
const hillG = {}; const farHills = new THREE.Mesh(new THREE.BufferGeometry(), ground.material); farHills.receiveShadow = false; farHills.visible = false; scene.add(farHills);
const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 160 }, (_, i) => new THREE.Vector3(Math.sin(i / 160 * 6.2832), .05, Math.cos(i / 160 * 6.2832)))), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .16, fog: false })); scene.add(edge);
function hillGeo(R0) { return hillG[R0] ||= (() => { const na = R0 > 1000 ? 300 : 180, nr = 18, P = [], U = [], I = [], w = (a, f, q) => Math.sin(a * f + q); for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * 6.2832, t = j / nr, rr = R0 * 1.03 + t * (R0 * .9 + 90), A = R0 * .1 + 9, n = .5 + .22 * w(a, 5, 1) + .16 * w(a, 9, 2.4) * Math.cos(t * 5) + .12 * w(a, 17, t * 6) + .07 * w(a, 31, t * 11), h = j ? A * Math.pow(Math.sin(Math.min(1, t * 1.5) * 1.5708), 1.6) * Math.max(.12, n) * (1 + t * .7) : -.3; P.push(Math.sin(a) * rr, h, Math.cos(a) * rr); U.push(P.at(-3) / 270 * 270, P.at(-1)); } for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const k = j * (na + 1) + i; I.push(k, k + na + 1, k + 1, k + 1, k + na + 1, k + na + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U.map((v, i) => v * 270 / (Math.max(270, R0 * 3.2))), 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(200) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; g.computeVertexNormals(); } return g; })(); }
function landOn(s) { const k = Math.max(270, s.size * 3.2) / 60; ground.scale.setScalar(k); for (const t of [groundTex(), groundRelief().n, groundRelief().r]) t.repeat.setScalar(k / 4.5 / 7); farHills.visible = s.hills; farHills.geometry = hillGeo(s.size); edge.scale.set(s.size - 4, 1, s.size - 4); edge.visible = !playing; orbit.maxDistance = Math.max(70, s.size * 1.7); if (scene.fog) { scene.fog.near = playing ? 50 + s.size * .4 : 60 + s.size * 1.3; scene.fog.far = playing ? Math.max(235, s.size * 2.3) : Math.max(260, s.size * 4); } }
const LAWN = 6000, lawn = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide, roughness: 1 }), LAWN); lawn.receiveShadow = true; lawn.frustumCulled = false; lawn.count = 0; let lawnT;
const lawnAt = new THREE.Vector3(1e9, 0, 0), eye = () => playing?.run && camMode() !== 'orbit' ? pl.p : orbit.target;
function growLawn() { clearTimeout(lawnT); lawnT = setTimeout(plant, 350); }
function plant() {
  const s = playing?.s || scn(), hsl = new THREE.Color(s.ground).getHSL({}), green = hsl.h > .19 && hsl.h < .45 && hsl.s > .1 && sky.visible, c = eye(); lawnAt.set(c.x, 0, c.z); lawn.count = 0; if (!green || !qual.now || c.y > 90) return; lawn.material.color.set(s.ground).multiplyScalar(.98);
  const RR = 34, st = .78, B = [...mesh.values()].filter(g => !g.userData.moving?.stats && Math.hypot(g.position.x - c.x, g.position.z - c.z) < 90).map(g => new THREE.Box3().setFromObject(g)).filter(b => b.min.y < .3 && b.max.x > c.x - RR && b.min.x < c.x + RR && b.max.z > c.z - RR && b.min.z < c.z + RR), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), k = V(), p = V(), H = (x, z, n) => { const v = Math.sin(x * 127.1 + z * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); }; let n = 0;
  for (let ix = Math.floor((c.x - RR) / st); ix * st < c.x + RR; ix++) for (let iz = Math.floor((c.z - RR) / st); iz * st < c.z + RR && n < LAWN; iz++) { if (qual.now < 2 && H(ix, iz, 5) > .45) continue; const x = (ix + H(ix, iz, 1)) * st, z = (iz + H(ix, iz, 2)) * st, d = Math.hypot(x - c.x, z - c.z); if (d > RR || Math.hypot(x, z) > s.size || B.some(b => x > b.min.x - .05 && x < b.max.x + .05 && z > b.min.z - .05 && z < b.max.z + .05)) continue; lawn.setMatrixAt(n++, m.compose(p.set(x, 0, z), q.setFromAxisAngle(up, H(ix, iz, 3) * 6.28), k.setScalar((.7 + H(ix, iz, 4) * .9) * Math.min(1, (RR - d) / 9)))); }
  lawn.count = n; lawn.instanceMatrix.needsUpdate = true;
}
const pts = (n, f, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n }, f).flat(), 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: size > 1 ? 2.2 : size, sizeAttenuation: size <= 1, fog: false, transparent: true, opacity: .9 })); };
const stars = pts(700, () => { const a = Math.random() * 6.283, h = Math.random() * .95 + .03, r = Math.sqrt(1 - h * h); return [Math.cos(a) * r * 280, h * 280, Math.sin(a) * r * 280]; }, 1.3), snow = pts(900, () => [Math.random() * 50 - 25, Math.random() * 18, Math.random() * 50 - 25], .13);
const spawnMark = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: '#1f5fd0' }), a = new THREE.Mesh(new THREE.RingGeometry(.36, .42, 48).rotateX(-Math.PI / 2), m), b = new THREE.Mesh(new THREE.CircleGeometry(.15, 3, -Math.PI / 2).rotateX(-Math.PI / 2), m); b.position.z = .58; const hit = new THREE.Mesh(new THREE.CircleGeometry(.55, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); spawnMark.add(a, b, hit); spawnMark.position.y = .03; }
const world = new THREE.Group(), selBox = new THREE.Box3Helper(new THREE.Box3(), '#1f5fd0'); selBox.visible = false;
const rig = new THREE.Group(), fx = new THREE.Group(); rig.add(cam);
scene.add(hemi, sun, sun.target, ground, lawn, grid, sky, stars, snow, world, fx, rig, spawnMark, selBox);
const mesh = new Map();

const tc = new TransformControls(cam, cv); tc.setSize(.85); scene.add(tc);
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const aim = e => { const b = cv.getBoundingClientRect(); v2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(v2, cam); };
const pick = e => { aim(e); return hitWorld(); };
const hitWorld = () => { const h = ray.intersectObjects(world.children, true).find(h => { for (let g = h.object; g; g = g.parent) if (!g.visible) return false; return true; }); if (!h) return null; let g = h.object; while (g && !g.userData.id) g = g.parent; return g && { id: g.userData.id, point: h.point, dist: h.distance }; };
const onPlane = (e, y) => { aim(e); return ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -y), V()); };
let snapOn = true, drag = null, down = null; const more = new Set(), mbox = new Map(), ids = () => [sel, ...more].filter(Boolean); // more: Shift로 함께 고른 물체
const snap = v => snapOn ? Math.round(v * 4) / 4 : Math.round(v * 1000) / 1000;
cv.addEventListener('pointerdown', e => {
  cv.focus({ preventScroll: true }); if (playing) return; down = [e.clientX, e.clientY];
  if (tc.dragging || tc.axis && sel || e.button) return; if (trk && trkDown(e)) return;
  const h = pick(e), sp = ray.intersectObjects(spawnMark.children, false)[0]; if (sp && (!h || sp.distance < h.dist) && !ro()) { drag = { spawn: 1 }; orbit.enabled = false; cv.setPointerCapture(e.pointerId); return; } if (!h) return; if (!mayEdit(h.id, 1)) { down = null; return; } const o = obj(h.id), q = onPlane(e, h.point.y);
  if (q && e.isPrimary) { drag = { o, y: h.point.y, dx: o.p[0] - q.x, dz: o.p[2] - q.z, moved: 0 }; orbit.enabled = false; cv.setPointerCapture(e.pointerId); }
});
cv.addEventListener('pointermove', e => {
  if (trk?.pull || trk?.line) return trkMove(e); if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) return;
  if (drag.spawn) { drag.moved = 1; const q = onPlane(e, 0), s = scn(); if (q && hz(q) < wr() - 5) { s.spawn[0] = snap(q.x); s.spawn[1] = snap(q.z); spawnMark.position.set(s.spawn[0], .03, s.spawn[1]); } return; }
  if (!drag.moved) { drag.moved = 1; drag.was = sel; if (!ids().includes(drag.o.id)) select(drag.o.id); drag.at = [...drag.o.p]; drag.all = ids().filter(i => i !== drag.o.id).map(i => [obj(i), [...obj(i).p]]); }
  const q = onPlane(e, drag.y); if (!q || hz(q) > wr() + 5) return;
  drag.o.p[0] = snap(q.x + drag.dx); drag.o.p[2] = snap(q.z + drag.dz); place(mesh.get(drag.o.id), drag.o); follows(drag.all, drag.o, drag.at);
});
const follows = (all, o, at) => all?.forEach(([x, p]) => { x.p = p.map((v, i) => +(v + o.p[i] - at[i]).toFixed(3)); const g = mesh.get(x.id); if (g) place(g, x); });
cv.addEventListener('dblclick', e => { if (playing || trk) return; const h = pick(e); if (h) { select(h.id); fitTo(ids()); } });
const up = e => {
  if (playing) return; if (trk?.pull || trk?.line) return trkUp(e); const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5;
  if (drag) { const d = drag; drag = null; orbit.enabled = true; if (d.moved) commit(); else if (still && d.o) { if (e.shiftKey && sel) { const i = d.o.id; if (i === sel) { const n = [...more][0]; if (n) { more.delete(n); sel = n; } } else more.has(i) ? more.delete(i) : more.add(i); gizmo(); render(); tools(); } else select(d.o.id); } }
  else if (still && !tc.dragging && !tc.axis && e.target === cv && e.type === 'pointerup' && !e.button && !e.shiftKey) select(null);
  down = null;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
// 휠 확대: 가리키는 곳을 붙잡은 채 부드럽게 다가간다. OrbitControls의 휠 처리보다 먼저 받아 대신한다.
const zoom = { left: 0, at: new THREE.Vector3() };
function zoomBy(k, e) { // k > 0 멀리, k < 0 가까이 (자연로그 단위)
  if (playing && camMode() !== 'orbit') { pl.dist = Math.min(40, Math.max(1.6, (pl.dist || 5.2) * Math.exp(k))); return; }
  if (!orbit.enabled) return; const d = cam.position.distanceTo(orbit.target); let p = null; if (e) { aim(e); const h = hitWorld(); p = h ? h.point.clone() : ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), V()); if (p && (p.distanceTo(cam.position) > d * 4 || hz(p) > wr())) p = null; }
  zoom.at.copy(p || orbit.target); zoom.left = Math.max(-2.5, Math.min(2.5, zoom.left + k));
}
function zoomApply(k) {
  const d = cam.position.distanceTo(orbit.target), f = Math.min(orbit.maxDistance / d, Math.max(orbit.minDistance / d, Math.exp(k)));
  cam.position.sub(zoom.at).multiplyScalar(f).add(zoom.at); orbit.target.sub(zoom.at).multiplyScalar(f).add(zoom.at); if (orbit.target.y < 0) { cam.position.y -= orbit.target.y; orbit.target.y = 0; } const h = hz(orbit.target), m = wr(); if (h > m) { const q = orbit.target.clone().multiplyScalar(m / h).setY(orbit.target.y).sub(orbit.target); orbit.target.add(q); cam.position.add(q); }
}
function zoomStep(dt) { if (Math.abs(zoom.left) < .001) return; if (!orbit.enabled) { zoom.left = 0; return; } const k = zoom.left * Math.min(1, dt * 14); zoom.left -= k; zoomApply(k); }
// 두 손가락: 벌리면 확대, 함께 밀면 옮기기. 첫 손가락이 물체를 잡고 있었다면 제자리에 돌려놓는다.
const fingers = new Map(); let pinch = null;
const mid = () => { const [a, b] = [...fingers.values()]; return { clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2, gap: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
view.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || e.target !== cv) return; if (e.isPrimary) fingers.clear(); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size !== 2 || xr.mode) return;
  e.stopPropagation(); if (tc.dragging) { tc.reset(); tc.pointerUp({ button: 0 }); } const back = drag?.moved && drag.o && drag.was !== sel ? drag.was : undefined; if (drag) { if (drag.moved && drag.o) { drag.o.p = drag.at; place(mesh.get(drag.o.id), drag.o); drag.all?.forEach(([o, p]) => { o.p = p; place(mesh.get(o.id), o); }); } drag = null; if (back !== undefined) select(back); } if (trk?.pull) trkUp(); if (trk?.line) { trk.line = null; if (guide) { scene.remove(guide); guide.geometry.dispose(); guide = null; } } down = null; press = null; zoom.left = 0; orbit.enabled = false; pinch = mid();
}, true);
view.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (!pinch) return; e.stopPropagation(); if (fingers.size < 2) return; const n = mid(), k = -Math.log(n.gap / pinch.gap) * 1.35;
  if (playing && camMode() !== 'orbit') zoomBy(k); else { const y = Math.max(0, orbit.target.y), a = onPlane(pinch, y), b = onPlane(n, y), lim = cam.position.distanceTo(orbit.target) * 4; if (a && b && a.distanceTo(cam.position) < lim && b.distanceTo(cam.position) < lim) { const m = a.clone().sub(b); cam.position.add(m); orbit.target.add(m); cam.updateMatrixWorld(); } zoom.at.copy(onPlane(n, y) || orbit.target); if (zoom.at.distanceTo(cam.position) > lim) zoom.at.copy(orbit.target); zoomApply(k); cam.updateMatrixWorld(); } pinch = n;
}, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!fingers.delete(e.pointerId) || !pinch || fingers.size) return; pinch = null; setTimeout(() => { orbit.enabled = !playing || camMode() === 'orbit' && !pl.ride && xr.mode !== 'ar'; }); }, true);
cv.addEventListener('wheel', e => {
  e.preventDefault(); e.stopImmediatePropagation(); const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); // 트랙패드로 벌리기는 값이 작아 더 크게 본다
  zoomBy(Math.max(-.9, Math.min(.9, px * (e.ctrlKey ? .014 : Math.abs(px) < 40 ? .006 : .0038))), e);
}, { passive: false });
const orbit = new OrbitControls(cam, cv); orbit.maxPolarAngle = 1.55; orbit.minDistance = .8; orbit.maxDistance = 340; orbit.zoomSpeed = 2; // 두 손가락 확대에 쓰인다 orbit.enableDamping = true;
let tcAt = null; tc.addEventListener('dragging-changed', e => { if (e.value && sel) tcAt = [[...obj(sel).p], [...more].map(i => [obj(i), [...obj(i).p]])]; orbit.enabled = !e.value; if (!e.value && sel) { commit(); } });
tc.addEventListener('objectChange', () => { const g = mesh.get(sel), o = obj(sel); if (!g || !o) return; const r3 = v => +v.toFixed(3); o.p = g.position.toArray().map(r3); if (tc.mode === 'translate' && tcAt) follows(tcAt[1], o, tcAt[0]); o.r = [g.rotation.x, g.rotation.y, g.rotation.z].map(v => +(v / R).toFixed(1)); o.s = g.scale.toArray().map(v => r3(Math.min(50, Math.max(.05, Math.abs(v))))); if (tc.axis === 'XYZ' && tc.mode === 'scale') o.s = [o.s[0], o.s[0], o.s[0]].map((v, i) => r3(g.scale.getComponent(i))).map(v => Math.max(.05, Math.abs(v))); });

function place(g, o) { g.position.set(...o.p); g.rotation.set(...o.r.map(v => v * R)); g.scale.set(...o.s); g.updateMatrixWorld(true); }
function addMesh(o) { const g = build(o); g.userData.box0 = g.userData.box; const inner = new THREE.Group(); inner.add(...g.children); g.add(inner); g.userData.inner = inner; place(g, o); world.add(g); mesh.set(o.id, g); return g; }
function dropMesh(id) { const g = mesh.get(id); if (g) { world.remove(g); dispose(g); mesh.delete(id); } }
const post = createPost(gl, scene, cam, sun); post.on = () => { const y = qual.now > 0 && sky.visible; if (sky.material.uniforms.hd.value !== (y ? 1.35 : 1)) sky.material.uniforms.hd.value = y ? 1.35 : 1; return y; }; { const o = post.off; post.off = () => { o(); sky.material.uniforms.hd.value = 1; }; } post.hide = () => [tc, grid, spawnMark, selBox, dots, fx, edge];
// 하늘마다 해(달)의 높이가 다르고, 그림자와 빛줄기도 그 방향을 따른다
const SUNS = { day: [14, 24, 12], sunset: [23, 11, 13], night: [-12, 23, 14], space: [16, 22, 10], snow: [15, 20, 12] }, MIST = { none: ['없음', 0], light: ['옅게', .2], mid: ['보통', .9], thick: ['짙게', 2.2] }, sunAt = new THREE.Vector3();
function skyOn(s) { const k = SKIES[s.sky]; sky.material.uniforms.a.value.set(k[1]); sky.material.uniforms.b.value.set(k[2]); sky.material.uniforms.cl.value = { day: 1, sunset: .8, snow: .9 }[s.sky] || 0; sky.material.uniforms.sg.value = { day: 1, sunset: 1, snow: .2 }[s.sky] || 0; sunAt.set(...(SUNS[s.sky] || SUNS.day)); sky.material.uniforms.sd.value.copy(sunAt).normalize(); scene.environment = envOf(s.sky); scene.fog = new THREE.Fog(k[2], 60, 235); sun.intensity = k[3] * 1.25; sun.color.set(s.sky === 'sunset' ? '#ffb070' : s.sky === 'night' ? '#a9bcff' : '#fff0d8'); sunAt.set(...(SUNS[s.sky] || SUNS.day)); sky.material.uniforms.sd.value.copy(sunAt).normalize(); U.uSun.value.copy(sunAt).normalize(); U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity); U.uRim.value.set(k[2]).multiplyScalar(k[4] * .55); U.uGlow.value = { night: 4.6, space: 4.2, sunset: 2.8, snow: 1.9 }[s.sky] || 1.5; sun.shadow.radius = .65 * Math.min(2.6, Math.hypot(sunAt.x, sunAt.z) / sunAt.y); post.mist = MIST[s.mist]?.[1] ?? .3; post.air.set(k[2]).multiplyScalar({ night: .16, space: .1, sunset: .34, snow: .5 }[s.sky] ?? .3); post.bloom = { night: .8, space: .8, sunset: .62 }[s.sky] || .45; hemi.intensity = k[4] * (s.sky === 'sunset' ? .6 : .42); growLawn(); landOn(s); ground.material.color.set(s.ground); stars.visible = s.sky === 'space' || s.sky === 'night'; snow.visible = s.sky === 'snow'; spawnMark.position.set(s.spawn[0], .03, s.spawn[1]); spawnMark.rotation.y = s.spawn[2] * R; }
function rebuild() { tc.detach(); [...mesh.keys()].forEach(dropMesh); const s = scn(); s.objects.forEach(addMesh); skyOn(s); if (sel && !obj(sel)) sel = null; gizmo(); }
function gizmo() { growLawn(); for (const i of more) if (i === sel || !mesh.has(i) || playing) more.delete(i); for (const [i, b] of mbox) if (!more.has(i)) { fx.remove(b); mbox.delete(i); } for (const i of more) if (!mbox.has(i)) { const b = new THREE.Box3Helper(new THREE.Box3(), '#1f5fd0'); mbox.set(i, b); fx.add(b); } if (trk && (playing || trk.id !== sel || !mesh.get(sel))) trkOff(); const g = !playing && sel && mesh.get(sel); if (g && !trk) tc.attach(g); else tc.detach(); selBox.visible = !!g; }
function size() { if (gl.xr.isPresenting) return; const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
const roView = new ResizeObserver(size); roView.observe(view);
function fitTo(list) { const b = new THREE.Box3(); for (const i of list) { const g = mesh.get(i); if (g && (list.length < 3 || Math.hypot(g.position.x, g.position.z) < wr())) b.expandByObject(g); } if (!b.isEmpty()) fitBox(b); }
function fitBox(b, top) { zoom.left = 0; const c = b.getCenter(V()), r = Math.max(1.2, b.getSize(V()).length() / 2), d = top ? V(0, 1, .001) : cam.position.clone().sub(orbit.target).normalize(); if (!top && d.y < .25) d.setY(.25).normalize(); orbit.target.copy(c); cam.position.copy(c).addScaledVector(d, Math.min(orbit.maxDistance * .97, Math.max(5, r / Math.sin(Math.atan(Math.tan(cam.fov * R / 2) * Math.min(1, cam.aspect)))))); orbit.update(); }
function homeCam() { zoom.left = 0; const s = scn(); cam.position.set(s.spawn[0] + 5, 7.5, s.spawn[1] + 5.5); orbit.target.set(0, .8, 0); orbit.update(); }

// ---------- 되돌리기·저장 ----------
let saveT;
// 작품을 '제목·장면·물체' 조각으로 나눠 다룬다. 되돌리기와 함께 편집이 모두 이 조각 단위로 움직인다.
function flat(p) { const m = new Map([['title', JSON.stringify(p.title)]]); p.scenes.forEach((s, n) => { const { objects, ...x } = s; m.set('s-' + s.id, JSON.stringify({ n, ...x })); for (const o of objects) m.set('o-' + o.id, JSON.stringify({ sid: s.id, ...o })); }); return m; }
function flatOne(k) { if (k === 'title') return JSON.stringify(P.title); const id = k.slice(2); if (k[0] === 's') { const n = P.scenes.findIndex(s => s.id === id); if (n < 0) return undefined; const { objects, ...x } = P.scenes[n]; return JSON.stringify({ n, ...x }); } for (const s of P.scenes) { const o = s.objects.find(o => o.id === id); if (o) return JSON.stringify({ sid: s.id, ...o }); } }
function unflat(m) { const S = [], O = []; let title = '함께 만드는 작품'; for (const [k, j] of m) try { const v = JSON.parse(j); if (k === 'title') title = v; else (k[0] === 's' ? S : O).push(v); } catch { /* 깨진 조각은 건너뛴다 */ } S.sort((a, b) => a.n - b.n); return { title, scenes: S.map(s => ({ ...s, objects: O.filter(o => o.sid === s.id) })) }; }
function setPart(k, j) {
  const cur = scn()?.id; let v; try { v = j == null ? null : JSON.parse(j); } catch { return; }
  if (k === 'title') { if (typeof v === 'string') P.title = v.slice(0, 40); if (document.activeElement !== $('title')) $('title').value = P.title; }
  else if (k[0] === 's') {
    const id = k.slice(2), i = P.scenes.findIndex(s => s.id === id);
    if (!v) { if (i >= 0 && P.scenes.length > 1) P.scenes.splice(i, 1); }
    else { const f = fixScene({ ...v, id }); if (i >= 0) { const { objects, ...x } = f; Object.assign(P.scenes[i], x); } else { f.objects = (orphans.get(id) || []); orphans.delete(id); P.scenes.push(f); } const s = P.scenes.splice(P.scenes.findIndex(s => s.id === id), 1)[0]; P.scenes.splice(Math.max(0, v.n | 0), 0, s); }
    const n = P.scenes.findIndex(s => s.id === cur); si = Math.max(0, n); if (!playing) { if (n < 0) { sel = null; rebuild(); } else if (id === cur) skyOn(scn()); } stabs();
  } else {
    const id = k.slice(2); let at = null, old = null; for (const s of P.scenes) { const o = s.objects.find(o => o.id === id); if (o) { at = s; old = o; } }
    if (!v) { if (at) at.objects = at.objects.filter(o => o !== old); if (sel === id) { sel = null; gizmo(); tools(); } if (!playing) dropMesh(id); return; }
    if (!Object.hasOwn(MODELS, v.kind)) return; const f = fixObj({ ...v, id }), to = P.scenes.find(s => s.id === v.sid);
    if (!to) { orphans.set(v.sid, [...(orphans.get(v.sid) || []), f]); return; }
    if (old && at === to) { for (const x of Object.keys(old)) delete old[x]; Object.assign(old, f); } else { if (at) at.objects = at.objects.filter(o => o !== old); to.objects.push(f); }
    if (!playing && to.id === scn().id) { const was = sel === id; if (was) tc.detach(); dropMesh(id); addMesh(to.objects.find(o => o.id === id)); if (was) gizmo(); }
  }
}
const orphans = new Map(), put = (k, j) => { setPart(k, j); const f = flatOne(k); f === undefined ? base.delete(k) : base.set(k, f); };
const ro = () => !!session && (session.ro || session.lock && !session.teacher);
function commit(paint = true) {
  const cur = flat(P), ops = []; for (const [k, a] of cur) if (base.get(k) !== a) ops.push([k, base.get(k), a]); for (const [k, b] of base) if (!cur.has(k)) ops.push([k, b, undefined]);
  if (ops.length && ro()) { for (const [k, b] of [...ops].sort((x, y) => (y[0] + '')[0] === 's' ? 1 : -1)) put(k, b); toast(session.ro ? '보기만 할 수 있는 권한이에요' : '선생님이 편집을 잠갔어요'); }
  else if (ops.length) { base = cur; hist.length = hi; hist.push(ops); if (hist.length > 80) hist.shift(); hi = hist.length; changed = true; state('저장 중'); sent(ops.map(o => o[0])); }
  buttons(); if (paint) render();
}
let changed = false; const state = t => $('saved').textContent = t;
function draft() { if (session) return; clearTimeout(saveT); saveT = setTimeout(() => state(ls.set('ttukttak-draft', P) ? '자동 저장됨' : '자동 저장 안 됨'), 400); }
function sent(keys) { if (session) { keys.forEach(k => session.dirty.set(k, 0)); pump(); } else draft(); }
function buttons() { $('undo').disabled = hi < 1; $('redo').disabled = hi >= hist.length; }
function step(d) {
  if (d < 0 ? hi < 1 : hi >= hist.length) return; if (ro()) return toast('선생님이 편집을 잠갔어요'); const ops = hist[d < 0 ? --hi : hi++], order = [...ops].sort((a, b) => (b[0][0] === 's') - (a[0][0] === 's'));
  for (const [k, b, a] of order) put(k, d < 0 ? b : a); sent(ops.map(o => o[0])); if (sel && !obj(sel)) { sel = null; gizmo(); } all(); tools();
}
function open(p) { P = fix(p); si = 0; sel = null; changed = false; more.clear(); hist = []; hi = 0; base = flat(P); rebuild(); homeCam(); all(); tools(); draft(); }
function all() { $('title').value = P.title; stabs(); render(); buttons(); }
let db = null, me = null, dl = null, ready = false, netUp = () => {};
const saver = { async save({ filename, data }) { const a = el('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };
if (window.TTUK_SERVER) { net = new ServerNet((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); dl = saver; }
const store = {
  async list() { const loc = Object.values(ls.get('ttukttak-works') || {}); if (!db) return loc; const s = await db.collection('data/users/' + me).get(), cl = s.docs.map(d => d.data()).filter(d => d && d.json).map(d => ({ id: d.id, title: d.title, at: d.at, json: d.json, pic: d.pic })); return [...cl, ...loc.filter(l => !cl.some(c => c.id === l.id))]; },
  async put(p) { const w = { id: p.id, title: p.title, at: Date.now(), json: JSON.stringify(p), pic: p === P ? snapPic() : '' }; if (db) { try { await db.doc('data/users/' + me + '/' + p.id).set(w); return '계정에 저장했어요'; } catch { /* 아래에서 이 기기에 저장 */ } } const m = ls.get('ttukttak-works') || {}; m[p.id] = w; if (!ls.set('ttukttak-works', m)) throw Error(); return '이 브라우저에 저장했어요'; },
  async del(id) { const m = ls.get('ttukttak-works') || {}; delete m[id]; ls.set('ttukttak-works', m); if (db) await db.doc('data/users/' + me + '/' + id).delete(); },
};
if (window.TTUK_P2P) { net = new PeerNet(); dl = saver; }
(async () => { try { const c = window.claude; if (!c?.use) return; dl = await c.use('downloads'); const [d, u] = await Promise.all([c.use('db'), c.use('user')]); const id = u && await u.id(); if (d && id) { db = d; me = id; } if (d) net = new ClaudeNet(d, await c.use('room').catch(() => null), u, id); } catch { /* 저장소가 없으면 이 브라우저에 저장 */ } })().then(() => { const had = ready; ready = true; if (P && !had) netUp(); });
function snapPic() { try { const hid = [tc, grid, spawnMark, selBox, dots, fx].map(o => [o, o.visible]); hid.forEach(h => h[0].visible = false); gl.render(scene, cam); const c = document.createElement('canvas'), k = Math.min(cv.width / 320, cv.height / 200); c.width = 320; c.height = 200; c.getContext('2d').drawImage(cv, (cv.width - 320 * k) / 2, (cv.height - 200 * k) / 2, 320 * k, 200 * k, 0, 0, 320, 200); hid.forEach(h => h[0].visible = h[1]); return c.toDataURL('image/jpeg', .72); } catch { return ''; } }
// 다른 작품을 열기 전에, 고친 내용이 있으면 먼저 내 작품에 담아 둔다
async function keep() { if (!changed || session) return true; try { await store.put(P); changed = false; return true; } catch { toast('지금 작품을 저장하지 못했어요. 파일로 내보낸 뒤 다시 해 주세요.'); return false; } }
async function save() { try { toast(await store.put(P)); changed = false; } catch { toast('저장하지 못했어요. 내 작품에서 파일로 내보내 주세요.'); } }
const inRoom = () => session && (toast('지금 있는 방에서 먼저 나가 주세요'), true);
function parkDlg() {
  const d = $('dlg'); let key = 'star', on = new Set(THEMES.star.rides); const box = el('div', { className: 'btns' }), th = el('div', { className: 'btns' }), msg = el('p', { className: 'empty' });
  const draw = () => { th.replaceChildren(...Object.entries(THEMES).map(([k, t]) => el('button', { textContent: t.n, className: k === key ? 'on' : '', onclick: () => { key = k; on = new Set(t.rides); draw(); } }))); box.replaceChildren(...RIDE_KINDS.map(k => el('button', { className: 'rd' + (on.has(k) ? ' on' : ''), ariaPressed: on.has(k), onclick: () => { on.has(k) ? on.delete(k) : on.add(k); draw(); } }, el('img', { src: thumbs[k], alt: '' }), RIDES[k].n))); msg.textContent = on.size > 8 ? '놀이기구는 8개까지 골라요.' : `놀이기구 ${on.size}개로 지어요. 지은 뒤에도 옮기고 바꿀 수 있어요.`; a.disabled = b.disabled = near.disabled = !on.size || on.size > 8; };
  const list = () => { const t = THEMES[key].rides; return [...t.filter((k, i) => on.has(k) && t.indexOf(k) <= i), ...[...on].filter(k => !t.includes(k))].slice(0, 9); };
  const a = el('button', { className: 'hot', textContent: '새 작품으로 짓기', onclick: async () => { if (inRoom() || !await keep()) return; open({ title: THEMES[key].n, scenes: [makePark(key, list())] }); d.close(); } }), b = el('button', { textContent: '새 장면으로 더하기', onclick: () => { if (P.scenes.length >= 20) return toast('장면은 20개까지예요'); if (ro()) return toast('선생님이 편집을 잠갔어요'); P.scenes.push(fixScene(makePark(key, list()))); si = P.scenes.length - 1; sel = null; rebuild(); homeCam(); commit(); all(); d.close(); } });
  const near = el('button', { textContent: '지금 장면 옆에 이어 짓기', onclick: () => {
    if (ro()) return toast('선생님이 편집을 잠갔어요'); const s = scn(), G = fixScene(makePark(key, list())), spots = [[0, 0]]; for (let r = 1; r * 100 + 48 < s.size; r++) for (let i = 0; i < r * 6; i++) { const a = i / (r * 6) * 6.2832; spots.push([Math.round(Math.sin(a) * r * 100), Math.round(-Math.cos(a) * r * 100)]); }
    if (s.objects.length + G.objects.length > 800) return toast('물체가 너무 많아요. 새 장면으로 더해 주세요.'); const at = spots.find(([x, z]) => !s.objects.some(o => Math.hypot(o.p[0] - x, o.p[2] - z) < 52)); if (!at) return toast(s.size < 200 ? '자리가 없어요. 장면에서 세상 크기를 넓혀 주세요.' : '자리가 없어요. 새 장면으로 더해 주세요.');
    remap(G); for (const o of G.objects) { o.p[0] += at[0]; o.p[2] += at[1]; s.objects.push(o); addMesh(o); } sel = null; commit(); all(); tools(); d.close(); fitTo(G.objects.map(o => o.id)); toast('새로 지었어요: ' + THEMES[key].n); } });
  d.replaceChildren(head('테마파크 짓기', () => d.close()), th, el('h2', { textContent: '놀이기구 고르기' }), box, msg, el('div', { className: 'btns' }, a, near, b)); draw(); if (!d.open) d.showModal();
}
const head = (t, f) => el('div', { className: 'dh' }, el('h2', { textContent: t }), el('button', { textContent: '닫기', onclick: f }));
function help() {
  const d = $('dlg'), K = (k, t) => el('div', { className: 'kb' }, el('kbd', { textContent: k }), t), Q = pickr([['auto', '자동'], ['2', '높음'], ['1', '보통'], ['0', '가볍게']], qual.want, v => { qual.want = v; lsRaw.set('ttukttak-q', v); setQ(v === 'auto' ? 2 : +v); }, { id: 'quality' });
  d.replaceChildren(head('도움말', () => d.close()), el('ol', { className: 'steps' }, ...['왼쪽 선반에서 모델을 누르거나 끌어다 놓아요.', '물체를 끌어 옮기고, 오른쪽에서 색과 크기를 바꿔요.', '코딩에서 시작 조건을 고르고 블록을 쌓아요.', '체험하기를 눌러 걸어 다니며 확인해요.'].map(t => el('li', { textContent: t }))),
    el('h2', { textContent: '화면 움직이기' }), el('div', { className: 'keys' }, K('끌기', '빙 둘러보기'), K('오른쪽 단추로 끌기', '옆으로 옮기기'), K('휠 · 두 손가락', '가까이, 멀리'), K('두 번 누르기', '물체에 맞춰 보기'), K('+ · −', '확대 · 축소')),
    el('h2', { textContent: '빠른 키' }), el('div', { className: 'keys' }, K('Shift + 누르기', '여러 개 고르기'), K('방향키', '조금씩 옮기기'), K('PageUp · PageDown', '위아래로 옮기기'), K('G · R · S', '이동 · 회전 · 크기'), K('F', '바닥에 붙이기'), K('Ctrl + C · V · D', '복사 · 붙여넣기 · 바로 복제'), K('Ctrl + Z · Y', '되돌리기 · 다시 하기'), K('Delete', '삭제'), K('[ · ]', '왼쪽 · 오른쪽 메뉴 접기'), K('\\', '메뉴 모두 숨기기'), K('Shift', '체험 중에 달리기'), K('V', '체험 중에 날기 켜고 끄기'), K('스페이스 · B', '날면서 올라가기 · 내려가기'), K('지도 누르기', '체험 중에 그곳으로 이동')),
    el('h2', { textContent: '화면이 느릴 때' }), row('화면 품질', Q), el('p', { className: 'empty', textContent: '자동으로 두면 컴퓨터 속도에 맞춰 그림자와 풀을 줄여요.' })); if (!d.open) d.showModal();
}
async function works() {
  const d = $('dlg'), list = el('div', {}, el('p', { className: 'empty', textContent: '불러오는 중이에요' })), close = () => d.close();
  const code = el('textarea', { id: 'codebox', rows: 3, placeholder: '작품 코드를 붙여 넣어요', ariaLabel: '작품 코드' });
  const load = async t => { if (inRoom()) return; try { const p = JSON.parse(t); fix(p); const had = changed; if (!await keep()) return; open(p); close(); toast(had ? '이전 작품은 내 작품에 담아 두고 열었어요' : '작품을 열었어요'); } catch { toast('Makeground 작품이 아니에요'); } };
  const fresh = async p => { if (inRoom()) return; const had = changed; if (!await keep()) return; open(p); close(); if (had) toast('이전 작품은 내 작품에 담아 두었어요'); };
  const card = (t, d2, pics, f, c = '') => el('button', { className: 'card ' + c, onclick: f }, el('span', { className: 'pics' }, ...pics.map(k => el('img', { src: thumbs[k], alt: '' }))), el('b', { textContent: t }), el('small', { textContent: d2 }));
  const PIC = { park: ['ferris', 'carousel', 'coaster'], farm: ['barn', 'cow', 'tree'], space: ['rocket', 'astro', 'planet'], museum: ['frame', 'adult', 'chair'], route: ['route', 'car', 'sign'] };
  d.replaceChildren(head('내 작품', close), el('div', { className: 'btns' }, el('button', { textContent: '지금 작품 저장', className: 'hot', onclick: async () => { await save(); works(); } }), dl && el('button', { textContent: '파일로 내보내기', onclick: async () => { try { await dl.save({ filename: (P.title.replace(/[^\p{L}\p{N} _-]/gu, '') || '작품') + '.json', data: JSON.stringify(P) }); } catch { toast('내보내기를 취소했어요'); } } }), el('button', { textContent: '파일 불러오기', onclick: () => $('file').click() }), el('button', { textContent: '도움말', onclick: help })), list,
    el('h2', { textContent: '새로 만들기' }), el('div', { className: 'cards' }, card('빈 세상', '처음부터 직접 꾸며요', ['panel'], () => fresh({ title: '새 작품', scenes: [{ name: '장면 1' }] })), card('테마파크 짓기', '테마와 놀이기구를 골라 지어요', ['arch', 'ferris', 'swing'], parkDlg), ...SAMPLES.map(s => card(s.n, s.d, PIC[s.id], () => fresh(s.make())))),
    el('details', {}, el('summary', { textContent: '작품 코드로 주고받기' }), el('p', { className: 'empty', textContent: '코드를 복사해 보내면 받은 사람이 여기에 붙여 넣어 열 수 있어요.' }), code, el('div', { className: 'btns' }, el('button', { textContent: '작품 코드 복사', onclick: async () => { try { await navigator.clipboard.writeText(JSON.stringify(P)); toast('복사했어요'); } catch { code.value = JSON.stringify(P); code.select(); toast('선택된 코드를 직접 복사해 주세요'); } } }), el('button', { textContent: '붙여 넣은 코드 열기', onclick: () => load(code.value) }))));
  $('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) load(await f.text()); };
  if (!d.open) d.showModal();
  try { const w = (await store.list()).sort((a, b) => b.at - a.at); list.replaceChildren(...(w.length ? w.map(x => { const del = el('button', { textContent: '삭제', onclick: async () => { if (!del.dataset.s) { del.dataset.s = 1; del.textContent = '정말 삭제'; return; } try { await store.del(x.id); row.remove(); } catch { toast('삭제하지 못했어요'); } } }); const row = el('div', { className: 'wk' }, typeof x.pic === 'string' && x.pic.startsWith('data:image/jpeg') ? el('img', { src: x.pic, alt: '' }) : null, el('div', {}, String(x.title || '작품'), el('small', { textContent: new Date(+x.at || 0).toLocaleString('ko-KR') })), el('button', { className: 'soft', textContent: '열기', onclick: () => load(x.json) }), del); return row; }) : [el('p', { className: 'empty', textContent: '아직 저장한 작품이 없어요. 저장하면 어느 때든 여기서 다시 열 수 있어요.' })])); } catch { list.replaceChildren(el('p', { className: 'empty', textContent: '저장한 작품을 불러오지 못했어요. 창을 닫고 다시 열어 주세요.' })); }
}

// ---------- 편집 동작 ----------
let mode = 'translate';
const mayEdit = (id, say) => { const p = session?.peers.find(p => (p.d.sel === id || Array.isArray(p.d.ss) && p.d.ss.includes(id)) && !p.d.play); if (!p) return true; if (say) toast(nick(p.d) + ' 님이 고치고 있어요'); return false; };
function select(id) { if (id && !mayEdit(id, 1)) return; if (trk && !id) return trkOff(true); sel = id; more.clear(); gizmo(); render(); tools(); $('hint').hidden = true; }
function add(kind, at) {
  if (ro()) return toast('지금은 편집할 수 없어요');
  const m = MODELS[kind]; if (scn().objects.length >= 800) return toast('한 장면에는 800개까지 놓을 수 있어요');
  if (!at) { at = orbit.target.clone(); let n = 0; while (n++ < 40 && scn().objects.some(o => Math.hypot(o.p[0] - at.x, o.p[2] - at.z) < 1.2)) { at.x = orbit.target.x + Math.cos(n * 2.4) * n * .45; at.z = orbit.target.z + Math.sin(n * 2.4) * n * .45; } }
  const same = scn().objects.filter(o => o.kind === kind).length, o = fixObj({ kind, name: m.n + (same ? ' ' + (same + 1) : ''), p: [snap(at.x), m.y || 0, snap(at.z)] });
  scn().objects.push(o); addMesh(o); sel = o.id; commit(); select(o.id);
}
function pasteObjs(L, dx = 1.25) { if (ro()) return toast('지금은 편집할 수 없어요'); if (!L.length) return; if (scn().objects.length + L.length > 800) return toast('한 장면에는 800개까지 놓을 수 있어요'); const g = remap({ objects: clone(L) }).objects; g.forEach(o => { o.p[0] = +(o.p[0] + dx).toFixed(3); scn().objects.push(o); addMesh(o); }); more.clear(); sel = g[0].id; g.slice(1).forEach(o => more.add(o.id)); gizmo(); commit(); tools(); }
let clip = []; function copyObj() { pasteObjs(ids().map(obj)); }
function delObj() { if (!sel) return; if (ro()) return toast('지금은 편집할 수 없어요'); const L = ids(), n = L.length; scn().objects = scn().objects.filter(o => !L.includes(o.id)); sel = null; more.clear(); gizmo(); L.forEach(dropMesh); commit(); tools(); toast((n > 1 ? n + '개를 ' : '') + '지웠어요. 되돌리기로 살릴 수 있어요.'); }
function floor() { ids().forEach(i => { const o = obj(i), g = mesh.get(i); const b = new THREE.Box3().setFromObject(g); o.p[1] = +(o.p[1] - b.min.y).toFixed(3); place(g, o); }); commit(); }
function nudge(x, y, z) { if (!sel || ro()) return; const s = snapOn ? .25 : .05, a = Math.round(orbit.getAzimuthalAngle() / (Math.PI / 2)) * Math.PI / 2, dx = Math.cos(a) * x + Math.sin(a) * z, dz = -Math.sin(a) * x + Math.cos(a) * z; ids().forEach(i => { const o = obj(i); o.p = [o.p[0] + dx * s, o.p[1] + y * s, o.p[2] + dz * s].map(v => +v.toFixed(3)); place(mesh.get(i), o); }); clearTimeout(nudge.t); nudge.t = setTimeout(() => commit(), 350); }
function turnBy(d) { ids().forEach(i => { const o = obj(i); o.r[1] = ((o.r[1] + d + 540) % 360) - 180; place(mesh.get(i), o); }); commit(); }
function edit(f, again) { const o = obj(sel); if (!o) return; f(o); if (again) { tc.detach(); dropMesh(o.id); addMesh(o); gizmo(); } else place(mesh.get(o.id), o); }
function tools() {
  const has = !!sel, b = (t, f, on, dis, k) => el('button', { textContent: t, onclick: f, className: on ? 'on' : '', disabled: !!dis, title: k ? `${t} (${k})` : t });
  const M = m => () => { mode = m; tc.setMode(m); gizmo(); tools(); };
  $('tools').replaceChildren(b('이동', M('translate'), mode === 'translate', 0, 'G'), b('회전', M('rotate'), mode === 'rotate', 0, 'R'), b('크기', M('scale'), mode === 'scale', 0, 'S'), b('격자 맞춤', () => { snapOn = !snapOn; setSnap(); tools(); }, 0), ...(has ? [el('i'), b('바닥에', floor, 0, 0, 'F'), b('복제', copyObj, 0, 0, 'Ctrl+D'), b('삭제', delObj, 0, 0, 'Delete')] : [])); $('tools').children[3].ariaPressed = snapOn; $('tools').children[3].className = 'tog' + (snapOn ? ' yes' : '');
}
const setSnap = () => { tc.setTranslationSnap(snapOn ? .25 : null); tc.setRotationSnap(snapOn ? 15 * R : null); tc.setScaleSnap(snapOn ? .1 : null); };
function stabs() { $('stabs').replaceChildren(...P.scenes.map((s, i) => el('button', { textContent: s.name, className: i === si ? 'on' : '', onclick: () => { si = i; sel = null; rebuild(); homeCam(); all(); tools(); } })), el('button', { textContent: '+ 장면', onclick: () => { if (P.scenes.length >= 20) return toast('장면은 20개까지예요'); P.scenes.push(fixScene({ name: '장면 ' + (P.scenes.length + 1) })); si = P.scenes.length - 1; sel = null; rebuild(); homeCam(); commit(); all(); } })); }

// ---------- 선반 ----------
const thumbs = {}; let cat = 'park';
function shelf() {
  const q = $('find').value.trim(); $('cats').replaceChildren(...CATS.map(([k, n]) => el('button', { textContent: n, className: !q && k === cat ? 'on' : '', onclick: () => { cat = k; $('find').value = ''; shelf(); } })));
  const L = Object.entries(MODELS).filter(([, m]) => q ? m.n.includes(q) : m.c === cat);
  $('items').replaceChildren(...(q || cat !== 'park' ? [] : [el('div', { className: 'sec', textContent: '코스 직접 만들기' }), ...[['coaster', '롤러코스터'], ['slide', '슬라이드'], ['train', '기찻길'], ['route', '이동 경로']].map(([k, n]) => el('button', { className: 'it make', textContent: n, onclick: () => trkNew(k) })), el('div', { className: 'sec', textContent: '완성된 모델' })]), ...L.map(([k, m]) => { const b = el('button', { className: 'it', ariaLabel: m.n + ' 놓기' }, el('img', { src: thumbs[k] || '', alt: '' }), m.n); b.onclick = () => { if (b.skip) { b.skip = 0; return; } add(k); };
    b.onpointerdown = e => { b.skip = 0; const sx = e.clientX, sy = e.clientY; let g = null; const mv = e => { if (!g && (e.pointerType === 'mouse' ? Math.hypot(e.clientX - sx, e.clientY - sy) > 6 : false)) { g = el('img', { id: 'ghost', src: thumbs[k], width: 96 }); document.body.append(g); } if (g) { g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; } }, end = e => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!g) return; g.remove(); b.skip = 1; setTimeout(() => b.skip = 0, 50); if (document.elementFromPoint(e.clientX, e.clientY) === cv) { const p = onPlane(e, 0); if (p && hz(p) < wr() - 3) add(k, p); } }; addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end); };
    b.ondragstart = () => false; return b; }), ...(L.length ? [] : [el('p', { className: 'empty', textContent: '찾는 모델이 없어요' })]));
}
function makeThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 100), l = new THREE.DirectionalLight('#fff', 2.6); r.setSize(160, 160); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .74; l.position.set(3, 6, 5); { const g = new THREE.PMREMGenerator(r), q = new THREE.Scene(); q.background = new THREE.Color('#dfeaf2'); q.add(new THREE.Mesh(new THREE.PlaneGeometry(6, 6).translate(0, 2, 6).rotateY(.6), new THREE.MeshBasicMaterial({ color: '#ffffff', side: 2 })), new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-1.57).translate(0, -4, 0), new THREE.MeshBasicMaterial({ color: '#7d7a70' }))); s.environment = g.fromScene(q).texture; } s.add(l, new THREE.HemisphereLight('#fff', '#99a', .7));
  for (const k in MODELS) { const g = build(fixObj({ kind: k })); g.traverse(m => { if (m.isLight) m.visible = false; }); s.add(g); const b = new THREE.Box3().setFromObject(g), m = b.getCenter(V()), R0 = b.getSize(V()).length() / 2; c.position.copy(m).add(V(.55, .42, 1).normalize().multiplyScalar(R0 / Math.sin(14 * R) * .92)); c.lookAt(m); r.render(s, c); thumbs[k] = r.domElement.toDataURL(); s.remove(g); dispose(g); }
  r.dispose(); r.forceContextLoss();
}

// ---------- 코스 만들기 ----------
// trk: 지금 고치는 코스 { id, i: 고른 점, up: 끌면 높이가 바뀜, draw: 땅에 그리는 중 }
const dots = new THREE.Group(), DOT = new THREE.SphereGeometry(.34, 18, 12), ARW = new THREE.ConeGeometry(.3, .7, 14).translate(0, 1.15, 0), dm = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: .92, toneMapped: false }), DM = [dm('#ffffff'), dm('#e08a1e'), dm('#14795a'), dm('#1f5fd0')]; let guide = null; scene.add(dots);
// 점은 고른 곳 둘레의 600개까지만 한꺼번에 그린다
const DMAX = 600, dotM = new THREE.InstancedMesh(new THREE.SphereGeometry(.34, 12, 8), dm('#ffffff'), DMAX), dotI = []; dotM.renderOrder = 25; dotM.frustumCulled = false; dotM.count = 0; const dotFrom = new THREE.Vector3(1e9, 0, 0); let dotWait = 0;
const ptAt = i => V(...trackOf(trkObj()).pts[i]).applyMatrix4(mesh.get(trk.id).matrixWorld);
const trkObj = () => trk && obj(trk.id);
function trkDots() {
  while (dots.children.length) dots.remove(dots.children[0]); const o = trkObj(), g = trk && mesh.get(trk.id); if (!o || !g) return; g.updateMatrixWorld(true); const P = trackOf(o).pts; dotI.length = 0; dotFrom.copy(orbit.target);
  if (P.length <= DMAX) for (let i = 0; i < P.length; i++) dotI.push(i); else { const c = trkLocal(orbit.target.clone()), d = P.map((p, i) => [(p[0] - c.x) ** 2 + (p[1] - c.y) ** 2 + (p[2] - c.z) ** 2, i]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < DMAX - 1; i++) dotI.push(d[i][1]); if (!dotI.includes(trk.i)) dotI.push(trk.i); }
  const m = new THREE.Matrix4(), v = V(), q = new THREE.Quaternion(), k = V(), c = new THREE.Color(); dotI.forEach((i, n) => { v.set(...P[i]).applyMatrix4(g.matrixWorld); const z = Math.min(40, Math.max(.55, cam.position.distanceTo(v) / 26)); dotM.setMatrixAt(n, m.compose(v, q, k.setScalar(z))); dotM.setColorAt(n, c.set(i === trk.i ? '#e08a1e' : i ? '#ffffff' : '#14795a')); if (i === trk.i) { const a = new THREE.Mesh(ARW, DM[3]); a.position.copy(v); a.scale.setScalar(z); a.renderOrder = 26; a.userData = { i, up: 1 }; dots.add(a); } });
  dotM.count = dotI.length; dotM.instanceMatrix.needsUpdate = true; dotM.instanceColor.needsUpdate = true; dotM.boundingSphere = null; dots.add(dotM);
}
// 아주 긴 코스를 끄는 동안에는 둘레만 선으로 보여 주고, 손을 떼면 전체를 다시 만든다
function trkPreview() { const T = trackOf(trkObj()), n = T.pts.length, L = []; for (let i = trk.i - 6; i <= trk.i + 6; i++) if (T.closed || i >= 0 && i < n) L.push(ptAt((i + n) % n)); if (guide) { scene.remove(guide); guide.geometry.dispose(); } guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(L, false, 'centripetal').getPoints(90)), new THREE.LineBasicMaterial({ color: '#1f5fd0', depthTest: false })); guide.renderOrder = 24; scene.add(guide); trkDots(); }
function trkOn(id) { if (ro()) return toast('지금은 편집할 수 없어요'); if (!side.R || side.bare) setSide('R', true); sel = id; const o = obj(id); trk = { id, i: trackOf(o).pts.length - 1, up: false, draw: false }; tab = 'prop'; gizmo(); selBox.visible = false; trkDots(); render(); tools(); }
function trkOff(paint) { trk = null; trkDots(); if (guide) { scene.remove(guide); guide.geometry.dispose(); guide = null; } if (paint) { gizmo(); render(); tools(); } }
function trkNew(kind) { if (ro()) return toast('지금은 편집할 수 없어요'); if (trk) trkOff(); const n = scn().objects.length; add(kind, V(snap(orbit.target.x), 0, snap(orbit.target.z))); if (scn().objects.length === n) return; const o = obj(sel); setTrack(o, clone(START[kind])); edit(() => {}, 1); commit(); trkOn(o.id); if (matchMedia('(max-width:980px)').matches) { $('panel').classList.add('show'); render(); } toast(kind === 'route' ? '길을 만든 뒤 경로 따라 이동 블록을 써 보세요' : '조각을 눌러 코스를 이어 보세요'); }
// 항목 순서를 저장본과 똑같이 맞춰, 여럿이 볼 때 같은 내용이 같은 글자로 남게 한다
function setTrack(o, T) { const f = fixObj({ ...o, track: T }); for (const k of Object.keys(o)) delete o[k]; Object.assign(o, f); }
function trkSet(T, save = true) { const o = trkObj(); if (!o) return; if (!T) return toast('코스가 너무 길거나 짧아요. 점은 ' + LIMIT.n.toLocaleString('ko-KR') + '개까지예요.'); setTrack(o, T); trk.i = Math.min(trk.i ?? 0, T.pts.length - 1); if (save) { trkRebuild(); trkFit(); commit(); } else if (T.pts.length > 400) { trk.late = true; trkPreview(); } else trk.dirty = true; }
function trkFit() { const g = mesh.get(trk.id), b = new THREE.Box3().setFromObject(g), c = b.getCenter(V()), r = b.getSize(V()).length() / 2, d = cam.position.clone().sub(orbit.target).normalize(); if (d.y < .35) d.setY(.35).normalize(); orbit.target.copy(c); cam.position.copy(c).addScaledVector(d, Math.min(orbit.maxDistance * .97, Math.max(12, r / Math.sin(Math.atan(Math.tan(cam.fov * R / 2) * Math.min(1, cam.aspect))) * .92))); orbit.update(); trkDots(); }
function trkRebuild() { trk.dirty = trk.late = false; if (guide) { scene.remove(guide); guide.geometry.dispose(); guide = null; } const old = mesh.get(trk.id), ph = old?.userData.ph; edit(() => {}, 1); const g = mesh.get(trk.id); if (g) g.userData.ph = ph; selBox.visible = false; trkDots(); }
function trkPiece(n) { const o = trkObj(), T = trackOf(o); if (T.closed) return toast('이어진 코스예요. 처음과 끝을 먼저 떼어 주세요.'); const N = piece(o.kind, T, n); if (N) { trk.i = N.pts.length - 1; const e = V(...N.pts.at(-1)).applyMatrix4(mesh.get(o.id).matrixWorld); if (hz(e) > wr() - 3) return toast('세상 끝에 닿았어요. 방향을 바꿔 보세요.'); } trkSet(N); }
function trkDel() { const o = trkObj(), T = trackOf(o); if (T.pts.length < 4) return toast('점이 3개는 있어야 해요'); const pts = T.pts.filter((_, i) => i !== trk.i); trk.i = Math.max(0, trk.i - 1); trkSet(fixTrack(o.kind, { ...T, pts })); }
function trkIns() { const o = trkObj(), T = trackOf(o), i = trk.i, a = T.pts[i], b = T.pts[i + 1] || (T.closed ? T.pts[0] : T.pts[i - 1]), k = T.pts[i + 1] || T.closed ? i + 1 : i; if (T.pts.length >= LIMIT.n) return toast('점은 ' + LIMIT.n.toLocaleString('ko-KR') + '개까지예요'); const pts = [...T.pts]; pts.splice(k, 0, a.map((v, n) => (v + b[n]) / 2)); trk.i = k; trkSet(fixTrack(o.kind, { ...T, pts })); }
const trkLocal = p => p.applyMatrix4(mesh.get(trk.id).matrixWorld.clone().invert());
function trkDown(e) { // 참이면 코스 편집이 이 누름을 가져간다
  aim(e); if (!e.isPrimary) return true; const o = trkObj(); if (!o) return false; if (trk.draw) { const p = onPlane(e, o.p[1]); if (p && hz(p) < wr() - 3) { trk.line = [p]; orbit.enabled = false; cv.setPointerCapture(e.pointerId); } return true; }
  const h = ray.intersectObjects(dots.children, false), hit = h.find(x => x.object.userData.up) || h[0]; if (!hit) return true; trk.i = hit.object === dotM ? dotI[hit.instanceId] : hit.object.userData.i; const w = ptAt(trk.i), up = trk.up || !!hit.object.userData.up;
  trk.pull = { up, w, y: e.clientY, from: onPlane(e, w.y), moved: false, k: cam.position.distanceTo(w) * 2 * Math.tan(cam.fov * R / 2) / cv.clientHeight }; orbit.enabled = false; cv.setPointerCapture(e.pointerId); trkDots(); return true;
}
function trkMove(e) {
  if (trk.line) { const p = onPlane(e, trkObj().p[1]), l = trk.line.at(-1); if (p && hz(p) < wr() - 3 && p.distanceTo(l) > .4) { trk.line.push(p); if (guide) { scene.remove(guide); guide.geometry.dispose(); } guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints(trk.line.map(v => v.clone().setY(v.y + .12))), new THREE.LineBasicMaterial({ color: '#1f5fd0', depthTest: false })); guide.renderOrder = 24; scene.add(guide); } return; }
  const d = trk.pull, o = trkObj(), T = clone(trackOf(o)), w = d.w.clone(); if (!d.moved && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4) return; d.moved = true;
  if (d.up) w.y += (d.y - e.clientY) * d.k; else { const q = onPlane(e, d.w.y); if (!q || !d.from || hz(q) > wr() + 5) return; w.x += q.x - d.from.x; w.z += q.z - d.from.z; } const l = trkLocal(w), was = T.pts[trk.i]; if (!was) return;
  const p = d.up ? [was[0], snap(l.y), was[2]] : [snap(l.x), was[1], snap(l.z)]; if ([-1, 1].some(k => { const v = T.pts[(trk.i + k + T.pts.length) % T.pts.length]; return Math.hypot(v[0] - p[0], v[1] - p[1], v[2] - p[2]) < .5; })) return; T.pts[trk.i] = p; const F = fixTrack(o.kind, T); if (F && F.pts.length === T.pts.length) trkSet(F, false);
}
function trkUp() { orbit.enabled = true; down = null; if (trk.line) { const o = trkObj(), L = trk.line.map(v => trkLocal(v.clone())).map(v => [v.x, v.z]); trk.line = null; trk.draw = false; if (guide) { scene.remove(guide); guide.geometry.dispose(); guide = null; } const T = drawn(o.kind, L); if (!T) { toast('조금 더 길게 그려 주세요'); return render(); } trk.i = 0; trkSet(o.kind === 'coaster' ? hills(o.kind, T) : T); toast(T.closed ? '코스를 이었어요. 바로 타 볼 수 있어요.' : '코스를 만들었어요'); return; } const m = trk.pull.moved; trk.pull = null; if (m) { trkRebuild(); commit(); } else render(); }
function trkPanel(o) {
  const B = (t, f, c = '', dis = false) => el('button', { textContent: t, onclick: f, className: c, disabled: dis }), H = t => el('h2', { textContent: t }), T = trackOf(o);
  if (!trk) return [H('코스'), el('div', { className: 'btns' }, B('코스 직접 고치기', () => trkOn(o.id), 'hot'), B('새 코스로 시작', () => { trkOn(o.id); if (trk) trkSet(clone(START[o.kind])); }))];
  const s = mesh.get(o.id)?.userData.moving?.stats || layout(o.kind, T).stats, p = T.pts[trk.i], sp = Math.max(.01, o.speed), st = [['길이', s.len.toFixed(0) + ' m'], ['가장 높은 곳', s.top.toFixed(1) + ' m'], ['가장 큰 낙차', s.drop.toFixed(1) + ' m'], ['최고 속도', (s.fast * sp * 3.6).toFixed(0) + ' km/h'], [T.closed ? '한 바퀴' : '끝까지', o.speed ? (s.dur / sp).toFixed(0) + ' 초' : '멈춤'], ['점', T.pts.length.toLocaleString('ko-KR') + '개']];
  return [H('조각 이어 붙이기'), el('div', { className: 'btns' }, ...PIECES.filter(q => !(o.kind !== 'coaster' && q[0] === 'loop')).map(([k, n]) => B(n, () => trkPiece(k), '', T.closed))), el('div', { className: 'btns' }, T.closed ? B('처음과 끝 떼기', () => trkSet({ ...T, closed: false })) : o.kind === 'slide' ? null : B('처음과 이어서 완성', () => trkSet(close(o.kind, T)), 'hot'), B(trk.draw ? '그리기 그만두기' : '땅에 그려서 만들기', () => { trk.draw = !trk.draw; render(); if (trk.draw) { if (matchMedia('(max-width:980px)').matches) $('panel').classList.remove('show'); toast('땅 위를 끌어 코스 모양을 그려 보세요'); } }, trk.draw ? 'on' : ''), B(o.kind === 'slide' ? '높이 고르게' : '언덕 자동으로 넣기', () => trkSet(hills(o.kind, T))), B('처음부터 다시', () => trkSet(clone(START[o.kind]))), B('같은 모양 한 번 더', () => { const N = again(o.kind, T); if (N) trk.i = N.pts.length - 1; trkSet(N); }, '', T.closed), B('점 두 배로 촘촘하게', () => { const N = dense(o.kind, T); if (N) trk.i *= 2; trkSet(N); })),
    H('고른 점'), el('div', { className: 'btns' }, B('옆으로 끌기', () => { trk.up = false; render(); }, trk.up ? '' : 'on'), B('위아래로 끌기', () => { trk.up = true; render(); }, trk.up ? 'on' : '')), p && row('높이 (m)', inp('range', p[1], v => { const N = clone(trackOf(trkObj())); N.pts[trk.i][1] = +v; trkSet(fixTrack(o.kind, N), false); }, { min: LIMIT.lo[o.kind], max: Math.min(LIMIT.hi[o.kind], Math.max(25, Math.ceil(p[1] * 2))), step: .05, id: 'trkh', onchange: () => { if (trk.late) trkRebuild(); commit(false); } })), el('div', { className: 'btns' }, B('앞 점', () => { trk.i = (trk.i - 1 + T.pts.length) % T.pts.length; trkDots(); render(); }), B('뒤 점', () => { trk.i = (trk.i + 1) % T.pts.length; trkDots(); render(); }), B('점 더하기', trkIns), B('점 지우기', trkDel)),
    H('내 코스 기록'), el('div', { className: 'stat' }, ...st.filter(q => o.kind !== 'route' || /길이|높은|점/.test(q[0])).map(([a, b]) => el('div', {}, el('small', { textContent: a }), b))), s.turns && o.kind !== 'route' ? el('p', { className: 'empty', textContent: '거꾸로 도는 구간이 있어요.' }) : o.kind === 'slide' && T.pts.at(-1)[1] > 1 ? el('p', { className: 'empty', textContent: '끝이 물보다 높아요. 내리막을 더 잇거나 높이 고르게를 눌러 주세요.' }) : null, el('div', { className: 'btns' }, o.kind === 'route' ? null : B('타 보기', () => { const id = o.id; trkOff(); play(); board(id); }, 'hot'), B('코스 완성', () => trkOff(true)))].filter(Boolean);
}

// ---------- 오른쪽 패널 ----------
const row = (n, ...k) => el('label', { className: 'row' }, el('span', { textContent: n }), ...k);
const inp = (type, value, on, x = {}) => el('input', { type, ...x, value, oninput: e => on(e.target.value), onchange: x.onchange || (() => commit(false)) });
const pickr = (opts, v, on, x = {}) => { const s = el('select', { ...x, onchange: e => on(e.target.value) }, ...opts.map(([k, n]) => el('option', { value: k, textContent: n }))); s.value = v; return s; };
let stale = false; const paintSoon = () => { if (bbusy || $('body').contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) stale = true; else render(); };
$('body').addEventListener('focusout', () => setTimeout(() => stale && paintSoon()));
function render() {
  if (playing) return; if (drag) return; stale = false;
  $('panel').className = (tab === 'code' ? 'code ' : '') + ($('panel').classList.contains('show') ? 'show' : '');
  $('ptabs').replaceChildren(...[['prop', '물체'], ['code', '코딩'], ['scene', '장면']].map(([k, n]) => el('button', { textContent: n, className: tab === k ? 'on' : '', onclick: () => { tab = k; render(); } })), ...(matchMedia('(max-width:980px)').matches ? [el('button', { textContent: '닫기', onclick: () => $('panel').classList.remove('show') })] : []));
  const y = $('body').scrollTop; $('body').replaceChildren(...{ prop, code, scene: scnTab }[tab]()); $('body').scrollTop = y;
}
const openG = new Set();
function listTab() {
  const L = scn().objects, item = o => el('button', { onclick: () => { select(o.id); fitIfAway(o.id); } }, el('img', { src: thumbs[o.kind] || '', alt: '' }), o.name), G = new Map(); for (const o of L) (G.get(o.kind) || G.set(o.kind, []).get(o.kind)).push(o);
  const guide1 = lsRaw.get('ttukttak-guide') ? [] : [el('div', { className: 'tip' }, el('b', { textContent: '처음이신가요?' }), el('p', { textContent: '왼쪽에서 모델을 눌러 놓고, 끌어서 옮긴 다음, 체험하기를 눌러 보세요.' }), el('div', { className: 'btns' }, el('button', { textContent: '도움말 보기', onclick: help }), el('button', { textContent: '그만 보기', onclick: () => { lsRaw.set('ttukttak-guide', '1'); render(); } })))];
  if (!L.length) return [...guide1, el('h2', { textContent: '이 장면의 물체' }), el('p', { className: 'empty', textContent: '선반에서 모델을 눌러 첫 물체를 놓아 보세요.' })];
  const box = el('div', { className: 'olist' }), draw = q => box.replaceChildren(...(q ? L.filter(o => o.name.includes(q)).map(item) : [...G].flatMap(([k, a]) => { if (a.length < 3) return a.map(item); const d = el('details', { open: openG.has(k) }, el('summary', {}, el('img', { src: thumbs[k] || '', alt: '' }), MODELS[k].n, el('small', { textContent: a.length + '개' })), ...a.map(item)); d.ontoggle = () => d.open ? openG.add(k) : openG.delete(k); return [d]; }))); draw('');
  return [...guide1, el('h2', { textContent: `이 장면의 물체 ${L.length}개` }), L.length > 8 && el('input', { type: 'search', id: 'ofind', placeholder: '이름으로 찾기', ariaLabel: '물체 찾기', oninput: e => draw(e.target.value.trim()) }), box].filter(Boolean);
}
function manyTab() {
  const L = ids().map(obj), B = (t, f) => el('button', { textContent: t, onclick: f }), al = i => { L.forEach(o => { o.p[i] = L[0].p[i]; place(mesh.get(o.id), o); }); commit(); }, even = i => { const S = [...L].sort((a, b) => a.p[i] - b.p[i]), a = S[0].p[i], d = (S.at(-1).p[i] - a) / (S.length - 1); S.forEach((o, n) => { o.p[i] = +(a + d * n).toFixed(3); place(mesh.get(o.id), o); }); commit(); };
  const paint = c => { L.forEach(o => { o.color = c; dropMesh(o.id); addMesh(o); }); gizmo(); };
  return [el('h2', { textContent: `${L.length}개를 골랐어요` }), row('색', inp('color', L[0].color, paint)), swatches(c => { paint(c); commit(); }), el('h2', { textContent: '줄 맞추기' }), el('div', { className: 'btns' }, B('가로줄로', () => al(2)), B('세로줄로', () => al(0)), B('같은 높이로', () => al(1))), L.length > 2 ? el('div', { className: 'btns' }, B('가로 간격 고르게', () => even(0)), B('세로 간격 고르게', () => even(2))) : null, el('h2', { textContent: '한꺼번에' }), el('div', { className: 'btns' }, B('왼쪽으로 90도', () => turnBy(90)), B('오른쪽으로 90도', () => turnBy(-90)), B('바닥에', floor), B('복제', copyObj), B('삭제', delObj), B('선택 풀기', () => select(null)))].filter(Boolean);
}
const swatches = f => el('div', { className: 'sw' }, ...[['#f2f0ea', '흰색'], ['#8d9096', '회색'], ['#2b2d31', '검정'], ['#8a3b33', '벽돌색'], ['#b8763e', '황토색'], ['#c9a94f', '겨자색'], ['#5d7a4e', '풀색'], ['#2f6f73', '청록색'], ['#3a5f92', '남색'], ['#75588a', '보라색']].map(([c, n]) => el('button', { style: 'background:' + c, ariaLabel: n, title: n, onclick: () => f(c) })));
function fitIfAway(id) { const g = mesh.get(id); if (!g) return; const p = new THREE.Box3().setFromObject(g).getCenter(V()), q = p.clone().project(cam); if (Math.abs(q.x) > .8 || Math.abs(q.y) > .75 || q.z > 1 || cam.position.distanceTo(p) > 35) fitTo([id]); }
function prop() {
  const o = obj(sel); if (!o) return listTab(); if (more.size) return manyTab();
  const tri = (key, lab, a, b, st) => row(lab, el('div', { className: 'tri' }, ...['x', 'y', 'z'].map((n, i) => inp('number', +o[key][i].toFixed(2), v => edit(o => o[key][i] = num(v, o[key][i], a, b)), { step: st, ariaLabel: `${lab} ${n}` }))));
  const txt = MODELS[o.kind].label;
  if (trk && trk.id !== o.id) trkOff(); if (trk) return [...trkPanel(o), el('h2', { textContent: '색과 빠르기' }), row('색', inp('color', o.color, v => { o.color = v; trk.dirty = true; })), row('빠르기', inp('range', o.speed, v => o.speed = +v, { min: 0, max: 3, step: .25 }))];
  return [el('h2', { textContent: '물체 꾸미기' }), row('이름', inp('text', o.name, v => o.name = v.slice(0, 30), { maxLength: 30 })),
    txt && row('글자', el('textarea', { value: o.text, rows: 2, maxLength: 200, oninput: e => edit(o => o.text = e.target.value, 1), onchange: () => commit(false) })),
    row('색', inp('color', o.color, v => edit(o => o.color = v, 1))), swatches(c => { edit(o => o.color = c, 1); commit(); }), row('투명도', inp('range', o.opacity, v => edit(o => o.opacity = +v, 1), { min: .1, max: 1, step: .05 })),
    row('동작', pickr(ANIMS, o.anim, v => { o.anim = v; commit(false); })), row('통과 못 함', el('input', { type: 'checkbox', checked: o.solid, onchange: e => { o.solid = e.target.checked; commit(false); } })),
    MODELS[o.kind].ride && row('빠르기', inp('range', o.speed, v => edit(o => o.speed = +v), { min: 0, max: 3, step: .25 })),
    ...(MODELS[o.kind].track ? trkPanel(o) : []),
    ...(trk ? [] : [el('h2', { textContent: '자리와 크기' })]), ...(trk ? [] : [tri('p', '위치 (m)', -CEIL, CEIL, .25), tri('r', '회전 (도)', -3600, 3600, 15), tri('s', '크기 (배)', .05, 50, .1)]),
    trk ? null : row('한 번에', inp('range', o.s[0], v => edit(o => { const k = +v / o.s[0]; o.s = o.s.map(x => num(x * k, 1, .05, 50)); }), { min: .2, max: 5, step: .1 })),
    el('div', { className: 'btns' }, el('button', { textContent: '코딩하기', onclick: () => { tab = 'code'; if (!side.R || side.bare) setSide('R', true); render(); } }), el('button', { textContent: '왼쪽으로 90도', onclick: () => turnBy(90) }), el('button', { textContent: '오른쪽으로 90도', onclick: () => turnBy(-90) }), el('button', { textContent: '가까이 보기', onclick: () => fitTo([o.id]) }), el('button', { textContent: '물체 목록', onclick: () => select(null) }))].filter(Boolean);
}
function scatter(k) {
  if (ro()) return toast('지금은 편집할 수 없어요'); const s = scn(), want = k === 'rock' ? 10 : k === 'flower' ? 24 : 20, c = orbit.target, rad = k === 'flower' ? 9 : 34, B = s.objects.map(o => new THREE.Box3().setFromObject(mesh.get(o.id)).expandByScalar(1)), put = []; if (s.objects.length + want > 800) return toast('한 장면에는 800개까지 놓을 수 있어요');
  for (let t = 0; t < 900 && put.length < want; t++) { const a = Math.random() * 6.2832, d = Math.sqrt(Math.random()) * rad, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, gap = k === 'flower' ? .9 : 3.2; if (Math.hypot(x, z) > s.size - 5 || Math.hypot(x - s.spawn[0], z - s.spawn[1]) < 3 || B.some(b => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) || put.some(p => Math.hypot(p.p[0] - x, p.p[2] - z) < gap)) continue; const q = .8 + Math.random() * .6; put.push(fixObj({ kind: k, p: [+x.toFixed(2), 0, +z.toFixed(2)], r: [0, Math.random() * 360 | 0, 0], s: [q, q, q], ...(k === 'flower' ? { color: ['#c9566b', '#d9a441', '#e9e4da', '#8a6bb0'][Math.random() * 4 | 0] } : {}) })); }
  if (!put.length) return toast('빈 땅이 없어요. 다른 곳을 보고 눌러 주세요.'); put.forEach(o => { s.objects.push(o); addMesh(o); }); commit(); toast(put.length + '개를 놓았어요');
}
function scnTab() {
  const s = scn(), re = () => { skyOn(s); }; const n = P.scenes.length;
  const mv = d => { [P.scenes[si], P.scenes[si + d]] = [P.scenes[si + d], P.scenes[si]]; si += d; commit(); stabs(); };
  return [el('h2', { textContent: '장면 꾸미기' }), row('이름', inp('text', s.name, v => { s.name = v.slice(0, 20); stabs(); }, { maxLength: 20 })), row('하늘', pickr(Object.entries(SKIES).map(([k, v]) => [k, v[0]]), s.sky, v => { s.sky = v; re(); commit(false); })), row('땅 색', inp('color', s.ground, v => { s.ground = v; re(); })), row('안개와 빛줄기', pickr(Object.entries(MIST).map(([k, v]) => [k, v[0]]), s.mist, v => { s.mist = v; re(); commit(false); })),
    row('세상 크기', pickr(Object.entries(SIZES), String(s.size), v => { const n = +v; if (s.objects.some(o => Math.hypot(o.p[0], o.p[2]) > n) || Math.hypot(...s.spawn.slice(0, 2)) > n - 5) { toast('바깥쪽에 물체가 있어서 줄일 수 없어요'); return render(); } s.size = n; re(); commit(false); })), row('먼 언덕', el('input', { type: 'checkbox', checked: s.hills, onchange: e => { s.hills = e.target.checked; re(); commit(false); } })),
    el('h2', { textContent: '넓은 땅 채우기' }), el('div', { className: 'btns' }, ...[['tree', '나무 20그루'], ['pine', '소나무 20그루'], ['rock', '바위 10개'], ['flower', '꽃밭']].map(([k, n]) => el('button', { textContent: n, onclick: () => scatter(k) }))), el('p', { className: 'empty', textContent: '지금 보고 있는 곳 둘레의 빈 땅에 심어요.' }),
    el('h2', { textContent: '체험 방식' }), row('움직임', pickr(Object.entries(CAMS), s.cam, v => { s.cam = v; commit(false); })), row('출발 x, z', el('div', { className: 'tri' }, ...[0, 1].map(i => inp('number', s.spawn[i], v => { s.spawn[i] = num(v, 0, 5 - wr(), wr() - 5); re(); }, { step: .5, ariaLabel: '출발 위치' })))), row('출발 높이 (m)', inp('number', s.high, v => s.high = num(v, 0, 0, CEIL), { min: 0, max: CEIL, step: 1, id: 'high' })), row('보는 방향', inp('range', s.spawn[2], v => { s.spawn[2] = +v; re(); }, { min: 0, max: 360, step: 15 })), el('p', { className: 'empty', textContent: '땅 위의 파란 고리가 출발 자리예요. 끌어서 옮길 수 있어요.' }),
    el('div', { className: 'btns' }, el('button', { textContent: '앞으로', disabled: !si, onclick: () => mv(-1) }), el('button', { textContent: '뒤로', disabled: si > n - 2, onclick: () => mv(1) }), el('button', { textContent: '장면 복사', onclick: () => { if (n >= 20) return; const c = clone(s); c.id = uid(); remap(c); c.name = (s.name + ' 복사').slice(0, 20); P.scenes.splice(++si, 0, c); rebuild(); commit(); stabs(); } }), el('button', { textContent: '장면 삭제', disabled: n < 2, onclick: () => { P.scenes.splice(si, 1); si = Math.max(0, si - 1); sel = null; rebuild(); commit(); stabs(); toast('장면을 지웠어요. 되돌리기로 살릴 수 있어요.'); } }))];
}

// ---------- 블록 편집기 ----------
let bcat = 'motion', active = null;
function field(f, a, k) {
  const t = f[0], set = v => { a[k] = v; }, done = () => commit(false);
  const objs = (self) => [...(self ? [['self', '이 물체']] : []), ['player', '체험자'], ...scn().objects.filter(o => o.id !== sel).map(o => [o.id, o.name])];
  if (Array.isArray(t)) return pickr(t, a[k], v => { set(v); done(); });
  if (t === 'num') return el('input', { type: 'number', step: 'any', value: a[k], oninput: e => set(num(e.target.value, 0, -9999, 9999)), onchange: done, ariaLabel: '숫자' });
  if (t === 'text') return el('input', { type: 'text', value: a[k], maxLength: 200, size: 10, oninput: e => set(e.target.value), onchange: done, ariaLabel: '글자' });
  if (t === 'color') return el('input', { type: 'color', value: a[k], oninput: e => set(e.target.value), onchange: done, ariaLabel: '색' });
  if (t === 'key') return pickr([...'1234567890', ...'EFGHQRTZXC'].map(c => [c, c]), a[k], v => { set(v); done(); });
  if (t === 'path') { const L = scn().objects.filter(o => MODELS[o.kind].track); return L.length ? pickr([['', '첫 번째 경로'], ...L.map(o => [o.id, o.name])], a[k], v => { set(v); done(); }) : el('button', { className: 'x', textContent: '경로 만들기', onclick: () => trkNew('route') }); }
  if (t === 'scene') return pickr([['next', '다음'], ...P.scenes.map(s => [s.id, s.name])], a[k], v => { set(v); done(); });
  return pickr(objs(k === 'o'), a[k], v => { set(v); done(); });
}
const line = (d, a) => d.l.split(/(\{\w+\})/).filter(s => s.trim()).map(s => s[0] === '{' ? field(d.f[s.slice(1, -1)], a, s.slice(1, -1)) : el('span', { textContent: s.trim() }));
const plain = (d, a) => d.l.split(/(\{\w+\})/).filter(s => s.trim()).map(s => { if (s[0] !== '{') return s.trim() + ' '; const k = s.slice(1, -1), t = d.f[k][0], v = a[k]; return el('b', { textContent: (t === 'color' ? '색' : Array.isArray(t) ? t.find(q => q[0] === v)?.[1] : v === 'self' ? '이 물체' : v === 'player' ? '체험자' : t === 'path' ? '경로' : t === 'scene' ? '다음' : v) + ' ' }); });
function blockEl(b, list, pal) {
  const d = BLOCKS[b.t], e = el('div', { className: 'blk', style: '--c:' + BCATS[d.c][1] }); const g = el('span', { className: 'grip', title: '끌어서 옮기기' });
  e.append(el('div', { className: 'ln' }, g, ...(pal ? [el('span', { className: 'pt' }, ...plain(d, b.a))] : line(d, b.a)), pal ? el('button', { className: 'x', textContent: '+', ariaLabel: '블록 넣기' }) : el('button', { className: 'x', textContent: '×', ariaLabel: '블록 지우기', onclick: () => { list.splice(list.indexOf(b), 1); commit(); } })));
  if (!pal) { if (b.b) { if (d.bl) e.append(d.bl); e.append(slot(b.b)); } if (b.e) e.append(d.el || '아니면', slot(b.e)); }
  if (pal) e.onclick = () => { if (e.skip) { e.skip = 0; return; } const o = obj(sel); if (!active || !has(o, active)) { if (!o.scripts.length) o.scripts.push({ ev: 'click', a: {}, body: [] }); active = o.scripts.at(-1).body; } active.push(newBlock(b.t)); commit(); };
  e.onpointerdown = ev => { if (/INPUT|SELECT|BUTTON/.test(ev.target.tagName) && !pal) return; ev.stopPropagation(); if (ev.pointerType !== 'mouse' && ev.target !== g || ev.button) return; startDrag(ev, b, list, pal, e); };
  return e;
}
const has = (o, l) => { const w = L => L === l || L.some(b => b.b && w(b.b) || b.e && w(b.e)); return !!o && o.scripts.some(s => w(s.body)); };
function slot(list) { const e = el('div', { className: 'slot' + (list === active ? ' sel' : '') }, ...list.map(b => blockEl(b, list))); e.list = list; e.onclick = ev => { if (ev.target.closest('.slot') !== e || /INPUT|SELECT|BUTTON|OPTION/.test(ev.target.tagName)) return; active = list; document.querySelectorAll('.slot.sel').forEach(x => x.classList.remove('sel')); e.classList.add('sel'); }; return e; }
function startDrag(ev, b, list, pal, src) {
  const sx = ev.clientX, sy = ev.clientY, mark = el('div', { className: 'dropline' }); let g = null, to = null; bbusy = true;
  const mv = e => {
    if (!g) { if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return; g = src.cloneNode(true); g.id = 'ghost'; g.style.cssText += ';width:' + src.offsetWidth + 'px;transform:translate(-20px,-14px)'; document.body.append(g); if (!pal) src.classList.add('drag'); }
    e.preventDefault(); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; mark.remove(); to = null;
    const bd = $('body').getBoundingClientRect(); if (e.clientY > bd.bottom - 40) $('body').scrollTop += 12; if (e.clientY < bd.top + 40) $('body').scrollTop -= 12;
    const s = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.slot')).find(x => x && (pal || !src.contains(x))); if (!s) return;
    const ks = [...s.children].filter(c => c.classList.contains('blk')); let i = ks.findIndex(k => { const r = k.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }); if (i < 0) i = ks.length; s.insertBefore(mark, ks[i] || null); to = [s.list, i];
  };
  const end = e => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); bbusy = false; if (!g) { if (stale) paintSoon(); return; } g.remove(); mark.remove(); src.classList.remove('drag'); src.skip = 1; setTimeout(() => src.skip = 0, 50); if (!to || e.type === 'pointercancel') return; let [l, i] = to; if (pal) b = newBlock(b.t); else { const j = list.indexOf(b); list.splice(j, 1); if (l === list && j < i) i--; } l.splice(i, 0, b); active = l; commit(); };
  addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
function code() {
  const o = obj(sel), who = pickr([['', '물체를 골라요'], ...scn().objects.map(o => [o.id, o.name + (o.scripts.length ? ' (코드 있음)' : '')])], sel || '', v => select(v || null), { ariaLabel: '코딩할 물체' });
  if (!o) return [el('h2', { textContent: '누구를 움직일까요?' }), who, el('p', { className: 'empty', textContent: '물체를 고르면 블록을 쌓아 말하게, 걷게, 퀴즈를 내게 할 수 있어요.' })];
  return [who, el('h2', { textContent: '시작 조건 더하기' }), el('div', { className: 'btns' }, ...[['start', '시작하면'], ['click', '누르면'], ...(MODELS[o.kind].ride ? [['board', '타면']] : []), ['touch', '닿으면'], ['key', '키보드'], ['signal', '신호']].map(([k, n]) => el('button', { textContent: n, onclick: () => { const s = { ev: k, a: defaults(EVENTS[k]), body: [] }; o.scripts.push(s); active = s.body; commit(); } }))),
    ...o.scripts.map(s => el('div', { className: 'blk scr' }, el('div', { className: 'ln' }, ...line(EVENTS[s.ev], s.a), el('button', { className: 'x cp', textContent: '복사', ariaLabel: '묶음 복사', onclick: () => { o.scripts.splice(o.scripts.indexOf(s) + 1, 0, clone(s)); commit(); } }), el('button', { className: 'x', textContent: '×', ariaLabel: '묶음 지우기', title: '묶음 지우기', onclick: () => { o.scripts.splice(o.scripts.indexOf(s), 1); commit(); } })), slot(s.body))),
    el('h2', { textContent: '블록 상자' }), el('div', { className: 'chips' }, ...Object.entries(BCATS).map(([k, [n, c]]) => el('button', { textContent: n, style: k === bcat ? `background:${c};color:#fff` : '', onclick: () => { bcat = k; render(); } }))),
    el('div', { className: 'pal' }, ...Object.entries(BLOCKS).filter(e => e[1].c === bcat).map(([t]) => blockEl(newBlock(t), null, true))), el('p', { className: 'empty', textContent: '블록을 누르면 파란 테두리 칸에 들어가고, 끌면 원하는 자리에 놓여요.' })];
}

// ---------- 체험하기 ----------
let ac; function sound(k) { try { ac ||= new AudioContext(); ac.resume(); const S = { ding: [[880, 0], [1175, .12]], pop: [[420, 0], [840, .05]], win: [[523, 0], [659, .1], [784, .2], [1047, .32]], no: [[196, 0], [147, .16]], boing: [[260, 0], [390, .07], [300, .14]] }[k] || []; for (const [f, t] of S) { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = k === 'no' ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.18, n); g.gain.exponentialRampToValueAtTime(.001, n + .28); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + .3); } } catch { /* 소리 없이 진행 */ } }
const keys = new Set(), stick = [0, 0], says = new Map(); let look = null, noteT;
const pl = { p: V(), vy: 0, yaw: 0, pitch: 0, g: null, walk: false, on: true };
const xr = createXR({ gl, scene, cam, rig, view, toast, onTap: (o, d) => { ray.set(o, d); tap(); }, onHover: (o, d) => { ray.set(o, d); const b = boardHit(); if (b) return 'q' + b.userData.i; const h = hitWorld(), t = h && playing.objs.find(x => x.id === h.id); return t && (MODELS[t.kind].ride && pl.ride !== t.id || t.scripts.some(s => s.ev === 'click')) ? t.id : null; } });
const camMode = () => xr.mode === 'ar' || xr.mode === 'cam' ? 'orbit' : pl.ride || xr.mode ? 'walk' : scn2().cam;
let quizBoards = null; const boardHit = () => quizBoards && ray.intersectObjects(quizBoards.children, false).find(h => h.object.userData.i)?.object;
function tap() { const b = boardHit(); if (b) return b.userData.pick(); if (quizBoards || !$('quiz').hidden) return; const h = hitWorld(); if (!h) return; playing.run.emit('click', o => o.id === h.id); const o = playing.objs.find(o => o.id === h.id); if (o && MODELS[o.kind].ride && pl.ride !== o.id) board(o.id); }
function board(id) { const g = mesh.get(id); if (id === 'player' || !g || !g.visible || xr.mode === 'ar' || xr.mode === 'cam') return; pl.ride = id; pl.look = 0; pl.pitch = .16; const m = g.userData.moving || {}; if (!m.seat && !g.userData.seat) { const q = g.userData.seat = new THREE.Object3D(); q.position.z = -.3; q.position.y = g.userData.box.max.y + .8 / g.scale.y; g.add(q); } if (m.dur) g.userData.ph = 0; pl.left = m.dur || Infinity; if (pl.g) pl.g.visible = false; orbit.enabled = false; $('off').hidden = false; $('how').textContent = '끌어서 둘러보고, 스페이스를 누르면 내려요'; playing.run.emit('board', o => o.id === id); }
function alight() { if (!pl.ride) return; const id = pl.ride; pl.ride = null; $('off').hidden = true; const g = mesh.get(id); if (g) { const b = wbox(g, g.userData.box), f = V(0, 0, 1).applyQuaternion(g.quaternion).setY(0).normalize(), r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 1; pl.p.set((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2).addScaledVector(f, r); pl.yaw = Math.atan2(-f.x, -f.z); } pl.vy = 0; pl.pitch = scn2().cam === 'third' ? .28 : 0; if (pl.g) pl.g.visible = true; if (camMode() === 'orbit') { orbit.enabled = true; homeCam(); } hint(); }
const hint = () => $('how').textContent = xr.mode === 'split' ? '화면을 누르고 있으면 앞으로 걸어요' : camMode() !== 'orbit' ? pl.fly ? '스페이스로 올라가고 B로 내려가요. Shift를 누르면 빨라져요. V로 날기를 끝내요.' : 'WASD로 걷고, Shift로 달리고, 스페이스로 점프하고, V로 날아요' : '끌어서 둘러보고, 물체를 눌러 보세요';
async function goXR(mode) { if (xr.mode) return leaveXR(); try { await xr.start(mode, $('hud')); } catch { xr.stop(); return toast(mode === 'ar' ? '여기서는 카메라를 쓸 수 없어요' : 'VR을 시작하지 못했어요'); } if (!playing) return xr.stop(); document.body.classList.add('xr'); document.body.classList.toggle('see', mode === 'ar'); enter(playing.i, playing.score); if (xr.mode === 'split') { $('how').hidden = false; setTimeout(() => $('how').hidden = !!xr.mode, 4000); } }
function leaveXR() { xr.stop(); document.body.classList.remove('xr', 'see'); $('how').hidden = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); size(); if (playing) enter(playing.i, playing.score); }
xr.onend = () => { if (xr.mode) leaveXR(); };
const wbox = (g, b) => b.clone().applyMatrix4(g.matrixWorld), box = id => { const g = mesh.get(id); return g?.visible ? wbox(g, g.userData.box) : null; };
const api = {
  score: () => playing.score, setScore(n) { playing.score = n; $('score').textContent = '점수 ' + n; }, addScore(n) { api.setScore(playing.score + n); }, sound,
  dist(a, b) { const f = i => i === 'player' ? pl.p : mesh.get(i)?.position, x = f(a), y = f(b); return x && y ? x.distanceTo(y) : Infinity; },
  touch(a, b) { const x = box(a); if (!x) return false; if (b === 'player') { if (camMode() === 'orbit') return false; return x.expandByScalar(.12).intersectsBox(new THREE.Box3(V(pl.p.x - .33, pl.p.y + .05, pl.p.z - .33), V(pl.p.x + .33, pl.p.y + 1.6, pl.p.z + .33))); } const y = box(b); return !!y && x.intersectsBox(y); },
  notice(t) { $('note').textContent = t; $('note').hidden = false; clearTimeout(noteT); noteT = setTimeout(() => $('note').hidden = true, 2600); if (xr.headset()) { const b = textBoard(t, { bg: '#1f5fd0', fg: '#ffffff' }); front(b, 2.6, .5); fx.add(b); setTimeout(() => { b.parent?.remove(b); b.userData.free(); }, 2600); } },
  say(id, t, s) { unsay(id); const e = el('div', { className: 'say', textContent: t }); $('labels').append(e); let sp = null; if (xr.mode && xr.mode !== 'cam') { sp = textBoard(t); fx.add(sp); e.hidden = true; } says.set(id, { e, sp, t: s || .1 }); },
  board(id) { board(id); }, alight() { alight(); }, speed(id, a) { const g = mesh.get(id); if (g) g.userData.speed = Math.min(5, Math.max(0, +a.n || 0)); },
  quiz(a) { return new Promise(ok => { const q = $('quiz'); if (!q.hidden || quizBoards) return ok(false); keys.clear(); const opts = ['1', '2', '3'].filter(i => a['o' + i] !== ''); if (xr.headset()) { const g = quizBoards = new THREE.Group(), done = i => { quizBoards = null; fx.remove(g); g.children.forEach(m => m.userData.free()); ok(i === a.a); }, Q = textBoard(a.q, { sprite: false, w: 700 }); Q.position.y = .55; g.add(Q); opts.forEach((i, n) => { const m = textBoard(a['o' + i], { sprite: false, w: 560, bg: '#e6e7e9' }); m.position.y = .05 - n * .38; m.userData.i = i; m.userData.pick = () => done(i); g.add(m); }); front(g, 2.6, 0); fx.add(g); return; } q.replaceChildren(el('p', { textContent: a.q }), ...['1', '2', '3'].filter(i => a['o' + i] !== '').map(i => el('button', { textContent: a['o' + i], onclick: () => { q.hidden = true; ok(i === a.a); } }))); q.hidden = false; }); },
  scene(id) { const n = id === 'next' ? (playing.i + 1) % P.scenes.length : P.scenes.findIndex(s => s.id === id); if (n >= 0) playing.go = n; },
  move(id, a) { const g = tgt(id); if (!g) return; const v = { f: [0, 0, 1], b: [0, 0, -1], l: [1, 0, 0], r: [-1, 0, 0], u: [0, 1, 0], d: [0, -1, 0] }[a.dir], n = +a.n || 0, dv = V(...v); if (v[1] === 0) dv.applyAxisAngle(V(0, 1, 0), yawOf(id)); let k0 = 0; return k => { g.addScaledVector(dv, n * (k - k0)); k0 = k; }; },
  turn(id, a) { const g = mesh.get(id), n = (a.dir === 'l' ? 1 : -1) * (+a.n || 0) * R; let k0 = 0; if (id === 'player') return k => { pl.look += n * (k - k0); pl.yaw += n * (k - k0); k0 = k; }; return g && (k => { g.rotation.y += n * (k - k0); k0 = k; }); },
  goto(id, a, to) { const g = tgt(id), t = tgt(to); if (!g || !t) return; const s = g.clone(), e = t.clone(), d = e.clone().sub(s).setY(0), L = d.length(); e.sub(d.setLength(Math.min(1.1, L))); if (id !== 'player' && L > .01) mesh.get(id).rotation.y = Math.atan2(t.x - s.x, t.z - s.z); return k => g.lerpVectors(s, e, k); },
  follow(id, a) { const g = tgt(id), T = playing.objs.find(o => o.id === a.to && MODELS[o.kind].track) || playing.objs.find(o => o.kind === 'route') || playing.objs.find(o => MODELS[o.kind].track), r = T && mesh.get(T.id); if (!g || !r || r === mesh.get(id)) return; const K = r.userData.way ||= layout(T.kind, trackOf(T)), h = new THREE.Object3D(), d = V(); return k => { K.put(h, k >= 1 && !K.closed ? K.L : k * K.L); r.updateWorldMatrix(true, false); g.copy(h.position).applyMatrix4(r.matrixWorld); d.set(0, 0, 1).applyQuaternion(h.quaternion).transformDirection(r.matrixWorld); if (id === 'player') pl.yaw = Math.atan2(d.x, d.z); else { const m = mesh.get(id); m.rotation.order = 'YXZ'; m.rotation.set(-Math.asin(Math.max(-1, Math.min(1, d.y))), Math.atan2(d.x, d.z), 0); } }; },
  look(id, a, to) { const g = tgt(id), t = tgt(to); if (!g || !t || g === t) return; const y = Math.atan2(t.x - g.x, t.z - g.z); if (id === 'player') pl.yaw = y; else mesh.get(id).rotation.set(0, y, 0); },
  jump(id, a) { const n = +a.n || 0; if (id === 'player') { pl.vy = Math.sqrt(19.6 * Math.max(0, n)); return; } const g = mesh.get(id); let y0 = 0; return g && (k => { const y = 4 * n * k * (1 - k); g.position.y += y - y0; y0 = y; }); },
  home(id) { if (id === 'player') return spawn(); const g = mesh.get(id); if (g) place(g, playing.objs.find(o => o.id === id)); },
  anim(id, a) { const g = mesh.get(id); if (g) { g.userData.anim = a.a; g.userData.t0 = clock; } },
  color(id, a) { const g = mesh.get(id); if (g) recolor(g, a.v); },
  size(id, a) { const g = mesh.get(id); if (!g) return; const s = g.scale.clone(), e = s.clone().multiplyScalar(Math.min(50, Math.max(.02, +a.n || 1))); return k => g.scale.lerpVectors(s, e, k); },
  hide(id) { const g = mesh.get(id); if (g) g.visible = false; }, show(id) { const g = mesh.get(id); if (g) g.visible = true; },
  text(id, a) { const o = playing.objs.find(o => o.id === id), g = mesh.get(id); if (!o || !MODELS[o.kind].label) return; o.text = a.t; const n = addMesh(o); n.position.copy(g.position); n.rotation.copy(g.rotation); n.scale.copy(g.scale); n.visible = g.visible; n.userData.anim = g.userData.anim; n.userData.ph = g.userData.ph; n.userData.speed = g.userData.speed; world.remove(g); dispose(g); },
};
const tgt = id => id === 'player' ? pl.p : mesh.get(id)?.position, yawOf = id => id === 'player' ? pl.yaw : mesh.get(id).rotation.y;
const scn2 = () => playing.s;
function front(o, d, y) { const p = V(), v = V(), k = rig.scale.x; (xr.native ? gl.xr.getCamera() : cam).getWorldPosition(p); xr.head(v); v.y = 0; v.normalize(); o.position.copy(p).addScaledVector(v, d * k); o.position.y += y * k; o.scale.multiplyScalar(k); if (!o.isSprite) o.lookAt(p.x, o.position.y, p.z); }
function unsay(id) { const s = says.get(id); if (!s) return; s.e.remove(); if (s.sp) { fx.remove(s.sp); s.sp.userData.free(); } says.delete(id); }
function spawn() { const s = scn2().spawn; pl.p.set(s[0], scn2().high || 0, s[1]); fly(false); pl.yaw = s[2] * R; pl.pitch = camMode() === 'third' ? .28 : 0; pl.vy = 0; }
function enter(i, score) {
  playing?.run?.stop(); clearSays(); [...mesh.keys()].forEach(dropMesh); if (pl.g) { scene.remove(pl.g); dispose(pl.g); pl.g = null; }
  const s = clone(P.scenes[i]), objs = s.objects; playing = { i, s, objs, score, go: null }; pl.ride = null; $('off').hidden = true; if (quizBoards) { fx.remove(quizBoards); quizBoards = null; } $('quiz').hidden = $('note').hidden = true; skyOn(s); spawnMark.visible = grid.visible = selBox.visible = false;
  objs.forEach(o => { const u = addMesh(o).userData; u.anim = o.anim; u.speed = o.speed; if (o.kind === 'route') u.inner.visible = false; }); spawn(); const m = camMode(), w = m !== 'orbit'; orbit.enabled = !w && xr.mode !== 'ar' && !(xr.mode === 'cam' && xr.motion); sky.visible = !document.body.classList.contains('see'); if (!sky.visible) { farHills.visible = edge.visible = false; stars.visible = false; scene.fog = null; lawn.count = 0; growLawn(); } const wide = Math.max(6, ...objs.filter(o => Math.hypot(o.p[0], o.p[2]) < 60).map(o => Math.hypot(o.p[0], o.p[2]))) + 3; if (sky.visible) landOn(s); else ground.scale.setScalar(wide / 60); playing.wide = wide;
  if (m === 'third') { pl.g = addMesh(fixObj({ id: 'player', kind: 'adult', color: '#4f6076' })); mesh.delete('player'); world.remove(pl.g); scene.add(pl.g); }
  if (!w) { homeCam(); if (xr.mode === 'cam') { cam.position.set(0, wide * 1.1, wide * 2.2); orbit.target.set(0, 0, 0); orbit.maxDistance = 200; playing.az = 0; orbit.enabled && orbit.update(); } if (xr.mode === 'ar') { const k = wide / .45; rig.scale.setScalar(k); rig.position.set(0, .45 * k, 1.1 * k); } } const touch = matchMedia('(pointer:coarse)').matches; $('stick').hidden = $('jump').hidden = !(w && touch) || !!xr.mode; hint(); api.setScore(score);
  const uses = P.scenes.some(s => /"t":"(score|setscore|ifscore)"/.test(JSON.stringify(s.objects))); $('score').hidden = !uses;
  playing.run = new Runner(objs, api); playing.run.emit('start');
}
function clearSays() { [...says.keys()].forEach(unsay); }
function play(i) { sel = null; tc.detach(); keys.clear(); playing = {}; document.body.classList.add('play'); $('hud').hidden = false; $('panel').classList.remove('show'); try { ac ||= new AudioContext(); ac.resume(); } catch { /* 소리 없음 */ } enter(Number.isInteger(i) ? i : si, 0); cv.focus(); }
function stop() { if (xr.mode) { xr.stop(); document.body.classList.remove('xr', 'see'); $('how').hidden = false; size(); } playing.run.stop(); si = Math.max(0, P.scenes.findIndex(s => s.id === playing.s.id)); sky.visible = true; orbit.maxDistance = Math.max(70, wr() * 1.7); pl.ride = null; $('off').hidden = true; if (quizBoards) { fx.remove(quizBoards); quizBoards = null; } playing = null; clearSays(); if (pl.g) { scene.remove(pl.g); dispose(pl.g); pl.g = null; } document.body.classList.remove('play'); $('hud').hidden = true; if (document.fullscreenElement) document.exitFullscreen(); spawnMark.visible = grid.visible = edge.visible = true; orbit.enabled = true; rebuild(); homeCam(); all(); tools(); }
let press = null;
cv.addEventListener('pointerdown', e => { if (!playing) return; press = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0, t: performance.now() }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointercancel', () => press = null);
cv.addEventListener('pointermove', e => { if (!playing || !press || press.id !== e.pointerId) return; const dx = e.clientX - press.x, dy = e.clientY - press.y; press.x = e.clientX; press.y = e.clientY; press.far += Math.abs(dx) + Math.abs(dy); if (xr.mode === 'cam' && xr.motion) playing.az -= dx * .006; if (camMode() === 'orbit' || press.far < 6) return; if (pl.ride) pl.look -= dx * .005; else pl.yaw -= dx * .005; pl.pitch = Math.max(-.6, Math.min(1.2, pl.pitch + dy * .004)); });
cv.addEventListener('pointerup', e => { if (!playing || !press) return; const p = press; press = null; if (p.far < 8 && $('quiz').hidden && xr.mode !== 'split') { aim(e); tap(); } });
$('stick').onpointerdown = e => { const s = $('stick'), b = s.getBoundingClientRect(), kn = s.firstElementChild; s.setPointerCapture(e.pointerId); const mv = e => { let x = (e.clientX - b.left - 58) / 42, y = (e.clientY - b.top - 58) / 42; const l = Math.max(1, Math.hypot(x, y)); stick[0] = x / l; stick[1] = y / l; kn.style.transform = `translate(${stick[0] * 34}px,${stick[1] * 34}px)`; }; mv(e); s.onpointermove = mv; s.onpointerup = s.onpointercancel = () => { stick[0] = stick[1] = 0; kn.style.transform = ''; s.onpointermove = null; }; };
const fly = v => { pl.fly = v; pl.vy = 0; $('fly').className = v ? 'on' : ''; const t = matchMedia('(pointer:coarse)').matches && !xr.mode && playing?.run; $('jump').textContent = v ? '위로' : '점프'; $('down').hidden = !(v && t); if (playing?.run) hint(); }; const toggleFly = () => { if (pl.ride) alight(); if (camMode() === 'orbit') return; fly(!pl.fly); cv.focus(); };
$('fly').onclick = toggleFly; for (const [id, k] of [['jump', 'Up'], ['down', 'Down']]) for (const [ev, on] of [['pointerdown', 1], ['pointerup', 0], ['pointercancel', 0], ['pointerleave', 0]]) $(id).addEventListener(ev, () => on ? keys.add(k) : keys.delete(k));
const hop = () => { if (pl.ride) return alight(); if (pl.fly) return; if (pl.on) { pl.vy = 5.6; pl.on = false; } }; $('jump').onpointerdown = hop;
const QA = new THREE.Quaternion(), EA = new THREE.Euler();
function walk(dt) {
  const mode = camMode();
  if (mode === 'orbit') { if (xr.mode === 'cam' && xr.motion) { const w = playing.wide, a = playing.az; cam.position.set(Math.sin(a) * w * 2.2, w * 1.1, Math.cos(a) * w * 2.2); xr.applyHead(a); } return; }
  if (pl.ride) { const g = mesh.get(pl.ride); if (!g?.visible) return alight(); pl.left -= dt * (g.userData.speed ?? 1); if (pl.left < .06) return alight(); const s = g.userData.seat || g.userData.moving.seat; s.updateWorldMatrix(true, false); s.getWorldPosition(pl.p); const f = V(0, 0, 1).transformDirection(s.matrixWorld), y = Math.atan2(f.x, f.z); pl.yaw = y + pl.look; if (xr.mode === 'vr') { rig.position.copy(pl.p).y -= 1.35; rig.rotation.y = pl.yaw + Math.PI; return; } cam.position.copy(pl.p); if (!xr.applyHead(pl.yaw + Math.PI)) { if (g.userData.moving?.full) { s.getWorldQuaternion(cam.quaternion); cam.quaternion.multiply(QA.setFromEuler(EA.set(-pl.pitch, pl.look + Math.PI, 0, 'YXZ'))); return; } const q = Math.asin(Math.max(-1, Math.min(1, f.y))) * Math.cos(pl.look) - pl.pitch; cam.lookAt(pl.p.clone().add(V(Math.sin(pl.yaw) * Math.cos(q), Math.sin(q), Math.cos(pl.yaw) * Math.cos(q)))); } return; }
  const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0; let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + stick[0], z = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - stick[1]; if (xr.mode === 'split' && press && performance.now() - press.t > 250 && (xr.motion || press.far < 8)) z = 1; const js = xr.mode === 'vr' ? xr.sticks() : null; if (js) { x += js[0]; z += js[1]; pl.yaw += js[2]; } if (!$('quiz').hidden || quizBoards) x = z = 0;
  const L = Math.hypot(x, z); pl.walk = L > .1; if (L > 1) { x /= L; z /= L; } const hd = xr.mode ? xr.head(V()) : null, face = hd ? Math.atan2(hd.x, hd.z) : pl.yaw, v = (pl.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || pl.jog, pl.fly ? (pl.run ? 130 : 22) : pl.run ? 10 : 4.2) * dt, sn = Math.sin(face), cs = Math.cos(face), dx = (sn * z - cs * x) * v, dz = (cs * z + sn * x) * v;
  const B = []; for (const o of playing.objs) { const g = mesh.get(o.id); if (o.solid && g.visible && !g.userData.far) for (const b of g.userData.cols) B.push(wbox(g, b)); }
  const inside = (b, px, pz, r) => px > b.min.x - r && px < b.max.x + r && pz > b.min.z - r && pz < b.max.z + r, hit = (px, pz) => B.some(b => inside(b, px, pz, .3) && pl.p.y + .42 < b.max.y && pl.p.y + 1.6 > b.min.y), stuck = hit(pl.p.x, pl.p.z);
  if (stuck || !hit(pl.p.x + dx, pl.p.z)) pl.p.x += dx; if (stuck || !hit(pl.p.x, pl.p.z + dz)) pl.p.z += dz; const far = Math.hypot(pl.p.x, pl.p.z), lim = wr() - 4; if (far > lim) { pl.p.x *= lim / far; pl.p.z *= lim / far; }
  let fl = 0; for (const b of B) if (inside(b, pl.p.x, pl.p.z, .2) && b.max.y <= pl.p.y + .43) fl = Math.max(fl, b.max.y);
  if (pl.fly) { const g = (k('Space', 'Up') - k('KeyB', 'Down')) * (pl.run ? 130 : 18); pl.vy += (g - pl.vy) * Math.min(1, dt * 6); } else pl.vy = Math.max(-60, pl.vy - 14 * dt); pl.p.y = Math.min(CEIL, pl.p.y + pl.vy * dt); pl.on = false; if (pl.p.y <= fl + .001 || !pl.fly && pl.vy <= 0 && pl.p.y - fl < .2 && pl.vy > -1) { pl.p.y = fl; pl.vy = 0; pl.on = true; }
  const dir = V(sn * Math.cos(pl.pitch), -Math.sin(pl.pitch), cs * Math.cos(pl.pitch));
  if (xr.mode === 'vr') { rig.position.copy(pl.p); rig.rotation.y = pl.yaw + Math.PI; return; }
  if (mode === 'walk') { if (xr.applyHead(pl.yaw + Math.PI)) { cam.position.copy(pl.p).add(V(0, 1.5, 0)); return; } cam.position.copy(pl.p).add(V(0, 1.5, 0)); cam.lookAt(cam.position.clone().add(dir)); }
  else { const head = pl.p.clone().add(V(0, 1.45, 0)); ray.set(head, dir.clone().negate()); let d = pl.dist || 5.2; for (const b of B) { const h = ray.ray.intersectBox(b, V()); if (h && !b.containsPoint(head)) d = Math.min(d, Math.max(1.2, h.distanceTo(head) - .25)); } cam.position.copy(head).addScaledVector(dir, -d); cam.position.y = Math.max(.25, cam.position.y); cam.lookAt(head); pl.g.position.copy(pl.p); if (pl.walk) { const want = Math.atan2(dx, dz); let q = want - pl.g.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); pl.g.rotation.y += q * Math.min(1, dt * 12); } else if (!pl.set) pl.g.rotation.y ||= pl.yaw; pose(pl.g, pl.fly && !pl.on ? 'float' : !pl.on ? 'jump' : pl.walk ? 'walk' : 'none', clock, pl.walk ? L > 1 ? v / dt : v / dt * L : 0, 1); }
}
// 멀리 있는 사람·동물은 그림자와 손가락·눈꺼풀을 줄여 여러 명이 모여도 가볍게
let lodAt = 0; function lod(g) { const u = g.userData; if (!u.rig) return; const d = cam.position.distanceTo(g.position) / Math.max(1, g.scale.x), l = d > 45 ? 2 : d > 22 ? 1 : 0; if (u.lod === l) return; u.lod = l; g.traverse(m => { if (m.isMesh) m.castShadow = l < 1; }); for (const n of ['lid', 'handL', 'handR']) if (u.rig.J[n]) u.rig.J[n].visible = l < 2; }
// 물이 있는 곳을 찾아 풍경 비침과 물빛 무늬에 알려 준다
let wetAt = 0; function wet() { const L = [], b = new THREE.Box3(); for (const g of mesh.values()) { if (!g.visible) continue; for (const m of g.userData.wets ||= (() => { const w = []; g.traverse(m => { if (m.isMesh && m.material.userData.water) w.push(m); }); return w; })()) { b.setFromObject(m); const w = b.max.x - b.min.x, d = b.max.z - b.min.z; if (w * d < 1.6 || b.max.y - b.min.y > 1.6) continue; const h = m.geometry.attributes.position, y = b.max.y; L.push({ mesh: m, box: b.clone(), y: b.max.y - b.min.y > .3 ? b.min.y + (m.userData.low ??= lowTop(m)) * g.scale.y : y, area: w * d }); } } const e = cam.getWorldPosition(V()); L.sort((p, q) => p.box.distanceToPoint(e) - q.box.distanceToPoint(e)); post.waters = L.slice(0, 12); for (let i = 0; i < 4; i++) { const q = L[i], a = U.uWB.value[i], c = U.uWL.value[i]; if (q && q.box.distanceToPoint(e) < 80) { a.set((q.box.min.x + q.box.max.x) / 2, (q.box.min.z + q.box.max.z) / 2, (q.box.max.x - q.box.min.x) / 2, (q.box.max.z - q.box.min.z) / 2); c.set(q.y, 0); } else a.set(0, 0, 0, 0); } }
// 분수처럼 층이 있는 물은 가장 넓은 아래층의 윗면을 거울로 쓴다
function lowTop(m) { const p = m.geometry.attributes.position, L = new Map(); let mn = 1e9; for (let i = 0; i < p.count; i++) mn = Math.min(mn, p.getY(i)); for (let i = 0; i < p.count; i++) { const y = Math.round((p.getY(i) - mn) * 100) / 100, r = Math.hypot(p.getX(i), p.getZ(i)); if (r > (L.get(y) || 0)) L.set(y, r); } const R1 = Math.max(...L.values()); return Math.max(...[...L].filter(e => e[1] > R1 * .85).map(e => e[0])); }
let clock = 0, last = 0;
const qual = { want: lsRaw.get('ttukttak-q') || 'auto', now: 2, sum: 0, n: 0 };
function setQ(l) { qual.now = l; post.q = l; U.uNoise.value = 1; { const t = l > 1 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; if (gl.shadowMap.type !== t) { gl.shadowMap.type = t; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); } } qual.sum = qual.n = 0; sun.castShadow = l > 0; if (sun.shadow.mapSize.x !== (l > 1 ? 2048 : 1024)) { sun.shadow.mapSize.setScalar(l > 1 ? 2048 : 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } gl.setPixelRatio(Math.min([1, 1.1, 1.5][l], devicePixelRatio)); size(); growLawn(); }
// 잠시 재어 보고 느리면 한 단계씩 가볍게 한다. 탭을 벗어났던 긴 멈춤은 세지 않는다.
function pace(ms) { if (qual.want !== 'auto' || !qual.now || ms > 400 || xr.mode || document.hidden) return; qual.sum += ms; if (++qual.n < 60) return; const a = qual.sum / qual.n; qual.sum = qual.n = 0; if (a > 36) { setQ(qual.now - 1); lsRaw.set('ttukttak-qa', qual.now + ',' + new Date().toDateString()); } }
function frame(dt) {
  clock += dt; U.uT.value = clock; if ((wetAt -= dt) < 0) { wetAt = .6; wet(); } if (trk?.dirty) trkRebuild(); else if (trk && !trk.pull && (dotWait -= dt) < 0) { dotWait = .4; if (dotFrom.distanceTo(orbit.target) > 4) trkDots(); }
  if (playing?.run) { playing.run.tick(dt); if (playing.go != null) enter(playing.go, playing.score); }
  zoomStep(dt); if (orbit.enabled) orbit.update();
  if ((lodAt -= dt) < 0) { lodAt = .5; for (const g of mesh.values()) lod(g); for (const v of views.values()) if (v.av) lod(v.av); }
  for (const [id, g] of mesh) {
    const u = g.userData; let a = (playing ? u.anim : obj(id)?.anim) || 'none', v = 0;
    if (playing && (u.rig || u.wheels) && !u.far) { // 블록으로 움직이는 만큼 걸음과 바퀴를 맞춘다
      const p = g.position; if (u.wp && dt > 0) { const x = p.x - u.wp.x, z = p.z - u.wp.z, d = Math.hypot(x, z), w = d > 3 ? 0 : d / dt, f = x * Math.sin(g.rotation.y) + z * Math.cos(g.rotation.y); u.sp = (u.sp || 0) + (w - (u.sp || 0)) * Math.min(1, dt * 9); if (u.wheels && d < 3) for (const m of u.wheels) m.rotation.x += f / (m.position.y * g.scale.x); } (u.wp ||= V()).copy(p); if (u.rig && u.sp > .15) { v = u.sp / g.scale.y; if (a === 'none' || a === 'walk' || a === 'run') a = 'walk'; }
    }
    const idle = playing && u.rig && !u.far && cam.position.distanceToSquared(g.position) < 3600;
    if (a !== 'none' || idle || u.was) { const [y, r] = pose(g, a, clock, v, idle); u.inner.position.y = y / (u.rig ? 1 : g.scale.y); u.inner.rotation.y = r; u.was = a !== 'none' || idle; }
  }
  for (const [id, g] of mesh) { const m = g.userData.moving; if (!m) continue; const sp = playing ? g.userData.speed ?? 1 : obj(id)?.speed ?? 1; g.userData.ph = (g.userData.ph ?? (m.dur ? 0 : Date.now() / 1000 % 5000 * sp)) + dt * sp; if (!g.userData.far || pl.ride === id) m.tick(g.userData.ph); }
  if (playing?.run) { walk(dt); xr.gaze(dt); }
  peersTick(dt);
  sky.material.uniforms.t.value = clock; waterTex().offset.set(clock * .03, clock * .02);
  if (snow.visible) { const p = snow.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 1.6; p.setY(i, y < 0 ? 18 : y); } p.needsUpdate = true; }
  const c = playing && camMode() !== 'orbit' ? pl.p : orbit.target; const sy = c.y > 12 ? c.y : 0; sun.target.position.set(c.x, sy, c.z); sun.position.set(c.x + sunAt.x, sy + sunAt.y, c.z + sunAt.z); sky.position.copy(cam.position); sky.scale.setScalar(45); stars.scale.setScalar(44); snow.position.set(Math.round(cam.position.x / 5) * 5, 0, Math.round(cam.position.z / 5) * 5); if (!playing) grid.position.set(Math.round(c.x), .015, Math.round(c.z)); if (Math.hypot(eye().x - lawnAt.x, eye().z - lawnAt.z) > 10 || eye().y > 90 === lawn.count > 0 && eye().y > 90) plant(); if (playing?.run) roam(dt); stars.position.copy(cam.position);
  for (const [i, m] of mbox) { const g = mesh.get(i); if (g) m.box.setFromObject(g); }
  if (selBox.visible && mesh.get(sel)) selBox.box.setFromObject(mesh.get(sel));
  const w = view.clientWidth, h = view.clientHeight; for (const [id, s] of says) { s.t -= dt; const b = id === 'player' ? new THREE.Box3(pl.p, pl.p.clone().add(V(0, 1.7, 0))) : box(id); if (s.t <= 0 || !b) { unsay(id); continue; } if (s.sp) { s.sp.position.set((b.min.x + b.max.x) / 2, b.max.y + .5, (b.min.z + b.max.z) / 2); continue; } const p = V((b.min.x + b.max.x) / 2, b.max.y + .25, (b.min.z + b.max.z) / 2).project(cam); s.e.hidden = p.z > 1 || !!playing && camMode() !== 'orbit' && Math.hypot((b.min.x + b.max.x) / 2 - pl.p.x, (b.min.z + b.max.z) / 2 - pl.p.z) > 45; const hw = s.e.offsetWidth / 2 + 6; s.e.style.left = Math.min(w - hw, Math.max(hw, (p.x + 1) / 2 * w)) + 'px'; s.e.style.top = Math.max(s.e.offsetHeight + 62, Math.min(h - 20, (1 - p.y) / 2 * h)) + 'px'; }
  xr.render();
}

// ---------- 함께하기 ----------
const COL = ['#1f5fd0', '#a8483c', '#14795a', '#9440bd', '#b35c00', '#c2256b', '#0f7f93', '#5b6b1f'], myCol = COL[Math.random() * 8 | 0];
let myName = lsRaw.get('ttukttak-name') || '손님' + (10 + Math.random() * 90 | 0); const nick = d => str(d?.n, '손님', 12) || '손님', views = new Map(); let sayAt = 0, saySig = '';
async function pump() {
  const S = session; if (!S) return; for (const k of [...S.dirty.keys()]) { if (S.fly.size >= 6) break; if (S.fly.has(k)) continue; const tries = S.dirty.get(k), j = base.get(k) ?? null; S.dirty.delete(k); S.fly.add(k);
    net.put(k, j).then(() => { S.fly.delete(k); if (session !== S) return; if (!S.fly.size && !S.dirty.size) state('방에 저장됨'); setTimeout(() => { if (session === S && !S.dirty.has(k) && !S.fly.has(k)) remote(k, net.peek(k)); }, net.kind === 'claude' ? 700 : 0); pump(); }, e => { S.fly.delete(k); if (session !== S) return; if (e?.code === 'locked') { remote(k, net.peek(k)); return toast('선생님이 편집을 잠갔어요'); } if (tries > 30) { roomBtn('저장 안 됨'); return toast('방에 저장하지 못한 변경이 있어요'); } state('저장 중'); if (!S.dirty.has(k)) S.dirty.set(k, tries + 1); setTimeout(pump, 1500); }); }
}
function remote(k, j) { // 다른 사람이 바꾼 조각 반영: 내가 고치는 중인 조각은 내 것이 뒤에 이긴다
  const S = session; if (!S || S.dirty.has(k) || S.fly.has(k) || !/^(title|[so]-[\w-]{1,20})$/.test(k)) return; const mine = base.get(k); if ((flatOne(k) ?? undefined) !== mine) return; if (S.seen.get(k) === j && mine !== undefined && j !== null || mine === undefined && j === null || mine === j) { S.seen.set(k, j); return; } S.seen.set(k, j); put(k, j); if (!playing) paintSoon();
}
function onRoom(r) { const S = session; if (!S || !r) return; S.lock = !!r.lock; const c = r.cmd; if (c && c.t !== S.cmd) { S.cmd = c.t; if (!S.teacher && S.live) { const i = Math.max(0, P.scenes.findIndex(s => s.id === c.scene)); toast('선생님이 모두를 불렀어요'); if ($('dlg').open) $('dlg').close(); if (c.play) playing ? enter(i, 0) : play(i); else { if (playing) stop(); si = i; sel = null; rebuild(); homeCam(); all(); } } } if (S.dlg && $('dlg').open) roomDlg(); roomBtn(); }
const roomBtn = t => $('room').textContent = session ? t || (session.up ? '함께 ' + (session.peers.length + 1) + '명' : '다시 연결 중') : matchMedia('(max-width:600px)').matches ? '방 입장' : '방 만들기 · 입장';
async function join(code) {
  if (!net) throw Error('net'); let S; const early = [], r = await net.join(code, { room: r => S ? onRoom(r) : early.push(() => onRoom(r)), part: (k, j) => S ? remote(k, j) : early.push(() => remote(k, j)), up: v => { if (S) { S.up = v; roomBtn(); if (v) pump(); } else early.push(() => { S.up = v; roomBtn(); }); }, peers: l => { const f = () => { S.peers = l.filter(p => p.d && typeof p.d === 'object').slice(0, 100); roomBtn(); if (S.dlg && $('dlg').open) people(); }; S ? f() : early.push(f); } });
  try { open(unflat(r.parts)); } catch (e) { console.warn('방 작품을 열지 못함', e); net.leave(); throw Error('empty'); } P.id = 'r' + code; base = flat(P); S = session = { code, teacher: r.teacher, ro: r.ro, peers: [], dirty: new Map(), fly: new Set(), seen: new Map(r.parts), lock: !!r.room?.lock, cmd: r.room?.cmd?.t, up: true, solo: r.solo, live: true, dlg: false }; early.forEach(f => f()); saySig = ''; try { sessionStorage.setItem('ttukttak-room', code); } catch { /* 자동 재입장만 안 됨 */ } roomBtn();
}
function leave() { net.leave(); session = null; views.forEach(dropView); views.clear(); try { sessionStorage.removeItem('ttukttak-room'); } catch { /* 없음 */ } P.id = uid(); base = flat(P); hist = []; hi = 0; draft(); buttons(); roomBtn(); }
const ERR = { none: '그런 방이 없어요. 코드를 다시 확인해 주세요.', full: '방이 꽉 찼어요.', net: '연결 서버에 닿지 못했어요. 인터넷이 되는지, 학교 인터넷이 막고 있지 않은지 확인해 주세요.', block: '선생님 컴퓨터와 이어지지 않았어요. 같은 와이파이로 바꿔 보고, 그래도 안 되면 교실 서버를 써 주세요.', taken: '방 코드가 겹쳤어요. 다시 눌러 주세요.' };
const people = () => { const b = $('people'); if (b) b.replaceChildren(el('span', { textContent: myName + ' (나)', style: 'background:' + myCol }), ...session.peers.map(p => el('span', { textContent: nick(p.d) + (p.d.play ? ' 체험 중' : ''), style: 'background:' + hex(p.d.c, '#555555') }))); };
function roomDlg() {
  const d = $('dlg'), h = t => el('h2', { textContent: t }), P1 = t => el('p', { className: 'empty', textContent: t }), B = (t, f, c = '') => el('button', { textContent: t, onclick: f, className: c });
  if (session) {
    const S = session; S.dlg = true; d.onclose = () => S.dlg = false; const link = (window.TTUK_SERVER ? location.origin + '/#' : window.TTUK_P2P ? location.origin + location.pathname.replace('index.html', '') + '#' : '') + S.code, mine = net.hosting?.();
    d.replaceChildren(...[head('방 코드', () => d.close()), el('p', { id: 'code', textContent: S.code }), P1(window.TTUK_SERVER || window.TTUK_P2P ? '학생들은 ' + link + ' 로 들어오거나 코드를 입력해요.' : '이 페이지를 연 사람이 방 만들기 · 입장에서 이 코드를 입력하면 들어와요.'), mine ? el('p', { className: 'now', textContent: '이 창이 방을 맡고 있어요. 수업이 끝날 때까지 이 탭을 닫거나 컴퓨터를 재우지 마세요.' }) : null, S.solo ? P1('여기서는 접속자 위치를 볼 수 없지만, 편집 내용은 함께 저장돼요.') : null, h('함께 있는 사람'), el('div', { id: 'people' }),
      ...(S.teacher ? [h('선생님 도구'), el('div', { className: 'btns' }, B(S.lock ? '편집 잠금 풀기' : '학생 편집 잠그기', () => net.room({ lock: !S.lock }).catch(() => toast('바꾸지 못했어요')), S.lock ? 'on' : ''), B('모두 이 장면으로 부르기', () => call(false)), B('모두 함께 체험하기', () => { call(true); d.close(); play(); }))] : [S.lock ? P1('지금은 선생님이 편집을 잠갔어요. 체험은 할 수 있어요.') : null]),
      el('div', { className: 'btns' }, B('코드 복사', async () => { try { await navigator.clipboard.writeText(S.code); toast('코드를 복사했어요'); } catch { toast(S.code); } }), (window.TTUK_SERVER || window.TTUK_P2P) && B('주소 복사', async () => { try { await navigator.clipboard.writeText(link); toast('복사했어요'); } catch { toast(link); } }), B('내 작품으로 복사해 두기', save), B(mine ? '방 닫기' : '방에서 나가기', () => { if (mine && S.peers.length && !confirm('방을 닫으면 학생 ' + S.peers.length + '명의 연결이 끊겨요. 닫을까요?')) return; d.close(); leave(); toast('나왔어요. 작품은 화면에 남아 있어요.'); }))].filter(Boolean)); people();
  } else {
    const nm = el('input', { id: 'nick', value: myName, maxLength: 12, oninput: e => { myName = e.target.value.trim() || '손님'; lsRaw.set('ttukttak-name', myName); } }), cd = el('input', { id: 'joincode', maxLength: 6, autocomplete: 'off', placeholder: '예: K7M2QX', value: window.TTUK_SERVER || window.TTUK_P2P ? location.hash.slice(1, 7).toUpperCase() : '' }), msg = P1(window.TTUK_P2P ? '로그인 없이 돼요. 방을 만든 창이 열려 있는 동안 학생들이 들어올 수 있어요.' : net ? '방 하나에 60명까지 들어올 수 있게 만들었어요.' : ready || window.TTUK_SERVER ? '여기서는 함께하기를 쓸 수 없어요. Claude에 로그인해서 열어 주세요.' : '연결을 준비하는 중이에요.');
    const go = async f => { if (!net) return; d.querySelectorAll('button').forEach(b => b.disabled = true); msg.textContent = '연결하는 중이에요. 잠시만 기다려 주세요.'; try { await store.put(P); await f(); roomDlg(); } catch (e) { d.querySelectorAll('button').forEach(b => b.disabled = false); msg.textContent = ERR[e?.code] || '연결하지 못했어요. 잠시 뒤 다시 해 주세요.'; } };
    const enterRoom = () => { const c = cd.value.trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(c)) { msg.textContent = '방 코드는 글자와 숫자 6자리예요.'; cd.focus(); return; } go(() => join(c)); };
    cd.className = 'codein'; cd.ariaLabel = '방 코드'; cd.oninput = () => { cd.value = cd.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }; cd.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enterRoom(); } };
    const makeRoom = () => go(async () => { const c = Array.from(crypto.getRandomValues(new Uint8Array(6)), v => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[v % 31]).join(''); await net.create(c, P.title, flat(P)); await join(c); });
    d.replaceChildren(head('방 만들기 · 입장', () => d.close()), row('내 이름', nm), el('div', { className: 'two' }, el('section', {}, h('코드로 입장하기'), P1('받은 6자리 코드를 입력해요.'), cd, B('들어가기', enterRoom, 'hot act')), el('section', {}, h('새 방 만들기'), P1('지금 작품으로 방을 열면 코드가 나와요. 만든 사람이 선생님이에요.'), el('p', { className: 'now', textContent: P.title }), B('이 작품으로 방 만들기', makeRoom, 'act'))), msg, net?.past ? el('div', { id: 'past' }) : ''); net?.past?.().then(L => { if (!L.length || !$('past')) return; $('past').replaceChildren(h('내가 열었던 방 다시 열기'), el('div', { className: 'btns' }, ...L.slice(0, 4).map(r => B(r.code + ' · ' + str(r.title, '작품', 16), () => go(() => join(r.code)))))); }); if (!net) d.querySelectorAll('.act').forEach(b => b.disabled = true);
  } if (!d.open) d.showModal();
}
const call = play => net.room({ cmd: { t: Date.now() + '-' + uid(), scene: scn().id, play } }).then(() => toast('모두를 불렀어요'), () => toast('부르지 못했어요'));
netUp = () => { let c = null; try { c = sessionStorage.getItem('ttukttak-room'); } catch { /* 없음 */ } if (c && net && !session) join(c).then(() => toast('방에 다시 들어왔어요'), () => {}); else if (window.TTUK_P2P) { if (location.hash.length === 7) roomDlg(); } else if (window.TTUK_SERVER) { let seen = null; try { seen = sessionStorage.getItem('ttukttak-seen'); sessionStorage.setItem('ttukttak-seen', '1'); } catch { /* 매번 보여도 괜찮다 */ } if (location.hash.length === 7 || !seen) roomDlg(); } if ($('dlg').open && $('nick') && !session) roomDlg(); };
// 다른 접속자 표시
let hover = null; cv.addEventListener('pointermove', e => { if (session && !playing) { const p = onPlane(e, 0); hover = p && hz(p) < wr() - 3 ? [p.x, p.z] : null; } });
const f3 = v => Array.isArray(v) && v.length >= 3 && v.every(Number.isFinite) ? v.map(x => Math.min(CEIL, Math.max(-CEIL, x))) : null, r2 = v => Math.round(v * 100) / 100;
function dropView(v) { for (const o of [v.av, v.box, v.cone]) if (o) fx.remove(o); if (v.av) dispose(v.av); if (v.tag) { fx.remove(v.tag); v.tag.userData.free(); } if (v.moved) { const o = obj(v.moved), g = mesh.get(v.moved); if (o && g && !playing) place(g, o); } }
function peersTick(dt) {
  if (!session) return; sayAt -= dt;
  if (sayAt <= 0) { sayAt = .1; const d = { n: myName, c: myCol, s: (playing ? playing.s : scn()).id }; if (playing) { d.play = 1; if (camMode() !== 'orbit') { d.p = [r2(pl.p.x), r2(pl.ride ? pl.p.y - 1.3 : pl.p.y), r2(pl.p.z), r2(pl.g && !pl.ride ? pl.g.rotation.y : pl.yaw)]; d.w = pl.walk && !pl.ride ? 1 : 0; } } else { if (sel) d.sel = sel; if (more.size) d.ss = [...more].slice(0, 40); if (hover) d.cur = hover.map(r2); const g = sel && (drag?.moved || tc.dragging) && mesh.get(sel); if (g) d.mv = [...g.position.toArray(), g.rotation.x, g.rotation.y, g.rotation.z, ...g.scale.toArray()].map(v => +v.toFixed(3)); } const k = JSON.stringify(d); if (k !== saySig) { saySig = k; net.presence(net.kind === 'claude' ? { p: null, w: null, play: null, sel: null, ss: null, cur: null, mv: null, ...d } : d); } }
  const here = (playing ? playing.s : scn()).id, live = new Set();
  for (const { id, d } of session.peers) {
    if (d.s !== here || !!d.play !== !!playing) continue; live.add(id); let v = views.get(id); const col = hex(d.c, '#1f5fd0'), n = nick(d); if (v && (v.n !== n || v.col !== col || v.play !== !!d.play)) { dropView(v); v = null; }
    if (!v) { v = { n, col, play: !!d.play, tag: textBoard(n, { bg: col, fg: '#ffffff', size: 34, pad: 16 }) }; v.tag.scale.multiplyScalar(.9); fx.add(v.tag); if (d.play) { v.av = build(fixObj({ kind: 'adult', color: col })); v.av.visible = false; fx.add(v.av); } else { v.box = new THREE.Box3Helper(new THREE.Box3(), col); v.cone = new THREE.Mesh(new THREE.ConeGeometry(.16, .5, 12).rotateX(Math.PI).translate(0, .25, 0), new THREE.MeshBasicMaterial({ color: col })); fx.add(v.box, v.cone); } views.set(id, v); }
    if (d.play) { const p = f3(d.p); v.av.visible = v.tag.visible = !!p; if (!p) continue; const t = V(p[0], p[1], p[2]); if (!v.on || v.av.position.distanceTo(t) > 6) v.av.position.copy(t); else v.av.position.lerp(t, Math.min(1, dt * 10)); v.on = true; const y = (p[3] || 0) - v.av.rotation.y; v.av.rotation.y += Math.atan2(Math.sin(y), Math.cos(y)) * Math.min(1, dt * 10); { const q = v.av.userData, m = q.was2 ? Math.hypot(v.av.position.x - q.was2.x, v.av.position.z - q.was2.z) / Math.max(dt, .001) : 0; (q.was2 ||= V()).copy(v.av.position); q.sp = (q.sp || 0) + (Math.min(m, 12) - (q.sp || 0)) * Math.min(1, dt * 5); pose(v.av, d.w ? 'walk' : 'none', clock, d.w ? Math.max(1, q.sp) : 0, 1); } v.tag.position.copy(v.av.position).y += 1.85; }
    else { const g = typeof d.sel === 'string' && d.sel !== sel && mesh.get(d.sel), m = Array.isArray(d.mv) && d.mv.length === 9 && d.mv.every(Number.isFinite) ? d.mv : null; if (g && m) { g.position.set(m[0], m[1], m[2]); g.rotation.set(m[3], m[4], m[5]); g.scale.set(m[6], m[7], m[8]); v.moved = d.sel; v.mt = 1; } else if (v.moved && (v.mt -= dt) < 0) { const o = obj(v.moved), q = mesh.get(v.moved); if (o && q) place(q, o); v.moved = null; } v.box.visible = !!g; const c = Array.isArray(d.cur) && d.cur.length === 2 && d.cur.every(Number.isFinite) ? d.cur : null; v.cone.visible = !!c; if (c) v.cone.position.lerp(V(c[0], 0, c[1]), Math.min(1, dt * 12)); v.tag.visible = !!(g || c); if (g) { v.box.box.setFromObject(g); v.tag.position.set((v.box.box.min.x + v.box.box.max.x) / 2, v.box.box.max.y + .35, (v.box.box.min.z + v.box.box.max.z) / 2); } else if (c) v.tag.position.copy(v.cone.position).y += .8; }
  }
  for (const [id, v] of views) if (!live.has(id)) { dropView(v); views.delete(id); }
}
roomBtn(); // ---------- 메뉴 접기 ----------
const side = { L: lsRaw.get('ttukttak-L') !== '0', R: lsRaw.get('ttukttak-R') !== '0', bare: false };
function sides2() {
  const b = document.body.classList, L = side.L && !side.bare, Rr = side.R && !side.bare; b.toggle('noL', !L); b.toggle('noR', !Rr); b.toggle('bare', side.bare); if (side.bare) $('panel').classList.remove('show');
  for (const [id, on, n, k] of [['hL', L, '모델 선반', '['], ['hR', Rr, '설정과 코딩', ']']]) { $(id).ariaExpanded = on; $(id).ariaLabel = $(id).title = `${n} ${on ? '접기' : '펴기'}`; $(id).title += ` (${k})`; } $('bare').ariaPressed = side.bare; $('bare').ariaLabel = side.bare ? '메뉴 다시 보이기' : '메뉴 모두 숨기기'; $('bare').title = $('bare').ariaLabel + ' (\\)'; $('bare').className = side.bare ? 'on' : '';
}
function setSide(k, v) { if (side.bare) { side.bare = false; if (v === undefined) { side.L = k === 'L'; side.R = k === 'R'; } } else side[k] = v ?? !side[k]; if (v) side[k] = true; lsRaw.set('ttukttak-L', side.L ? '1' : '0'); lsRaw.set('ttukttak-R', side.R ? '1' : '0'); sides2(); }
$('hL').onclick = () => setSide('L'); $('hR').onclick = () => setSide('R'); $('bare').onclick = () => { side.bare = !side.bare; if (!side.bare && !side.L && !side.R) side.L = side.R = true; sides2(); };
sides2();
$('room').onclick = roomDlg; $('help').onclick = help; $('fit').onclick = () => fitTo(sel ? ids() : scn().objects.map(o => o.id)); $('topv').onclick = () => { const b = new THREE.Box3(); (sel ? ids() : scn().objects.map(o => o.id)).forEach(i => b.expandByObject(mesh.get(i))); if (!b.isEmpty()) fitBox(b, true); }; $('homev').onclick = homeCam; $('zin').onclick = () => zoomBy(-.6); $('zout').onclick = () => zoomBy(.6);

// ---------- 지도 ----------
let mapT = 0, mapK = 1, holdT = 0; const mapC = $('map');
function roam(dt) {
  const o = camMode() === 'orbit'; holdT = Math.hypot(...stick) > .95 ? holdT + dt : 0; pl.jog = holdT > 1; mapT -= dt; if (mapT > 0) return; mapT = .2; const cut = o ? 1e9 : [110, 190, 330][qual.now];
  for (const [, g] of mesh) { const bx = g.userData.box, tall = Math.max(bx.max.y - bx.min.y, bx.max.x - bx.min.x) * g.scale.x, far = g.position.distanceTo(pl.p) - tall > cut * (tall > 40 ? 40 : tall > 4 ? 5 : 1); if (g.userData.far !== far) { g.userData.far = far; if (playing.objs.find(q => q.id === g.userData.id)?.kind !== 'route') g.userData.inner.visible = !far; } }
  mapC.hidden = o || !!xr.mode; $('alt').hidden = mapC.hidden || pl.p.y < 5; $('alt').textContent = '높이 ' + Math.round(pl.p.y).toLocaleString('ko-KR') + ' m'; $('fly').hidden = o || !!xr.mode; if (mapC.hidden) return; const x = mapC.getContext('2d'), W = mapC.width, L = playing.objs, ext = Math.min(wr(), Math.max(45, Math.hypot(pl.p.x, pl.p.z) + 12, ...L.map(q => Math.hypot(q.p[0], q.p[2]) + 6))); mapK = W / 2 / ext; x.clearRect(0, 0, W, W); x.save(); x.beginPath(); x.arc(W / 2, W / 2, W / 2 - 1, 0, 7); x.clip(); x.fillStyle = playing.s.ground; x.fillRect(0, 0, W, W); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 0, W, W);
  const dot = (a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(W / 2 + a * mapK, W / 2 + b * mapK, r, 0, 7); x.fill(); };
  for (const q of L) { const m = MODELS[q.kind], g = mesh.get(q.id); if (!g?.visible) continue; if (q.kind === 'path' || q.kind === 'plaza') dot(q.p[0], q.p[2], 3 * Math.max(1, q.s[0]) , 'rgba(255,255,255,.3)'); else dot(g.position.x, g.position.z, m.ride ? 6 : m.c === 'nature' ? 2 : 3.2, m.ride ? '#f0b24a' : m.c === 'nature' ? 'rgba(190,220,170,.8)' : '#ffffff'); }
  if (session) for (const { d } of session.peers) if (d.play && d.s === playing.s.id && f3(d.p)) dot(d.p[0], d.p[2], 5, hex(d.c, '#1f5fd0'));
  x.translate(W / 2 + pl.p.x * mapK, W / 2 + pl.p.z * mapK); x.rotate(-pl.yaw + Math.PI); x.fillStyle = '#1f5fd0'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 9); x.lineTo(0, 4); x.lineTo(-9, 9); x.closePath(); x.stroke(); x.fill(); x.restore();
}
mapC.onclick = e => { if (!playing?.run || pl.ride) return; const b = mapC.getBoundingClientRect(), k = mapC.width / b.width, x = ((e.clientX - b.left) * k - mapC.width / 2) / mapK, z = ((e.clientY - b.top) * k - mapC.width / 2) / mapK; if (Math.hypot(x, z) > wr() - 5) return; pl.p.set(x, 0, z); pl.vy = 0; const hit = () => playing.objs.some(o => { const g = mesh.get(o.id); return o.solid && g?.visible && g.userData.cols.some(c => { const q = wbox(g, c); return pl.p.x > q.min.x - .4 && pl.p.x < q.max.x + .4 && pl.p.z > q.min.z - .4 && pl.p.z < q.max.z + .4 && q.min.y < 1.6 && q.max.y > .4; }); }); for (let i = 0; i < 40 && hit(); i++) pl.p.set(x + Math.cos(i * 2.4) * i * .35, 0, z + Math.sin(i * 2.4) * i * .35); cv.focus(); };

// ---------- 단추와 키보드 ----------
$('play').onclick = () => play(); $('off').onclick = alight; $('vr').onclick = () => goXR('vr'); $('ar').onclick = () => goXR('ar'); $('xout').onclick = leaveXR; $('stop').onclick = stop; $('restart').onclick = () => { enter(Math.min(si, P.scenes.length - 1), 0); cv.focus(); }; $('save').onclick = save; $('works').onclick = works; $('undo').onclick = () => step(-1); $('redo').onclick = () => step(1);
$('full').onclick = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { toast('여기서는 전체 화면을 쓸 수 없어요'); } };
$('title').oninput = e => P.title = e.target.value; $('title').onchange = () => commit(false); $('find').oninput = shelf; $('panelBtn').onclick = () => { $('panel').classList.add('show'); render(); if (sel) requestAnimationFrame(() => requestAnimationFrame(() => fitIfAway(sel))); };
const ZOOM = { Equal: -.45, NumpadAdd: -.45, Minus: .45, NumpadSubtract: .45 }, NUDGE = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 0, -1], ArrowDown: [0, 0, 1], PageUp: [0, 1, 0], PageDown: [0, -1, 0] };
addEventListener('keydown', e => {
  if ($('dlg').open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const c = e.ctrlKey || e.metaKey;
  if (playing) { if (e.code === 'Escape') return stop(); if (/^(Arrow|Space)/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); if (e.code === 'Space' && $('quiz').hidden && !e.repeat) hop(); if (e.code === 'KeyV' && !e.repeat && $('quiz').hidden) toggleFly(); keys.add(e.code); if (!e.repeat) { const k = e.code.replace(/^(Key|Digit)/, ''); playing.run.emit('key', (o, s) => s.a.key === k); } return; }
  if (c && e.code === 'KeyZ') { e.preventDefault(); step(e.shiftKey ? 1 : -1); } else if (c && e.code === 'KeyY') { e.preventDefault(); step(1); } else if (c && e.code === 'KeyD') { e.preventDefault(); copyObj(); } else if (c && e.code === 'KeyS') { e.preventDefault(); save(); } else if (c && e.code === 'KeyC') { clip = clone(ids().map(obj)); if (clip.length) toast('복사했어요. 다른 장면에도 붙여 넣을 수 있어요.'); } else if (c && e.code === 'KeyV') pasteObjs(clip); else if (c && e.code === 'KeyA') { e.preventDefault(); const L = scn().objects.map(o => o.id).filter(i => mayEdit(i)); if (L.length) { select(L[0]); L.slice(1).forEach(i => more.add(i)); gizmo(); render(); tools(); } } else if (c) return;
  else if (e.code === 'BracketLeft') setSide('L'); else if (e.code === 'BracketRight') setSide('R'); else if (e.code === 'Backslash') $('bare').click();
  else if (ZOOM[e.code]) zoomBy(ZOOM[e.code]);
  else if (NUDGE[e.code] && sel && !trk) { e.preventDefault(); nudge(...NUDGE[e.code]); }
  else if ((e.code === 'Delete' || e.code === 'Backspace') && trk) trkDel(); else if (e.code === 'Delete' || e.code === 'Backspace') delObj(); else if (e.code === 'KeyF') floor(); else if (e.code === 'Escape') select(null);
  else { const m = { KeyG: 'translate', KeyR: 'rotate', KeyS: 'scale' }[e.code]; if (m) { mode = m; tc.setMode(m); gizmo(); tools(); } }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

addEventListener('beforeunload', e => { if (net?.hosting?.() && session?.peers.length) { e.preventDefault(); e.returnValue = ''; } });
// ---------- 시작 ----------
xr.post = post;
const boot = d => { makeThumbs(); let p = d?.p || ls.get('ttukttak-draft'); try { open(p || SAMPLES[0].make()); } catch { open(SAMPLES[0].make()); } if (qual.want !== 'auto') setQ(Math.max(0, Math.min(2, +qual.want || 0))); else { const [l, d] = (lsRaw.get('ttukttak-qa') || '').split(','); if (d === new Date().toDateString() && +l < 2) setQ(+l); } if (/[?&]test\b/.test(location.search)) setQ(0); setSnap(); shelf(); tools(); size(); $('load').remove(); if (window.TTUK_SERVER || window.TTUK_P2P || ready) { ready = true; netUp(); } try { if (sessionStorage.getItem('ttukttak-xr')) { sessionStorage.removeItem('ttukttak-xr'); toast('허락했다면 체험하기에서 VR·AR을 다시 눌러 주세요'); } } catch { /* 없음 */ } if (!location.search.includes('test') || location.search.includes('live')) gl.setAnimationLoop(t => { if (last) pace(t - last); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; frame(dt); }); };
window.claude?.hot?.snapshot(() => session ? {} : ({ p: P })); window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
if (location.search.includes('test')) Object.assign(window, { T: { orbit, zoom, zoomBy, wr, fly, envs: () => Object.keys(envs),  get P0() { return ground.scale.x; }, info: () => [gl.info.render.calls, gl.info.render.triangles], more, qual, setQ, fitTo, get changed() { return changed; }, get sel() { return sel; }, pasteObjs, nudge, frame, get P() { return P; }, get playing() { return playing; }, pl, keys, mesh, select, add, get trk() { return trk; }, dot: i => ptAt(i).project(cam).toArray(), dots: () => dotM.count, dense, again, trackOf, cam, trkNew, trkPiece, trkSet, api, open, SAMPLES, enter, join, leave, play, stop, board, alight, commit, select, step, makePark, THEMES, views, xr, goXR, camMode, get session() { return session; }, get net() { return net; }, flat: () => [...flat(P)].sort() } });
