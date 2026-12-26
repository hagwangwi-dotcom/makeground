// 재질 사진: 벽돌·나무·돌·회벽 같은 표면을 실제로 찍어 만든 그림. 색은 빼 두어 고른 색이 그대로 입혀진다
import * as THREE from 'three';
import { waits } from './people.js';
const C = {}; export const PHOTO = new Set(['wood', 'brick', 'stone', 'plaster', 'cloth', 'bark', 'metal', 'crag', 'siding', 'concrete', 'ashlar', 'shingle', 'brick2']);
export const photo = k => C[k] ||= (() => { const j = fetch(new URL('./mats/' + k + '.bin', import.meta.url).href).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(async b => {
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = { tile: h.tile }; let at = 4 + n;
  for (const [f, c] of h.tex) { const t = new THREE.Texture(await createImageBitmap(new Blob([new Uint8Array(b, at, c)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' })); at += c; t.flipY = false; if (f === 'c') t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / h.tile); t.anisotropy = 8; t.needsUpdate = true; o[f] = t; } return o;
}).catch(e => { C[k] = null; throw e; }).finally(() => waits.delete(j)); waits.add(j); return j; })();
const BUMP = { wood: 1, brick: 1.2, stone: 1.3, plaster: .8, cloth: .6, bark: 1.4, metal: .5, crag: 1.4, siding: .9, concrete: .8, ashlar: 1, shingle: 1.3, brick2: 1.2 };
export const wearPhoto = (m, k) => { photo(k).then(t => { if (k !== 'metal') m.map = t.c; m.normalMap = t.n; m.normalScale.setScalar(BUMP[k]); m.roughnessMap = t.s; m.roughness = k === 'metal' ? .75 : 1; m.needsUpdate = true; }, () => {}); return m; };
