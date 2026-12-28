import * as THREE from 'three';
import { makeCinematographe, makeBrothers, groundShadow } from './camera.js?v=12';
import { buildStreet } from './street.js?v=12';
import { makeStories } from './stories.js?v=12';
import { makeWalkers } from './walkers.js?v=12';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
// 필름 카메라: 원점에서 -z를 본다. 초점거리와 중심은 960x720 화면의 픽셀 단위
const F = 1960, CX = 480, YH = 325, H = 1.5, WALL = 12.3, HALL = 15.1;
const GATE = [-.157, 2.79], GATE_TOP = 3.42;
const FILM_FOV = 2 * Math.atan(360 / F) * 180 / Math.PI;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
let dpr = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(dpr);
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
renderer.setClearColor(0x000000, 0);
renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(.9);
const scene = new THREE.Scene(), room = new THREE.Group(), world = new THREE.Group(); scene.add(room, world); world.visible = false;

/* ---------- 필름: 위쪽은 원본 화면, 아래쪽은 거리와 윤곽 ---------- */
const video = document.createElement('video');
Object.assign(video, { src: './assets/film.mp4?v=12', muted: true, loop: true, playsInline: true, preload: 'auto' });
const film = new THREE.VideoTexture(video); film.colorSpace = THREE.NoColorSpace; film.generateMipmaps = false; film.minFilter = film.magFilter = THREE.LinearFilter;
const ready = () => { $('enter').disabled = false; $('enter').textContent = '영화 속으로 들어가기'; };
video.addEventListener('canplay', ready, { once: true });
video.addEventListener('error', () => { $('credit').textContent = '필름을 불러오지 못했습니다. 새로고침해 주세요'; });
const play = () => video.play().catch(() => {}); play(); addEventListener('pointerdown', play);
document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });

const U = { film: { value: film }, fade: { value: 0 }, flick: { value: 1 }, deep: { value: 0 }, show: { value: 1 }, me: { value: new THREE.Vector3() } };
const loader = new THREE.TextureLoader();
const img = n => { const t = loader.load('./assets/' + n + '?v=12'); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };

const street = buildStreet({ WALL, GATE, GATE_TOP, img, flick: U.flick, fade: U.fade }); world.add(street.group); scene.fog = street.fog;
{
  const plain = (map, body, o = {}) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, fade: U.fade, flick: U.flick, deep: U.deep }, vertexShader: 'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D map;uniform float fade,flick,deep;varying vec2 vUv;varying vec3 vP;void main(){vec4 t=texture2D(map,vUv);float l=1.,a=1.;${body} gl_FragColor=vec4(t.rgb*l*fade*flick,a);}`, ...o });
  const w = 510 / F * HALL, h = 580 / F * HALL, t = img('hall.jpg'); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plain(t, 'vec2 e=smoothstep(vec2(0.),vec2(.07,.1),vUv)*smoothstep(vec2(0.),vec2(.07,.1),1.-vUv);l=mix(.12,1.,e.x*e.y)*(1.-deep);if(deep>.99)discard;'));
  const hx = (440 - CX) / F * HALL + w / 2; hall.position.set(hx, H + YH / F * HALL - h / 2, -HALL); world.add(hall);
  // 필름이 비스듬히 놓친 헛간의 나머지: 판자벽, 기둥, 들보
  const pl = street.planks.clone(); pl.repeat.set(3, 1); pl.needsUpdate = true;
  const shed = plain(pl, 'l=(.36+.3*smoothstep(3.6,1.,vP.y)*smoothstep(-15.2,-12.3,vP.z))*(1.-deep*.97);'), beam = plain(street.planks, 'l=1.45*(1.-deep*.97);');
  const slab = (m, a, b, c, x, y, z, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); o.rotation.z = rz; world.add(o); };
  slab(shed, 8, 5.4, .05, hx - w / 2 - 4, 2.7, -HALL - .03); slab(shed, 8, 5.4, .05, hx + w / 2 + 4, 2.7, -HALL - .03); slab(shed, 18, 1.8, .05, hx, 4.9, -HALL - .05);
  slab(shed, .05, 5.4, 2.6, -5.5, 2.7, -13.75); slab(shed, .05, 5.4, 2.6, 7.9, 2.7, -13.75);
  for (const x of [-2.4, -.62, 3.35, 5.4]) { slab(beam, .16, 5, .16, x, 2.5, -HALL + .2); slab(beam, .1, 1.5, .1, x + .45, 3.35, -HALL + .2, -.7); }
  for (const x of [-4, -1.6, .2, 2, 3.8, 6]) slab(beam, .11, .16, 2.7, x, 3.62, -13.75);
  // 문 안쪽의 어둠. 앞면은 벽의 문이 대신한다
  const b = new THREE.BoxGeometry(16, 5.3, 12); b.setIndex([...b.index.array].filter((_, i) => i < 24 || i >= 30));
  const inner = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: 0x040404, side: THREE.BackSide, fog: false })); inner.position.set(0, 2.5, -WALL - 6.02); world.add(inner);
}

