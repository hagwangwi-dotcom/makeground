// 실사 인물: 사진 질감을 입힌 사람을 이 프로그램의 관절에 묶어 움직인다.
// 원본은 Microsoft Rocketbox 아바타 모음(MIT 허가)이며 people/LICENSE.txt 에 고지문이 있다.
import * as THREE from 'three';
import { PEOPLE } from './people-data.js';
import { enhance } from './look.js';
import { J } from './moves.js';
const UP = { sp1: 'pel', chest: 'sp1', neck: 'chest', head: 'neck', ...Object.fromEntries(['L', 'R'].flatMap(q => [['clav', 'chest'], ['arm', 'clav' + q], ['fore', 'arm' + q], ['hand', 'fore' + q], ['fin', 'hand' + q], ['fi2', 'fin' + q], ['th', 'hand' + q], ['leg', 'pel'], ['shin', 'leg' + q], ['foot', 'shin' + q], ['toe', 'foot' + q]].map(([a, b]) => [a + q, b]))) };
const url = f => new URL('./people/' + f, import.meta.url).href, DATA = {}, MATS = {};
export const waits = new Set(), OLD = { kid: '#ff7a45', girl: '#ef5f86', adult: '#2f8f84', grandma: '#a55fb5', explorer: '#c9a15b' };
export const people = Object.fromEntries(Object.entries(PEOPLE).map(([k, d]) => [k, { n: d.n, c: 'people', k: d.top, old: OLD[k], photo: k, rig: 'man', q: d.q, sex: d.s, ks: d.j.pel[1] / .7, stride: 1, col: [.27, d.h * .96], p: [], j: Object.fromEntries(J.map(n => [n, UP[n] ? [...d.j[n], UP[n]] : d.j[n]])) }]));
const headOf = k => PEOPLE[k].mats.find(m => m[1] === 'head')[0];
// 한 번 읽은 사람은 여러 명이 함께 쓴다
function load(k) {
  return DATA[k] ||= fetch(url(k + '.bin')).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let at = 4 + n; const take = (T, c) => { const a = new T(b, at, c); at += a.byteLength + (-a.byteLength & 3); return a; };
    const g = new THREE.BufferGeometry(), nv = h.nv, q = take(Int16Array, nv * 3), P = new Float32Array(nv * 3); for (let i = 0; i < P.length; i++) P[i] = q[i] / 32767 * h.sc; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, nv * 3), 3, true));
    const u = take(Int16Array, nv * 2), W = new Float32Array(nv * 2); for (let i = 0; i < W.length; i++) W[i] = i & 1 ? 1 - u[i] / 4096 : u[i] / 4096; g.setAttribute('uv', new THREE.BufferAttribute(W, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true)); g.setAttribute('cl', new THREE.BufferAttribute(take(Uint8Array, nv), 1, true)); const ix = take(Uint16Array, h.ni);
    const M = [], names = {}; for (const [a, c] of h.morph) { const I = take(Uint16Array, c), D = take(Int16Array, c * 3), o = new Float32Array(nv * 3); I.forEach((v, i) => { for (let j = 0; j < 3; j++) o[v * 3 + j] = D[i * 3 + j] / 32767 * .05; }); names[a] = M.length; M.push(new THREE.BufferAttribute(o, 3)); } g.morphAttributes.position = M; g.morphTargetsRelative = true;
    g.computeBoundingBox(); const ball = new THREE.Sphere(new THREE.Vector3(0, PEOPLE[k].h / 2, 0), PEOPLE[k].h * .8); at = 4 + n + h.geo; const img = {}; for (const [f, c] of h.tex) { img[f] = new Blob([new Uint8Array(b, at, c)], { type: 'image/webp' }); at += c; }
    return { img, names, box: g.boundingBox, ball, parts: h.groups.map(([m, s, c]) => { const q = new THREE.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.morphAttributes = m === headOf(k) ? g.morphAttributes : {}; q.morphTargetsRelative = true; q.setIndex(new THREE.BufferAttribute(ix.slice(s, s + c), 1)); q.boundingBox = g.boundingBox; q.boundingSphere = ball; return [m, q]; }) };
  });
}
const pic = async (D, f, srgb) => { const t = new THREE.Texture(await createImageBitmap(D.img[f], { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
// 윗옷만 골라 색을 바꾼다: 살빛은 그대로 두고 옷의 주름과 명암은 살린다
function tintable(m, d, tint) {
  const f = m.onBeforeCompile, sk = d.skin.map(v => (v / 255) ** 2.2), sm = sk[0] + sk[1] + sk[2], tc = new THREE.Color(d.top), lum = Math.max(.02, tc.r * .3 + tc.g * .59 + tc.b * .11); m.userData.tint = { value: tint };
  m.onBeforeCompile = (s, r) => { f?.(s, r); s.uniforms.uTint = m.userData.tint; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cl;varying float vCl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCl=cl;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCl;uniform vec3 uTint;').replace('#include <map_fragment>', `#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float t=c.r+c.g+c.b;vec3 q=abs(c/max(t,.001)-vec3(${sk.map(v => (v / sm).toFixed(4))}));float w=smoothstep(.1,.2,q.r+q.g+q.b+max(0.,.05-t)*8.)*step(.5,vCl);float l=dot(c,vec3(.3,.59,.11))/${lum.toFixed(4)};diffuseColor.rgb=mix(c,uTint*clamp(.25+.75*l,.15,1.9),w);}`); }; m.customProgramCacheKey = () => 'tint-' + d.top + d.skin; return m;
}
function mats(k) {
  const d = PEOPLE[k]; return MATS[k] ||= load(k).then(D => Promise.all(d.mats.map(async ([g, n, op, nm, sp]) => {
    const [c, nn, s] = await Promise.all([pic(D, g + 'c', 1), nm && pic(D, g + 'n'), sp && pic(D, g + 's')]), head = n === 'head';
    const m = new THREE.MeshStandardMaterial({ map: c, normalMap: nn || null, roughnessMap: s || null, roughness: op ? .55 : 1, metalness: 0, side: op ? THREE.DoubleSide : THREE.FrontSide, alphaTest: op ? (n === 'glasses' ? .25 : .42) : 0, envMapIntensity: .8 }); m.normalScale.y = -1; m.userData.n = n; return enhance(m, op ? 'phair' : head ? 'pface' : 'pbody');
  }))).then(L => Object.fromEntries(L.map((m, i) => [d.mats[i][0], m])));
}
const ORI = new THREE.Vector3();
// 관절 틀에 사람을 입힌다. 자료를 읽는 동안에는 고르고 부딪칠 수 있는 보이지 않는 틀만 있다
export function dress(o, g, piv) {
  const k = o.kind, d = PEOPLE[k], hold = new THREE.Group(), box = new THREE.Mesh(new THREE.CapsuleGeometry(.24, d.h - .48, 3, 8).scale(1.15, 1, .8).translate(0, d.h / 2, 0), new THREE.MeshStandardMaterial({ color: '#b9bec6', roughness: .9 })); box.material.transparent = true; box.material.opacity = 0; box.material.depthWrite = false; box.userData.own = box.userData.keep = 1; box.layers.set(1); hold.add(box); g.add(hold); const face = g.userData.face = g.userData.rig.face = { kind: k, color: o.color, set() {} };
  const job = Promise.all([load(k), mats(k)]).then(([D, M]) => {
    if (g.userData.dead) return; o = { ...o, color: face.color }; const bones = J.map(n => piv[n]), inv = J.map(n => new THREE.Matrix4().makeTranslation(...d.j[n].map(v => -v))), sk = new THREE.Skeleton(bones, inv), own = [], L = D.parts.map(([i]) => { let m = M[i]; if (m.userData.n === 'body' && o.color !== d.top || o.opacity < 1) { m = m.clone(); m.userData.n = M[i].userData.n; enhance(m, m.userData.n === 'body' ? 'pbody' : m.userData.n === 'head' ? 'pface' : 'phair'); if (m.userData.n === 'body' && o.color !== d.top) tintable(m, d, new THREE.Color(o.color)); if (o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; } own.push(m); } return m; });
    const S = D.parts.map(([, q], i) => { const s = new THREE.SkinnedMesh(q, L[i]); s.bind(sk, new THREE.Matrix4()); s.boundingBox = D.box; s.boundingSphere = D.ball; s.castShadow = s.receiveShadow = true; s.raycast = () => {}; s.userData.keep = 1; hold.add(s); return s; }), F = S[L.findIndex(m => m.userData.n === 'head')]; g.userData.wear = { S, own, sk }; face.set = (n, v) => { const i = D.names[n]; if (i != null) F.morphTargetInfluences[i] = v; }; g.userData.onwear?.();
  }).catch(() => { box.layers.set(0); box.material.opacity = .9; box.material.depthWrite = true; DATA[k] = MATS[k] = null; }).finally(() => waits.delete(job)); waits.add(job);
}
export function redress(g, color) { const w = g.userData.wear, F = g.userData.face, d = PEOPLE[F.kind], o = { color }; F.color = color; if (!w) return; const s = w.S.find(s => s.material.userData.n === 'body'); let m = s.material; if (!m.userData.tint) { m = m.clone(); m.userData = { n: 'body' }; enhance(m, 'pbody'); tintable(m, d, new THREE.Color(o.color)); w.own.push(m); s.material = m; } else m.userData.tint.value.set(o.color); }
export function undress(g) { g.userData.dead = true; const w = g.userData.wear; if (w) { w.own.forEach(m => m.dispose()); w.sk.dispose(); } }
