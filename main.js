import * as THREE from 'three';
import { makeWorker, poseWorker, makeCyclist, poseCyclist, makeDog, makeCinematographe } from './figures.js';

const $ = id => document.getElementById(id);
const LOOP = 46, FPS = 16, WALL = -12;               // 원본 길이(초), 초당 프레임, 공장 벽 위치
const GATE = [-.6, 3.8], DOOR = [-4.8, -3.6];
let seed = 1895;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rand = (a, b) => a + (b - a) * rnd();
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const gray = v => new THREE.Color().setScalar(v).convertSRGBToLinear();

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.xr.enabled = true;

/* ---------- 거리 ---------- */
const world = new THREE.Scene();
world.background = gray(.86);
world.fog = new THREE.Fog(world.background, 16, 58);
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(-9, 15, 8); sun.target.position.set(0, 0, -7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 14, bottom: -14, near: 1, far: 45 });
sun.shadow.normalBias = .03;
const sky = new THREE.HemisphereLight(0xffffff, 0x777777, 1.35);
world.add(sun, sun.target, sky);

// 문 안쪽으로 갈수록 빛이 사라지는 재질
function mat(opts) {
  const m = new THREE.MeshLambertMaterial(opts);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWZ;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWZ=(modelMatrix*vec4(transformed,1.)).z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWZ;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb*=mix(.012,1.,smoothstep(-17.5,-11.9,vWZ));');
  };
  return m;
}
function noiseTex(base, amp, draw, w = 512, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${base},${base},${base})`; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { // 얼룩
    const v = rnd() < .5 ? 0 : 255, r = rand(10, 80), px = rand(0, w), py = rand(0, h), gr = x.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},.05)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  draw?.(x, w, h);
  const d = x.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) { const n = (rnd() - .5) * amp; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
const plaster = noiseTex(176, 34, (x, w, h) => {
  x.strokeStyle = 'rgba(40,40,40,.22)';
  for (let i = 0; i < 9; i++) { let a = rand(0, w), b = rand(0, h); x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 7; j++) x.lineTo(a += rand(-18, 18), b += rand(5, 24)); x.stroke(); }
});
plaster.repeat.set(.22, .22);
const dirt = noiseTex(158, 50, (x, w, h) => { for (let i = 0; i < 700; i++) { const v = rand(80, 220) | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.beginPath(); x.ellipse(rand(0, w), rand(0, h), rand(1, 4), rand(1, 3), 0, 0, 7); x.fill(); } });
dirt.repeat.set(16, 12);
const planks = noiseTex(105, 26, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(0,0,0,${rand(0, .22)})`; x.fillRect(i * 64, 0, 64, h); x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(i * 64, 0, 4, h); } });
const tiles = noiseTex(110, 30, (x, w, h) => { for (let y = 0; y < 16; y++) for (let i = 0; i < 17; i++) { const v = rand(75, 135) | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 32 - (y % 2) * 16, y * 32, 30, 28); } });
tiles.repeat.set(12, 1.5);

const add = (g, m, x, y, z, parent = world) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const wallMat = mat({ map: plaster }), stone = mat({ color: gray(.74) }), wood = mat({ map: planks }), dark = mat({ color: gray(.2) }), pale = mat({ color: gray(.86) });
const ground = add(new THREE.PlaneGeometry(120, 90), mat({ map: dirt }), 0, 0, 0); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;

