import * as T from './vendor/three.module.js';
import { PROPS } from './props.js';

const $ = id => document.getElementById(id), A = 'assets/';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
// 필름 화면(1440x1080)과 방을 잇는 값: 촬영기는 (0, EYE, 0)에서 -z를 본다
const F = 1740, EYE = 1.26, TALL = 1.5, px = (u, v, d) => new T.Vector3((u - 720) * d / F, EYE - (v - 540) * d / F, -d);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const L = -3, CR = 1.752, TOP = 2.867, FRONT = -2.75, HX = 3.6, Z0 = -10, Z1 = 12, H = 3.5, RI = 5.2; // 방과 촬영소의 크기

const R = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.6 : 2)); R.setClearColor(0xd9d9d9);
const S = new T.Scene(), cam = new T.PerspectiveCamera(34.5, 1, .04, 60);
S.add(new T.HemisphereLight(0xffffff, 0x4a4a4a, 1.5)); { const l = new T.DirectionalLight(0xffffff, 1.5); l.position.set(-2, 3, 4); S.add(l); }

/* ---------- 불러오기 ---------- */
const sm = touch || R.capabilities.maxTextureSize < 4096 ? '-s' : '';
const names = { lab: `b-lab${sm}.webp`, studio: `b-studio${sm}.webp`, props: 'b-props.webp', cart: 'b-cart.webp', glass: 'b-glass.webp', cam1: 'b-cam1.webp', cam2: 'b-cam2.webp', floor: 'floor.jpg', planks: 'planks.jpg', panes: 'panes.jpg', door: 'door.jpg', head: 'head.webp', smoke: 'smoke.webp', bellows: 'bellows.jpg', sketch: 'sketch.jpg', set: 'set.jpg' }, X = {};
let got = 0, J, bin; const nAll = Object.keys(names).length + 1, tickLoad = () => { $('enter').textContent = `필름을 불러오는 중 ${++got}/${nAll}`; };
await Promise.all([...Object.entries(names).map(([k, n]) => new T.TextureLoader().loadAsync(A + n).then(t => {
  t.generateMipmaps = !/head|smoke/.test(k); if (!t.generateMipmaps) t.minFilter = T.LinearFilter; t.anisotropy = 8; if (/planks|panes/.test(k)) t.wrapS = t.wrapT = T.RepeatWrapping; X[k] = t; tickLoad(); })),
  fetch(A + 'room.json').then(r => r.json()).then(j => { J = j.g; bin = Uint8Array.from(atob(j.b), c => c.charCodeAt(0)).buffer; tickLoad(); })]).catch(() => { $('enter').textContent = '불러오지 못했습니다. 새로고침해 주세요.'; throw new Error('assets'); });
for (const k of ['bellows']) X[k].colorSpace = T.SRGBColorSpace;

/* ---------- 빛을 미리 구워 입힌 방 ---------- */
const flatU = { value: 0 }, air0 = 'c=mix(c,.83,1.-exp(-max(length(w-cameraPosition)-2.,0.)*.016));';
const VERT = `varying vec2 u;varying vec3 w;uniform float flat_;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);
  #ifdef LAB
  if(p.z>-6.4&&p.z<-5.2&&p.x<1.6){float d=6.-(p.z+6.)*.05;vec3 e=vec3(0.,${EYE},0.);p.xyz=mix(p.xyz,e+(p.xyz-e)*d/(-p.z),flat_);}
  #endif
  w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
// 가까이 갔을 때 흐릿하지 않도록 붓자국 같은 잔결을 얹는다
const GRAIN = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float gr(vec3 w){vec3 a=abs(normalize(cross(dFdx(w),dFdy(w))));vec2 q=a.x>.6?w.zy:a.y>.6?w.xz:w.xy;float d=length(w-cameraPosition);return 1.+((n2(q*vec2(190.,240.))-.5)*.11+(n2(q*vec2(60.,75.))-.5)*.08)*smoothstep(4.5,1.,d);}';
const baked = (t, o = {}) => new T.ShaderMaterial({ side: T.DoubleSide, defines: o.lab ? { LAB: 1 } : {}, uniforms: { m: { value: t }, show: { value: 1 }, flat_: flatU }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D m;uniform float show;varying vec2 u;varying vec3 w;${GRAIN}void main(){if(show<.99&&h(gl_FragCoord.xy)>=show)discard;float c=texture2D(m,vec2(u.x,u.y)).g*gr(w);${air0}gl_FragColor=vec4(vec3(c),1.);}` });
const glassM = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, defines: { LAB: 1 }, uniforms: { m: { value: X.glass }, flat_: flatU }, vertexShader: VERT, // 유리그릇: 가장자리와 칠한 반사광만 진하다
  fragmentShader: `uniform sampler2D m;uniform float flat_;varying vec2 u;varying vec3 w;void main(){float c=texture2D(m,u).g;vec3 n=normalize(cross(dFdx(w),dFdy(w)));float f=1.-abs(dot(n,normalize(cameraPosition-w)));float a=clamp(.12+smoothstep(.36,.75,c)*.75+pow(f,2.6)*.75,0.,.95);c=mix(c,.86,pow(f,3.)*.45);gl_FragColor=vec4(vec3(c),mix(a,1.,flat_));}` });
