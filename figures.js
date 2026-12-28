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
const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const sph = (r) => new THREE.SphereGeometry(r, 12, 9);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

function mesh(parts, mat) {
  const m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function headMesh(female, r, mat) {
  const skin = .74, hair = .1 + r() * .22;
  const p = [
    part(sph(.105), skin, 0, .13, 0, 0, 0, 0, .88, 1.16, 1),
    part(cyl(.05, .055, .12), skin * .9, 0, 0, 0),
    part(sph(.022), skin, 0, .12, .107),
    part(sph(.011), .2, -.036, .15, .092), part(sph(.011), .2, .036, .15, .092),
    part(sph(.112), hair, 0, .165, -.022, 0, 0, 0, .95, 1, 1),
  ];
  const k = r();
  if (female) {
    p.push(part(sph(.062), hair, 0, .27, -.04));
    if (k < .45) { // 챙 넓은 밀짚모자
      p.push(part(cyl(.23, .24, .015, 18), .8, 0, .235, 0, .06), part(cyl(.1, .115, .09, 14), .76, 0, .28, 0), part(cyl(.117, .119, .03, 14), .15, 0, .25, 0));
    }
  } else {
    if (r() < .7) p.push(part(box(.1, .022, .03), hair, 0, .085, .098));
    if (k < .45) p.push(part(cyl(.12, .115, .05, 14), .2, 0, .255, 0), part(cyl(.08, .09, .012), .14, 0, .232, .08));
    else if (k < .85) p.push(part(cyl(.18, .18, .015, 18), .78, 0, .235, 0), part(cyl(.105, .11, .09, 14), .74, 0, .28, 0), part(cyl(.113, .113, .03, 14), .12, 0, .255, 0));
    else p.push(part(cyl(.17, .17, .014, 18), .1, 0, .235, 0), part(sph(.115), .1, 0, .245, 0)); // 중산모
  }
  return mesh(p, mat);
}

export function makeWorker(r, mat, forceMan = false) {
  const g = new THREE.Group(), female = !forceMan && r() < .7;
  const top = female ? .3 + r() * .55 : .12 + r() * .3, low = .1 + r() * .35;
  const sway = new THREE.Group(); g.add(sway);
  const f = { g, sway, female, phase: r() * 6.28, legs: [], arms: [], stride: female ? .34 : .55 };
  const torso = [];
  if (female) {
    torso.push(part(lathe([[.14, .96], [.15, 1.03], [.19, 1.2], [.18, 1.33], [.07, 1.42]]), top, 0, 0, 0, 0, 0, 0, 1, 1, .8));
    const skirt = [part(lathe([[.36, .07], [.31, .3], [.24, .65], [.19, .88], [.14, .99]], 18), low)];
    if (r() < .6) skirt.push(part(new THREE.CylinderGeometry(.155, .33, .72, 10, 1, true, -.75, 1.5), .82, 0, .62, .012));
    f.skirt = mesh(skirt, mat); sway.add(f.skirt);
    if (r() < .3) torso.push(part(lathe([[.27, 1.08], [.25, 1.25], [.08, 1.43]]), .2 + r() * .3, 0, 0, 0, 0, 0, 0, 1, 1, .8));
  } else {
    torso.push(part(lathe([[.19, .82], [.175, 1.0], [.21, 1.25], [.19, 1.36], [.07, 1.43]]), top, 0, 0, 0, 0, 0, 0, 1, 1, .72));
    torso.push(part(box(.09, .24, .02), .85, 0, 1.28, .125, -.12));
  }
  sway.add(mesh(torso, mat));
  f.head = headMesh(female, r, mat); f.head.position.y = 1.44; sway.add(f.head);
  for (const s of [-1, 1]) {
    const arm = mesh([
      part(sph(female ? .088 : .07), top, 0, -.03, 0),
      part(cyl(female ? .075 : .058, .045, .3), top, 0, -.16, 0),
      part(cyl(.045, .036, .27), top, 0, -.41, .035, -.25),
      part(sph(.042), .7, 0, -.57, .075),
      ...(s === 1 && r() < .35 ? [part(box(.1, .17, .24), .3, .02, -.74, .07)] : []),
    ], mat);
    arm.position.set(s * .225, 1.33, 0); arm.rotation.z = s * .08; sway.add(arm); f.arms.push(arm);
    const leg = mesh([
      female ? part(cyl(.04, .035, .3), .1, 0, -.65, 0) : part(cyl(.085, .058, .8), low, 0, -.4, 0),
      part(box(.085, .07, .24), .07, 0, -.83, .055),
    ], mat);
    leg.position.set(s * .09, .87, 0); g.add(leg); f.legs.push(leg);
  }
  g.scale.setScalar(female ? .93 + r() * .1 : 1 + r() * .09);
  return f;
}

export function poseWorker(f, dist) {
  const a = dist / f.stride * 1.45 + f.phase, s = Math.sin(a);
  f.legs[0].rotation.x = s * f.stride; f.legs[1].rotation.x = -s * f.stride;
  f.arms[0].rotation.x = -s * .42; f.arms[1].rotation.x = s * .42;
  f.sway.position.y = Math.abs(Math.cos(a)) * .025;
  f.sway.rotation.z = s * .018;
  if (f.skirt) { f.skirt.rotation.x = s * .05; f.skirt.rotation.z = Math.cos(a) * .03; }
}

export function makeCyclist(r, mat) {
  const f = makeWorker(r, mat, true), g = new THREE.Group();
  g.scale.copy(f.g.scale); f.g.scale.setScalar(1);
  f.g.position.set(0, .16, -.1); f.sway.position.z = -.12; f.sway.rotation.x = .2;
  f.legs.forEach(l => { l.position.z = -.12; });
  f.arms.forEach(l => { l.rotation.x = -1.0; });
  g.add(f.g);
  const tube = (a, b, w = .017) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q), m = A.add(B).multiplyScalar(.5);
    return part(cyl(w, w, d.length(), 6), .1, m.x, m.y, m.z, e.x, e.y, e.z);
  };
  g.add(mesh([tube([0, .34, -.55], [0, .3, -.05]), tube([0, .3, -.05], [0, .88, -.22]), tube([0, .8, -.2], [0, .85, .38]), tube([0, .3, -.05], [0, .75, .4]), tube([0, .34, -.55], [0, .8, -.2]), tube([0, .34, .55], [0, 1.02, .36]), tube([-.24, 1.03, .3], [.24, 1.03, .3]), part(box(.14, .05, .25), .1, 0, .93, -.24)], mat));
  f.wheels = [-.55, .55].map(z => {
    const p = [part(new THREE.TorusGeometry(.33, .02, 6, 24), .12, 0, 0, 0, 0, Math.PI / 2)];
    for (let i = 0; i < 6; i++) p.push(part(cyl(.005, .005, .64, 4), .4, 0, 0, 0, i * Math.PI / 6));
    const w = mesh(p, mat); w.position.set(0, .34, z); g.add(w); return w;
  });
  f.outer = g; return f;
}
export function poseCyclist(f, dist) {
  f.wheels.forEach(w => { w.rotation.x = dist / .34; });
  const a = dist * 1.3;
  f.legs.forEach((l, i) => { l.rotation.x = -.5 + Math.sin(a + i * Math.PI) * .3; });
}