{ // 공장 정면
  const s = new THREE.Shape(); s.moveTo(-45, 0); s.lineTo(45, 0); s.lineTo(45, 6); s.lineTo(-45, 6); s.closePath();
  const hole = (a, b, c, d) => { const p = new THREE.Path(); p.moveTo(a, c); p.lineTo(a, d); p.lineTo(b, d); p.lineTo(b, c); p.closePath(); s.holes.push(p); };
  hole(...GATE, .001, 4.1); hole(...DOOR, .001, 2.35);
  add(new THREE.ExtrudeGeometry(s, { depth: .45, bevelEnabled: false }), wallMat, 0, 0, WALL - .45);
  const frame = (a, b, h, w) => { add(new THREE.BoxGeometry(w, h, .12), stone, a - w / 2, h / 2, WALL + .05); add(new THREE.BoxGeometry(w, h, .12), stone, b + w / 2, h / 2, WALL + .05); add(new THREE.BoxGeometry(b - a + w * 2, w, .16), stone, (a + b) / 2, h + w / 2, WALL + .06); };
  frame(...GATE, 4.1, .3); frame(...DOOR, 2.35, .18);
  const roof = add(new THREE.BoxGeometry(91, .16, 5), mat({ map: tiles }), 0, 6.9, WALL - 1.6); roof.rotation.x = .42;
  const plinth = mat({ color: gray(.5) });
  for (const [a, b] of [[-45, DOOR[0] - .18], [DOOR[1] + .18, GATE[0] - .3], [GATE[1] + .3, 45]]) add(new THREE.BoxGeometry(b - a, .5, .14), plinth, (a + b) / 2, .25, WALL + .04);
  for (const x of [-28, -24, -20, -16, -11.5, -8, 6.6, 10, 14, 18.5, 23, 27]) { // 덧창
    add(new THREE.BoxGeometry(1.15, 1.75, .06), dark, x, 3.4, WALL + .02);
    for (const k of [-1, 1]) { const q = add(new THREE.BoxGeometry(.58, 1.75, .06), wood, x + k * .88, 3.4, WALL + .09); q.rotation.y = -k * .12; }
    add(new THREE.BoxGeometry(1.4, .1, .22), stone, x, 2.46, WALL + .1);
  }
  add(new THREE.BoxGeometry(.8, 1.1, .02), pale, 5.2, 1.75, WALL + .02); // 벽보
  add(new THREE.BoxGeometry(.6, .8, .02), stone, -6, 1.8, WALL + .02);
}
const leaves = [-1, 1].map(k => { // 큰 나무문
  const p = new THREE.Group(); p.position.set(k < 0 ? GATE[0] : GATE[1], 0, WALL - .35); world.add(p);
  add(new THREE.BoxGeometry(2.18, 4.05, .09), wood, -k * 1.1, 2.03, 0, p);
  for (const y of [.6, 2, 3.4]) add(new THREE.BoxGeometry(2.1, .16, .13), dark, -k * 1.1, y, 0, p);
  return { p, k };
});
{ // 문 안쪽: 필름에 없는 곳
  const b = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 24), new THREE.MeshBasicMaterial({ color: 0x010101, side: THREE.BackSide, fog: false }));
  // 앞면은 비워 두고 벽에 뚫린 문이 그 자리를 맡는다
  b.geometry.setIndex([...b.geometry.index.array].filter((_, i) => i < 24 || i >= 30));
  b.position.set(0, 2.9, WALL - .5 - 12); world.add(b);
}
{ // 카메라 뒤쪽의 거리
  add(new THREE.BoxGeometry(110, 2.4, .4), wallMat, 0, 1.2, 9);
  add(new THREE.BoxGeometry(110, .14, .6), stone, 0, 2.45, 9);
  for (const [x, w, h] of [[-19, 9, 7], [-4, 11, 5.5], [13, 10, 8]]) {
    add(new THREE.BoxGeometry(w, h, 7), wallMat, x, h / 2, 16);
    const r = add(new THREE.ConeGeometry(w * .75, 2.4, 4), mat({ color: gray(.42) }), x, h + 1.2, 16); r.rotation.y = Math.PI / 4;
    for (let i = -1; i < 2; i++) add(new THREE.BoxGeometry(1, 1.5, .1), dark, x + i * w * .28, h - 1.7, 12.46);
  }
  const leaf = mat({ color: gray(.36) });
  for (const x of [-11, 4.5, 21]) {
    add(new THREE.CylinderGeometry(.14, .24, 4.4, 8), dark, x, 2.2, 10.6);
    for (let i = 0; i < 9; i++) add(new THREE.IcosahedronGeometry(rand(.7, 1.3), 1), leaf, x + rand(-1.4, 1.4), rand(4, 6.6), 10.6 + rand(-1, 1));
  }
}
const cine = makeCinematographe(mat({ vertexColors: true })); world.add(cine);