/* ---------- 사람들: 필름의 픽셀을 거리만큼 밀어낸 표면 ---------- */
const people = new THREE.Group(); world.add(people);
{
  const nx = 160, ny = 120, n = nx * ny, cell = new Float32Array(n * 16), corner = new Float32Array(n * 24), idx = new Uint32Array(n * 12);
  for (let q = 0; q < n * 2; q++) { // 뒤쪽 층을 먼저 그리고 앞쪽 층을 그 위에
    const c = q % n, L = q < n ? 1 : 0, i = c % nx, j = c / nx | 0;
    for (let k = 0; k < 4; k++) { cell.set([i, j], q * 8 + k * 2); corner.set([k & 1, k >> 1, L], q * 12 + k * 3); }
    const o = q * 4; idx.set([o, o + 2, o + 1, o + 1, o + 2, o + 3], q * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(corner, 3)); g.setAttribute('cell', new THREE.BufferAttribute(cell, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  // 한 칸에 앞사람과 뒷사람이 함께 있으면 두 장으로 나눠 그리고, 경계는 픽셀에서 가른다
  const TURN = 2, turn = { value: new THREE.DataTexture(new Uint8Array(24 * 4), 24, 1) }, at = { value: 0 }; let rows = 1; turn.value.needsUpdate = true;
  fetch('./assets/turn.bin?v=12').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => { rows = b.byteLength / 96; const t = new THREE.DataTexture(new Uint8Array(b), 24, rows); t.needsUpdate = true; turn.value = t; }).catch(() => {});
  const vert = shadow => `uniform sampler2D film,range;uniform vec3 eye;attribute vec2 cell;varying vec2 vI;varying vec3 vP;varying vec2 vCut;
    float Z(float c){return 15.2-(c*255.-10.)/235.*8.6;}
    vec2 at(vec2 c){ vec2 h=clamp(c*3.+.5,vec2(.5),vec2(479.5,359.5)); return vec2(Z(texture2D(film,vec2(h.x/960.,1.-(720.+h.y)/1080.)).r),0.); }
    void main(){
      vec4 r=texture2D(range,(cell+.5)/vec2(160.,120.)); float who=r.b; if(r.g==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float me=at(cell+position.xy).x,lo=Z(r.g),hi=Z(r.r);
      bool two=hi-lo>.13; float mid=(lo+hi)*.5,z=me; vCut=vec2(0.);
      if(position.z>.5){ if(!two){gl_Position=vec4(2.,2.,2.,1.);return;} vCut=vec2(-1.,mid); z=z>hi-.07?z:hi; who=r.a; }
      else if(two){ vCut=vec2(1.,mid); z=z<lo+.07?z:lo; } else z=clamp(z,lo-.05,hi+.05);
      vec2 i=(cell+position.xy)*6.+1.;
      if(i.x<452.)z=min(z,${(WALL - .08).toFixed(2)});
      vec3 p=vec3((i.x-${CX}.)/${F}.*z,${H}-(i.y-${YH}.)/${F}.*z,-z); p.y=max(p.y,.02);
      if(who>0.){ // 몸의 중심을 축으로 관람자 쪽으로 돌아선다. 원래 카메라 자리에서 보면 필름 그대로다
        float X=(cell.x*6.+4.+(who*255.-128.)*${TURN}.-${CX}.)/${F}.*z,dx=p.x-X; vec2 e=vec2(eye.x-X,eye.z+z); float a=atan(e.x,abs(e.y))*(e.y<0.?-1.:1.)-atan(-X,z);
        a=clamp(a,-1.1,1.1)*smoothstep(.5,1.6,length(e)); p.x=X+dx*cos(a); p.z-=dx*sin(a); if(i.x<452.)p.z=max(p.z,-${(WALL - .08).toFixed(2)});
      }
      vI=i;vP=p;${shadow ? 'if(hi>12.2){gl_Position=vec4(2.,2.,2.,1.);return;} p=vec3(p.x+p.y*.55,.03,p.z-p.y*.62);' : ''}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const cut = `uniform sampler2D film;uniform float show;varying vec2 vI;varying vec3 vP;varying vec2 vCut;
    float cut(){ vec2 h=clamp(vI*.5,vec2(1.),vec2(478.5,358.5)); float y=1.-(720.+h.y)/1080.;
      float m=texture2D(film,vec2((480.+h.x)/960.,y)).r; if(m<.4)discard;
      if(vCut.x!=0.){float z=15.2-(texture2D(film,vec2(h.x/960.,y)).r*255.-10.)/235.*8.6; if((z-vCut.y)*vCut.x>0.)discard;}
      return smoothstep(.4,.68,m)*min(smoothstep(10.,40.,vI.x),1.-smoothstep(902.,936.,vI.x))*show; }`; // 필름 가장자리에서는 서서히 나타난다
  // 칸마다 가장 가까운 거리와 먼 거리를 프레임당 한 번만 구해 둔다
  const target = new THREE.WebGLRenderTarget(nx, ny, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const pre = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { film: U.film, turn, at }, blending: THREE.NoBlending, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D film,turn;uniform float at;
      float who(float d,float x){ if(d<=0.)return 0.; float z=d*255.,best=9.,o=0.; for(int k=0;k<24;k++){vec4 q=texture2D(turn,vec2((float(k)+.5)/24.,at))*255.; if(q.b<.5)break;
        float cx=(q.r*256.+q.g)/32.,w=q.b*2.+6.,e=abs(x-cx),s=abs(z-1.5-q.a)/8.+e/w*.3; if(e<w&&s<best){best=s;o=cx;}} return best<1.2?clamp((o-x)/${TURN}.+128.,1.,255.)/255.:0.; }
      void main(){vec2 c=floor(gl_FragCoord.xy);float a=1.,b=0.;
      for(int k=0;k<9;k++){vec2 h=clamp((c+vec2(float(k%3),float(k/3))*.5)*3.+.5,vec2(.5),vec2(479.5,359.5));float y=1.-(720.+h.y)/1080.;
        if(texture2D(film,vec2((h.x+480.)/960.,y)).r>.2){float d=max(texture2D(film,vec2(h.x/960.,y)).r,.004);a=min(a,d);b=max(b,d);}}
      float x=c.x*6.+4.; gl_FragColor=b>0.?vec4(a,b,who(b,x),who(a,x)):vec4(0.);}` }));
  const preScene = new THREE.Scene(), preCam = new THREE.Camera(); pre.frustumCulled = false; preScene.add(pre);
  people.userData.prepare = () => { U.me.value.copy(head); at.value = (Math.min(rows - 1, Math.floor(video.currentTime * 36 + .01)) + .5) / rows; const x = renderer.xr.enabled, t = renderer.getRenderTarget(); renderer.xr.enabled = false; renderer.setRenderTarget(target); renderer.render(preScene, preCam); renderer.setRenderTarget(t); renderer.xr.enabled = x; };
  const uni = { eye: U.me, range: { value: target.texture }, film: U.film, fade: U.fade, flick: U.flick, show: U.show };
  const body = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: uni, vertexShader: vert(false), fragmentShader: `${cut}uniform float fade,flick;
    vec3 T(vec2 i){return texture2D(film,vec2(i.x/960.,1.-clamp(i.y,2.,716.)/1080.)).rgb;}
    void main(){ float al=cut(); vec3 v=cameraPosition-vP; if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(.8,1.7,length(v))||al<.02)discard;
      vec3 col=T(vI);
      // 뒤에서 보면 옷은 그대로 두고, 얼굴 높이는 머리카락 색으로 뭉갠다
      float back=1.-smoothstep(-.2,.15,dot(normalize(v.xz),normalize(-vP.xz)));
      if(back>0.){vec3 s=vec3(0.);for(int k=0;k<10;k++){float a=float(k)*2.4,q=5.+float(k)*2.6;s+=T(vI+vec2(cos(a),sin(a)*1.5)*q);}col=mix(col,mix(col*.86,s*.1*.42,smoothstep(1.2,1.34,vP.y)),back);}
      gl_FragColor=vec4(col*fade*flick,al); }` }));
  const gs = new THREE.BufferGeometry(); gs.setAttribute('position', g.attributes.position); gs.setAttribute('cell', g.attributes.cell); gs.setIndex(g.index); gs.setDrawRange(n * 6, n * 6);
  const shade = new THREE.Mesh(gs, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, uniforms: uni, vertexShader: vert(true), fragmentShader: `${cut}void main(){gl_FragColor=vec4(vec3(1.-.5*cut()),1.);}` }));
  shade.renderOrder = 2; body.renderOrder = 3; body.frustumCulled = shade.frustumCulled = false; people.add(shade, body);
}

