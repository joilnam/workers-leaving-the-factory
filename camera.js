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