const vcol = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { flat_: flatU }, vertexShader: VERT, fragmentShader: `varying vec2 u;varying vec3 w;void main(){float c=u.x;${air0}gl_FragColor=vec4(vec3(c),1.);}` });
const floorM = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { m: { value: X.floor }, p: { value: X.planks }, flat_: flatU }, vertexShader: VERT, fragmentShader: `uniform sampler2D m,p;varying vec2 u;varying vec3 w;void main(){float a=texture2D(p,vec2(w.x,-w.z)/1.92).g;float c=a*texture2D(m,u).g*2.5;c=c<.72?c:.72+.27*(1.-exp(-(c-.72)/.27));${air0}gl_FragColor=vec4(vec3(c),1.);}` });
const room = {}; for (const [k, j] of Object.entries(J)) {
  const g = new T.BufferGeometry(), p = new Float32Array(j.v * 3), q = new Uint16Array(bin, j.o, j.v * 4); for (let i = 0; i < j.v; i++) for (let a = 0; a < 3; a++) p[i * 3 + a] = j.lo[a] + q[i * 4 + a] / 65535 * j.s[a];
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin, j.o + j.v * 8, j.v * 2), 2, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin.slice(j.o + j.v * 12, j.o + j.v * 12 + j.i * 4)), 1));
  room[k] = new T.Mesh(g, k === 'glass' ? glassM : k === 'floor' ? floorM : k === 'frame' || k === 'velum' ? vcol : baked(X[k], { lab: k === 'lab' })); if (k === 'glass') room[k].renderOrder = 2; if (k === 'lab' || k === 'glass') room[k].frustumCulled = false; if (k !== 'cart') S.add(room[k]);
}
const add = (g, m, x = 0, y = 0, z = 0, p = S) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const box = (w, h, d, m, x, y, z, p) => add(new T.BoxGeometry(w, h, d), m, x, y, z, p);
const grey = (l, o) => new T.MeshLambertMaterial({ color: new T.Color(`rgb(${l},${l},${l})`), ...o });
{ // 젖빛 유리: 바깥 나무는 그림자로만 비친다
  const m = (sx, sy, oy, k, lift) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { m: { value: X.panes } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D m;varying vec2 u;void main(){float c=texture2D(m,vec2(u.x*${sx.toFixed(2)}+${k.toFixed(2)},u.y*${sy.toFixed(2)}+${oy.toFixed(2)})).g;gl_FragColor=vec4(vec3(mix(c,.93,${lift.toFixed(2)})),1.);}` });
  const D = Z1 - Z0, rl = Math.hypot(HX, RI - H), a = Math.atan2(RI - H, HX);
  for (const s of [-1, 1]) { add(new T.PlaneGeometry(D, H), m(2, .9, .06, s * .23, .08), s * (HX + .012), H / 2, (Z0 + Z1) / 2).rotation.y = Math.PI / 2; const r = add(new T.PlaneGeometry(rl, D), m(.5, 2, .1, .4, .72), s * HX / 2, (H + RI) / 2 + .02, (Z0 + Z1) / 2); r.rotation.set(-Math.PI / 2, s * a, 0); }
  for (const z of [Z0 - .012, Z1 + .012]) { const s = new T.Shape([[-HX, 0], [HX, 0], [HX, H], [0, RI], [-HX, H]].map(p => new T.Vector2(...p))), g = new T.ShapeGeometry(s), v = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) v.setXY(i, p.getX(i) / 7.2 + .5, p.getY(i) / RI); add(g, m(.65, .95, .04, z > 0 ? .1 : .55, .08), 0, 0, z); }
}
const dw = .735, leaves = [0, 1].map(i => { // 문짝 두 장
  const y = 2.25, g = new T.BoxGeometry(dw, y, .035), uv = g.attributes.uv, d = new T.MeshBasicMaterial({ map: X.door, color: 0xb0b0b0 }), e = new T.MeshBasicMaterial({ color: 0x2c2c2c }); for (let k = 16; k < 24; k++) uv.setX(k, k < 20 ? (uv.getX(k) + i) / 2 : (1 - uv.getX(k) + i) / 2);
  const h = new T.Group(); h.position.set(i ? .755 : -.728, y / 2, -6.13); const m = new T.Mesh(g, [e, e, e, e, d, d]); m.position.x = i ? -dw / 2 : dw / 2; h.add(m); S.add(h); return h; });
let doorOpen = 1, doorGoal = 1;

/* ---------- 움직이는 소품 ---------- */
const real = new T.Group(); S.add(real);
const sy = .945, sz = -4.3;
const handle = new T.Group(); handle.position.set(.44, .835, sz + .185); box(.13, .018, .022, grey(215), 0, 0, 0, handle); real.add(handle);
// 풀무: 두 널판과 주름을 한 번에 접고 편다
const bel = new T.Group(); bel.position.set(.76, .70, -4.0); bel.rotation.set(.32, .1, 0); real.add(bel); 
const BL = .62, BW = .46, NN = 48, LAY = 11, outline = [...Array(NN)].map((_, i) => { const t = i / NN * Math.PI * 2, x = (1 - Math.cos(t)) / 2, y = Math.sin(t) * .5 * Math.pow(x, .62) * 1.18; return [x * BL, clamp(y, -.5, .5) * BW]; });
const pleat = new T.BufferGeometry(); {
  const id = []; for (let l = 0; l < LAY - 1; l++) for (let i = 0; i < NN; i++) { const a = l * NN + i, b = l * NN + (i + 1) % NN; id.push(a, a + NN, b, b, a + NN, b + NN); }
  pleat.setAttribute('position', new T.BufferAttribute(new Float32Array(NN * LAY * 3), 3)); pleat.setIndex(id);
}
add(pleat, grey(120, { side: T.DoubleSide, flatShading: true }), 0, 0, 0, bel);
const board = (i) => { const s = new T.Shape(outline.map(p => new T.Vector2(...p))), g = new T.ExtrudeGeometry(s, { depth: .018, bevelEnabled: false }), p = g.attributes.position, uv = g.attributes.uv;
  for (let k = 0; k < p.count; k++) uv.setXY(k, (.5 + p.getY(k) / BW * .94) / 2 + i / 2, clamp(p.getX(k) / BL, .02, .98)); g.rotateX(-Math.PI / 2);
  return add(g, [new T.MeshLambertMaterial({ map: X.bellows }), grey(165)], 0, 0, 0, bel); };
const bTop = board(0), bBot = board(1);
for (const b of [bTop, bBot]) { const h = add(new T.CylinderGeometry(.018, .022, .16, 10), grey(180), BL + .07, .01, 0, b); h.rotation.z = Math.PI / 2; }
const noz = add(new T.CylinderGeometry(.03, .013, .1, 12), grey(210), -.03, .01, 0, bel); noz.rotation.z = -Math.PI / 2;

let squeeze = .5, squeezeGoal = .5;
function shapeBellows() {
  const an = mix(.06, .62, squeeze), p = pleat.attributes.position; bTop.rotation.z = an; bBot.rotation.z = -.03; bBot.position.y = -.02;
  for (let l = 0; l < LAY; l++) { const a = mix(-.03, an, l / (LAY - 1)), k = l % 2 ? .93 : 1, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < NN; i++) { const [x, z] = outline[i]; p.setXYZ(l * NN + i, x * k * c, x * k * s, -z * k); } }
  p.needsUpdate = true; pleat.computeVertexNormals(); pleat.computeBoundingSphere();
}
shapeBellows();



/* ---------- 필름 속 머리: 찍힌 그림을 둥근 면에 비춘다 ---------- */
const NF = 84, size = [130, 130, 132, 123, 133, 141, 136, 141, 149, 144, 139, 139, 148, 149, 155, 159, 147, 148, 150, 155, 158, 153, 154, 163, 164, 162, 166, 179, 172, 172, 175, 176, 176, 177, 181, 182, 183, 183, 181, 182, 187, 198, 205, 204, 203, 205, 217, 217, 223, 221, 226, 232, 238, 261, 269, 272, 277, 273, 263, 300, 298, 290, 294, 304, 305, 323, 321, 322, 322, 328, 335, 335, 335, 320, 321, 325, 325, 325, 345, 348, 348, 348, 348, 348];
{ let m = 0; for (let i = 0; i < NF; i++) size[i] = m = Math.max(m, size[i]); }

const headU = { m: { value: X.head }, f: { value: 0 }, show: { value: 1 }, s: { value: .3 } }, HW = 434 * 4.3 / F, HH = 484 * 4.3 / F;
const head = add(new T.PlaneGeometry(HW, HH, 36, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: headU,
  vertexShader: `uniform float s;varying vec2 u;void main(){u=uv;vec3 p=position;float r=s*${HH.toFixed(4)}*.5;vec2 q=vec2(p.x,p.y+${(HH / 2).toFixed(4)}-r)/(r*1.06);p.z+=r*.62*(sqrt(max(0.,1.-dot(q,q)))-.35);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader: 'uniform sampler2D m;uniform float f,show;varying vec2 u;void main(){float i=floor(f+.5);vec2 c=vec2(mod(i,10.),floor(i/10.));vec2 v=clamp(u,.004,.996);vec4 t=texture2D(m,vec2((c.x+v.x)/10.,1.-(c.y+1.-v.y)/9.));gl_FragColor=vec4(t.rgb,t.a*show);}' }),
  px(725, 0, 4.3).x, sy + .012 + 242 * 4.3 / F, sz, real);