/* ---------- 사람들 ---------- */
const people = [], skin = mat({ vertexColors: true });
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
function route(side, door) {
  const x = door ? -4.2 + rand(-.15, .15) : 1.6 + rand(-1.6, 1.6), z = rand(-8, -3.2);
  return curve([[x, -23], [x, -15], [x, -11.3], [x + side * rand(.5, 1.4), -9.6], [side * rand(6, 8), z], [side * 21, z + rand(-1, 1.2)]]);
}
for (let i = 0; i < 38; i++) {
  const door = rnd() < .2, side = door ? (rnd() < .8 ? -1 : 1) : rnd() < .5 ? -1 : 1;
  const f = makeWorker(rnd, skin); f.outer = f.g;
  people.push({ f, c: route(side, door), t0: i / 38 * 24 - 5.5 + rand(-.4, .4), v: rand(1.35, 1.75), off: new THREE.Vector2(), look: 0 });
}
for (const [t0, side] of [[9, 1], [21, -1]]) people.push({ f: makeCyclist(rnd, skin), bike: true, c: route(side, false), t0, v: 2.6, off: new THREE.Vector2(), look: 0 });
people.forEach(p => { p.len = p.c.getLength(); world.add(p.f.outer); });
const dog = makeDog(skin), dogC = curve([[2.4, -22], [2.4, -12], [.5, -8.5], [-2.5, -7], [-1, -4.6], [2.5, -5.4], [3.5, -8], [7, -6], [21, -5]]), dogL = dogC.getLength();
world.add(dog.g);

