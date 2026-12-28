import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// 1890년대 리옹 교외 몽플레지르의 거리. 필름에 찍힌 벽(x -3..3)을 가운데 두고 양옆과 맞은편을 짓는다
export function buildStreet({ WALL, GATE, GATE_TOP, img, flick, fade }) {
  let seed = 1895; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const R = (a, b) => a + (b - a) * rnd(), pick = a => a[rnd() * a.length | 0], g = new THREE.Group();
  const SKY = 0xe6e6e6, sky = new THREE.Color(SKY).convertSRGBToLinear();
  const tex = (t, x = 1, y = 1) => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(x, y); return t; };
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = (rnd() - .5) * 34; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const G = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const tiles = canvas(256, 256, (x, w, h) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const gr = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0), v = R(95, 150); gr.addColorStop(0, G(v * .45)); gr.addColorStop(.5, G(v)); gr.addColorStop(1, G(v * .5)); x.fillStyle = gr; x.fillRect(i * 32, j * 32, 32, 32); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(i * 32, j * 32 + 28, 32, 4); } });
  const louver = canvas(64, 256, (x, w, h) => { x.fillStyle = G(120); x.fillRect(0, 0, w, h); for (let j = 10; j < 246; j += 9) { x.fillStyle = G(55); x.fillRect(9, j, 46, 3); x.fillStyle = G(150); x.fillRect(9, j + 3, 46, 2); } x.fillStyle = G(135); x.fillRect(0, 122, w, 12); });
  const planks = canvas(256, 256, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = G(R(70, 105)); x.fillRect(i * 32, 0, 32, h); x.fillStyle = G(28); x.fillRect(i * 32, 0, 3, h); for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(0,0,0,${R(.05, .2)})`; x.fillRect(i * 32 + R(4, 28), 0, 1, h); } } });
  const pane = canvas(64, 128, (x, w, h) => { const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, G(70)); q.addColorStop(.5, G(22)); q.addColorStop(1, G(40)); x.fillStyle = q; x.fillRect(0, 0, w, h); x.fillStyle = G(205); x.fillRect(0, 0, w, 5); x.fillRect(0, h - 5, w, 5); x.fillRect(0, 0, 5, h); x.fillRect(w - 5, 0, 5, h); x.fillRect(30, 0, 5, h); x.fillRect(0, 42, w, 3); x.fillRect(0, 84, w, 3); });
  const stoneT = canvas(128, 128, (x, w, h) => { x.fillStyle = G(188); x.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(60,60,60,${R(.05, .25)})`; x.fillRect(R(0, w), R(0, h), R(1, 5), R(1, 3)); } });

  const walkT = canvas(512, 512, (x, w, h) => { x.fillStyle = G(222); x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = R(120, 250); x.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},.35)`; x.fillRect(R(0, w), R(0, h), R(1, 4), R(1, 3)); } x.strokeStyle = 'rgba(40,40,40,.5)'; x.lineWidth = 1.2; for (let i = 0; i < 5; i++) { let a = R(0, w), b = R(0, h); x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 9; k++) x.lineTo(a += R(-26, 26), b += R(4, 26)); x.stroke(); } });
  const leafT = canvas(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const a = R(0, 6.28), q = Math.sqrt(rnd()) * 112, v = R(30, 150); x.fillStyle = G(v); x.beginPath(); x.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, R(4, 10), R(3, 6), R(0, 3), 0, 7); x.fill(); } });
  const setts = canvas(1024, 1024, (x, w, h) => { // 둥글게 깔린 돌길
    x.fillStyle = G(62); x.fillRect(0, 0, w, h);
    const cw = 128; for (let c = 0; c < 8; c++) for (let j = -3; j < 44; j++) for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, px = (c + u) * cw, py = j * 25.6 + Math.sin(u * Math.PI) * 34 + R(-1.5, 1.5), v = R(128, 215); x.save(); x.translate(px, py); x.rotate(Math.cos(u * Math.PI) * .6); const q = x.createLinearGradient(0, -11, 0, 11); q.addColorStop(0, G(v + 25)); q.addColorStop(1, G(v - 45)); x.fillStyle = q; x.beginPath(); x.roundRect(-9.6 + R(-1, 1), -10.5, 19.4, 21, 5); x.fill(); x.restore(); }
  });
  const stain = (() => { // 부드러운 얼룩 무늬
    const n = 128, a = new Uint8Array(n * n * 4), oct = [4, 8, 16, 32].map(k => ({ k, v: Array.from({ length: k * k }, rnd) }));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let t = 0, w = .5; for (const { k, v } of oct) { const u = x / n * k, q = y / n * k, i = u | 0, j = q | 0, sm = z => z * z * (3 - 2 * z), fx = sm(u - i), fy = sm(q - j), V = (p, o) => v[(o % k) * k + p % k]; t += w * ((V(i, j) * (1 - fx) + V(i + 1, j) * fx) * (1 - fy) + (V(i, j + 1) * (1 - fx) + V(i + 1, j + 1) * fx) * fy); w /= 2; } a.fill(Math.min(255, Math.max(0, (t / .94 - .5) * 1.7 + .5) * 255), (y * n + x) * 4, (y * n + x) * 4 + 4); }
    const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  })();
  // 햇빛, 정적인 그림자, 세월의 얼룩, 필름 입자
  const mats = [];
  function mat(map, tone = 1, o = {}) {
    const { wall, ...rest } = o;
    const m = new THREE.MeshLambertMaterial({ map, color: new THREE.Color(tone, tone, tone), ...rest });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { flick, fade, stain: { value: stain } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW;uniform float flick,fade;
        float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        uniform sampler2D stain;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        {float a=texture2D(stain,vec2(vW.x+vW.z*.83,vW.y*.6+vW.z*.31)*.045).r,b=texture2D(stain,vec2(vW.x*.9+vW.z,vW.y*.25+vW.z*.17)*.21+.37).r;diffuseColor.rgb*=(.74+.34*a)*(.86+.2*b);
        ${wall ? 'diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.9,vW.y+.5*b));' : ''}}`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb=(gl_FragColor.rgb+(h3(vec3(floor(gl_FragCoord.xy*.7),flick*91.))-.5)*.07)*fade*flick;');
    };
    m.customProgramCacheKey = () => 's' + (wall ? 1 : 0); mats.push(m); return m;
  }
  const P = () => { const t = tex(img('plaster.jpg')); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const M = {
    p0: mat(P(), .95, { wall: 1 }), p1: mat(P(), .68, { wall: 1 }), p2: mat(P(), .45, { wall: 1 }), base: mat(P(), .3, { wall: 1 }),
    stone: mat(stoneT, 1), tile: mat(tiles, .8), shut: mat(louver, .9), shutD: mat(louver, .45), wood: mat(planks, .85), pane: mat(pane, 1), iron: mat(stoneT, .12), leaf: mat(leafT, 1, { alphaTest: .5 }), bark: mat(planks, .6),
    cobble: mat(setts, 1), walk: mat(walkT, 1), dark: new THREE.MeshBasicMaterial({ color: 0x050505 }),
  };
  const bag = {}, Q = new THREE.Quaternion(), E = new THREE.Euler(), T = new THREE.Matrix4();
  // 질감이 실제 크기에 맞도록 월드 좌표로 UV를 만든다
  function put(m, geo, x, y, z, { r = [0, 0, 0], uv = 0 } = {}) {
    geo = geo.index ? geo.toNonIndexed() : geo; T.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(...r)), new THREE.Vector3(1, 1, 1)); geo.applyMatrix4(T);
    if (uv) { const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); ay > ax && ay > az ? u.setXY(i, p.getX(i) / uv, p.getZ(i) / uv) : ax > az ? u.setXY(i, p.getZ(i) / uv, p.getY(i) / uv) : u.setXY(i, p.getX(i) / uv, p.getY(i) / uv); } }
    (bag[m] ||= []).push(geo);
  }
  const box = (m, w, h, d, x, y, z, o) => put(m, new THREE.BoxGeometry(w, h, d), x, y, z, o);

  // f: 정면이 향하는 방향(+1이면 카메라 쪽 +z)
  function windowAt(x, y, zf, f, w, h, state, m = 'shut') {
    box('pane', w, h, .04, x, y, zf + f * .005); box('stone', w + .3, .16, .3, x, y - h / 2 - .06, zf + f * .08); box('stone', w + .3, .2, .1, x, y + h / 2 + .1, zf + f * .03);
    for (const k of [-1, 1]) { box('stone', .14, h, .1, x + k * (w / 2 + .07), y, zf + f * .03); state ? box(m, w / 2, h, .05, x + k * (w * .75 + .13), y, zf + f * .1, { r: [0, -k * f * .07, 0] }) : box(m, w / 2, h, .05, x + k * w / 4, y, zf + f * .04); }
  }
  function doorAt(x, zf, f, w = 1.05, h = 2.25) { box('wood', w, h, .08, x, h / 2, zf + f * .0); box('stone', w + .36, .22, .14, x, h + .11, zf + f * .04); for (const k of [-1, 1]) box('stone', .18, h, .14, x + k * (w / 2 + .09), h / 2, zf + f * .04); box('stone', w + .4, .14, .5, x, .07, zf + f * .2); }
  function house(x0, w, h, zf, f, wall, { door = true, shop = false } = {}) {
    const x = x0 + w / 2, d = 8, n = Math.max(2, Math.round(w / 2.5)), fl = h > 6.6 ? 3 : h > 4.4 ? 2 : 1, fh = h / fl;
    box(wall, w, h, d, x, h / 2, zf - f * d / 2, { uv: 3.2 }); box('base', w + .04, .75, .1, x, .375, zf + f * .03, { uv: 3.2 });
    box('stone', w + .1, .16, .28, x, h - .08, zf + f * .12); if (fl > 1) box('stone', w, .12, .1, x, fh + .05, zf + f * .04);
    const pitch = .5, len = (d / 2 + .55) / Math.cos(pitch), rise = Math.tan(pitch) * d / 2;
    for (const s of [1, -1]) { const q = new THREE.BoxGeometry(w + .3, .12, len), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 1.6, u.getY(i) * len / 1.6); put('tile', q, x, h + rise / 2 - .1, zf - f * d / 2 + s * (d / 4 + .24), { r: [s * pitch, 0, 0] }); }
    for (const s of [-1, 1]) { const q = new THREE.Shape(); q.moveTo(-d / 2, 0); q.lineTo(d / 2, 0); q.lineTo(0, rise); put(wall, new THREE.ShapeGeometry(q), x + s * w / 2, h - .02, zf - f * d / 2, { r: [0, s * Math.PI / 2, 0], uv: 3.2 }); }
    for (let i = 0; i < 1 + (w > 7); i++) { const cx = x + R(-w * .35, w * .35), cz = zf - f * R(2.4, 5); box(wall, .8, 1.7, .5, cx, h + rise + .15, cz, { uv: 3.2 }); box('stone', .95, .12, .62, cx, h + rise + 1.03, cz); for (const k of [-.2, .2]) put('base', new THREE.CylinderGeometry(.09, .12, .4, 8), cx + k, h + rise + 1.25, cz); }
    const di = door ? rnd() * n | 0 : -1, m = pick(['shut', 'shutD']);
    for (let k = 0; k < fl; k++) for (let i = 0; i < n; i++) {
      const wx = x0 + w * (i + .5) / n;
      if (k === 0 && i === di) { doorAt(wx, zf, f); continue; }
      if (k === 0 && shop) { box('pane', 1.7, 1.75, .05, wx, 1.6, zf + f * .02); box('wood', 1.9, .7, .12, wx, .38, zf + f * .05); box('wood', 2.1, .45, .16, wx, 2.75, zf + f * .08); continue; }
      windowAt(wx, k * fh + fh * .55 + (k ? 0 : .15), zf, f, .95, k ? 1.5 : 1.55, rnd() < .66, m);
    }
    for (const e of [x0 + .08]) put('iron', new THREE.CylinderGeometry(.05, .05, h, 6), e, h / 2, zf + f * .12);
  }
  /* 공장 쪽 줄 */
  const wall = tex(img('wall.jpg')); wall.wrapS = wall.wrapT = THREE.ClampToEdgeWrapping;
  { // 필름에 찍힌 벽 자체는 조명을 다시 받지 않는다
    const ws = new THREE.Shape(); ws.moveTo(-9, 0); ws.lineTo(9, 0); ws.lineTo(9, 5.4); ws.lineTo(-9, 5.4); ws.closePath(); const h = new THREE.Path(); h.moveTo(GATE[0], .001); h.lineTo(GATE[0], GATE_TOP); h.lineTo(GATE[1], GATE_TOP); h.lineTo(GATE[1], .001); ws.holes.push(h);
    const q = new THREE.ShapeGeometry(ws), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + 9) / 18, u.getY(i) / 6);
    const w = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { map: { value: wall }, flick, fade }, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: 'uniform sampler2D map;uniform float flick,fade;varying vec2 vUv;varying vec3 vP;void main(){vec3 c=texture2D(map,vUv).rgb;float e=smoothstep(2.6,4.5,abs(vP.x));c*=mix(1.,.9,max(e,smoothstep(3.2,4.4,vP.y)));c*=1.-.45*smoothstep(4.75,5.3,vP.y);if(!gl_FrontFacing)c=vec3(.02);gl_FragColor=vec4(c*flick*fade,1.);}' }));
    w.position.z = -WALL; g.add(w);
    const r = new THREE.BoxGeometry(18.4, .14, 5.4), ru = r.attributes.uv; for (let i = 0; i < ru.count; i++) ru.setXY(i, ru.getX(i) * 11, ru.getY(i) * 3.4); put('tile', r, 0, 6.35, -WALL - 1.9, { r: [.42, 0, 0] });
    box('stone', 18.2, .2, .3, 0, 5.32, -WALL + .1);
    for (const x of [-7.6, -5.2, 5, 7.4]) windowAt(x, 3.1, -WALL, 1, 1.05, 1.7, rnd() < .6, 'shutD');
    for (const k of [-1, 1]) box('p1', .3, 5.4, 9, k * 9, 2.7, -WALL - 4.5, { uv: 3.2 });
  }
  let x = 9.1; [[7.5, 6.9, 'p1', 1], [6, 5.2, 'p0', 0], [9, 7.6, 'p2', 0], [7, 5.4, 'p0', 1], [8.5, 7.2, 'p1', 0], [10, 6, 'p0', 0]].forEach(([w, h, m, s]) => { house(x, w, h, -WALL, 1, m, { shop: !!s }); x += w + .02; });
  x = -9.1; [[8, 5.6, 'p0', 0], [7, 7.4, 'p1', 1], [6.5, 5, 'p2', 0], [9, 7, 'p0', 0], [8, 5.4, 'p1', 0], [10, 7.4, 'p0', 0]].forEach(([w, h, m, s]) => { house(x - w, w, h, -WALL, 1, m, { shop: !!s }); x -= w + .02; });
  /* 맞은편 줄: 집, 정원 담장, 나무 */
  const OPP = 7.2;
  [[-48, 10, 7.2, 'p0', 0], [-38, 8, 5.4, 'p1', 0], [-29, 9, 7.4, 'p0', 1], [-19.9, 7, 5.2, 'p2', 0], [8, 8, 7, 'p1', 1], [16.1, 7, 5.4, 'p0', 0], [23.2, 9, 7.6, 'p1', 0], [33, 8, 5.6, 'p0', 0], [41.1, 9, 7, 'p2', 0]].forEach(([a, w, h, m, s]) => house(a, w, h, OPP, -1, m, { shop: !!s }));
  box('p1', 20.6, 2.3, .35, -2.5, 1.15, OPP, { uv: 3.2 }); box('stone', 20.8, .14, .55, -2.5, 2.36, OPP); for (const k of [-1.5, 1.1]) { box('stone', .5, 2.9, .5, k, 1.45, OPP - .05); box('stone', .66, .14, .66, k, 2.95, OPP - .05); } box('wood', 2.1, 2.3, .1, -.2, 1.15, OPP - .2);
  house(-9, 11, 6.4, OPP + 9, -1, 'p0');
  function tree(tx, tz, s) {
    put('bark', new THREE.CylinderGeometry(.11 * s, .2 * s, 3.6 * s, 9), tx, 1.8 * s, tz);
    for (let i = 0; i < 4; i++) { const a = R(0, 6.28); put('bark', new THREE.CylinderGeometry(.03, .08, 1.9 * s, 6), tx + Math.cos(a) * .5 * s, 4 * s, tz + Math.sin(a) * .5 * s, { r: [Math.sin(a) * .6, 0, -Math.cos(a) * .6] }); }
    for (let i = 0; i < 120; i++) { const a = R(0, 6.28), v = R(-1, 1), q = Math.sqrt(1 - v * v), rr = R(1, 1.75) * s; put('leaf', new THREE.PlaneGeometry(R(.9, 1.5) * s, R(.9, 1.5) * s), tx + Math.cos(a) * q * rr, 5 * s + v * rr * .85, tz + Math.sin(a) * q * rr, { r: [R(-1.2, 1.2), R(0, 6), R(0, 6)] }); }
  }
  for (const tx of [-32, -23.5, -15, -7, 6.5, 14.5, 23, 31.5]) tree(tx + R(-.4, .4), 4.3, R(.95, 1.12));
  tree(-7, 11, 1.25); tree(4, 11.5, 1.15);
  function lamp(lx, lz) { put('iron', new THREE.CylinderGeometry(.04, .06, 3.1, 8), lx, 1.55, lz); put('iron', new THREE.CylinderGeometry(.09, .14, .7, 8), lx, .35, lz); box('iron', .6, .035, .035, lx, 2.85, lz); put('pane', new THREE.CylinderGeometry(.17, .1, .42, 6), lx, 3.32, lz); put('iron', new THREE.ConeGeometry(.21, .2, 6), lx, 3.63, lz); }
  for (const [lx, lz] of [[-6.4, -8.1], [-19, -8.1], [9.2, -8.1], [21, -8.1], [-11, 3.2], [2.8, 3.2], [18, 3.2]]) lamp(lx, lz);
  { // 손수레, 나무통, 상자
    const cx = 9.6, cz = -5.9; box('wood', 1.7, .1, .95, cx, .72, cz); for (const k of [-1, 1]) { box('wood', 1.7, .32, .06, cx, .92, cz + k * .46); put('wood', new THREE.TorusGeometry(.5, .045, 6, 24), cx - .1, .5, cz + k * .56); for (let i = 0; i < 5; i++) put('wood', new THREE.CylinderGeometry(.018, .018, .98, 5), cx - .1, .5, cz + k * .56, { r: [0, 0, i * Math.PI / 5] }); box('wood', 1.3, .05, .06, cx + 1.4, .66, cz + k * .36, { r: [0, 0, -.12] }); }
    for (const [bx, bz] of [[-6.7, -11.6], [-7.35, -11.55], [-7, -11], [10.6, -11.5]]) { put('wood', new THREE.LatheGeometry([[.25, 0], [.32, .25], [.34, .45], [.32, .65], [.25, .9], [0, .9]].map(p => new THREE.Vector2(...p)), 14), bx, .12, bz); for (const y of [.35, .8]) put('iron', new THREE.CylinderGeometry(.338, .338, .05, 14, 1, true), bx, y, bz); }
    box('wood', .7, .5, .5, 11.5, .37, -11.6, { r: [0, .2, 0] }); box('wood', .55, .4, .45, 11.45, .82, -11.6, { r: [0, -.15, 0] });
  }
  /* 땅: 필름에서 잰 보도 경계(문 양옆에서 둥글게 꺾인다) */
  put('cobble', new THREE.PlaneGeometry(130, 60), 0, -.07, -6, { r: [-Math.PI / 2, 0, 0], uv: 4.6 });
  const curbL = [[-.02, 12.3], [0, 11.7], [-.12, 10.7], [-.38, 9.33], [-.61, 8.52], [-.93, 7.98], [-1.5, 7.72], [-2.3, 7.66], [-60, 7.66]], curbR = curbL.map(([a, b]) => [2.66 - a * (a < -3 ? 1 : .9), b]);
  for (const [c, k] of [[curbL, -1], [curbR, 1]]) {
    const q = new THREE.Shape(); q.moveTo(k * 60, 12.3); c.forEach(p => q.lineTo(...p)); q.closePath();
    put('walk', new THREE.ExtrudeGeometry(q, { depth: .1, bevelEnabled: false }), 0, .012, 0, { r: [-Math.PI / 2, 0, 0], uv: 2.1 });
    for (let i = 1; i < c.length; i++) { const [a, b] = c[i - 1], [d, e] = c[i], L = Math.hypot(d - a, e - b), n = Math.max(1, Math.round(L / 1.1)); for (let m = 0; m < n; m++) { const t = (m + .5) / n; box('stone', L / n - .012, .15, .2, a + (d - a) * t, -.05, -(b + (e - b) * t), { r: [0, Math.atan2(e - b, d - a), 0] }); } }
  }
  box('walk', 120, .13, 4.4, 0, -.035, OPP - 2.1, { uv: 2.1 }); box('stone', 120, .15, .22, 0, -.04, OPP - 4.35);
