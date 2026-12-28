import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
// 회색 값을 정점 색으로 넣고 위치를 구워, 인물 하나를 적은 수의 메시로 합친다
function part(g, gray, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(M);
  const c = new THREE.Color().setScalar(gray).convertSRGBToLinear();
  const a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i++) a[i] = c.r;
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const mesh = (parts, mat) => new THREE.Mesh(mergeGeometries(parts), mat);

// 촬영기와 삼각대: 돌아보면 보인다
export function makeCinematographe(mat) {
  const p = [part(box(.2, .3, .16), .3, 0, 1.55, 0), part(box(.13, .15, .11), .22, 0, 1.78, 0), part(cyl(.035, .035, .08), .5, 0, 1.55, -.11, Math.PI / 2), part(cyl(.01, .01, .16), .6, .16, 1.52, .05, 0, 0, Math.PI / 2), part(box(.28, .04, .24), .2, 0, 1.38, 0)];
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; p.push(part(cyl(.02, .016, 1.46), .28, Math.sin(a) * .27, .69, Math.cos(a) * .27, -Math.cos(a) * .36, 0, Math.sin(a) * .36)); }
  return mesh(p, mat);
}

// 뤼미에르 형제를 상상해 세운 모형. 실제 얼굴을 흉내 내지 않고 이목구비를 비워 둔다
export function makeBrothers() {
  const p = [], V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  const add = (g, gray, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => p.push(part(g, gray, x, y, z, rx, ry, rz, sx, sy, sz));
  const ball = (r, gray, x, y, z, sx = 1, sy = 1, sz = 1) => add(new THREE.SphereGeometry(r, 20, 14), gray, x, y, z, 0, 0, 0, sx, sy, sz);
  const limb = (a, b, r0, r1, gray) => { // 두 점을 잇는 팔다리
    const d = b.clone().sub(a), e = EU.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize())).clone(), m = a.clone().add(b).multiplyScalar(.5);
    add(cyl(r1, r0, d.length(), 14), gray, m.x, m.y, m.z, e.x, e.y, e.z); ball(r1 * 1.02, gray, b.x, b.y, b.z);
  };
  function man(x, z, { coat, vest, trousers, hat, lean, L, R, step }) {
    const at = (a, y, c) => V(x + a, y, z + c - lean * Math.max(0, y - .85));
    for (const s of [-1, 1]) { const f = s * step; limb(at(s * .1, .92, 0), at(s * .11, .5, f * .5 - .03), .095, .07, trousers); limb(at(s * .11, .5, f * .5 - .03), at(s * .12, .08, f), .07, .055, trousers); ball(.06, .1, x + s * .12, .035, z + f - .05, .85, .6, 2); }
    const prof = [[.2, .66], [.205, .8], [.185, .98], [.175, 1.08], [.195, 1.22], [.205, 1.34], [.17, 1.43], [.07, 1.485], [0, 1.49]].map(v => new THREE.Vector2(v[0], v[1])), body = new THREE.LatheGeometry(prof, 28);
    body.scale(1.05, 1, .72); { const a = body.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - lean * Math.max(0, a.getY(i) - .85)); body.computeVertexNormals(); } add(body, coat, x, 0, z);
    { // 외투 사이로 보이는 조끼와 깃, 단추
      const f = y => { let i = prof.findIndex(v => v.y >= y), a = prof[i - 1], b = prof[i]; return (a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)) * .72; }, strip = (rows, gray, out) => { const q = []; for (let i = 0; i + 1 < rows.length; i++) { const [y0, a0, b0] = rows[i], [y1, a1, b1] = rows[i + 1], P = (u, y) => { const r = f(y) / .72 * 1.05; return at(u, y, -f(y) * Math.sqrt(Math.max(0, 1 - u * u / r / r)) - out).toArray(); }; q.push(...P(a0, y0), ...P(a1, y1), ...P(b0, y0), ...P(b0, y0), ...P(a1, y1), ...P(b1, y1)); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); add(g, gray, 0, 0, 0); };
      strip([[1.0, -.008, .008], [1.1, -.03, .03], [1.22, -.048, .048], [1.34, -.062, .062], [1.42, -.055, .055]], vest, .006);
      strip([[1.33, -.004, .004], [1.42, -.036, .036]], .92, .01);
      for (const s of [-1, 1]) strip([[1.08, s * .026, s * .034], [1.24, s * .05, s * .088], [1.32, s * .06, s * .108], [1.36, s * .062, s * .084], [1.43, s * .056, s * .076]].map(([y, a, b]) => s > 0 ? [y, a, b] : [y, b, a]), coat * .7, .012);
      for (const y of [1.07, 1.14, 1.21, 1.28]) ball(.007, .75, ...at(0, y, -f(y) - .008).toArray());
    } ball(.045, .92, ...at(0, 1.42, -.1).toArray(), .8, 1, .7); ball(.022, .12, ...at(0, 1.43, -.135).toArray(), 2, .8, .7);
    const n = at(0, 1.5, -.01), h = at(0, 1.64, -.035); add(cyl(.057, .062, .1, 16), .9, n.x, n.y, n.z);
    ball(.105, .7, h.x, h.y, h.z, .84, 1.16, .96); ball(.107, .16, h.x, h.y + .012, h.z + .022, .87, 1.08, .92); ball(.018, .7, h.x, h.y - .012, h.z - .1, .8, 1.3, 1); ball(.02, .15, h.x, h.y - .045, h.z - .093, 2, .6, .8);
    for (const s of [-1, 1]) ball(.022, .64, h.x + s * .088, h.y - .01, h.z + .005, .5, 1.3, .9);
    if (hat === 'bowler') { ball(.108, .1, h.x, h.y + .075, h.z, .95, .98, 1.08); add(new THREE.TorusGeometry(.125, .013, 8, 28), .1, h.x, h.y + .072, h.z, Math.PI / 2, 0, 0, .92, 1.08, 1); add(cyl(.125, .125, .008, 28), .1, h.x, h.y + .072, h.z, 0, 0, 0, .92, 1, 1.08); }
    else { add(cyl(.1, .102, .09, 28), .86, h.x, h.y + .115, h.z, 0, 0, 0, .93, 1, 1.06); add(cyl(.104, .104, .032, 28), .14, h.x, h.y + .09, h.z, 0, 0, 0, .93, 1, 1.06); add(cyl(.168, .168, .012, 32), .86, h.x, h.y + .07, h.z, 0, 0, 0, .95, 1, 1.05); }
    for (const [s, e, w] of [[-1, ...L], [1, ...R]]) { const a = at(s * .178, 1.37, 0), b = V(...e), c = V(...w); ball(.062, coat, a.x, a.y, a.z); limb(a, b, .06, .054, coat); limb(b, c, .054, .04, coat); const d = c.clone().sub(b).normalize(); limb(c.clone().addScaledVector(d, -.005), c.clone().addScaledVector(d, .025), .036, .034, .93); const q = c.clone().addScaledVector(d, .06); ball(.04, .7, q.x, q.y, q.z, .9, 1, 1); }
  }
  // 촬영기에 붙어 손잡이를 돌리는 사람과, 나무 상자를 들고 곁에 선 사람
  man(.02, .5, { coat: .2, vest: .42, trousers: .3, hat: 'boater', lean: .17, step: .13, L: [[-.33, 1.17, .3], [-.17, 1.46, .1]], R: [[.38, 1.18, .36], [.27, 1.47, .13]] });
  man(-.86, .34, { coat: .3, vest: .55, trousers: .16, hat: 'bowler', lean: .02, step: .07, L: [[-1.13, 1.1, .36], [-1.12, .83, .3]], R: [[-.6, 1.1, .28], [-.72, 1.14, .1]] });
  add(box(.16, .24, .34), .42, -1.12, .6, .29); add(box(.166, .02, .346), .16, -1.12, .64, .29); add(new THREE.TorusGeometry(.045, .008, 6, 16, Math.PI), .12, -1.12, .72, .29, 0, Math.PI / 2);
  const g = mergeGeometries(p), n = g.attributes.normal, c = g.attributes.color, s = V(-.55, 1, .62).normalize(), v = V(0, 0, 0); // 거리의 햇빛과 같은 방향으로 명암을 굽는다
  for (let i = 0; i < c.count; i++) { v.set(n.getX(i), n.getY(i), n.getZ(i)).normalize(); const l = .5 + .3 * v.y + .75 * Math.max(0, v.dot(s)) + .42 * Math.max(0, -v.z * .75 - v.x * .5 + v.y * .2) ** 1.5; c.setXYZ(i, c.getX(i) * l, c.getY(i) * l, c.getZ(i) * l); }
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true }); // 옷감의 결과 필름 입자
  mat.onBeforeCompile = o => {
    o.vertexShader = 'varying vec3 vQ;\n' + o.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;');
    o.fragmentShader = 'varying vec3 vQ;float hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.99,78.23,37.72)))*43758.5);}\n' + o.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.84+.2*hh(vQ*vec3(190.,70.,190.))+.12*hh(vQ*28.);');
  };
  return new THREE.Mesh(g, mat);
}
// 땅에 드리운 그림자
export function groundShadow(src) {
  const m = new THREE.Mesh(src.geometry, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .45, depthFunc: THREE.LessDepth })); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 2;
  m.matrix.set(1, .55, 0, 0, 0, 0, 0, -.03, 0, -.62, 1, 0, 0, 0, 0, 1); return m;
}