head.renderOrder = 3;
let air = 0, frame = 0, dead = 0; const frameOf = a => clamp(a, 0, 1) * (NF - 1); // 바람 0..1, 1을 넘으면 터진다
const smokeU = { m: { value: X.smoke }, f: { value: 0 } };
const smoke = add(new T.PlaneGeometry(1440 * 3.8 / F, 1080 * 3.8 / F), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: smokeU,
  vertexShader: head.material.vertexShader, fragmentShader: 'uniform sampler2D m;uniform float f;varying vec2 u;vec4 g(float i){vec2 c=vec2(mod(i,4.),floor(i/4.));vec2 v=clamp(u,.004,.996);return texture2D(m,vec2((c.x+v.x)/4.,1.-(c.y+1.-v.y)/4.));}void main(){float i=floor(f);vec4 t=mix(g(i),g(min(i+1.,15.)),fract(f));float e=smoothstep(0.,.08,u.x)*smoothstep(1.,.92,u.x)*smoothstep(1.,.9,u.y);gl_FragColor=vec4(t.rgb,t.a*e*(1.-smoothstep(10.,15.,f)));}' }), 0, EYE, -3.8);
smoke.visible = false; smoke.renderOrder = 6; let smokeT = -1;



/* ---------- 필름 틀기: 사람만 떼어 낸 영상을 볼록하게 세운다 ---------- */
const vid = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: A + 'film.mp4' }); vid.setAttribute('playsinline', '');
const vt = new T.VideoTexture(vid), filmU = { m: { value: vt }, a: { value: 0 } };
const film = add(new T.PlaneGeometry(1, 1, 150, 112), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: filmU,
  vertexShader: `uniform sampler2D m;varying vec2 u;void main(){u=uv;float h=texture2D(m,vec2(clamp(u.x,.004,.99)/3.,clamp(u.y,.006,.99)/7.)).r;h*=1.-smoothstep(.24,.28,u.x)*(1.-smoothstep(.66,.7,u.x))*(1.-smoothstep(.34,.37,u.y));float d=4.1-h*.32;vec3 p=vec3((u.x-.5)*${(1440 / F).toFixed(5)}*d,${EYE}+(u.y-.5)*${(1080 / F).toFixed(5)}*d,-d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader: 'uniform sampler2D m;uniform float a;varying vec2 u;void main(){vec2 c=vec2(u.x,clamp(u.y,.003,.997)*3./7.);float k=smoothstep(.14,.8,texture2D(m,c+vec2(0.,1./7.)).r)*step(.012,u.x)*a;gl_FragColor=vec4(texture2D(m,c+vec2(0.,4./7.)).rgb,k);}' }));
film.visible = false; film.frustumCulled = false; film.renderOrder = 5; let filming = false, ghost = 0;
function setFilm(on) {
  if (on === filming) return; filming = on; $('filmBtn').textContent = on ? '필름 멈추기' : '필름 틀기'; $('filmBtn').classList.toggle('on', on);
  if (on) { if (vid.currentTime > .1) vid.load(); vid.play().then(() => { if (filming) doorOpen = doorGoal = 0; }).catch(() => { setFilm(false); say('이 기기에서 필름을 틀지 못했습니다.'); }); }
  else { vid.pause(); doorGoal = 1; }
}
vid.addEventListener('ended', () => { setFilm(false); say('영화가 끝났습니다. 이제 방 안을 둘러보세요.'); });

/* ---------- 촬영소의 움직이는 것 ---------- */
const slope = z => mix(.62, .06, (z - 4.6) / 5.6), cart = new T.Group(), CZ = 6.9; cart.add(room.cart); room.cart.position.set(0, -slope(CZ), -CZ); S.add(cart);
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
const shade = (w, d, x, y, z, p = S) => { const m = add(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), x, y, z, p); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; };
const cartShade = shade(1.7, 1.9, 0, .012, 7), sh1 = shade(1.5, 1.5, 0, .011, .1), sh2 = shade(1.5, 1.5, 0, .011, 3);

{ // 그림틀의 스케치
  const c = document.createElement('canvas'), i = X.sketch.image; c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let k = 0; k < a.length; k += 4) a[k] = a[k + 1] = a[k + 2] = (a[k] * .3 + a[k + 1] * .59 + a[k + 2] * .11) * .84; g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.anisotropy = 8; const m = new T.ShaderMaterial({ uniforms: { m: { value: t } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(m,u).rgb*(.9+.1*u.x),1.);}' });
  const e = new T.Group(); e.position.set(2.75, 0, .8); e.rotation.y = -Math.PI / 2 + .35; S.add(e); add(new T.PlaneGeometry(1.32, .903), m, 0, 1.36, .02, e).rotation.x = -.09;
}
const dust = (() => { // 햇빛 속 먼지
  const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * 6; p[i * 3 + 1] = Math.random() * 2.8; p[i * 3 + 2] = -5.5 + Math.random() * 14; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'uniform float t;varying float a;void main(){vec3 p=position;float k=p.x*7.+p.z*3.;p+=vec3(sin(t*.11+k)*.25,sin(t*.07+k*1.7)*.2,cos(t*.09+k)*.25);vec4 v=modelViewMatrix*vec4(p,1.);a=smoothstep(.4,1.2,-v.z)*smoothstep(7.,3.,-v.z)*(.35+.65*abs(sin(t*.3+k)));gl_PointSize=min(5.,9./-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,a*.3*smoothstep(.5,.1,r));}' })); o.frustumCulled = false; o.renderOrder = 7; S.add(o); return o; })();

/* ---------- 누를 수 있는 자리 (보이지 않는 상자) ---------- */
const hits = [], hot = (id, x0, x1, y0, y1, z0, z1) => { const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.updateMatrixWorld(); m.userData.id = id; hits.push(m); return m; };
hot('table', -.48, .48, 0, .96, -4.62, -3.96); hot('tap', .36, .62, .72, .9, -4.2, -3.95); hot('bellows', .66, 1.4, 0, .98, -4.35, -3.75); hot('box', 1.22, 1.62, .5, .86, -4.8, -4.4); hot('cabinet', -2.05, -1.12, 1.5, 2.72, -6, -5.6); hot('star', -2.45, -1.93, 1.02, 1.48, -6, -5.93); hot('retort', -2.25, -.78, .76, 1.44, -6, -5.45); hot('door', -.75, .77, 0, 2.25, -6.4, -6.1);
hot('camera', -.28, .28, .5, 1.7, -.2, .35); hot('cart', -.28, .28, .9, 1.7, 2.8, 3.3); hot('sketch', 2.35, 2.95, .8, 1.9, .1, 1.5); const cartHot = hot('cart', -.4, .4, 0, 1.6, -.5, .5); hot('studio', -HX, -HX + .02, .9, 3.4, -2, 12); hot('studio', HX - .02, HX, .9, 3.4, -2, 12); hot('cart', -.45, .45, 0, .5, 4.6, 10.2);
const walls = [hot('', L - .05, L, 0, TOP, -6, FRONT), hot('', CR, CR + .05, 0, TOP, -6, FRONT), hot('', L, -.76, 0, TOP, -6.1, -6), hot('', .78, CR, 0, TOP, -6.1, -6)];
hits.push(head);

/* ---------- 소리 ---------- */
let ac, loud = true;
function puff(len, freq, vol, down) {
  if (!loud) return; try { ac ||= new AudioContext(); ac.resume?.(); const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6) * Math.min(1, i / 600);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(freq, ac.currentTime); f.frequency.exponentialRampToValueAtTime(down, ac.currentTime + len); g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(); } catch { }
}


function thud(v) { if (!loud || calm || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(92 + Math.random() * 18, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .13); o.connect(g).connect(ac.destination); o.start(); o.stop(t + .14); puff(.05, 1500, v * .35, 500); }

/* ---------- 만지기 ---------- */
let leaking = false;
function pump() {
  if (filming) setFilm(false); if (dead > 0) return; leaking = false; squeezeGoal = 0; setTimeout(() => squeezeGoal = 1, 170); puff(.32, 900, .5, 300);
  air += air > .85 ? .08 : .11; if (air > 1.12) pop(); else if (air > 1) say('더 넣으면 터집니다.');
}
function leak() { if (filming) setFilm(false); if (air > 0) { leaking = true; puff(.9, 2400, .22, 700); } }
function pop() { if (filming) setFilm(false); if (dead > 0) return; dead = 4.2; air = 1; leaking = false; smokeT = 0; smoke.visible = true; puff(1.1, 260, 1.6, 50); say('펑. 이 연기도 필름에 찍힌 것입니다.'); }

/* ---------- 걷기 ---------- */
const me = { x: 0, z: 0, y: EYE, yaw: 0, pitch: 0, vx: 0, vz: 0 }, keys = {}, joy = { x: 0, y: 0 }; let going = null, started = false, fovGoal = 34.5, tall = EYE, stepD = 0, bob = 0;
const blocks = [[-.52, -4.64, .52, -3.95], [.62, -4.32, 1.36, -3.8], [1.2, -4.85, 1.75, -4.4], [-1.2, -5.68, -.76, -5.25], [L - .1, -6.1, -.72, -5.42], [.72, -6.1, CR, -5.8], [.84, -6, CR, -5.62], [L - .1, -6.1, L, FRONT + .06], [CR, -6.1, CR + .1, FRONT + .06], [-1.12, -8.06, -.74, -5.9], [.76, -8.06, 1.13, -5.9], [-1.1, -8.06, 1.13, -7.9], [-3.6, -2.95, -2.95, -2.6], [2.85, -2.95, 3.6, -2.6],
  [-.22, -.12, .22, .32], [-.22, 2.78, .22, 3.22], [-.5, 4.5, .5, 10.3], [-1.9, 10.95, 1.9, 11.2], [2.35, .1, 3.6, 1.6], [-3.6, .2, -2.95, 2.2], [2.7, 3.2, 3.6, 4.9], [-3.6, 2.85, -2.75, 3.75], [-3.6, 4.8, -2.7, 6.5], [2.9, .95, 3.6, 1.5], [2.9, -5.6, 3.6, -3.7], [2.35, -3.5, 3, -3], [2.9, -9.6, 3.6, -7.6], [-3.6, -9.4, -2.6, -8.5], [-3, -.2, -2.5, .3]];
const RAD = .2, free = (x, z) => Math.abs(x) < HX - .25 && z > Z0 + .3 && z < Z1 - .3 && !(doorOpen < .5 && Math.abs(x) < .8 && Math.abs(z + 6.1) < RAD) && !blocks.some(b => x > b[0] - RAD && x < b[2] + RAD && z > b[1] - RAD && z < b[3] + RAD);
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
const hitsLine = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .06); for (let i = 1; i < n; i++) if (!free(mix(p[0], q[0], i / n), mix(p[1], q[1], i / n))) return true; };
function route(a, b) { // 막히면 돌아가는 길을 찾는다 (30 cm 칸)
  if (!hitsLine(a, b)) return [b]; const c = .3, k = (x, z) => x * 1000 + z, nx = v => Math.round(v / c), D = new Map(), P = new Map(), s = [nx(a[0]), nx(a[1])], q = [[0, ...s]]; D.set(k(...s), 0); let end;
  while (q.length) { let m = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i; const [d, x, z] = q.splice(m, 1)[0]; if (d > D.get(k(x, z))) continue; if (Math.hypot(x * c - b[0], z * c - b[1]) < c * 1.6 && !hitsLine([x * c, z * c], b)) { end = [x, z]; break; }
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + i, Z = z + j; if (!free(X * c, Z * c) || hitsLine([x * c, z * c], [X * c, Z * c])) continue; const e = d + Math.hypot(i, j); if (e < (D.get(k(X, Z)) ?? 1e9)) { D.set(k(X, Z), e); P.set(k(X, Z), [x, z]); q.push([e, X, Z]); } } }
  if (!end) return [b]; const r = []; for (let p = end; p; p = P.get(k(...p))) r.unshift([p[0] * c, p[1] * c]); r.push(b); const o = []; let at = a, i = 0; while (i < r.length) { let j = r.length - 1; while (j > i && hitsLine(at, r[j])) j--; o.push(at = r[j]); i = j + 1; } return o;
}
function go(x, z, look, done, h = TALL) {
  let yaw = me.yaw, pitch = me.pitch * .3; if (look) { yaw = Math.atan2(-(look[0] - x), -(look[2] - z)); pitch = Math.atan2(look[1] - h, Math.hypot(look[0] - x, look[2] - z)); }
  const pts = [[me.x, me.z], ...route([me.x, me.z], [x, z])], seg = [0]; for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = seg.at(-1); tall = h; going = { pts, seg, len, t: 0, dur: calm ? .01 : clamp(len * .5, .8, 5), yaw, pitch, look: !!look, p0: me.pitch, y0: me.yaw, done };
}
const near2 = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));

/* ---------- 이야기 카드 ---------- */
let open = null, live = null; const seen = new Set(JSON.parse((() => { try { return localStorage.getItem('rubberhead') } catch { } })() || '[]').filter(i => PROPS.some(p => p.id === i)));
const li = p => `<button data-id="${p.id}">${p.t}<em>${seen.has(p.id) ? '봤음' : ''}</em></button>`, count = () => { $('list').innerHTML = '<p>큰 이야기</p>' + PROPS.filter(p => p.main).map(li).join('') + '<p>작은 소품</p>' + PROPS.filter(p => !p.main).map(li).join(''); };
const PLAY = {
  pump: '<div class="meter"><i></i></div><div class="row"><button class="pri" data-do="pump">바람 넣기</button><button data-do="leak">꼭지 열기</button></div>',
  smoke: '<div class="row"><button class="pri" data-do="pop">머리 터뜨리기</button></div>', view: '<div class="row"><button class="pri" data-do="eye">촬영기 눈으로 보기</button></div>',
  flat: '<div class="row"><button class="pri" data-do="flat">그림으로 되돌리기</button></div>',
  expose: '<label for="ex">두 번째 촬영의 빛</label><input id="ex" type="range" min="0" max="100" value="0"><div class="ends"><span>빈 방만</span><span>머리까지</span></div>',
  cart: '<label for="ct">수레 밀기</label><input id="ct" type="range" min="0" max="100"><div class="ends"><span>멀리</span><span>촬영기 앞</span></div>' };
function show(p) {
  open = p; seen.add(p.id); try { localStorage.setItem('rubberhead', JSON.stringify([...seen])); } catch { } count(); $('list').hidden = true; $('listBtn').setAttribute('aria-expanded', false);
  const cv = p.play === 'expose' || p.play === 'cart', img = p.img || p.id === 'smoke' && 's-smoke1';
  $('cardIn').innerHTML = `<h2>${p.t}</h2><p>${p.one}</p>` + (cv ? '<canvas id="cv" width="800" height="600" aria-label="필름 화면"></canvas>' : '') + (p.play ? `<div class="play">${PLAY[p.play]}</div>` : '') +
    `<details><summary>더 읽기</summary>` + (img ? `<figure><img src="${A}${img}.jpg" alt="${p.t}, 필름 장면"><figcaption>${p.cap}</figcaption></figure>` : '') + (p.why ? `<p><b>${p.real ? '진짜 소품입니다.' : '그린 그림입니다.'}</b> ${p.why.replace(' 진짜 소품입니다.', '')}</p>` : '') + p.s.map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('') +
    `<div class="src">출처<br>${p.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div></details>`;
  $('card').hidden = false; $('card').scrollTop = 0; document.body.classList.add('reading'); $('hint').hidden = true; if (p.play === 'flat') flatBtn();
  if (cv) { live = p.play; const r = $('ct'); if (r) r.value = clamp(air, 0, 1) * 100; }
}
let flatGoal = 0; const flatBtn = () => { const b = $('cardIn').querySelector('[data-do=flat]'); if (b) b.textContent = flatGoal ? '다시 세우기' : '그림으로 되돌리기'; };
function hide() { open = null; live = null; flatGoal = 0; $('card').hidden = true; document.body.classList.remove('reading'); }
function visit(p) { hide(); setFilm(false); let l = p.look || p.at; if (p.id === 'cart') { air = Math.max(air, .45); l = [0, 1, 7.9]; } go(p.stand[0], p.stand[1], l, () => tell && show(p)); }
$('cardIn').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset.do;
  if (d === 'pump') pump(); if (d === 'leak') leak(); if (d === 'pop') { if (air < .9) { air = 1; } setTimeout(pop, 600); } if (d === 'flat') { flatGoal = flatGoal ? 0 : 1; flatBtn(); }
  if (d === 'eye') { hide(); fovGoal = 34.5; go(0, 0, [0, EYE, -6], null, EYE); say('필름과 같은 시야입니다. 걸으면 풀립니다.'); }
});
$('cardIn').addEventListener('input', e => { if (e.target.id === 'ct') { if (filming) setFilm(false); air = e.target.value / 100; leaking = false; } });
const c2 = document.createElement('canvas'); c2.width = 300; c2.height = 334;
function paint() { // 카드 속 화면: 필름 배경 한 번, 머리 한 번
  const c = $('cv'); if (!c) return; const g = c.getContext('2d'), k = 800 / 860, ox = 300, oy = 110; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none'; g.drawImage(X.set.image, ox, oy, 860, 645, 0, 0, 800, 600);
  const q = live === 'cart' ? 1 : (+($('ex')?.value || 0)) / 100, i = live === 'cart' ? Math.round(frame) : 70 + Math.floor(performance.now() / 160) % 8;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = q * .88; const h = c2.getContext('2d'); h.globalCompositeOperation = 'source-over'; h.fillStyle = '#000'; h.fillRect(0, 0, 300, 334); h.drawImage(X.head.image, i % 10 * 300, (i / 10 | 0) * 334, 300, 334, 0, 0, 300, 334);
  g.drawImage(c2, (508 - ox) * k, (196 - oy) * k, 434 * k, 484 * k); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}

let hintT; function say(t, ms = 4200) { $('hint').textContent = t; $('hint').hidden = !!open && innerWidth <= 760; clearTimeout(hintT); hintT = setTimeout(() => $('hint').hidden = true, ms); }

/* ---------- 표지: 큰 이야기는 점, 이름은 바라보는 것 하나만 ---------- */
let hover = null, hoverT, tell = (() => { try { return localStorage.getItem('rubberhead-tell') !== '0' } catch { return true } })();
function setTell(on) { tell = on; try { localStorage.setItem('rubberhead-tell', on ? '1' : '0'); } catch { } $('tellBtn').textContent = on ? '설명 끄기' : '설명 보기'; $('tellBtn').classList.toggle('off', !on); $('marks').hidden = !on || !started; if (!on) { hide(); $('hint').hidden = true; } }
$('tellBtn').onclick = () => setTell(!tell);
for (const p of PROPS) { p.v = new T.Vector3(...p.at); const b = p.el = document.createElement('button'); b.className = p.main ? 'main' : ''; b.innerHTML = `<i></i><span>${p.t}</span>`; b.setAttribute('aria-label', p.t + ' 살펴보기'); b.onclick = () => started && visit(p); b.onpointerenter = () => hover = p; b.onpointerleave = () => hover = null; $('marks').append(b); }
const headP = PROPS.find(p => p.id === 'head'), cartP = PROPS.find(p => p.id === 'cart'), v3 = new T.Vector3(), inLab = p => p.z < FRONT && p.x > L && p.x < CR && p.z > -6.05 || Math.abs(p.x) < .75 && p.z > -7.9 && p.z <= -6.05;
function clear(a, b) { // 세트 벽에 가렸는지
  const A = inLab(a), B = inLab(b); if (A === B) return A || !(Math.min(a.z, b.z) < FRONT); const t = (FRONT - a.z) / (b.z - a.z), x = mix(a.x, b.x, t), y = mix(a.y, b.y, t); return t > 0 && t < 1 && x > L && x < CR && y < TOP;
}
function marks() {
  const W = innerWidth, HH = innerHeight, cr = open && $('card').getBoundingClientRect(); let best = null, bs = 1e9; const vis = [];
  for (const p of PROPS) { const d = p.v.distanceTo(cam.position); v3.copy(p.v).project(cam); const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * HH; p.ok = v3.z < 1 && x > 16 && x < W - 16 && y > 60 && y < HH - 30 && !(cr && x > cr.left - 20 && x < cr.right + 20 && y > cr.top - 24) && clear(cam.position, p.v) && d < (p.id === 'cart' ? 8.5 : p.main ? 13 : 3.1) && !(p.id === 'camera' && d < 1.2) && !(p.id === 'smoke' || p.id === 'studio' && d > 3) && !(filming && ghost > .5 && !p.main && p.at[2] > -5) && open !== p && !(p.id === 'head' && ghost > .4);
    if (!p.ok) { p.el.hidden = true; continue; } vis.push(p); p.sx = x; p.sy = y; const o = Math.hypot(x - W / 2, y - HH / 2) / Math.min(W, HH), s = p === hover ? -1 : o * (p.main ? .8 : 1) + d * .012; if ((o < .42 || p === hover) && s < bs) { bs = s; best = p; } }
  if (going || open && best !== hover) best = hover?.ok ? hover : null;
  for (const p of vis) { const on = p === best; if (!p.main && !on) { p.el.hidden = true; continue; } p.el.hidden = false; p.el.classList.toggle('on', on); p.el.classList.toggle('seen', seen.has(p.id)); p.w ||= p.t.length * 15 + 52; const left = p.sx + p.w > W; p.el.classList.toggle('left', left); p.el.style.transform = `translate(${(left ? p.sx - p.w + 22 : p.sx - 22).toFixed(1)}px,${(p.sy - 22).toFixed(1)}px)`; p.el.style.width = left ? p.w + 'px' : ''; }
}

/* ---------- 입력 ---------- */
// 확대와 축소: 두 손가락, 마우스 휠, 단추
let zoom = 1, zoomT = 0; const fingers = new Map(); let pinch = 0;
const setZoom = z => { const most = 100 / (innerWidth / innerHeight < .8 ? 72 : 58); zoom = clamp(z, .5, most); fovGoal = 60; zoomT = 1; $('zOut').disabled = zoom > most - .01; $('zIn').disabled = zoom < .51; };
$('zOut').onclick = () => setZoom(zoom * 1.18); $('zIn').onclick = () => setZoom(zoom / 1.18);
const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
$('view').addEventListener('pointerdown', e => { if (!started || e.pointerType !== 'touch') return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { pinch = gap(); $('view').setPointerCapture(e.pointerId); if (drag) drag.m = 99; } });
$('view').addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (fingers.size === 2 && pinch) { const g = Math.max(20, gap()); setZoom(zoom * pinch / g); pinch = g; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('view').addEventListener(n, e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; });
$('view').addEventListener('wheel', e => { e.preventDefault(); if (started) setZoom(zoom * Math.exp(clamp(e.deltaY, -120, 120) * .0012)); }, { passive: false });
for (const n of ['gesturestart', 'gesturechange', 'selectstart', 'dragstart', 'contextmenu']) document.addEventListener(n, e => { if (!e.target.closest?.('#card details') || n[0] === 'g') e.preventDefault(); });
const cvs = $('view'), ray = new T.Raycaster(), ptr = new T.Vector2(); let drag = null;
cvs.addEventListener('pointerdown', e => { if (!started || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; cvs.setPointerCapture(e.pointerId); $('list').hidden = true; $('listBtn').setAttribute('aria-expanded', false); });
const pick = e => { ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ptr, cam); const o = ray.ray, hit = ray.intersectObjects(hits, false).find(i => i.object !== head || dead <= 0 && inHead(i.uv)); return { o, tF: o.direction.y < -.01 ? -o.origin.y / o.direction.y : 1e9, hit, p: hit && (hit.object === head ? PROPS.find(q => q.id === 'head') : PROPS.find(q => q.id === hit.object.userData.id)) }; };
cvs.addEventListener('pointermove', e => { if (!drag) { if (started && !touch) { const k = pick(e); hover = k.p && k.hit.distance < k.tF + .1 && k.p.id !== 'studio' ? k.p : null; cvs.style.cursor = hover ? 'pointer' : ''; } return; } if (e.pointerId !== drag.id) return; if (pinch) { drag.x = e.clientX; drag.y = e.clientY; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); const k = cam.fov / innerHeight * Math.PI / 180 * 1.15; if (drag.m > 6) { if (going) going.free = true; me.yaw += dx * k; me.pitch = clamp(me.pitch + dy * k, -1.2, 1.2); } });
const up = e => { if (!drag || e.pointerId !== drag.id) return; const tap = drag.m <= 6 && e.type === 'pointerup'; drag = null; if (!tap) return; const { o, tF, hit, p } = pick(e);
  if (p && hit.distance < tF + .1) { if (hit.distance < 3.4 && p.id === 'bellows') pump(); else if (hit.distance < 3.4 && p.id === 'tap') leak(); else if (tell && p.id !== 'studio') { hover = p; clearTimeout(hoverT); hoverT = setTimeout(() => hover = null, 3500); } return; }
  if (!hit && tF < 11) { const q = o.at(tF, v3); if (free(q.x, q.z)) { hide(); fovGoal = 60; go(q.x, q.z); } } };
const inHead = uv => uv && uv.y < size[Math.round(frame)] / 484 && Math.abs(uv.x - .5) < size[Math.round(frame)] / 484 * .5;
cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
const map = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
addEventListener('keydown', e => { if (e.target.matches?.('input')) return; if (e.code === 'Escape') { if (!$('list').hidden) $('list').hidden = true; else hide(); } if (e.code === 'Space' && open?.play === 'pump' && e.target === document.body) { e.preventDefault(); pump(); } if (map[e.code] && started) { keys[map[e.code]] = 1; e.preventDefault(); } });
addEventListener('keyup', e => { if (map[e.code]) keys[map[e.code]] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
{ const st = $('stick'), kn = st.firstElementChild; let id = null; const mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 56) / 42, y = (e.clientY - r.top - 56) / 42; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; kn.style.transform = `translate(${x * 32}px,${y * 32}px)`; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }); st.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const end = () => { id = null; joy.x = joy.y = 0; kn.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); }

$('close').onclick = hide; $('filmBtn').onclick = () => { if (!filming) { hide(); fovGoal = 60; go(0, -.9, [0, 1.25, -6]); } setFilm(!filming); };
$('soundBtn').onclick = () => { loud = !loud; $('soundBtn').textContent = loud ? '소리 켜짐' : '소리 꺼짐'; $('soundBtn').setAttribute('aria-pressed', loud); };
$('listBtn').onclick = () => { $('list').hidden = !$('list').hidden; $('listBtn').setAttribute('aria-expanded', !$('list').hidden); };
$('list').onclick = e => { const b = e.target.closest('button'); if (b) { $('list').hidden = true; fovGoal = 60; setTell(true); visit(PROPS.find(p => p.id === b.dataset.id)); } };

/* ---------- 매 순간 ---------- */
function fit() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', fit); fit();
let last = performance.now(), oy = 0, sx = 0; const wideF = () => clamp((innerWidth / innerHeight < .8 ? 72 : 58) * zoom, 28, 100);
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const ox = me.x, oz = me.z;
  if (started) {
    const f = (keys.f || 0) - (keys.b || 0) - joy.y, s = (keys.r || 0) - (keys.l || 0) + joy.x, t = (keys.tl || 0) - (keys.tr || 0); me.yaw += t * dt * 1.6; const on = Math.abs(f) + Math.abs(s) > .08;
    if (on) { going = null; fovGoal = 60; tall = TALL; if (open) hide(); } const v = on ? 1.65 / Math.max(1, Math.hypot(f, s)) : 0, c = Math.cos(me.yaw), n = Math.sin(me.yaw), k = calm ? 1 : Math.min(1, dt * 9);
    me.vx += ((s * c - f * n) * v - me.vx) * k; me.vz += ((-s * n - f * c) * v - me.vz) * k;
    if (!going && Math.hypot(me.vx, me.vz) > .02) { const dx = me.vx * dt, dz = me.vz * dt, stuck = !free(me.x, me.z); if (stuck || free(me.x + dx, me.z)) me.x = clamp(me.x + dx, -HX + .3, HX - .3); if (stuck || free(me.x, me.z + dz)) me.z = clamp(me.z + dz, Z0 + .35, Z1 - .35); }
    if (going) { const g = going; g.t += dt / g.dur; const e = ease(Math.min(1, g.t)), l = e * g.len; let i = 1; while (i < g.seg.length - 1 && g.seg[i] < l) i++; const d = g.seg[i] - g.seg[i - 1], q = d ? (l - g.seg[i - 1]) / d : 1; me.x = mix(g.pts[i - 1][0], g.pts[i][0], q); me.z = mix(g.pts[i - 1][1], g.pts[i][1], q);
      if (!g.free && (g.look || g.len > .4)) { // 가는 쪽을 보며 걷다가 다 와서 돌아본다
        const lk = g.look ? step(g.len > 1.6 ? .55 : 0, 1, e) : 0, hd = Math.atan2(-(g.pts[i][0] - g.pts[i - 1][0]), -(g.pts[i][1] - g.pts[i - 1][1])), long = g.len > 1.6 && Math.abs(near2(0, hd - g.yaw)) > .5 ? 1 : 0, w1 = g.look && !long ? g.yaw : hd; const goal = lk > 0 ? near2(near2(me.yaw, w1), g.yaw) * lk + near2(me.yaw, w1) * (1 - lk) : near2(me.yaw, w1), r = calm || g.t >= 1 ? 1 : Math.min(1, dt * (2 + 5 * lk)); if (g.look || g.pts.length > 2) me.yaw += (near2(me.yaw, g.t >= 1 && g.look ? g.yaw : goal) - me.yaw) * (g.t >= 1 ? .0 : r); me.pitch += ((g.look ? g.pitch : 0) - me.pitch) * r * (g.t >= 1 ? 0 : 1); }
      if (g.t >= 1) { going = null; me.vx = me.vz = 0; if (g.look && !g.free) settle = { yaw: g.yaw, pitch: g.pitch, t: .8 }; g.done?.(); } }
    if (settle) { if (on || drag || going) settle = null; else { const r = calm ? 1 : Math.min(1, dt * 6); me.yaw += (near2(me.yaw, settle.yaw) - me.yaw) * r; me.pitch += (settle.pitch - me.pitch) * r; if ((settle.t -= dt) < 0) settle = null; } }
  }
  const mv = Math.hypot(me.x - ox, me.z - oz); stepD += mv; if (stepD > .72) { stepD = 0; thud(.05); } bob += ((mv > .002 && !calm ? Math.sin(stepD / .72 * Math.PI) * .018 : 0) - bob) * Math.min(1, dt * 10); me.y += (tall - me.y) * Math.min(1, dt * (calm ? 60 : 2.4));
  // 바람과 머리
  if (leaking) { air -= dt * .42; if (air <= 0) { air = 0; leaking = false; } } if (dead > 0) { dead -= dt; if (dead < 2.6) air = 0; if (dead <= 0) frame = 0; }
  const idle = calm ? 0 : Math.sin(now / 900) * 2.2 + Math.sin(now / 370) * 1.1; frame += (clamp(frameOf(air) + idle, 0, NF - 1) - frame) * Math.min(1, dt * 7); headU.f.value = frame; headU.s.value = size[Math.round(clamp(frame, 0, NF - 1))] / 484;
  head.rotation.y = clamp(Math.atan2(cam.position.x - head.position.x, cam.position.z - head.position.z), -1.9, 1.9) * .62;
  handle.rotation.y += ((leaking ? Math.PI / 2 : 0) - handle.rotation.y) * Math.min(1, dt * 9);
  if (Math.abs(squeezeGoal - squeeze) > .003) { squeeze += (squeezeGoal - squeeze) * Math.min(1, dt * (squeezeGoal ? 5 : 16)); shapeBellows(); }
  if (smokeT >= 0) { smokeT += dt; smokeU.f.value = Math.min(15, smokeT * 5); if (smokeT > 3) { smokeT = -1; smoke.visible = false; } }
  // 필름 속 사람은 촬영기 쪽에서 볼 때만 보이고, 옆으로 돌면 방에 스며든다
  { const a = Math.atan2(Math.abs(me.x), me.z + 4.1), d = Math.hypot(me.x, me.z + 4.1), goal = filming && vid.readyState > 1 && !vid.paused ? (1 - step(.55, .85, Math.abs(a))) * step(1.0, 1.7, d) : 0; ghost += (goal - ghost) * Math.min(1, dt * 4); if (ghost < .01) ghost = 0; if (ghost > .995) ghost = 1; filmU.a.value = ghost; film.visible = ghost > 0; const v = 1 - step(.15, .85, ghost); room.props.material.uniforms.show.value = v; room.props.visible = v > .01; real.visible = v > .5; headU.show.value = dead > 0 ? 0 : v; }
  if (filming && vid.currentTime > 14.6) doorGoal = 1; doorOpen += (doorGoal - doorOpen) * Math.min(1, dt * 3.4); leaves[0].rotation.y = doorOpen * 1.5; leaves[1].rotation.y = -doorOpen * 1.5;
  flatU.value += (flatGoal - flatU.value) * Math.min(1, dt * 2.6); glassM.depthWrite = flatU.value > .02; if (flatU.value < .0005 && !flatGoal) flatU.value = 0;
  const cz = 3.1 + 7 * 130 / size[Math.round(clamp(frame, 0, NF - 1))]; if (!cart.position.z) cart.position.z = CZ; cart.position.z += (clamp(cz, 5.1, 9.8) - cart.position.z) * Math.min(1, dt * 6); cart.position.y = slope(cart.position.z); { const h = headP.v; h.set(px(725, 0, 4.3).x, sy + .16 + headU.s.value * HH, sz); } cartP.v.set(0, cart.position.y + 1.4, cart.position.z); cartShade.position.z = cart.position.z; cartHot.position.z = cart.position.z; cartHot.updateMatrixWorld();
  const fg = fovGoal === 34.5 && innerWidth > innerHeight * .8 ? 34.5 : wideF(); if (Math.abs(cam.fov - fg) > .03) { cam.fov += (fg - cam.fov) * Math.min(1, dt * (calm || !started ? 60 : zoomT > 0 ? 12 : 1.8)); cam.updateProjectionMatrix(); }
  zoomT -= dt; dust.material.uniforms.t.value = calm ? 0 : now / 1000; cam.position.set(me.x, me.y + bob, me.z); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
  room.cam1.visible = sh1.visible = Math.hypot(me.x, me.z) > .7; room.cam2.visible = sh2.visible = Math.hypot(me.x, me.z - 3.1) > .5;
  const m = $('cardIn').querySelector('.meter'); if (m) { m.firstChild.style.width = clamp(air, 0, 1) * 100 + '%'; m.classList.toggle('hot', air > .9); } const ct = $('ct'); if (ct && document.activeElement !== ct) ct.value = clamp(air, 0, 1) * 100;
  { const ty = open && innerWidth <= 760 ? Math.min($('card').offsetHeight, innerHeight * .5) / 2 : 0; const tx = open && innerWidth > 760 ? -$('card').getBoundingClientRect().right / 2 * .8 : 0, k = calm ? 1 : Math.min(1, dt * 5); oy += (ty - oy) * k; sx += (tx - sx) * k; if (Math.abs(oy) + Math.abs(sx) > .5) cam.setViewOffset(innerWidth, innerHeight, sx, oy, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateMatrixWorld(); }
  if (live) paint(); if (started && tell) marks(); document.body.style.setProperty('--up', open && innerWidth <= 760 ? $('card').offsetHeight + 4 + 'px' : '0px'); R.render(S, cam); requestAnimationFrame(tick);
}
let settle = null; count(); $('how').textContent = touch ? '왼쪽 원을 밀어 걷고, 화면을 끌어 둘러봅니다. 두 손가락으로 넓게 보거나 당겨 봅니다.' : '방향키나 WASD로 걷고, 마우스로 끌어 둘러봅니다. 휠로 넓게 보거나 당겨 봅니다.';
if (innerWidth / innerHeight < .8) cam.fov = 72; cam.updateProjectionMatrix();
$('enter').disabled = false; $('enter').textContent = '영화 속으로 들어가기';
$('enter').onclick = () => { started = true; $('intro').classList.add('gone'); setTimeout(() => $('intro').hidden = true, 1200); $('bar').hidden = false; setTell(tell); $('stick').hidden = $('zoom').hidden = !touch; try { ac ||= new AudioContext(); ac.resume?.(); } catch { } setFilm(true); setTimeout(() => { if (!going && Math.hypot(me.x, me.z) < .1) { fovGoal = 60; go(0, -.9, [0, 1.25, -6]); if (filming) say('영화가 흐르고 있습니다. 걸어 들어가 보세요.', 6000); } }, calm ? 0 : 2600); };
requestAnimationFrame(tick);
if (/[?&]debug/.test(location.search)) window.__ = { me, PROPS, visit, setFilm, pump, pop, vid, go, show, hide, cam, S, room, free, route, set tall(v) { tall = v; }, set fov(v) { fovGoal = v; }, set air(v) { air = v; }, get air() { return air; }, get frame() { return frame; }, get going() { return going; }, get ghost() { return ghost; } };
