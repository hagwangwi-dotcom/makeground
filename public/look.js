// 화면 품질: 재질에 얼룩·요철·테두리 빛·비침·물빛 무늬를 더하고, 그린 뒤에 구석 그늘·안개·빛 번짐·필름 톤을 입힌다.
import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), u = v => ({ value: v }), WN = 4;
export const U = { uNight: u(0), uT: u(0), uSun: u(v3(0, 1, 0)), uSunCol: u(new THREE.Color('#fff')), uRim: u(new THREE.Color('#fff')), uGlow: u(1), uWB: u(Array.from({ length: WN }, () => new THREE.Vector4(0, 0, 0, 0))), uWL: u(Array.from({ length: WN }, () => new THREE.Vector2(-1e6, 0))), uRef: u(null), uRefM: u(new THREE.Matrix4()), uRefY: u(-1e6), uNoise: u(1) };

// ---------- 5. 부드러운 그림자: 가리는 물체와 멀수록 가장자리가 더 번진다 ----------
{ const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment', a = C[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = C[k].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (a > 0 && b > a) C[k] = C[k].slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 tx = 1.0 / shadowMapSize; float an = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, zb = 0., nb = 0.;
      for (int i = 0; i < 8; i++) { float q = float(i) * 2.399963 + an, r = sqrt((float(i) + .5) / 8.) * 11.; vec2 o = vec2(cos(q), sin(q)) * r * tx; float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o)); if (d < shadowCoord.z - .0012 - length(o) * shadowRadius) { zb += d; nb += 1.; } }
      if (nb > 0.) { float w = clamp((shadowCoord.z - zb / nb) * 150., 1.1, 9.); shadow = 0.; for (int i = 0; i < 22; i++) { float q = float(i) * 2.399963 + an, r = sqrt((float(i) + .5) / 22.) * w; vec2 o = vec2(cos(q), sin(q)) * r * tx; shadow += texture2DCompare(shadowMap, shadowCoord.xy + o, shadowCoord.z - length(o) * shadowRadius); } shadow /= 22.; }
      vec2 eg = smoothstep(vec2(0.), vec2(.06), min(shadowCoord.xy, 1. - shadowCoord.xy)); shadow = mix(1., shadow, eg.x * eg.y);
    ` + C[k].slice(b); }

// ---------- 재질 ----------
const NOISE = `
float mkh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float mkn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(mkh(i),mkh(i+vec3(1,0,0)),f.x),mix(mkh(i+vec3(0,1,0)),mkh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mkh(i+vec3(0,0,1)),mkh(i+vec3(1,0,1)),f.x),mix(mkh(i+vec3(0,1,1)),mkh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float mkf(vec3 p){return mkn(p)*.5+mkn(p*2.03+3.1)*.27+mkn(p*4.1+7.7)*.15+mkn(p*8.3+1.3)*.08;}
float mkr(vec3 p){float a=1.-abs(mkn(p)*2.-1.),b=1.-abs(mkn(p*2.3+4.)*2.-1.),c=mkn(p*7.);return a*a*.6+b*b*.28+c*.12;}
float mkc(vec2 p,float t){mat2 m=mat2(-.8,.6,-.6,-.8);float a=1.,k=1.;vec2 q=p;for(int i=0;i<3;i++){q=m*q*1.32+vec2(t*.21,-t*.17);vec2 g=fract(q+.35*sin(q.yx*2.1+t*.6))-.5;a=min(a,length(g)*k);k*=.96;}return pow(clamp(a*1.55,0.,1.),4.)*2.6;}`;
// n 얼룩, r 거칠기 변화, rim 테두리 빛, sss 속비침(색), crag 바위 요철, dirt 바닥 때
const CONF = {
  wood: { n: .5, r: .22, rim: .16, dirt: .5 }, brick: { n: .45, r: .16, rim: .1, dirt: .6 }, stone: { n: .55, r: .25, rim: .12, dirt: .6 }, tile: { n: .4, r: .3, rim: .14, dirt: .2 }, plaster: { n: .34, r: .2, rim: .14, dirt: .55 }, bark: { n: .7, r: .1, rim: .16, dirt: .5 }, crag: { n: .9, r: .25, rim: .07, dirt: .5, crag: 1 },
  metal: { n: .14, r: .26, rim: .1 }, gloss: { n: .1, r: .2, rim: .22, dirt: .15 }, paint: { n: .06, r: .1, rim: .22, dirt: .2 }, rubber: { n: .3, r: .2, rim: .1 }, matte: { n: .2, r: .18, rim: .16, dirt: .2 }, cloth: { n: .2, r: .1, rim: .4, sss: '#ffffff', st: .22 }, fold: { n: .16, r: .1, rim: .4 },
  skin: { n: .06, r: .12, rim: .3, sss: '#ff5a36', st: .5 }, hair: { n: 0, r: 0, rim: .16, sss: '#ffb27a', st: .1 }, scalp: { n: 0, r: 0, rim: .08 }, rfur: { n: 0, r: 0, rim: .3 }, rstuff: { n: 0, r: 0, rim: 0 }, rleaf: { n: 0, r: 0, rim: 0, sss: '#c8e07a', st: .5 }, mirror: { n: 0, r: 0, rim: 0 }, glaze: { n: .03, r: .06, rim: .2 }, fabric: { n: .2, r: .1, rim: .2 }, room: { n: 0, r: 0, rim: 0 }, paper: { n: 0, r: 0, rim: .05 }, siding: { n: .16, r: .15, rim: .1, dirt: .4 }, concrete: { n: .3, r: .15, rim: .08, dirt: .5 }, ashlar: { n: .25, r: .15, rim: .08, dirt: .5 }, shingle: { n: .3, r: .2, rim: .1 }, brick2: { n: .3, r: .15, rim: .08, dirt: .5 }, pface: { n: 0, r: 0, rim: .1, sss: '#ff7a55', st: .22 }, pbody: { n: 0, r: 0, rim: .12 }, phair: { n: 0, r: 0, rim: .1 }, face: { n: .02, r: .14, rim: .3, sss: '#ff5a36', st: .5 }, coat: { n: .16, r: 0, rim: .5, sss: '#ffb27a', st: .18 }, fur: { n: .16, r: 0, rim: .5 }, hide: { n: .3, r: .2, rim: .3 }, scaly: { n: .12, r: .16, rim: .4 }, leaf: { n: .3, r: .2, rim: .2, sss: '#c8ff5a', st: .95 }, tint: { n: 0, r: 0, rim: .4, sss: '#ffffff', st: .6 }, ground: { n: .8, r: .1, rim: 0, world: 1, soil: 1 }, glow: { glow: 1 }, sign: { glow: .42 },
};
const f1 = v => (+v || 0).toFixed(3);
export function enhance(m, kind) {
  const c = CONF[kind]; if (!c && kind !== 'water') return m; const W = kind === 'water', id = 'mk-' + kind;
  m.customProgramCacheKey = () => id; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); const S = c?.sss && new THREE.Color(c.sss);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vOb;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvOb=position;vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp,vOb;uniform float uT,uGlow,uRefY,uNoise;uniform vec3 uSun,uSunCol,uRim;uniform vec4 uWB[${WN}];uniform vec2 uWL[${WN}];uniform sampler2D uRef;uniform mat4 uRefM;` + NOISE);
    const at = (k, code) => { f = f.replace(k, k + '\n' + code); };
    if (c?.glow) at('#include <emissivemap_fragment>', `totalEmissiveRadiance*=uGlow*${f1(c.glow)};`);
    else if (W) {
      at('#include <clipping_planes_pars_fragment>', 'vec2 mkw(vec2 p){float t=uT;vec2 g=vec2(0.);g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*3.1+t*1.3)*.5;g+=vec2(-.6,.8)*cos(dot(p,vec2(-.6,.8))*4.7-t*1.7)*.4;g+=vec2(.3,-.95)*cos(dot(p,vec2(.3,-.95))*8.3+t*2.3)*.32;vec3 q=vec3(p*3.5,t*.5);float a=mkn(q);g+=vec2(mkn(q+vec3(.15,0,0))-a,mkn(q+vec3(0,.15,0))-a)*6.;return g;}');
      at('#include <normal_fragment_maps>', 'vec3 wN=inverseTransformDirection(normal,viewMatrix);float flat1=smoothstep(.8,.98,abs(wN.y));vec2 wv=mkw(vWp.xz)*flat1;{vec3 q=normalize(wN+vec3(wv.x,0.,wv.y)*.045);normal=normalize((viewMatrix*vec4(q,0.)).xyz);}');
      // 7·8. 얕은 바닥에 일렁이는 빛무늬를 굴절시켜 깔고, 위에는 실제 풍경을 비춘다
      f = f.replace('#include <opaque_fragment>', `{vec3 Vd=normalize(cameraPosition-vWp);float nv=clamp(abs(Vd.y),.02,1.);vec2 bp=vWp.xz-Vd.xz/max(nv,.35)*.42+wv*.05;float ca=mkc(bp*1.15,uT*1.4)+mkc(bp*1.9+3.,-uT*1.1)*.5;float sd=.5+.5*mkf(vec3(bp*2.2,0.));
vec3 deep=diffuseColor.rgb*(.36+.34*sd)*(uSunCol*.34+uRim*.5);deep+=diffuseColor.rgb*uSunCol*ca*.3*max(uSun.y,0.)+uSunCol*ca*.035;float F=.03+.97*pow(1.-nv,4.);vec3 refl=reflectedLight.indirectSpecular/max(F*.6+.1,.12);
if(abs(vWp.y-uRefY)<.07&&flat1>.5){vec4 rc=uRefM*vec4(vWp,1.);vec2 ru=rc.xy/rc.w+wv*vec2(.011,.02);refl=texture2D(uRef,clamp(ru,.002,.998)).rgb;}
vec3 sp=reflectedLight.directSpecular;outgoingLight=mix(outgoingLight,mix(deep,refl,clamp(F*1.15+.1,0.,.94))+sp,flat1);}\n#include <opaque_fragment>`);
    } else {
      at('#include <color_fragment>', `vec3 nP=${c.world ? 'vWp' : 'vOb'};float n1=mkf(nP*${c.world ? '.35' : '1.7'}),n2=mkn(nP*${c.world ? '5.' : '13.'});
${c.soil ? `float so=smoothstep(.5,.72,mkf(nP*.13+9.)),dr=smoothstep(.45,.75,mkf(nP*.9+31.));float nd=1.-smoothstep(120.,420.,length(vWp-cameraPosition));diffuseColor.rgb*=1.+uNoise*((n1-.5)*.62*nd+(n2-.5)*.1*nd+(mkn(nP*.011)-.5)*.5*(1.-nd));so*=nd;dr*=nd;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,.98,.74),so*.55*uNoise);diffuseColor.rgb*=1.-dr*.16*uNoise;` : `diffuseColor.rgb*=1.+uNoise*((n1-.5)*${f1(c.n)}+(n2-.5)*${f1(c.n * .22)});`}
${c.dirt ? `{float g=(1.-smoothstep(0.,.75,vWp.y+(n1-.5)*.7))*smoothstep(-.4,.1,vWp.y);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.6,.52),g*${f1(c.dirt)}*uNoise);}` : ''}${c.crag ? 'float cr=mkr(nP*4.4);diffuseColor.rgb*=.42+.8*smoothstep(.12,.62,cr);{float ms=smoothstep(.5,.72,mkf(nP*2.3+5.))*smoothstep(.45,.95,normalize(vNormal).y*.5+.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.14,.045),ms*.6);}' : ''}`);
      if (c.r) at('#include <roughnessmap_fragment>', `roughnessFactor=clamp(roughnessFactor+${c.world ? 'nd*' : ''}(mkf(nP*${c.world ? '1.3' : '4.1'}+11.)-.5)*${f1(c.r * 2)}*uNoise,.04,1.);`);
      if (c.crag) at('#include <normal_fragment_maps>', '{float e=.012;vec3 q=vOb*4.4;vec3 g=vec3(mkr(q+vec3(e*4.4,0,0)),mkr(q+vec3(0,e*4.4,0)),mkr(q+vec3(0,0,e*4.4)))-mkr(q);g/=e;vec3 gw=normalMatrixF(g);normal=normalize(normal-(gw-normal*dot(gw,normal))*.085);}');
      if (c.crag) { s.vertexShader = s.vertexShader.replace('varying vec3 vWp,vOb;', 'varying vec3 vWp,vOb;varying mat3 vNm;').replace('vOb=position;', 'vOb=position;vNm=normalMatrix;'); f = f.replace('varying vec3 vWp,vOb;', 'varying vec3 vWp,vOb;varying mat3 vNm;vec3 normalMatrixF(vec3 g){return vNm*g;}'); }
      if (c.soil) at('#include <normal_fragment_maps>', '{float nd=1.-smoothstep(12.,60.,length(vWp-cameraPosition));if(nd>0.){float e=.03;vec3 q=vWp*2.6;float a=mkf(q);vec3 g=vec3(mkf(q+vec3(e*2.6,0,0))-a,0.,mkf(q+vec3(0,0,e*2.6))-a)/e;normal=normalize(normal-(viewMatrix*vec4(g*.035*nd,0.)).xyz);}}');
      // 6·8·9. 속비침, 물가의 빛무늬, 테두리 빛
      f = f.replace('#include <opaque_fragment>', `{vec3 Nv=normal,Vv=normalize(vViewPosition),Lv=normalize((viewMatrix*vec4(uSun,0.)).xyz);float nl=dot(Nv,Lv);
${S ? `float sh=1.;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
DirectionalLightShadow ds=directionalLightShadows[0];vec4 sc=vDirectionalShadowCoord[0];sc.z-=.006;sh=receiveShadow?getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowBias,ds.shadowRadius,sc):1.;
#endif
float wr=max(0.,(nl+.45)/1.45)-max(0.,nl);float th=pow(clamp(dot(Vv,-normalize(Lv+Nv*.35)),0.,1.),3.);outgoingLight+=diffuseColor.rgb*vec3(${f1(S.r)},${f1(S.g)},${f1(S.b)})*uSunCol*(wr*.42+th*.75)*${f1(c.st)}*mix(${kind === 'leaf' ? '.45' : '.12'},1.,sh);` : ''}
${c.rim ? `float fr=pow(1.-clamp(abs(dot(Nv,Vv)),0.,1.),3.2);float up=inverseTransformDirection(Nv,viewMatrix).y*.5+.5;outgoingLight+=(uRim*(.35+.65*up)+uSunCol*.3*smoothstep(-.25,.7,nl)*smoothstep(.3,-.7,dot(Vv,Lv)))*(diffuseColor.rgb*.75+.12)*fr*${f1(c.rim * 2)};` : ''}
for(int i=0;i<${WN};i++){vec4 b=uWB[i];float ly=uWL[i].x;if(b.z<=0.)continue;vec2 d=max(abs(vWp.xz-b.xy)-b.zw,0.);float h=vWp.y-ly;float k=(1.-smoothstep(0.,1.3,length(d)))*(1.-smoothstep(.1,2.4,h))*step(-1.2,h);if(k<=0.)continue;vec3 wn=inverseTransformDirection(Nv,viewMatrix);vec2 cp=vWp.xz+vec2(vWp.y*.8,vWp.y*.55);outgoingLight+=diffuseColor.rgb*uSunCol*mkc(cp*1.3,uT*1.4)*k*(h<0.?.6:.42*(1.-smoothstep(.2,.95,wn.y)));}
}\n#include <opaque_fragment>`);
    }
    s.fragmentShader = f;
  };
  return m;
}
export const glowMat = m => { m.customProgramCacheKey = () => 'mk-sign'; m.onBeforeCompile = s => { s.uniforms.uGlow = U.uGlow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <opaque_fragment>', 'outgoingLight*=1.+max(0.,uGlow-1.6)*.55;\n#include <opaque_fragment>'); }; return m; };

// ---------- 화면에 입히는 단계 ----------
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH = 'uniform sampler2D tD;uniform mat4 uPI;vec3 vp(vec2 uv){float d=texture2D(tD,uv).x;vec4 p=uPI*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export function createPost(gl, scene, cam, sun) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const mat = (fs, un, x = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: un, depthTest: false, depthWrite: false, ...x });
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { ...HF, ...o });
  let main = null, ms = -1; const aoA = rt({ type: THREE.UnsignedByteType }), aoB = rt({ type: THREE.UnsignedByteType }), fgA = rt(), fgB = rt(), mir = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, samples: 0 }), B = Array.from({ length: 6 }, () => rt()), C = Array.from({ length: 5 }, () => rt());
  const PI = u(new THREE.Matrix4()), D = u(null), px = () => u(new THREE.Vector2());
  // 4. 구석 그늘
  const mAO = mat(DEPTH + `uniform mat4 uP;uniform vec2 uPx;void main(){float d0=texture2D(tD,vUv).x;vec3 p=vp(vUv);if(d0>=1.||-p.z>110.){gl_FragColor=vec4(1.);return;}
vec3 a=vp(vUv+vec2(uPx.x,0.))-p,b=p-vp(vUv-vec2(uPx.x,0.)),c=vp(vUv+vec2(0.,uPx.y))-p,d=p-vp(vUv-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
float R=mix(.55,1.6,clamp(-p.z/60.,0.,1.)),rs=R*uP[1][1]*.5/-p.z,an=ign(gl_FragCoord.xy)*6.2831,o=0.;rs=min(rs,.22);if(rs<uPx.y*1.5){gl_FragColor=vec4(1.);return;}
for(int i=0;i<14;i++){float t=(float(i)+.6)/14.,q=float(i)*2.399963+an;vec2 s=vec2(cos(q)*uP[0][0]/uP[1][1],sin(q))*rs*t;vec3 v=vp(vUv+s)-p;float vv=dot(v,v),vn=dot(v,n)-.012-.0016*-p.z;float f=max(R*R-vv,0.)/(R*R);o+=f*f*max(vn/sqrt(vv+1e-4),0.);}
o=1.-o/14.*3.1;gl_FragColor=vec4(vec3(clamp(mix(o,1.,smoothstep(70.,110.,-p.z)),0.,1.)),1.);}`, { tD: D, uPI: PI, uP: u(null), uPx: px() });
  const mBl = mat(DEPTH + `uniform sampler2D tA;uniform vec2 uPx;uniform float uS;void main(){float z=vp(vUv).z,w=0.;vec4 c=vec4(0.);for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=vUv+(vec2(x,y)+.5)*uPx*uS;float k=1./(1e-3+abs(vp(q).z-z)/max(.3,-z*.02));k=min(k,1e3);c+=texture2D(tA,q)*k;w+=k;}gl_FragColor=c/w;}`, { tD: D, uPI: PI, tA: u(null), uPx: px(), uS: u(1) });
  // 10. 빛줄기 안개: 그림자 지도를 따라가며 빛이 닿는 공기만 밝힌다
  const mFg = mat(`#include <packing>\n` + DEPTH + NOISE + `uniform mat4 uCW,uSM;uniform sampler2D tS;uniform float uHas,uDen,uT,uH,uSteps;uniform vec3 uSun,uSunCol,uAir,uEye;
void main(){vec3 p=(uCW*vec4(vp(vUv),1.)).xyz,r=p-uEye;float L=length(r);r/=L;float M=min(L,75.),st=M/uSteps,j=ign(gl_FragCoord.xy),T=1.;vec3 S=vec3(0.);float c=dot(r,uSun),g=.62,ph=.07+.9*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.22;
for(float i=0.;i<32.;i++){if(i>=uSteps)break;vec3 q=uEye+r*(i+j)*st;float d=uDen*exp(-max(q.y,0.)/uH)*(.45+1.1*mkn(q*.16+vec3(uT*.12,0.,uT*.07)));if(d<1e-5)continue;float l=1.;if(uHas>.5){vec4 s=uSM*vec4(q,1.);s.xyz/=s.w;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.)l=step(s.z-.002,unpackRGBAToDepth(texture2D(tS,s.xy)));}
float e=exp(-d*st);S+=T*(1.-e)*(uSunCol*ph*l+uAir);T*=e;}gl_FragColor=vec4(S,T);}`, { tD: D, uPI: PI, uCW: u(null), uSM: u(null), tS: u(null), uHas: u(0), uDen: u(.02), uH: u(5), uSteps: u(20), uT: U.uT, uSun: U.uSun, uSunCol: U.uSunCol, uAir: u(new THREE.Color()), uEye: u(v3()) });
  // 11. 빛 번짐
  const mBr = mat('uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.)*uPx;vec3 c=min(texture2D(tA,vUv+o).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b)),k=1./(1.+l);s+=c*max(l-1.15,0.)/max(l,1e-3)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}', { tA: u(null), uPx: px() });
  const mDn = mat('uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 c=texture2D(tA,vUv).rgb*4.;for(int i=0;i<4;i++)c+=texture2D(tA,vUv+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb;gl_FragColor=vec4(c/8.,1.);}', { tA: u(null), uPx: px() });
  const mUp = mat('uniform sampler2D tA,tB;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.)*uPx;c+=texture2D(tA,vUv+o).rgb*2.+texture2D(tA,vUv+vec2(o.x*2.,0.)*float(i&1)*sign(o.y)).rgb*.0;}c+=(texture2D(tA,vUv+vec2(uPx.x*2.,0.)).rgb+texture2D(tA,vUv-vec2(uPx.x*2.,0.)).rgb+texture2D(tA,vUv+vec2(0.,uPx.y*2.)).rgb+texture2D(tA,vUv-vec2(0.,uPx.y*2.)).rgb);gl_FragColor=vec4(c/12.+texture2D(tB,vUv).rgb,1.);}', { tA: u(null), tB: u(null), uPx: px() });
  // 12. ACES 필름 톤
  const mOut = mat(`uniform sampler2D tA,tO,tF,tB;uniform float uAO,uFg,uBl;void main(){vec3 c=texture2D(tA,vUv).rgb;float o=mix(1.,texture2D(tO,vUv).r,uAO);c*=mix(vec3(o),vec3(1.),clamp(c*.16,0.,.6))*mix(vec3(.93,.96,1.),vec3(1.),o);if(uFg>0.){vec4 f=texture2D(tF,vUv);c=c*f.a+f.rgb;}c+=texture2D(tB,vUv).rgb*uBl;c=max(vec3(0.),mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.12));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`, { tA: u(null), tO: u(null), tF: u(null), tB: u(null), uAO: u(1), uFg: u(1), uBl: u(.5) }, { toneMapped: true });
  const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(qs, qc); };
  const X = { q: 2, mist: .35, air: mFg.uniforms.uAir.value, waters: [], hide: () => [], on: () => true, bloom: .5 };
  let W = 0, H = 0, n = 0; const sz = new THREE.Vector2();
  function fit() { gl.getDrawingBufferSize(sz); const s = X.q > 1 ? 4 : 2; if (main && W === sz.x && H === sz.y && ms === s) return; W = sz.x; H = sz.y; if (ms !== s || !main) { main?.depthTexture.dispose(); main?.dispose(); main = new THREE.WebGLRenderTarget(W, H, { ...HF, depthBuffer: true, samples: s }); main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); ms = s; } else main.setSize(W, H); const h = [Math.max(2, W >> 1), Math.max(2, H >> 1)]; for (const r of [aoA, aoB, fgA, fgB]) r.setSize(...h); let a = W, b = H; B.forEach((r, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); r.setSize(a, b); if (i < 5) C[i].setSize(a, b); }); const k = X.q > 1 ? 2 : 3; mir.setSize(Math.max(2, W / k | 0), Math.max(2, H / k | 0)); }
  // 7. 물에 비친 풍경: 물 높이를 거울 삼아 뒤집은 카메라로 한 번 더 그린다
  const rc = new THREE.PerspectiveCamera(), pl = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), eye = v3(), dir = v3(), tg = v3(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function mirror() {
    U.uRefY.value = -1e6; if (!X.waters.length) return false; cam.updateMatrixWorld(); eye.setFromMatrixPosition(cam.matrixWorld); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let w = null, bd = 1e9;
    for (const q of X.waters) { if (!fr.intersectsBox(q.box) || eye.y <= q.y + .03) continue; const d = q.box.distanceToPoint(eye) / Math.sqrt(q.area); if (d < bd && q.box.distanceToPoint(eye) < 90) { bd = d; w = q; } } if (!w) return false;
    const y = w.y; cam.getWorldDirection(dir); rc.position.set(eye.x, 2 * y - eye.y, eye.z); tg.copy(eye).add(dir); tg.y = 2 * y - tg.y; rc.up.set(0, 1, 0); { const uw = v3(0, 1, 0).transformDirection(cam.matrixWorld); rc.up.set(-uw.x, uw.y, -uw.z).multiplyScalar(1); rc.up.set(uw.x, -uw.y, uw.z).negate(); } rc.lookAt(tg); rc.near = cam.near; rc.far = cam.far; rc.updateMatrixWorld(); rc.projectionMatrix.copy(cam.projectionMatrix);
    U.uRefM.value.multiplyMatrices(bias, rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    pl.setComponents(0, 1, 0, -y + .0).applyMatrix4(rc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const m = rc.projectionMatrix.elements; qv.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(qv)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1; m[14] = cp.w;
    const hid = [...X.hide(), ...X.waters.map(q => q.mesh)].map(o => [o, o.visible]); hid.forEach(h => h[0].visible = false); U.uRef.value = null; gl.setRenderTarget(mir); gl.render(scene, rc); hid.forEach(h => h[0].visible = h[1]); U.uRef.value = mir.texture; U.uRefY.value = y; return true;
  }
  X.render = () => {
    n++; fit(); gl.info.autoReset = false; gl.info.reset(); const au = gl.shadowMap.autoUpdate; U.uRef.value ||= mir.texture; if (mirror()) gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(main); gl.render(scene, cam); gl.shadowMap.autoUpdate = au; const calls = gl.info.render.calls, tris = gl.info.render.triangles; D.value = main.depthTexture; PI.value.copy(cam.projectionMatrixInverse);
    mAO.uniforms.uP.value = cam.projectionMatrix; mAO.uniforms.uPx.value.set(2 / W, 2 / H); mBl.uniforms.uPx.value.set(2 / W, 2 / H); pass(mAO, aoA); mBl.uniforms.tA.value = aoA.texture; mBl.uniforms.uS.value = 1; pass(mBl, aoB);
    const fg = X.mist > 0; if (fg) { const f = mFg.uniforms; f.uCW.value = cam.matrixWorld; f.uEye.value.setFromMatrixPosition(cam.matrixWorld); f.uHas.value = sun.castShadow && sun.shadow.map ? 1 : 0; f.tS.value = sun.shadow.map?.texture || null; f.uSM.value = sun.shadow.matrix; f.uDen.value = X.mist * .02; f.uSteps.value = X.q > 1 ? 24 : 12; pass(mFg, fgA); mBl.uniforms.tA.value = fgA.texture; mBl.uniforms.uS.value = 1.5; pass(mBl, fgB); }
    let a = main.texture, w = W, h = H; B.forEach((r, i) => { const m = i ? mDn : mBr; m.uniforms.tA.value = a; m.uniforms.uPx.value.set((i ? 1 : 1) / w, (i ? 1 : 1) / h); pass(m, r); a = r.texture; w = r.width; h = r.height; }); for (let i = 4; i >= 0; i--) { mUp.uniforms.tA.value = i === 4 ? B[5].texture : C[i + 1].texture; mUp.uniforms.tB.value = B[i].texture; const s = i === 4 ? B[5] : C[i + 1]; mUp.uniforms.uPx.value.set(.75 / s.width, .75 / s.height); pass(mUp, C[i]); }
    const o = mOut.uniforms; o.tA.value = main.texture; o.tO.value = aoB.texture; o.tF.value = fgB.texture; o.tB.value = C[0].texture; o.uFg.value = fg ? 1 : 0; o.uBl.value = X.bloom * .3; pass(mOut, null); gl.info.render.calls = calls; gl.info.render.triangles = tris;
  };
  X.off = () => { U.uRefY.value = -1e6; };
  return X;
}

// 유리창 안쪽의 방: 창마다 다른 벽·바닥·커튼·가구가 보는 각도에 따라 안쪽에 있는 것처럼 보인다
// 꼭짓점 색에 창 너비, 높이, 종류(0 집, 1 가게·현관, 2 사무실, 3 교실)를 담아 둔다
export function roomy(m) { const f0 = m.onBeforeCompile; m.customProgramCacheKey = () => 'mk-roomy'; m.onBeforeCompile = (s, r) => { f0(s, r); s.uniforms.uNight = U.uNight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRu;varying vec3 vRc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRu=uv;vRc=color;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uNight;varying vec2 vRu;varying vec3 vRc;float rh(float n){return fract(sin(n*91.7)*4375.5);}
vec3 roomCol(vec2 p0,vec2 sz,float kd,float id,vec3 d,out float lit){
float sill=kd<.5?.95:kd<1.5?.2:kd<2.5?.8:.95;float top=max(2.75,sz.y+sill+.25);float pad=kd<.5?.7:kd<1.5?.3:2.2;float dp=kd<.5?3.4:kd<1.5?4.2:kd<2.5?6.5:6.;vec3 lo=vec3(-pad,-sill,0.),hi=vec3(sz.x+pad,top-sill,dp);vec3 o=vec3(p0,0.);vec3 iv=1./(d+vec3(1e-4));vec3 tt=max((lo-o)*iv,(hi-o)*iv);float t=min(tt.x,min(tt.y,tt.z));vec3 h=o+d*t;vec3 q=(h-lo)/(hi-lo);
vec3 wl=mix(vec3(.62,.56,.47),vec3(.5,.55,.56),rh(id));if(kd>.5&&kd<1.5)wl=mix(vec3(.5,.36,.24),vec3(.62,.58,.5),rh(id+3.));if(kd>1.5)wl=vec3(.66,.66,.63);vec3 c;
if(tt.y<=t+1e-4){if(d.y<0.){float pl=step(.04,fract(h.x*3.))*.2+.8;c=mix(vec3(.3,.19,.11),vec3(.36,.34,.32),step(1.5,kd))*pl;}else{c=vec3(.74);vec2 g=abs(fract(vec2(h.x/2.2,h.z/1.8))-.5);if(g.x<.28&&g.y<.1)c=vec3(1.6);}}
else{c=wl;c*=h.y-lo.y<.12?.55:1.;if(tt.z<=t+1e-4){vec2 u=vec2(h.x-lo.x,h.y-lo.y);if(kd<.5){vec2 a=abs(u-vec2((hi.x-lo.x)*(.3+.4*rh(id+7.)),1.6));if(a.x<.42&&a.y<.3)c=a.x<.38&&a.y<.26?mix(vec3(.3,.42,.5),vec3(.6,.4,.25),rh(id+floor(u.x*9.))):vec3(.12);if(u.y<.85&&abs(u.x-(hi.x-lo.x)*.5)<.95)c=mix(vec3(.25,.3,.38),vec3(.45,.25,.2),rh(id+9.))*(u.y>.45?1.:.75);}
else if(kd<1.5){float sh=fract(u.y/.45);c=sh<.08?vec3(.2,.13,.08):mix(vec3(.55,.3,.2),vec3(.3,.45,.4),rh(floor(u.x*7.)+floor(u.y/.45)*13.+id))*(.5+.5*step(.12,fract(u.x*7.)));if(u.y>2.3)c=wl;}
else if(kd<2.5){if(u.y<1.4)c=fract(u.x/1.5)<.05?vec3(.2):vec3(.42,.45,.48);}
else{if(abs(u.x-(hi.x-lo.x)*.5)<2.&&u.y>1.&&u.y<2.2)c=vec3(.08,.2,.14);}}}
float ao=.55+.45*smoothstep(0.,.35,min(min(q.x,1.-q.x)*(hi.x-lo.x),min(q.y,1.-q.y)*(hi.y-lo.y)));c*=ao;
// 앞쪽 가구
float zf=kd<.5?1.5:kd<1.5?1.1:1.7;for(int i=0;i<3;i++){float z=zf*(1.+float(i)*.75);float tz=z/max(d.z,.001);if(tz<t){vec3 g=o+d*tz;float x=g.x-lo.x,y=g.y-lo.y;float hh=kd<.5?.72:kd<1.5?.95:.75;float cell=kd<.5?2.6:1.35;float fx=abs(fract(x/cell+rh(id+float(i)))-.5)*cell;float w=kd<.5?.6:.45;if(fx<w&&y<hh&&(y>hh-.06||fx>w-.05||kd<1.5&&y>.12)){c=(kd<.5?vec3(.3,.2,.13):kd<1.5?vec3(.42,.27,.16):vec3(.55,.42,.27))*(y>hh-.06?1.2:.7);t=tz;}else if(kd>.5&&kd<1.5&&y>hh&&y<hh+.16+.12*rh(floor(x*6.)+id)&&fx<w-.05){c=mix(vec3(.7,.2,.15),vec3(.8,.7,.3),rh(floor(x*6.)*3.+id+float(i)));t=tz;}}}
lit=step(kd<.5?.42:kd<1.5?.1:.55,rh(id+21.));float day=.42*exp(-t*.13)+.05;vec3 lamp=vec3(1.5,1.12,.68);if(kd>1.5)lamp=vec3(1.2,1.22,1.15);c*=mix(vec3(day),lit>.5?lamp*.9:vec3(.018,.022,.035),uNight);
// 커튼과 블라인드
float cz=.1;vec3 g=o+d*(cz/max(d.z,.001));float cr=rh(id+31.);if(kd<.5){float open=.1+.24*rh(id+33.);float e=min(g.x,sz.x-g.x)/sz.x;if(cr>.22&&e<open){float fo=.62+.38*sin(g.x*62.+sin(g.y*3.)*.8);vec3 cc=mix(vec3(.82,.78,.7),mix(vec3(.45,.52,.58),vec3(.6,.42,.36),rh(id+35.)),step(.6,rh(id+36.)));c=cc*fo*mix(.42,lit>.5?.6:.02,uNight);}else if(cr>.8){vec3 cc=vec3(.85)*(.8+.2*sin(g.x*40.));c=mix(c,cc*mix(.4,lit>.5?.75:.02,uNight),.6);}}
else if(kd>1.5){float dn=sz.y*(cr>.55?.25+.6*rh(id+37.):0.);if(sz.y-g.y<dn){float sl=smoothstep(.1,.3,fract(g.y*22.))*.5+.5;c=vec3(.74,.73,.69)*sl*mix(.4,lit>.5?.55:.02,uNight);}}
return c;}`)
  .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vec3(.13,.15,.16);')
  .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{vec3 Nw=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix));vec3 Tw=normalize(cross(vec3(0.,1.,0.),Nw));vec3 dw=normalize(vWp-cameraPosition);vec3 dl=vec3(dot(dw,Tw),dw.y,-dot(dw,Nw));if(dl.z>.005){vec2 sz=vRc.xy*8.;float kd=floor(vRc.z+.001);float id=floor(fract(vRc.z)*500.)*.37;float li;totalEmissiveRadiance+=roomCol(vRu,sz,kd,id,dl,li)*(1.-.6*pow(1.-dl.z,4.));}}`); }; return m; }
