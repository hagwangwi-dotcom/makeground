// 실사 사물: 사진 질감이 있는 동물·탈것·건물·가구·나무를 이 프로그램의 모델로 쓴다. 출처와 허가는 real/CREDITS.txt
import * as THREE from 'three';
import { REAL, INFO } from './real-data.js';
import { enhance } from './look.js';
import { waits } from './people.js';
const url = f => new URL('./real/' + f, import.meta.url).href, DATA = {}, MATS = {};
export const real = Object.fromEntries(Object.entries(REAL).map(([k, d]) => [k, { ...d, real: k, p: [], ...(INFO[k].J.length ? { j: joints(k, d) } : {}) }]));
function joints(k, d) {
  const J = INFO[k].j, o = {}, MAN = { pel: '', chest: 'pel', head: 'chest', armL: 'chest', armR: 'chest', foreL: 'armL', foreR: 'armR', handL: 'foreL', handR: 'foreR', legL: 'pel', legR: 'pel', shinL: 'legL', shinR: 'legR', footL: 'shinL', footR: 'shinR' }, up = n => d.rig === 'man' ? MAN[n] : n === 'body' || n.startsWith('wheel') ? '' : /^f[lr]$|^h[lr]$/.test(n) || /^leg/.test(n) ? '' : /^([fh][lr])2$/.test(n) ? n.slice(0, 2) : /^([fh][lr])3$/.test(n) ? n.slice(0, 2) + '2' : /^h[lr]4$/.test(n) ? n.slice(0, 2) + '3' : n === 'head' ? (J.neck ? 'neck' : 'body') : /^ear/.test(n) ? 'head' : n === 'tail2' ? 'tail' : n === 'tail3' ? 'tail2' : /^shin/.test(n) ? 'leg' + n.at(-1) : /^toe/.test(n) ? 'shin' + n.at(-1) : 'body';
  for (const n in J) { const u = up(n); o[n] = u && J[u] ? [...J[n], u] : J[n]; } return o;
}
function load(k) {
  return DATA[k] ||= fetch(url(k + '.bin')).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), g = new THREE.BufferGeometry(), nv = h.nv; let at = 4 + n; const take = (T, c) => { const a = new T(b, at, c); at += a.byteLength + (-a.byteLength & 3); return a; };
    const q = take(Int16Array, nv * 3), P = new Float32Array(nv * 3); for (let i = 0; i < P.length; i++) P[i] = q[i] / 32767 * h.sc; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, nv * 3), 3, true));
    const u = h.big ? take(Float32Array, nv * 2) : take(Int16Array, nv * 2), W = new Float32Array(nv * 2), ks = h.big ? 1 : 1 / 4096; for (let i = 0; i < W.length; i++) W[i] = u[i] * ks; g.setAttribute('uv', new THREE.BufferAttribute(W, 2));
    if (h.skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true)); }
    const ix = take(nv < 65536 ? Uint16Array : Uint32Array, h.ni); g.computeBoundingBox(); const ball = g.boundingBox.getBoundingSphere(new THREE.Sphere()); if (h.skin) ball.radius *= 1.3; at = 4 + n + h.geo; const img = {}; for (const [f, c] of h.tex) { img[f] = new Blob([new Uint8Array(b, at, c)], { type: 'image/webp' }); at += c; }
    return { h, img, box: g.boundingBox, ball, parts: h.groups.map(([m, s, c]) => { const e = new THREE.BufferGeometry(); for (const a in g.attributes) e.setAttribute(a, g.attributes[a]); e.setIndex(new THREE.BufferAttribute(ix.slice(s, s + c), 1)); e.boundingBox = g.boundingBox; e.boundingSphere = ball; return [m, e]; }) };
  });
}
export const bitmap = async (blob, srgb, m) => { const t = new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (m) { t.repeat.set(m.rep[0], m.flip ? -m.rep[1] : m.rep[1]); t.offset.set(m.off[0], m.flip ? 1 - m.off[1] : m.off[1]); } t.needsUpdate = true; return t; };
// 색 바꾸기: white = 하얀 차체만, all = 전체를 물들임, leaf = 잎만
function tinted(m, kind, color) {
  const f = m.onBeforeCompile; m.userData.tint = { value: new THREE.Color(color) }; const w = kind === 'white' ? 'smoothstep(.05,.16,l)*(1.-smoothstep(.12,.3,(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)))/max(.02,max(c.r,max(c.g,c.b)))))' : '1.', amt = kind === 'white' ? 'uTint*l*1.25' : 'uTint*clamp(l*2.6,.1,1.7)';
  m.onBeforeCompile = (s, r) => { f?.(s, r); s.uniforms.uTint = m.userData.tint; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;').replace('#include <map_fragment>', `#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.59,.11));float w=${w};diffuseColor.rgb=mix(c,${amt},w);}`); }; const k0 = m.customProgramCacheKey?.() || ''; m.customProgramCacheKey = () => 'rt-' + kind + k0; return m;
}
const kindOf = (d, m) => m.alpha ? 'rleaf' : d.c === 'animal' ? 'rfur' : 'rstuff';
const mats = k => MATS[k] ||= load(k).then(D => Promise.all(D.h.mats.map(async (q, i) => {
  const g = a => q.t.includes(a) ? bitmap(D.img[i + a], a === 'c' || a === 'e', q) : null, [c, n, s, e] = await Promise.all(['c', 'n', 's', 'e'].map(g)), glass = q.op < .95 && !c, m = new (q.clear ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: q.color, map: c, normalMap: n, roughnessMap: s, metalnessMap: s && q.metal ? s : null, roughness: s ? 1 : q.rough, metalness: q.metal, alphaTest: q.alpha, side: q.two ? THREE.DoubleSide : THREE.FrontSide, transparent: glass, opacity: glass ? Math.max(.25, q.op) : 1, emissive: q.em ? q.emc : '#000000', emissiveMap: e, emissiveIntensity: q.em || 0 });
  if (q.clear) { m.clearcoat = q.clear; m.clearcoatRoughness = .05; } if (q.flip) m.normalScale.y = 1; m.userData.n = q.n; m.userData.leaf = q.alpha > 0; return enhance(m, kindOf(REAL[k], q));
})));
const clad = (m, d, o) => { const t = d.tint, body = t && o.color !== d.k && (t !== 'leaf' || m.userData.leaf) && (!d.part || new RegExp(d.part, 'i').test(m.userData.n)); if (!body && o.opacity >= 1) return m; const q = m.clone(); q.userData = { ...m.userData }; enhance(q, m.userData.leaf ? 'rleaf' : d.c === 'animal' ? 'rfur' : 'rstuff'); if (body) tinted(q, t === 'white' ? 'white' : 'all', o.color); if (o.opacity < 1) { q.transparent = true; q.opacity = o.opacity; } return q; };
export function place(o, g, piv) {
  const k = o.kind, d = REAL[k], I = INFO[k], hold = new THREE.Group(), z = I.size, box = new THREE.Mesh(new THREE.BoxGeometry(...z).translate(0, d.y0 ? d.y0 : z[1] / 2, 0), new THREE.MeshStandardMaterial({ color: '#b9bec6', transparent: true, opacity: 0, depthWrite: false })); box.userData.own = box.userData.keep = 1; box.layers.set(1); hold.add(box); g.add(hold); if (d.y0) hold.position.y = 0;
  const F = g.userData.face = { kind: k, real: 1, color: o.color, opacity: o.opacity };
  const job = Promise.all([load(k), mats(k)]).then(([D, M]) => {
    if (g.userData.dead) return; const L = D.parts.map(([i]) => clad(M[i], d, F)), own = L.filter((m, i) => m !== M[D.parts[i][0]]), sk = I.J.length && new THREE.Skeleton(I.J.map(n => piv[n]), I.J.map(n => new THREE.Matrix4().makeTranslation(...I.j[n].map(v => -v))));
    const S = D.parts.map(([i, e], n) => { const s = sk ? new THREE.SkinnedMesh(e, L[n]) : new THREE.Mesh(e, L[n]); if (sk) { s.bind(sk, new THREE.Matrix4()); s.boundingBox = D.box; s.boundingSphere = D.ball; } s.castShadow = !L[n].transparent; s.receiveShadow = true; s.userData.keep = 1; s.userData.src = M[i]; s.raycast = () => {}; hold.add(s); return s; }); g.userData.wear = { S, own, sk };
  }).catch(e => { console.warn(k, e); box.layers.set(0); box.material.opacity = .9; box.material.depthWrite = true; DATA[k] = MATS[k] = null; }).finally(() => waits.delete(job)); waits.add(job);
}
// 다른 모델 안에 실사 사물을 끼워 넣는다 (회전목마의 말)
export function insert(k, g, { s = 1, y = 0, z = 0, tint } = {}) { const h = new THREE.Group(); h.scale.setScalar(s); h.position.set(0, y, z); g.add(h); const j = Promise.all([load(k), mats(k)]).then(([D, M]) => { for (const [i, e] of D.parts) { let m = M[i]; if (tint) m = (M['t' + tint + i] ||= tinted(enhance(m.clone(), 'rfur'), 'all', tint)); const q = new THREE.Mesh(e, m); q.castShadow = q.receiveShadow = true; q.userData.keep = 1; h.add(q); } }, () => {}).finally(() => waits.delete(j)); waits.add(j); return h; }
export function recolorReal(g, color) { const w = g.userData.wear, F = g.userData.face; F.color = color; if (!w) return; w.own.forEach(m => m.dispose()); w.own = []; for (const s of w.S) { const m = clad(s.userData.src, REAL[F.kind], F); s.material = m; if (m !== s.userData.src) w.own.push(m); } }
export function removeReal(g) { g.userData.dead = true; const w = g.userData.wear; if (w) { w.own.forEach(m => m.dispose()); w.sk && w.sk.dispose(); } }
