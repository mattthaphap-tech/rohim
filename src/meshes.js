// Gabungkan ribuan bentuk menjadi beberapa draw call: instancing (box/ball/rod) + satu geometri (tri).
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const geos = new Map(), mats = new Map();
const cached = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };

const geoFor = (key) => cached(geos, key, () => {
  if (key === 'box') return new THREE.BoxGeometry(1, 1, 1);
  if (key === 'ball') return new THREE.SphereGeometry(1, 24, 16);
  const [, ratio, seg] = key.split(':');
  return new THREE.CylinderGeometry(Number(ratio), 1, 1, Number(seg));
});

// e: 0 biasa, 1 menyala, 2 halo; g: mengilap
const matFor = (e, g, vertex) => cached(mats, `${e}|${g}|${vertex}`, () => {
  const side = THREE.DoubleSide;
  if (e === 2) return new THREE.MeshBasicMaterial({transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side, vertexColors: vertex});
  if (e) return new THREE.MeshBasicMaterial({toneMapped: false, side, vertexColors: vertex});
  return new THREE.MeshStandardMaterial({roughness: g ? 0.22 : 0.85, metalness: g ? 0.15 : 0, side, vertexColors: vertex, flatShading: vertex});
});

export function buildGroup(items) {
  const inst = new Map(), tris = new Map();
  const put = (map, key, value) => cached(map, key, () => []).push(value);
  const color = new THREE.Color(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();

  for (const o of items) {
    const e = o.e || 0, g = o.g || 0;
    if (o.k === 'tri') { put(tris, `${e}|${g}`, o); continue; }
    const m = new THREE.Matrix4();
    let geo = o.k;
    if (o.k === 'rod') {
      const a = new THREE.Vector3(...o.a), d = new THREE.Vector3(...o.b).sub(a), len = d.length();
      if (len < 1e-6) continue;
      geo = `rod:${(o.r2 / o.r).toFixed(1)}:${o.r > 1 ? 64 : o.r > 0.15 ? 32 : 10}`;
      q.setFromUnitVectors(UP, d.normalize());
      p.copy(a).addScaledVector(d, len / 2);
      m.compose(p, q, s.set(o.r, len, o.r));
    } else {
      q.setFromAxisAngle(s.set(0, 0, 1), o.rz || 0);
      m.compose(p.set(...o.p), q, s.set(...o.s));
    }
    put(inst, `${geo}|${e}|${g}`, {m, c: o.c});
  }

  const group = new THREE.Group();
  for (const [key, list] of inst) {
    const [geo, e, g] = key.split('|');
    const mesh = new THREE.InstancedMesh(geoFor(geo), matFor(+e, +g, false), list.length);
    list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); mesh.setColorAt(i, color.set(it.c)); });
    mesh.castShadow = +e === 0; mesh.receiveShadow = true; mesh.frustumCulled = false;
    group.add(mesh);
  }
  for (const [key, list] of tris) {
    const [e, g] = key.split('|').map(Number);
    const pos = new Float32Array(list.length * 9), col = new Float32Array(list.length * 9);
    list.forEach((o, i) => {
      color.set(o.c);
      o.v.forEach((v, j) => { pos.set(v, i * 9 + j * 3); col.set([color.r, color.g, color.b], i * 9 + j * 3); });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, matFor(e, g, true));
    mesh.castShadow = e === 0; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.userData.own = true;
    group.add(mesh);
  }
  return group;
}

export function disposeGroup(group) {
  for (const mesh of group.children) {
    if (mesh.userData.own) mesh.geometry.dispose();
    else mesh.dispose();
  }
}
