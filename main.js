import * as THREE from 'three';
import { makeCinematographe } from './camera.js';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
// 필름 카메라: 원점에서 -z를 본다. 초점거리와 중심은 960x720 화면의 픽셀 단위
const F = 1960, CX = 480, YH = 325, H = 1.5, WALL = 12.3, HALL = 15.1;
const GATE = [-.157, 2.79], GATE_TOP = 3.42;
const FILM_FOV = 2 * Math.atan(360 / F) * 180 / Math.PI;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.xr.enabled = true;
const scene = new THREE.Scene(), room = new THREE.Group(), world = new THREE.Group(); scene.add(room, world); world.visible = false;

/* ---------- 필름: 위쪽은 원본 화면, 아래쪽은 거리와 윤곽 ---------- */
const video = document.createElement('video');
Object.assign(video, { src: './assets/film.mp4', muted: true, loop: true, playsInline: true, preload: 'auto' });
const film = new THREE.VideoTexture(video); film.colorSpace = THREE.NoColorSpace; film.generateMipmaps = false; film.minFilter = film.magFilter = THREE.LinearFilter;
const ready = () => { $('enter').disabled = false; $('enter').textContent = '안으로 들어가기'; };
video.addEventListener('canplay', ready, { once: true });
video.addEventListener('error', () => { $('credit').textContent = '필름을 불러오지 못했습니다. 새로고침해 주세요'; });
const play = () => video.play().catch(() => {}); play(); addEventListener('pointerdown', play);
document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });

const U = { film: { value: film }, fade: { value: 0 }, flick: { value: 1 }, deep: { value: 0 } };
const loader = new THREE.TextureLoader();
const img = n => { const t = loader.load('./assets/' + n); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };

// 필름이 본 시야 밖으로 갈수록 어두워진다
const LIGHT = `
float seen(vec3 p){
  float d=-p.z; vec2 o=max(vec2(0.),abs(p.xy-vec2(0.,1.5))-max(d,0.)*vec2(.232,.17));
  return exp(-length(o)/1.9)*smoothstep(.5,3.5,d);
}`;
const surface = (map, extra = '', more = {}) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, fade: U.fade, flick: U.flick, deep: U.deep, ...more },
  vertexShader: 'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform sampler2D map;uniform float fade,flick,deep;varying vec2 vUv;varying vec3 vP;${LIGHT}
  void main(){vec3 c=texture2D(map,vUv).rgb;float l=seen(vP);${extra} gl_FragColor=vec4(c*l*fade*flick,1.);}`,
});
{
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 6), surface(img('wall.jpg'), `if(vP.x>${GATE[0]}&&vP.x<${GATE[1]}&&vP.y<${GATE_TOP})discard;`));
  wall.position.set(0, 3, -WALL); wall.material.side = THREE.DoubleSide; world.add(wall);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 18.5), surface(img('ground.jpg'), 'if(vP.z<-12.3)l*=1.-deep;'));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -(15.5 - 3) / 2); world.add(ground);
  // 문 안쪽 지붕과 벽
  const w = 510 / F * HALL, h = 580 / F * HALL;
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(w * 3, h * 3), surface((t => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return t; })(img('hall.jpg')), 'vec2 e=max(vec2(0.),abs(vUv-.5)-.5);l=exp(-length(e)*26.)*(1.-deep);if(deep>.99)discard;'));
  const uv = hall.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3 - 1);
  hall.position.set((440 - CX) / F * HALL + w / 2, H + YH / F * HALL - h / 2, -HALL); world.add(hall);
  const night = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide })); world.add(night);
}

/* ---------- 사람들: 필름의 픽셀을 거리만큼 밀어낸 표면 ---------- */
{
  const nx = 239, ny = 179, n = nx * ny, cell = new Float32Array(n * 8), corner = new Float32Array(n * 12), idx = new Uint32Array(n * 6);
  for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) {
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b], k) => { cell.set([i, j], q * 8 + k * 2); corner.set([a, b, 0], q * 12 + k * 3); });
    const o = q * 4; idx.set([o, o + 2, o + 1, o + 1, o + 2, o + 3], q * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(corner, 3)); g.setAttribute('cell', new THREE.BufferAttribute(cell, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { film: U.film, fade: U.fade, flick: U.flick },
    vertexShader: `uniform sampler2D film;attribute vec2 cell;varying vec2 vI;varying vec3 vP;
    vec2 at(vec2 c){ // x: 거리, y: 사람인지
      vec2 h=c*2.+.5; float y=1.-(720.+h.y)/1080.;
      float d=texture2D(film,vec2(h.x/960.,y)).r*255., r=texture2D(film,vec2((h.x+480.)/960.,y)).r*255.;
      return vec2(15.2-(d-10.)/235.*8.6, r);
    }
    void main(){
      vec2 a=at(cell),b=at(cell+vec2(1,0)),c=at(cell+vec2(0,1)),d=at(cell+vec2(1,1)),me=at(cell+position.xy);
      float f=99.;
      if(a.y>70.)f=min(f,a.x); if(b.y>70.)f=min(f,b.x); if(c.y>70.)f=min(f,c.x); if(d.y>70.)f=min(f,d.x);
      if(f>50.){gl_Position=vec4(2.,2.,2.,1.);vI=vec2(0.);vP=vec3(0.);return;}
      float z=abs(me.x-f)>.16?f:me.x;            // 앞사람과 뒷사람 사이가 고무처럼 늘어나지 않게
      vec2 i=(cell+position.xy)*4.+1.;
      if(i.x<452.)z=min(z,${(WALL - .08).toFixed(2)});
      vec3 p=vec3((i.x-${CX}.)/${F}.*z,${H}-(i.y-${YH}.)/${F}.*z,-z); p.y=max(p.y,.012);
      vI=i;vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `uniform sampler2D film;uniform float fade,flick;varying vec2 vI;varying vec3 vP;
    void main(){
      float y=clamp(vI.y*.5,1.,358.),r=texture2D(film,vec2((480.+clamp(vI.x*.5,1.,478.))/960.,1.-(720.+y)/1080.)).r;
      if(r<.45)discard;
      vec3 v=cameraPosition-vP; float n=length(v);
      if(n<.75&&fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)>(n-.3)/.45)discard;
      // 필름이 보지 못한 뒷모습은 그림자로 남긴다
      float c=dot(normalize(v.xz),normalize(-vP.xz)),s=mix(.025,1.,smoothstep(-.15,.4,c));
      gl_FragColor=vec4(texture2D(film,vec2(vI.x/960.,1.-min(vI.y,718.)/1080.)).rgb*s*fade*flick,1.);
    }`,
  });
  const people = new THREE.Mesh(g, m); people.frustumCulled = false; world.add(people);
}

