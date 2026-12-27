const $ = (id) => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rnd = (a, b) => a + Math.random() * (b - a);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe6f5');
scene.fog = new THREE.Fog('#cfe6f5', 40, 80);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 120);
let hemi;
scene.add((hemi = new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.35)));
const sun = new THREE.DirectionalLight('#fff1d6', 1.9);
sun.position.set(8, 18, 6);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
const ramp = new THREE.DataTexture(new Uint8Array([135, 135, 150, 255, 205, 205, 212, 255, 255, 255, 255, 255]), 3, 1);
ramp.needsUpdate = true;
const mats = {};
const M = (c) => mats[c] || (mats[c] = new THREE.MeshToonMaterial({ color: c, gradientMap: ramp })),
  T = M;
const ink = new THREE.MeshBasicMaterial({ color: '#2b2233', side: THREE.BackSide });
const cap_ = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14),
  sph = (r, ...a) => new THREE.SphereGeometry(r, 20, 14, ...a),
  cylg = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 20),
  boxg = (x, y, z) => new THREE.BoxGeometry(x, y, z),
  coneg = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);
/* 圓角方塊，原點在中心 */
function rb(w, h, d, q = 0.1) {
  const a = w / 2 - q,
    b = d / 2 - q,
    sh = new THREE.Shape();
  sh.moveTo(-a, -b - q + 0.02);
  sh.lineTo(a, -b - q + 0.02);
  sh.quadraticCurveTo(a + q - 0.02, -b - q + 0.02, a + q - 0.02, -b);
  sh.lineTo(a + q - 0.02, b);
  sh.quadraticCurveTo(a + q - 0.02, b + q - 0.02, a, b + q - 0.02);
  sh.lineTo(-a, b + q - 0.02);
  sh.quadraticCurveTo(-a - q + 0.02, b + q - 0.02, -a - q + 0.02, b);
  sh.lineTo(-a - q + 0.02, -b);
  sh.quadraticCurveTo(-a - q + 0.02, -b - q + 0.02, -a, -b - q + 0.02);
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: h - 0.08,
    bevelSize: 0.02,
    bevelThickness: 0.04,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.rotateX(-Math.PI / 2);
  g.center();
  return g;
}
/* 道具：固定粗細的描邊 */
function P(g, c, x, y, z, parent = scene, t = 0.045) {
  const m = new THREE.Mesh(g, typeof c === 'string' ? M(c) : c);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  if (t) {
    g.computeBoundingBox();
    const q = g.boundingBox.getSize(V(0, 0, 0)),
      o = new THREE.Mesh(g, ink);
    o.scale.set(1 + (2 * t) / q.x, 1 + (2 * t) / q.y, 1 + (2 * t) / q.z);
    m.add(o);
  }
  return m;
}
function tex(w, h, fn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}
const TM = (map) => new THREE.MeshToonMaterial({ map, gradientMap: ramp });
const dm = new THREE.Object3D();
/* 把一個群組裡的純色零件烘成兩個網格（本體＋描邊），顏色存進頂點。keep 內的物件會動，不合併 */
const bakeM = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
function bake(root, keep = []) {
  const skip = new Set(keep),
    set = { c1: [], c0: [], ink: [] };
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  (function walk(o) {
    for (const k of o.children) {
      if (skip.has(k)) continue;
      if (k.isMesh && !k.isInstancedMesh) {
        const m = k.material;
        if (m === ink) set.ink.push(k);
        else if (m.isMeshToonMaterial && !m.map && !m.vertexColors) set[k.castShadow ? 'c1' : 'c0'].push(k);
      }
      walk(k);
    }
  })(root);
  for (const key in set) {
    const list = set[key];
    if (!list.length) continue;
    let n = 0;
    const gs = list.map((k) => {
      const g = k.geometry.index ? k.geometry.toNonIndexed() : k.geometry;
      n += g.attributes.position.count;
      return g;
    });
    const P_ = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      C = new Float32Array(n * 3),
      v = V(0, 0, 0),
      nm = new THREE.Matrix3(),
      mt = new THREE.Matrix4();
    let a = 0;
    list.forEach((k, i) => {
      const g = gs[i],
        p = g.attributes.position,
        q = g.attributes.normal,
        c = k.material.color;
      mt.multiplyMatrices(inv, k.matrixWorld);
      nm.getNormalMatrix(mt);
      for (let j = 0; j < p.count; j++, a += 3) {
        v.fromBufferAttribute(p, j).applyMatrix4(mt).toArray(P_, a);
        v.fromBufferAttribute(q, j).applyMatrix3(nm).normalize().toArray(N, a);
        C[a] = c.r;
        C[a + 1] = c.g;
        C[a + 2] = c.b;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P_, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (key !== 'ink') g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const m = new THREE.Mesh(g, key === 'ink' ? ink : bakeM);
    m.castShadow = key === 'c1';
    m.receiveShadow = key !== 'ink' && list[0].receiveShadow;
    list.forEach((k) => k.removeFromParent());
    root.add(m);
  }
  return root;
}
function inst(g, c, list, parent = scene, shadow = true) {
  const im = new THREE.InstancedMesh(g, M(c), list.length);
  list.forEach((q, i) => {
    dm.position.set(q[0], q[1], q[2]);
    dm.scale.setScalar(q[3] || 1);
    dm.rotation.set(0, q[4] || 0, 0);
    dm.updateMatrix();
    im.setMatrixAt(i, dm.matrix);
  });
  im.castShadow = shadow;
  im.receiveShadow = true;
  im.frustumCulled = false;
  parent.add(im);
  return im;
}
const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 16, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  cone: new THREE.ConeGeometry(1, 1, 10),
};
function mesh(g, c, sx, sy, sz, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo[g], M(c));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