export function makeDog(mat) {
  const g = new THREE.Group(), c = .22;
  g.add(mesh([
    part(new THREE.CapsuleGeometry(.12, .42, 4, 10), c, 0, .48, 0, Math.PI / 2),
    part(cyl(.065, .09, .24), c, 0, .6, .3, .7), part(sph(.095), c, 0, .7, .4),
    part(cyl(.035, .055, .16), .3, 0, .68, .52, Math.PI / 2),
    part(box(.04, .1, .06), .1, -.075, .71, .38), part(box(.04, .1, .06), .1, .075, .71, .38),
    part(cyl(.012, .025, .32), c, 0, .62, -.44, -.8),
  ], mat));
  const legs = [[-.07, .24], [.07, .24], [-.07, -.24], [.07, -.24]].map(([x, z]) => {
    const l = mesh([part(cyl(.035, .022, .42), c, 0, -.21, 0)], mat); l.position.set(x, .42, z); g.add(l); return l;
  });
  return { g, legs };
}

// 촬영기와 삼각대: 돌아보면 보인다
export function makeCinematographe(mat) {
  const p = [part(box(.2, .3, .16), .3, 0, 1.55, 0), part(box(.13, .15, .11), .22, 0, 1.78, 0), part(cyl(.035, .035, .08), .5, 0, 1.55, -.11, Math.PI / 2), part(cyl(.01, .01, .16), .6, .16, 1.52, .05, 0, 0, Math.PI / 2), part(box(.28, .04, .24), .2, 0, 1.38, 0)];
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; p.push(part(cyl(.02, .016, 1.46), .28, Math.sin(a) * .27, .69, Math.cos(a) * .27, -Math.cos(a) * .36, 0, Math.sin(a) * .36)); }
  return mesh(p, mat);
}