/* ---------- 돌아보면 있는 것: 촬영기와 빛 ---------- */
const machine = makeCinematographe(new THREE.MeshBasicMaterial({ vertexColors: true })); machine.material.color.setScalar(.35); world.add(machine);
const glow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fff'); g.addColorStop(.12, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(0, 1.55, -.2); s.scale.setScalar(.5); world.add(s); return s;
})();
const dust = (() => {
  const n = 700, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const z = 1 + Math.random() * 15; a.set([(Math.random() * 2 - 1) * z * .245, 1.5 + (Math.random() * 2 - 1) * z * .18, -z], i * 3); if (a[i * 3 + 1] < .05) a[i * 3 + 1] = .3 + Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .009, transparent: true, opacity: .4, depthWrite: false })); p.frustumCulled = false; world.add(p); return p;
})();
function label(text, w, h, size) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024 * h / w; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${size}px "Nanum Myeongjo",AppleMyungjo,Batang,serif`; x.fillText(text, 512, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
const endText = label('필름은 여기까지 보았다', 2.4, .5, 64); endText.position.set(1.3, 1.6, -HALL - .9); world.add(endText);

/* ---------- 떠 있는 스크린 ---------- */
const SH = 1.2, SW = 1.6;
const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.ShaderMaterial({
  uniforms: { film: U.film, flick: U.flick }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D film;uniform float flick;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(film,vec2(vUv.x,1./3.+.001+vUv.y*.6656)).rgb*flick,1.);}',
}));
screenMesh.position.y = H; room.add(screenMesh);
const vrText = label('트리거를 당기면 안으로 들어갑니다', 1.3, .16, 50); vrText.position.set(0, H - SH / 2 - .16, .02); vrText.visible = false; room.add(vrText);

const rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(40, 1, .05, 100); camera.rotation.order = 'YXZ'; rig.add(camera); scene.add(rig);
function layout() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { if (!renderer.xr.isPresenting) layout(); }); layout();

/* ---------- 들어가기와 나오기 ---------- */
const START = 5.6, player = { x: 0, z: 0, yaw: 0, pitch: 0 }, head = new THREE.Vector3(0, H, 0), tmp = new THREE.Vector3();
let mode = 'room', tween = 0, hintTimer;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function hint(s) { $('hint').textContent = s; $('hint').style.opacity = 1; clearTimeout(hintTimer); hintTimer = setTimeout(() => { $('hint').style.opacity = 0; }, 9000); }
function setWorld() {
  mode = 'world'; Object.assign(player, { x: 0, z: -START, yaw: 0, pitch: 0 }); $('play').hidden = $('back').hidden = false;
  hint(matchMedia('(pointer:coarse)').matches ? '왼쪽을 밀어 걷고 오른쪽을 밀어 둘러보세요. 사람들 사이로 들어갈 수 있습니다' : 'WASD나 방향키로 걷고 드래그해 둘러보세요. 사람들 사이로 들어갈 수 있습니다');
}
function enter() {
  if (mode !== 'room' || $('enter').disabled) return;
  play(); startSound(); $('intro').hidden = true; $('c').focus(); tween = 0;
  if (renderer.xr.isPresenting || calm) { U.fade.value = 0; room.visible = false; world.visible = true; setWorld(); } else mode = 'approach';
}
function leave() {
  if (mode !== 'world') return;
  mode = 'room'; room.visible = true; world.visible = false; U.fade.value = 0; head.set(0, H, 0); player.yaw = 0;
  $('play').hidden = $('back').hidden = true; $('intro').hidden = false;
}
$('enter').onclick = enter; $('back').onclick = leave;

/* ---------- 이동 ---------- */
const keys = new Set();
addEventListener('keydown', e => { if (/^(Arrow|Key[WASD])/.test(e.code) && mode === 'world') { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } if (e.code === 'Escape') leave(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, drag = { id: null, x: 0, y: 0 }, cv = $('c');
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
    const x = (e.clientX - stick.ox) / 45, y = (e.clientY - stick.oy) / 45, l = Math.max(1, Math.hypot(x, y));
    stick.x = x / l; stick.y = y / l; $('stick').firstChild.style.transform = `translate(${stick.x * 45}px,${stick.y * 45}px)`;
  } else if (e.pointerId === drag.id) {
    player.yaw += (e.clientX - drag.x) * .0035; player.pitch = clamp(player.pitch + (e.clientY - drag.y) * .0035, -1.3, 1.3); drag.x = e.clientX; drag.y = e.clientY;
  }
});
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; } if (e.pointerId === drag.id) drag.id = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function walkable(x, z) {
  if (z > 2 || z < -HALL + .6 || Math.abs(x) > 6) return false;
  return z > -WALL + .3 || (x > GATE[0] + .3 && x < GATE[1] - .3);
}
function move(dx, dz) {
  if (walkable(head.x + dx, head.z)) { player.x += dx; head.x += dx; }
  if (walkable(head.x, head.z + dz)) { player.z += dz; head.z += dz; }
}
let snapped = false;
function control(dt) {
  const xr = renderer.xr.isPresenting; let mx = stick.x, mz = stick.y, yaw = player.yaw;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz--; if (keys.has('KeyS') || keys.has('ArrowDown')) mz++;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx--; if (keys.has('KeyD') || keys.has('ArrowRight')) mx++;
  if (xr) {
    camera.getWorldPosition(head); camera.getWorldDirection(tmp); yaw = Math.atan2(-tmp.x, -tmp.z); // xr.getCamera()는 rig 이동을 반영하지 않는다
    let turn = 0;
    for (const s of renderer.xr.getSession().inputSources) {
      const a = s.gamepad?.axes; if (!a || a.length < 4) continue;
      if (s.handedness === 'left') { if (Math.hypot(a[2], a[3]) > .15) { mx += a[2]; mz += a[3]; } } else if (s.handedness === 'right') turn = a[2];
    }
    if (Math.abs(turn) > .7 && !snapped) {
      snapped = true; const d = -Math.sign(turn) * Math.PI / 6, ox = player.x - head.x, oz = player.z - head.z, c = Math.cos(d), s = Math.sin(d);
      player.x = head.x + ox * c + oz * s; player.z = head.z - ox * s + oz * c; player.yaw += d;
    } else if (Math.abs(turn) < .3) snapped = false;
  } else head.set(player.x, H, player.z);
  const l = Math.hypot(mx, mz);
  if (l > .01) { const k = 1.6 * dt / Math.max(1, l), c = Math.cos(yaw), s = Math.sin(yaw); move((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
}

/* ---------- VR: 가능하면 실제 방 안에 스크린을 띄운다 ---------- */
let xrMode = null;
if (navigator.xr) (async () => {
  for (const m of ['immersive-ar', 'immersive-vr']) if (await navigator.xr.isSessionSupported(m).catch(() => false)) { if (m === 'immersive-vr' || /Quest|Oculus|Vision|Android XR/i.test(navigator.userAgent)) { xrMode = m; break; } }
  $('vr').hidden = !xrMode;
})();
$('vr').onclick = async () => {
  try {
    const s = await navigator.xr.requestSession(xrMode, { optionalFeatures: ['local-floor'] });
    play(); startSound(); vrText.visible = true; await renderer.xr.setSession(s);
    s.addEventListener('end', () => { vrText.visible = false; setTimeout(() => { player.yaw = 0; layout(); }, 0); });
  } catch (e) { $('credit').textContent = 'VR을 시작하지 못했습니다. 헤드셋 연결과 브라우저 권한을 확인해 주세요'; }
};
for (let i = 0; i < 2; i++) { const c = renderer.xr.getController(i); c.addEventListener('select', enter); c.addEventListener('squeeze', leave); rig.add(c); }

/* ---------- 소리 ---------- */
let ac, master, projector, steps, muted = false;
function startSound() {
  $('snd').hidden = false; if (ac) return ac.resume();
  ac = new AudioContext(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
  const loop = (len, fill, freq, type) => {
    const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate); fill(b.getChannelData(0), ac.sampleRate);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0;
    s.connect(f).connect(g).connect(master); s.start(); return g.gain;
  };
  const hit = (d, at, len, amp) => { for (let i = 0; i < len; i++) d[(at + i) % d.length] += (Math.random() * 2 - 1) * amp * Math.exp(-i / len * 6); };
  projector = loop(1, (d, r) => { for (let i = 0; i < 16; i++) { hit(d, i * r / 16 | 0, r * .03 | 0, .5); hit(d, (i + .45) * r / 16 | 0, r * .015 | 0, .2); } }, 1900, 'bandpass');
  steps = loop(4, (d, r) => { for (let i = 0; i < 80; i++) hit(d, Math.random() * d.length | 0, r * .07 | 0, .15 + Math.random() * .3); }, 700, 'lowpass');
}
$('snd').onclick = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; $('snd').textContent = muted ? '소리 켜기' : '소리 끄기'; $('snd').setAttribute('aria-pressed', muted); };

/* ---------- 화면 ---------- */
const gx = $('grain').getContext('2d'), gd = gx.createImageData(320, 200);
function grain() {
  for (let i = 0; i < gd.data.length; i += 4) { const v = Math.random() * 255; gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = v; gd.data[i + 3] = 255; }
  gx.putImageData(gd, 0, 0);
}
const ease = k => k * k * (3 - 2 * k), rad = Math.PI / 360;
let last = 0, tick = 0;
renderer.setAnimationLoop(now => {
  const dt = Math.min(.05, (now - last) / 1000 || 0), xr = renderer.xr.isPresenting; last = now;
  if (now - tick > 62) {
    tick = now; if (!xr) grain();
    const t = video.currentTime, d = video.duration || 37; // 끝과 처음을 어둠으로 잇는다
    U.flick.value = (.97 + Math.random() * .05) * smooth(t, 0, .5) * (1 - smooth(t, d - .6, d - .05));
    glow.material.opacity = .75 + Math.random() * .2;
    if (ac) { const w = mode !== 'room'; projector.setTargetAtTime(w ? .06 + .3 / (1 + Math.hypot(head.x, head.z)) : .35, ac.currentTime, .3); steps.setTargetAtTime(w ? .75 : 0, ac.currentTime, .5); }
  }
  if (mode === 'world') {
    control(dt); U.fade.value = Math.min(1, U.fade.value + dt / (xr ? 1.4 : .6));
    U.deep.value = smooth(-head.z, 13, 14.1); endText.material.opacity = U.deep.value; endText.visible = U.deep.value > 0;
    rig.position.set(player.x, 0, player.z); rig.rotation.y = xr ? player.yaw : 0;
    if (!xr) { camera.position.set(0, H, 0); camera.rotation.set(player.pitch, player.yaw, 0); camera.fov = 62; }
  } else if (xr) { rig.position.set(0, 0, 2); rig.rotation.y = 0; }
  else {
    rig.position.set(0, 0, 0); rig.rotation.y = 0; camera.rotation.set(0, 0, 0);
    if (mode === 'pass') { // 필름 카메라의 자리에서 시작해 거리로 걸어 들어간다
      tween = Math.min(1, tween + dt / 4); const k = ease(tween);
      camera.fov = FILM_FOV + (62 - FILM_FOV) * k; camera.position.set(0, H, -START * k); head.set(0, H, -START * k);
      if (tween === 1) setWorld();
    } else {
      if (mode === 'approach') tween = Math.min(1, tween + dt / 2.2);
      const k = mode === 'approach' ? ease(tween) : 0, r0 = Math.min(.6, camera.aspect * .69), r = r0 + (1 - r0) * k;
      camera.fov = 40 + (FILM_FOV - 40) * k; const dist = SH / 2 / (Math.tan(camera.fov * rad) * r);
      camera.position.set(0, H - .13 * SH / r0 * (1 - k), dist);
      if (tween === 1 && mode === 'approach') { mode = 'pass'; tween = 0; room.visible = false; world.visible = true; U.fade.value = 1; U.deep.value = 0; endText.visible = false; }
    }
  }
  if (!xr) camera.updateProjectionMatrix();
  glow.visible = machine.visible = mode === 'world' && Math.hypot(head.x, head.z) > .8;
  dust.position.y = Math.sin(now / 2600) * .06; dust.position.x = Math.sin(now / 3700) * .06;
  renderer.render(scene, camera);
});
window.demo = { U, player, head, video, renderer, get mode() { return mode; } };