/* ---------- 돌아보면 있는 것: 촬영기와 빛 ---------- */
const machine = makeCinematographe(new THREE.MeshBasicMaterial({ vertexColors: true }));  world.add(machine);
const brothers = makeBrothers(); machine.add(brothers, groundShadow(brothers), groundShadow(machine));
function label(text, w, h, size) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024 * h / w; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${size}px "Nanum Myeongjo",AppleMyungjo,Batang,serif`; x.fillText(text, 512, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
const endText = label('필름은 여기까지 보았다', 2.4, .5, 64); endText.position.set(1.3, 1.6, -HALL + .06); world.add(endText);

/* ---------- 떠 있는 스크린 ---------- */
const SH = 1.2, SW = 1.6;
const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.ShaderMaterial({
  uniforms: { film: U.film, flick: U.flick }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D film;uniform float flick;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(film,vec2(vUv.x,1./3.+.001+vUv.y*.6656)).rgb*flick,1.);}',
}));
screenMesh.position.y = H; room.add(screenMesh);
const vrText = label('트리거를 당기면 영화 속으로 들어갑니다', 1.3, .16, 50); vrText.position.set(0, H - SH / 2 - .16, .02); vrText.visible = false; room.add(vrText);

const rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(40, 1, .08, 130); camera.rotation.order = 'YXZ'; rig.add(camera); scene.add(rig);
function layout() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { if (!renderer.xr.isPresenting) layout(); }); layout();

/* ---------- 들어가기와 나오기 ---------- */
const START = 5.6, player = { x: 0, z: 0, yaw: 0, pitch: 0 }, head = new THREE.Vector3(0, H, 0), tmp = new THREE.Vector3();
let mode = 'room', tween = 0, hintTimer;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function hint(s) { $('hint').textContent = s; $('hint').style.opacity = 1; clearTimeout(hintTimer); hintTimer = setTimeout(() => { $('hint').style.opacity = 0; }, 9000); }
function setWorld() {
  mode = 'world'; Object.assign(player, { x: 0, z: -START, yaw: 0, pitch: 0 }); $('play').hidden = $('back').hidden = $('pad').hidden = $('tale').hidden = false;
  hint(matchMedia('(pointer:coarse)').matches ? '화살표 버튼으로 걷고, 흰 표지를 따라가면 이야기가 나옵니다' : '화살표 버튼이나 WASD로 걸어 보세요. 흰 표지를 따라가면 이야기가 나옵니다');
}
function enter() {
  if (mode !== 'room' || $('enter').disabled) return;
  play(); startSound(); $('intro').hidden = true; $('c').focus(); tween = 0;
  if (renderer.xr.isPresenting || calm) { U.fade.value = 0; room.visible = false; world.visible = true; setWorld(); } else mode = 'approach';
}
function leave() {
  if (mode !== 'world') return;
  mode = 'room'; room.visible = true; world.visible = false; U.fade.value = 0; head.set(0, H, 0); player.yaw = 0;
  $('play').hidden = $('back').hidden = $('pad').hidden = $('tale').hidden = $('next').hidden = true; release(); stories.close(); $('intro').hidden = false;
}
$('enter').onclick = enter; $('back').onclick = leave;

/* ---------- 이동 ---------- */
const keys = new Set();
addEventListener('keydown', e => { if (/^(Arrow|Key[WASD])/.test(e.code) && mode === 'world') { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } if (e.code === 'Escape') leave(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => release());
// 이동 버튼: 누르고 있는 동안 걷는다
const pads = [...$('pad').children];
function release() { keys.clear(); pads.forEach(b => b.classList.remove('on')); }
for (const b of pads) {
  const set = on => { on ? keys.add(b.dataset.k) : keys.delete(b.dataset.k); b.classList.toggle('on', on); }, off = () => set(false);
  b.addEventListener('pointerdown', e => { if (e.button) return; b.setPointerCapture(e.pointerId); set(true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, off);
  b.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); set(true); } });
  b.addEventListener('keyup', e => { if (e.code === 'Enter' || e.code === 'Space') off(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
}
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
  if (z > 6.4 || z < -HALL + .6 || Math.abs(x) > 24) return false;
  if (Math.hypot(x + .35, z - .25) < 1.05 && Math.hypot(x + .35, z - .25) < Math.hypot(head.x + .35, head.z - .25)) return false; // 형제와 촬영기를 뚫고 지나가지 않는다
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
$('snd').onclick = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; $('snd').textContent = muted ? '소리 켜기' : '소리 끄기'; stories.voice(!muted); $('snd').setAttribute('aria-pressed', muted); };

/* ---------- 화면 ---------- */
const ease = k => k * k * (3 - 2 * k), rad = Math.PI / 360;
const stories = makeStories({ $, fade: U.fade }); world.add(stories.group);
$('tale').onclick = () => { const on = stories.toggle(); $('tale').textContent = on ? '이야기 끄기' : '이야기 켜기'; $('tale').setAttribute('aria-pressed', on); };
let clock = 0, before = 0, laps = 0, walkers = null;
makeWalkers({ url: n => './assets/' + n + '?v=12', U }).then(w => { walkers = w; world.add(w.group); });
let last = 0, tick = 0, slow = 0, seen = 0;
renderer.setAnimationLoop(now => {
  const dt = Math.min(.05, (now - last) / 1000 || 0), xr = renderer.xr.isPresenting;
  if (!xr && last && now - last < 200) { // 느린 기기에서는 해상도를 낮춰 부드러움을 지킨다
    seen++; if (now - last > 24) slow++;
    if (seen >= 90) { if (slow > 40 && dpr > .8) { dpr = Math.max(.75, dpr * .8); renderer.setPixelRatio(dpr); layout(); } seen = slow = 0; }
  }
  last = now;
  if (now - tick > 62) {
    tick = now;
    const t = video.currentTime, d = video.duration || 37; // 끝과 처음을 어둠으로 잇는다
    U.flick.value = .985 + Math.random() * .02;
    if (ac) { const w = mode !== 'room'; projector.setTargetAtTime(w ? .06 + .3 / (1 + Math.hypot(head.x, head.z)) : .35, ac.currentTime, .3); steps.setTargetAtTime(w ? .75 : 0, ac.currentTime, .5); }
  }
  { // 거리의 시계는 필름을 부드럽게 따라가고, 필름이 처음으로 돌아가도 이어진다
    const d = video.duration || 36.5, t = video.currentTime; if (!video.paused) clock = (clock + dt) % d;
    let e = t - clock; if (e > d / 2) e -= d; if (e < -d / 2) e += d; clock = (clock + (Math.abs(e) > .4 ? e : e * Math.min(1, dt * 3)) + d) % d;
    if (clock < before - d / 2) laps++; else if (clock > before + d / 2) laps = Math.max(0, laps - 1); before = clock;
    walkers?.set(clock + laps * d, head); U.show.value = smooth(t, 0, .7) * (1 - smooth(t, d - .8, d - .05));
  }
  if (mode === 'world') {
    control(dt); stories.update(now, head, xr ? Math.atan2(-tmp.x, -tmp.z) : player.yaw, xr); U.fade.value = Math.min(1, U.fade.value + dt / (xr ? 1.4 : .6));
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
  machine.visible = mode === 'world' && Math.hypot(head.x, head.z) > .5; brothers.material.color.setScalar(U.fade.value); machine.material.color.setScalar(U.fade.value);
  if (world.visible) people.userData.prepare();
  renderer.render(scene, camera);
});
window.demo = { get walkers() { return walkers; }, U, people, player, head, video, renderer, get mode() { return mode; } };