const dust = (() => { // 문 안에 떠도는 필름 입자
  const n = 1400, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([rand(-7, 7), rand(.05, 4.6), rand(-34, -14)], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .018, transparent: true, opacity: .55, fog: false, depthWrite: false }));
  p.frustumCulled = false; world.add(p); return p;
})();
function label(lines, w, h, size) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024 * h / w; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${size}px "Nanum Myeongjo",AppleMyungjo,Batang,serif`;
  lines.forEach((l, i) => x.fillText(l, 512, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.6));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }));
}
const endText = label(['카메라는 이 안을 찍지 않았다'], 5, 1.2, 58); endText.position.set(1.6, 1.7, -29); world.add(endText);

const player = { x: 0, z: 0, yaw: 0, pitch: 0 };
const v3 = new THREE.Vector3(), tan = new THREE.Vector3();
const head = new THREE.Vector3(0, 1.6, 0);
let inside = false, doorOpen = 0;
function stepWorld(t) {
  const T = t % LOOP;
  let want = smooth(T, 0, 1.6) * (1 - smooth(T, 42.5, 45.5));
  if (inside && head.z < -9) want = 1; // 관객이 문 근처에 있으면 닫지 않는다
  doorOpen += (want - doorOpen) * .25;
  leaves.forEach(({ p, k }) => { p.rotation.y = -k * -1.75 * doorOpen; });
  for (const p of people) {
    const d = (T - p.t0) * p.v, o = p.f.outer;
    o.visible = d > 0 && d < p.len; if (!o.visible) { p.off.set(0, 0); continue; }
    p.c.getPointAt(d / p.len, v3); p.c.getTangentAt(d / p.len, tan);
    // 관객을 비켜 간다. 문틀을 뚫지 않도록 문 근처에서는 약하게
    const dx = v3.x - head.x, dz = v3.z - head.z, dist = Math.hypot(dx, dz);
    let tx = 0, tz = 0;
    if (inside && dist < 1.8) {
      const side = (tan.z * dx - tan.x * dz) >= 0 ? 1 : -1, k = (1.8 - dist) / 1.8 * 1.15 * (Math.abs(v3.z - WALL) < 1.2 ? .35 : 1);
      tx = tan.z * side * k; tz = -tan.x * side * k;
    }
    p.off.x += (tx - p.off.x) * .2; p.off.y += (tz - p.off.y) * .2;
    o.position.set(v3.x + p.off.x, 0, v3.z + p.off.y);
    o.rotation.y = Math.atan2(tan.x, tan.z);
    (p.bike ? poseCyclist : poseWorker)(p.f, d);
    // 가까이 가면 고개를 돌려 본다
    let a = Math.atan2(-dx, -dz) - o.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
    const l = dist < 4.5 && Math.abs(a) < 1.7 ? clamp(a, -1.1, 1.1) : 0;
    p.look += (l - p.look) * .18; p.f.head.rotation.y = p.look;
  }
  const dd = (T - 6) * 1.9; dog.g.visible = dd > 0 && dd < dogL;
  if (dog.g.visible) {
    dogC.getPointAt(dd / dogL, v3); dogC.getTangentAt(dd / dogL, tan);
    dog.g.position.set(v3.x, Math.abs(Math.sin(dd * 4)) * .04, v3.z); dog.g.rotation.y = Math.atan2(tan.x, tan.z);
    dog.legs.forEach((l, i) => { l.rotation.x = Math.sin(dd * 5 + (i === 0 || i === 3 ? 0 : Math.PI)) * .6; });
  }
  dust.material.opacity = inside ? .55 * smooth(-head.z, 10, 15) : 0; // 들어와야 보인다
  dust.position.set(Math.sin(t * .9) * .05, Math.sin(t * .6) * .06, Math.cos(t * .7) * .05);
  sun.intensity = 2.5 + (Math.random() - .5) * .16; // 필름의 깜빡임
}

/* ---------- 상영실 ---------- */
const room = new THREE.Scene(); room.background = new THREE.Color(0x050505);
const SH = 2.4, SW = SH * 4 / 3, FOV = 45, FULL = SH / 2 / Math.tan(FOV * Math.PI / 360);
const rt = new THREE.WebGLRenderTarget(960, 720, { type: THREE.HalfFloatType, samples: 4 });
const filmCam = new THREE.PerspectiveCamera(FOV, 4 / 3, .1, 120); filmCam.position.set(0, 1.6, 0);
const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: rt.texture }));
screenMesh.position.set(0, 1.6, 0); room.add(screenMesh);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(SW, 3), new THREE.MeshBasicMaterial({ transparent: true, opacity: .1, map: rt.texture })); // 바닥 반사
floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1.6); room.add(floor);
const vrText = label(['트리거를 당기면 안으로 들어갑니다'], 2.4, .4, 54); vrText.position.set(0, .22, .3); vrText.visible = false; room.add(vrText);

const rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(50, 1, .05, 150); camera.rotation.order = 'YXZ'; rig.add(camera);
const START = 4.6;
let mode = 'room', tween = 0, fov = 50;
function layout() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', () => { if (!renderer.xr.isPresenting) layout(); }); layout();
const roomDist = () => Math.max(START, SW * 1.12 / 2 / (Math.tan(25 * Math.PI / 180) * camera.aspect));

/* ---------- 들어가기와 나오기 ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
let hintTimer;
function hint(s) { $('hint').textContent = s; $('hint').style.opacity = 1; clearTimeout(hintTimer); hintTimer = setTimeout(() => { $('hint').style.opacity = 0; }, 9000); }
function setInside() {
  mode = 'world'; inside = true; Object.assign(player, { x: 0, z: 0, yaw: 0, pitch: 0 }); placeRig();
  $('play').hidden = $('back').hidden = false;
  hint(matchMedia('(pointer:coarse)').matches ? '왼쪽을 밀어 걷고 오른쪽을 밀어 둘러보세요. 문 안으로도 들어갈 수 있습니다' : 'WASD나 방향키로 걷고 드래그해 둘러보세요. 문 안으로도 들어갈 수 있습니다');
}
function enter() {
  if (mode !== 'room') return;
  $('intro').hidden = true; startSound(); $('c').focus();
  if (renderer.xr.isPresenting || matchMedia('(prefers-reduced-motion:reduce)').matches) return setInside();
  mode = 'dolly'; tween = 0;
}
async function leave() {
  if (mode !== 'world') return;
  $('fade').style.opacity = 1; await wait(renderer.xr.isPresenting ? 0 : 380);
  mode = 'room'; inside = false; fov = 50; head.set(0, 1.6, 0); placeRig();
  $('play').hidden = $('back').hidden = true; $('intro').hidden = false; $('fade').style.opacity = 0;
}
$('enter').onclick = enter; $('back').onclick = leave;

/* ---------- 이동 ---------- */
const keys = new Set();
addEventListener('keydown', e => { if (/^(Arrow|Key[WASD])/.test(e.code) && mode === 'world') { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } if (e.code === 'Escape') leave(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, drag = { id: null, x: 0, y: 0 };
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  if (mode !== 'world') return;
  cv.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstChild.style.transform = '';
  } else if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    let x = (e.clientX - stick.ox) / 45, y = (e.clientY - stick.oy) / 45; const l = Math.max(1, Math.hypot(x, y));
    stick.x = x / l; stick.y = y / l; $('stick').firstChild.style.transform = `translate(${stick.x * 45}px,${stick.y * 45}px)`;
  } else if (e.pointerId === drag.id) {
    player.yaw += (e.clientX - drag.x) * .0035; player.pitch = clamp(player.pitch + (e.clientY - drag.y) * .0035, -1.3, 1.3);
    drag.x = e.clientX; drag.y = e.clientY;
  }
});
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; } if (e.pointerId === drag.id) drag.id = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

const within = (x, [a, b], m) => x > a + m && x < b - m;
const R = .3;
function walkable(x, z) {
  if (z > 8.3 || z < -28 || Math.abs(x) > 17) return false;
  if (z < WALL + R && z > WALL - .45 - R) return within(x, GATE, R) || within(x, DOOR, R);
  if (z <= WALL - .45 - R) return Math.abs(x) < 7.4;
  return true;
}
function move(dx, dz) { // 벽을 따라 미끄러지도록 축별로 검사
  if (walkable(head.x + dx, head.z)) { player.x += dx; head.x += dx; }
  if (walkable(head.x, head.z + dz)) { player.z += dz; head.z += dz; }
}
function placeRig() {
  if (mode === 'world') {
    rig.position.set(player.x, 0, player.z); rig.rotation.y = renderer.xr.isPresenting ? player.yaw : 0;
    if (!renderer.xr.isPresenting) { camera.position.set(0, 1.6, 0); camera.rotation.set(player.pitch, player.yaw, 0); }
  } else {
    rig.rotation.y = 0; rig.position.set(0, 0, renderer.xr.isPresenting ? 3.4 : 0);
    if (!renderer.xr.isPresenting) camera.rotation.set(0, 0, 0);
  }
  rig.updateMatrixWorld(true);
}
let snapped = false;
function control(dt) {
  let mx = stick.x, mz = stick.y, yaw = player.yaw;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz--; if (keys.has('KeyS') || keys.has('ArrowDown')) mz++;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx--; if (keys.has('KeyD') || keys.has('ArrowRight')) mx++;
  if (renderer.xr.isPresenting) {
    camera.getWorldPosition(head); // xr.getCamera()는 rig 이동을 반영하지 않는다
    camera.getWorldDirection(tan); yaw = Math.atan2(-tan.x, -tan.z);
    let turn = 0;
    for (const s of renderer.xr.getSession().inputSources) {
      const a = s.gamepad?.axes; if (!a || a.length < 4) continue;
      if (s.handedness === 'left') { if (Math.hypot(a[2], a[3]) > .15) { mx += a[2]; mz += a[3]; } } else if (s.handedness === 'right') turn = a[2];
    }
    if (Math.abs(turn) > .7 && !snapped) { // 머리 위치를 축으로 30도씩 회전
      snapped = true; const d = -Math.sign(turn) * Math.PI / 6, ox = player.x - head.x, oz = player.z - head.z, c = Math.cos(d), s = Math.sin(d);
      player.x = head.x + ox * c + oz * s; player.z = head.z - ox * s + oz * c; player.yaw += d;
    } else if (Math.abs(turn) < .3) snapped = false;
  } else head.set(player.x, 1.6, player.z);
  const l = Math.hypot(mx, mz);
  if (l > .01) { const k = 2 * dt / Math.max(1, l), c = Math.cos(yaw), s = Math.sin(yaw); move((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
  placeRig();
}

/* ---------- VR ---------- */
navigator.xr?.isSessionSupported('immersive-vr').then(ok => { $('vr').hidden = !ok; }).catch(() => {});
$('vr').onclick = async () => {
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    startSound(); vrText.visible = true; await renderer.xr.setSession(s); placeRig();
    s.addEventListener('end', () => { vrText.visible = false; setTimeout(() => { player.yaw = 0; layout(); placeRig(); }, 0); });
  } catch (e) { $('credit').textContent = 'VR을 시작하지 못했습니다. 헤드셋 연결과 브라우저 권한을 확인해 주세요'; }
};
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i); c.addEventListener('select', enter); c.addEventListener('squeeze', leave); rig.add(c);
}

/* ---------- 소리: 영사기와 발걸음 ---------- */
let ac, master, projector, steps, hum, muted = false;
function startSound() {
  $('snd').hidden = false; if (ac) return ac.resume();
  ac = new AudioContext(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
  const loop = (len, fill, freq, type) => {
    const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); fill(d, ac.sampleRate);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0;
    s.connect(f).connect(g).connect(master); s.start(); return g.gain;
  };
  const hit = (d, at, len, amp) => { for (let i = 0; i < len; i++) d[(at + i) % d.length] += (Math.random() * 2 - 1) * amp * Math.exp(-i / len * 6); };
  projector = loop(1, (d, r) => { for (let i = 0; i < FPS; i++) { hit(d, i * r / FPS | 0, r * .03 | 0, .5); hit(d, (i + .45) * r / FPS | 0, r * .015 | 0, .2); } }, 1900, 'bandpass');
  steps = loop(4, (d, r) => { for (let i = 0; i < 70; i++) hit(d, Math.random() * d.length | 0, r * .07 | 0, .15 + Math.random() * .3); }, 700, 'lowpass');
  hum = loop(2, (d, r) => { for (let i = 0; i < d.length; i++) d[i] = Math.sin(i / r * 6.2832 * 48) * .5 + Math.sin(i / r * 6.2832 * 72.5) * .25; }, 200, 'lowpass');
}
$('snd').onclick = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; $('snd').textContent = muted ? '소리 켜기' : '소리 끄기'; $('snd').setAttribute('aria-pressed', muted); };
function mixSound() {
  if (!ac) return;
  const deep = inside ? smooth(-head.z, 11, 22) : 0, n = people.filter(p => p.f.outer.visible).length / 25, t = ac.currentTime;
  projector.setTargetAtTime(inside ? .1 * (1 - deep) : .4, t, .3); steps.setTargetAtTime(inside ? n * .7 * (1 - deep * .8) : 0, t, .3); hum.setTargetAtTime(deep * .6, t, .5);
}

/* ---------- 화면 ---------- */
const gx = $('grain').getContext('2d'), gd = gx.createImageData(320, 200);
function grain() {
  for (let i = 0; i < gd.data.length; i += 4) { const v = Math.random() * 255; gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = v; gd.data[i + 3] = 255; }
  gx.putImageData(gd, 0, 0);
  if (Math.random() < .12) { gx.fillStyle = '#fff'; gx.fillRect(Math.random() * 320, 0, 1, 200); }
}
let last = 0, clock = 7, frame = -1;
function render() {
  rig.updateMatrixWorld(true);
  if (mode === 'world') { cine.visible = Math.hypot(head.x, head.z) > 1.1; renderer.render(world, camera); return; }
  cine.visible = false;
  const xr = renderer.xr.enabled; renderer.xr.enabled = false;
  renderer.setRenderTarget(rt); renderer.render(world, filmCam); renderer.setRenderTarget(null); renderer.xr.enabled = xr;
  renderer.render(room, camera);
}
renderer.setAnimationLoop(now => {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt;
  const f = Math.floor(clock * FPS); // 세계는 16프레임, 시선은 자유롭게
  if (f !== frame) { frame = f; stepWorld(f / FPS); mixSound(); if (!renderer.xr.isPresenting) grain(); }
  if (mode === 'world') { control(dt); fov += (66 - fov) * Math.min(1, dt * 1.1); }
  else if (!renderer.xr.isPresenting) {
    let z = roomDist(), y = 1.22; fov = 50;
    if (mode === 'dolly') {
      tween = Math.min(1, tween + dt / 2.6); const k = tween * tween * (3 - 2 * tween);
      z += (FULL - z) * k; y += (1.6 - y) * k; fov = 50 + (FOV - 50) * k;
    }
    camera.position.set(0, y, z);
    if (tween === 1 && mode === 'dolly') setInside();
  }
  if (!renderer.xr.isPresenting) { camera.fov = fov; camera.updateProjectionMatrix(); }
  render();
});
placeRig();
window.demo = { player, head, renderer, camera, get mode() { return mode; }, set clock(v) { clock = v; }, people };