for (const [a, b] of [[-60, -2], [4.7, 60]]) box('base', b - a, .02, .38, (a + b) / 2, -.068, -7.42, { uv: 3 }); // 배수로
  for (let i = 0; i < 7; i++) { tree(-R(56, 62), -11 + i * 3, 1.35); if (i < 2 || i > 4) tree(R(56, 62), -11 + i * 3, 1.3); }
  // 거리 끝의 성당 종탑
  box('p0', 6, 15, 6, 66, 7.5, -3, { uv: 3.2 }); box('stone', 6.5, .4, 6.5, 66, 15.1, -3); box('stone', 6.4, .3, 6.4, 66, 9.6, -3); put('tile', new THREE.ConeGeometry(4.4, 10, 4), 66, 20.2, -3, { r: [0, Math.PI / 4, 0] }); box('pane', .1, 3.2, 1.6, 62.97, 12.2, -3); box('pane', .1, 1.8, 1.8, 62.97, 7.4, -3); box('wood', .1, 3.2, 1.9, 62.97, 1.6, -3); box('p1', 14, 9, 11, 75, 4.5, -3, { uv: 3.2 });
  for (const [m, a] of Object.entries(bag)) { const o = new THREE.Mesh(mergeGeometries(a), M[m]); o.castShadow = o.receiveShadow = true; o.material.side = m === 'leaf' ? THREE.DoubleSide : THREE.FrontSide; g.add(o); a.forEach(q => q.dispose()); }

  { // 필름에서 문 앞 돌길에 드리운 나무 그늘. 나무는 화면 밖이라 그림자만 만든다
    const a = []; for (let i = 0; i < 95; i++) { const q = new THREE.PlaneGeometry(R(.7, 1.5), R(.7, 1.5)); T.compose(new THREE.Vector3(-3.6 + R(-3.2, 2.6), 9 + R(-.8, .8), -2.3 + R(-2.2, 2.4)), Q.setFromEuler(E.set(R(-2.2, -.9), 0, R(0, 6))), new THREE.Vector3(1, 1, 1)); a.push(q.applyMatrix4(T)); }
    const o = new THREE.Mesh(mergeGeometries(a), new THREE.MeshBasicMaterial({ map: leafT, alphaTest: .5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); o.castShadow = true; g.add(o);
  }
  /* 하늘과 햇빛 */
  g.add(new THREE.Mesh(new THREE.SphereGeometry(95, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { flick, fade }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float flick,fade;void main(){gl_FragColor=vec4(vec3(mix(.93,.8,smoothstep(.05,.9,p.y))+(fract(sin(dot(floor(gl_FragCoord.xy*.7),vec2(12.99,78.23))*flick)*43758.5)-.5)*.045)*flick*fade,1.);}' })));
  const sun = new THREE.DirectionalLight(0xffffff, 3.9); sun.position.set(-11, 19, 12); sun.target.position.set(0, 0, -4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 22, bottom: -22, near: 1, far: 70 }); sun.shadow.normalBias = .05;
  g.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0x777777, .95));
  return { group: g, planks, fog: new THREE.Fog(sky, 26, 105) };
}
