/* 場景 */
const snowTex = tex(
  256,
  256,
  (c, w) => {
    c.fillStyle = '#e6f0fa';
    c.fillRect(0, 0, w, w);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 2 ? '#f4f9ff' : '#d6e5f4';
      c.beginPath();
      c.ellipse(rnd(20, 236), rnd(20, 236), rnd(5, 20), rnd(3, 8), 0, 0, 7);
      c.fill();
    }
  },
  9,
  9,
);
P(boxg(90, 1, 90), TM(snowTex), 0, -0.55, -12, scene, 0);
const plank = tex(
  512,
  512,
  (c, w) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ['#d99b63', '#cf8f58', '#e0a56e', '#d4945c'][(i * 3) % 4];
      c.fillRect(0, i * 64, w, 64);
      c.strokeStyle = '#a9683a';
      c.lineWidth = 5;
      c.strokeRect(-9, i * 64, w + 18, 64);
      c.lineWidth = 2;
      c.strokeStyle = '#b9784699';
      for (let k = 0; k < 4; k++) {
        const y = i * 64 + rnd(12, 54),
          x = rnd(0, 400);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 60, y + rnd(-7, 7), x + rnd(90, 160), y);
        c.stroke();
      }
      const s = (i * 190) % 512;
      c.fillStyle = '#a9683a';
      c.fillRect(s, i * 64, 5, 64);
      c.fillStyle = '#7a4526';
      for (const dx of [-14, 16])
        for (const dy of [14, 48]) {
          c.beginPath();
          c.arc(s + dx, i * 64 + dy, 4, 0, 7);
          c.fill();
        }
    }
  },
  2,
  2,
);
P(boxg(13, 0.3, 13), TM(plank), 0.5, -0.07, 1, scene, 0.06);
const postAt = [];
for (let x = -6; x <= 7.5; x += 0.6) if (Math.abs(x - 2) > 2.2) postAt.push([x, 0.45, 7.6]);
for (let z = -5; z <= 7.5; z += 0.6) postAt.push([7.2, 0.45, z]);
inst(cylg(0.2, 0.24, 1.1), '#a85b32', postAt);
inst(
  sph(0.24, 0, Math.PI * 2, 0, Math.PI / 2),
  '#f8fbff',
  postAt.map((p) => [p[0], 0.95, p[2]]),
);
function trees(list, parent) {
  inst(
    cylg(0.18, 0.24, 0.9),
    '#7a4a2f',
    list.map(([x, z, k]) => [x, 0.4 * k, z, k]),
    parent,
  );
  [
    [1.05, 1.3, 1.25, '#2f8f8b'],
    [0.82, 1.15, 2.05, '#38a39a'],
    [0.56, 1, 2.8, '#46b8a8'],
  ].forEach(([a, h, y, c]) => {
    inst(
      coneg(a, h, 9),
      c,
      list.map(([x, z, k]) => [x, y * k, z, k]),
      parent,
    );
    inst(
      coneg(a * 0.66, h * 0.62, 9),
      '#f8fbff',
      list.map(([x, z, k]) => [x, (y + h * 0.22) * k, z, k]),
      parent,
      false,
    );
  });
}
trees(
  [
    [6.6, -7.6, 1.1],
    [7.6, -10.5, 1.5],
    [-8, -13.5, 1.5],
    [-7.6, -7, 1.2],
    [-8.2, -2, 1.3],
    [8.9, -3, 1.4],
    [9, 2, 1.2],
    [-7.8, 3, 1.1],
    [9.5, -14, 1.7],
    [-3.6, -19.5, 1.7],
    [2, -20.5, 2],
    [6, -19.5, 1.6],
    [-8, -18, 1.9],
  ],
  scene,
);
/* 大漁場開張前的樹林 */
const woods = new THREE.Group();
scene.add(woods);
trees(
  [
    [-1.8, -11, 1.4],
    [0.2, -9.4, 1.1],
    [2.2, -11.4, 1.5],
    [4, -9.2, 1.2],
    [5.6, -11.6, 1.4],
    [0.8, -13.6, 1.6],
    [3.6, -14.4, 1.7],
  ],
  woods,
);
inst(sph(1), '#f3f8fe', [
  [-7, -0.35, -10.5, 1.3],
  [6.9, -0.3, -5.7, 1],
  [7.5, -0.4, -8.8, 1.5],
  [-2.3, -0.5, -13, 1.2],
  [8.3, -0.4, 5.5, 1.2],
  [-7.4, -0.3, 6.4, 1],
]);
inst(new THREE.DodecahedronGeometry(0.6), '#8fa3bd', [
  [6.2, 0.1, -6.3, 1],
  [-2.6, 0.1, -10.8, 1.1],
  [7.9, 0.2, -12.6, 1.7],
]);
/* 礦坑口：大魚從這裡出來 */
const cave = new THREE.Group();
cave.position.set(-4.7, 0, -12.3);
scene.add(cave);
P(sph(2.6), '#eef5fd', 0, 0.2, -1.2, cave, 0.06);
P(boxg(2.5, 2.4, 0.3), '#2b2233', 0, 1.3, 1.05, cave, 0);
[-1.4, 1.4].forEach((x) => P(cylg(0.2, 0.24, 2.9), '#8a5231', x, 1.4, 1.2, cave));
P(rb(3.6, 0.45, 0.5), '#a5653b', 0, 2.95, 1.2, cave);
P(sph(0.3), '#fde047', 0, 2.45, 1.35, cave);
/* 燈串 */
const bulbAt = [];
for (let i = 0; i <= 11; i++) {
  const k = i / 11;
  bulbAt.push([-3 + k * 9.4, 3.1 - Math.sin(k * Math.PI) * 0.75, -5.4, 1]);
}
[-3.05, 6.45].forEach((x) => {
  P(cylg(0.1, 0.13, 3.2), '#8a5231', x, 1.6, -5.4);
  P(sph(0.17), '#f8fbff', x, 3.25, -5.4);
});
scene.add(
  new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(bulbAt.map((b) => V(b[0], b[1] + 0.1, b[2]))),
    new THREE.LineBasicMaterial({ color: '#2b2233' }),
  ),
);
const bulbM = new THREE.MeshBasicMaterial({ color: '#ffd66b' }),
  bulbs = inst(sph(0.13), '#ffffff', bulbAt, scene, false);
bulbs.material = bulbM;
const soft = tex(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.4, '#ffffff88');
  g.addColorStop(1, '#ffffff00');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});
const glowM = new THREE.SpriteMaterial({
  map: soft,
  color: '#ffb84d',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
bulbAt
  .concat([
    [0, 0.9, -0.6, 3],
    [-4.7, 2.4, -10.8, 2.4],
  ])
  .forEach((b) => {
    const q = new THREE.Sprite(glowM);
    q.position.set(b[0], b[1], b[2]);
    q.scale.setScalar(1.2 * b[3]);
    scene.add(q);
  });
/* 飄雪 */
const SN = 260,
  snowG = new THREE.BufferGeometry(),
  snowA = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) {
  snowA[i * 3] = rnd(-12, 12);
  snowA[i * 3 + 1] = rnd(0, 14);
  snowA[i * 3 + 2] = rnd(-18, 12);
}
snowG.setAttribute('position', new THREE.BufferAttribute(snowA, 3));
const snowP = new THREE.Points(
  snowG,
  new THREE.PointsMaterial({ map: soft, color: '#ffffff', size: 0.32, transparent: true, depthWrite: false }),
);
snowP.frustumCulled = false;
scene.add(snowP);
/* 蒸氣 */
const steam = [...Array(14)].map((_, i) => {
  const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false }));
  scene.add(q);
  return { q, k: i / 14, x: rnd(-0.5, 0.5) };
});

/* 輸送帶 */
const BX = -4.7,
  END = 2;
P(rb(2.3, 0.4, 14, 0.08), '#3f4a5f', BX, 0.2, -5);
[-1.22, 1.22].forEach((d) => {
  P(rb(0.28, 0.68, 14, 0.08), '#2f7fe0', BX + d, 0.34, -5);
  inst(
    sph(0.1),
    '#fde047',
    [...Array(13)].map((_, i) => [BX + d, 0.7, -11 + i]),
  );
});
const slats = new THREE.Group();
scene.add(slats);
for (let i = 0; i < 15; i++) mesh('box', '#7083a0', 2.1, 0.06, 0.5, BX, 0.43, -13 + i, slats).castShadow = false;
bake(slats);
P(rb(2.7, 0.3, 0.5), '#facc15', BX, 0.45, 2.1);

/* 爐子、櫃台、收銀 */
const SC = 0.8;
function shrink(from, x, z, k = SC, par = scene) {
  const kids = par.children.slice(from),
    g = new THREE.Group();
  g.position.set(x, 0.03, z);
  g.scale.setScalar(k);
  for (const c of kids) {
    c.position.x -= x;
    c.position.z -= z;
    g.add(c);
  }
  par.add(g);
}
let mk = scene.children.length;
const stovePos = V(0, 0, -0.5),
  outPos = V(3.2, 0, -0.5),
  counterPos = V(2, 0, 5.8),
  cashPos = V(-2.3, 0, 5.6),
  pilePos = V(BX, 0, 3.6);
const brick = tex(
  256,
  64,
  (c, w, h) => {
    c.fillStyle = '#7c4a3a';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < 3; y++)
      for (let x = -1; x < 8; x++) {
        c.fillStyle = ['#d9734e', '#c9613f', '#e48760'][(x * 2 + y + 9) % 3];
        c.fillRect(x * 36 + (y % 2) * 18 + 2, y * 21 + 2, 32, 18);
      }
  },
  2,
  1,
);
P(cylg(1.05, 1.15, 0.8), TM(brick), 0, 0.4, -1.4);
P(rb(0.7, 0.5, 0.2), '#2b2233', 0, 0.35, -0.3, scene, 0);
const pot = P(
  new THREE.SphereGeometry(0.98, 22, 12, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68),
  '#475166',
  0,
  1.25,
  -1.4,
);
P(new THREE.TorusGeometry(0.84, 0.1, 8, 26), '#64708a', 0, 1.78, -1.4).rotation.x = Math.PI / 2;
const soup = P(cylg(0.8, 0.8, 0.05), '#f59e0b', 0, 1.72, -1.4, scene, 0);
[
  [0.3, 0.2, '#4ade80'],
  [-0.3, 0.1, '#ef6b6b'],
  [0.05, -0.35, '#fff3c4'],
  [-0.1, 0.42, '#4ade80'],
].forEach(([x, z, c]) => P(sph(0.1), c, x, 0.04, z, soup, 0));
const ladle = P(cylg(0.05, 0.05, 1.3), '#a5653b', 0.45, 2.1, -1.5);
ladle.rotation.z = -0.5;
const flame = mesh('cone', '#ffb020', 0.28, 0.6, 0.12, 0, 0.35, -0.2);
flame.castShadow = false;
shrink(mk, 0, -1.4);
mk = scene.children.length;
function table(x, z, w, parent = scene) {
  P(rb(w, 0.2, 1.2), '#b8733f', x, 0.5, z, parent);
  [-1, 1].forEach((d) => P(rb(0.2, 0.45, 1), '#8a5231', x + d * (w / 2 - 0.2), 0.2, z, parent));
}
table(3.2, -1.6, 1.9);
shrink(mk, 3.2, -1.6);
mk = scene.children.length;
/* 販售櫃台與遮雨棚 */
P(rb(3.6, 0.75, 0.85), '#a5653b', 2, 0.38, 6.7);
P(rb(3.9, 0.14, 1.05), '#e8b071', 2, 0.8, 6.7);
inst(
  boxg(0.42, 0.5, 0.06),
  '#fff7ed',
  [...Array(4)].map((_, i) => [0.65 + i * 0.9, 0.4, 7.14]),
);
inst(
  boxg(0.42, 0.5, 0.06),
  '#ef4444',
  [...Array(3)].map((_, i) => [1.1 + i * 0.9, 0.4, 7.14]),
);
shrink(mk, 2, 6.7, 0.88);
mk = scene.children.length;
P(rb(1.8, 0.2, 1.3), '#6e4630', -2.3, 0.12, 5.6);
shrink(mk, -2.3, 5.6);

const iconTex = {};
function decalTex(c, ic) {
  return (
    iconTex[c + ic] ||
    (iconTex[c + ic] = tex(160, 160, (g) => {
      g.fillStyle = c + '55';
      g.strokeStyle = c;
      g.lineWidth = 9;
      g.setLineDash([20, 11]);
      g.beginPath();
      g.roundRect(9, 9, 142, 142, 28);
      g.fill();
      g.stroke();
      if (ic) {
        g.font = '74px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.globalAlpha = 0.9;
        g.fillText(ic, 80, 86);
      }
    }))
  );
}
function ring(p, c, ic = '') {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: decalTex(c, ic), transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(p.x, 0.12, p.z);
  scene.add(m);
  return m;
}
const inZone = V(0, 0, 0.4),
  pickZone = V(3.2, 0, -0.2),
  sellZone = V(2, 0, 5.3);
ring(inZone, '#ffffff', '🔥');
ring(pickZone, '#ffffff', '🍲');
ring(sellZone, '#ffffff', '🛎️');
ring(cashPos, '#4ade80', '💵').position.y = 0.25;
ring(pilePos, '#ffffff', '🥩');

/* 堆疊物：每種貨品用 InstancedMesh，減少繪製次數 */
const IT = {
  /* h=層高；每個零件：形狀、顏色、位置、旋轉 z */
  meat: {
    h: 0.2,
    p: [
      [cylg(0.31, 0.31, 0.12), '#ffc2c2', 0, 0, 0],
      [cylg(0.26, 0.26, 0.17), '#e5484d', 0, 0.01, 0],
      [cylg(0.07, 0.07, 0.19), '#fff7ed', 0.06, 0.01, 0.04],
    ],
  },
  dish: {
    h: 0.17,
    p: [
      [cylg(0.3, 0.19, 0.15), '#ffffff', 0, 0, 0],
      [cylg(0.25, 0.25, 0.03), '#f59e0b', 0, 0.075, 0],
      [sph(0.06), '#4ade80', 0.08, 0.09, 0.05],
    ],
  },
  cash: {
    h: 0.14,
    p: [
      [boxg(0.58, 0.12, 0.34), '#22c55e', 0, 0, 0],
      [boxg(0.16, 0.13, 0.35), '#d1fae5', 0, 0, 0],
    ],
  },
  tuna: {
    h: 0.24,
    p: [
      [new THREE.SphereGeometry(0.17, 12, 8).scale(1.7, 0.8, 1), '#3b82f6', 0, 0, 0],
      [new THREE.SphereGeometry(0.14, 10, 6).scale(1.7, 0.8, 1), '#e0f2fe', 0, -0.045, 0.03],
      [coneg(0.14, 0.22, 6), '#2563eb', 0.33, 0, 0, 1.57],
    ],
  },
  steak: {
    h: 0.18,
    p: [
      [cylg(0.32, 0.26, 0.06), '#ffffff', 0, 0, 0],
      [rb(0.4, 0.12, 0.27), '#9a4a1c', 0, 0.07, 0],
      [cylg(0.07, 0.07, 0.05), '#fde047', 0.1, 0.14, 0.05],
    ],
  },
  wood: {
    h: 0.22,
    p: [
      [cylg(0.12, 0.12, 0.7), '#8a5231', 0, 0, 0, 1.57],
      [cylg(0.095, 0.095, 0.72), '#f0c38c', 0, 0, 0, 1.57],
    ],
  },
};
function stack(parent, type, max, perCol = 14, cols = 2) {
  const g = new THREE.Group();
  parent.add(g);
  const { h, p } = IT[type],
    o = new THREE.Object3D(),
    q = new THREE.Object3D();
  o.add(q);
  const ims = p.map((a) => {
    const im = new THREE.InstancedMesh(a[0], M(a[1]), max);
    im.frustumCulled = false;
    im.castShadow = true;
    im.count = 0;
    g.add(im);
    return im;
  });
  for (let i = 0; i < max; i++) {
    const col = Math.floor(i / perCol) % cols,
      lvl = (i % perCol) + Math.floor(i / (perCol * cols)) * perCol;
    o.position.set((col - (cols - 1) / 2) * 0.66, lvl * h, 0);
    o.rotation.y = type === 'cash' ? rnd(-0.08, 0.08) : rnd(-0.35, 0.35);
    p.forEach((a, k) => {
      q.position.set(a[2], a[3], a[4]);
      q.rotation.z = a[5] || 0;
      o.updateMatrixWorld(true);
      ims[k].setMatrixAt(i, q.matrixWorld);
    });
  }
  return {
    g,
    set(n) {
      n = Math.min(max, n);
      if (ims[0].count !== n) ims.forEach((m) => (m.count = n));
    },
  };
}

/* 角色 */
function part(g, c, parent, x = 0, y = 0, z = 0, line = true) {
  const m = new THREE.Mesh(g, T(c));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  if (line) {
    const o = new THREE.Mesh(g, ink);
    o.scale.setScalar(1.09);
    m.add(o);
  }
  return m;
}
function person({ coat, hat, scarf, pants, chef, style, cape }) {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const limb = (x, y) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    body.add(g);
    return g;
  };
  const legs = [-0.18, 0.18].map((x) => {
    const g = limb(x, 0.55);
    part(cap_(0.12, 0.2), pants, g, 0, -0.22, 0);
    part(boxg(0.25, 0.17, 0.38), '#5b3a29', g, 0, -0.45, 0.07);
    return g;
  });
  part(cylg(0.3, 0.42, 0.68), coat, body, 0, 0.86, 0);
  part(cylg(0.435, 0.435, 0.09), '#fff7ed', body, 0, 0.55, 0, false);
  part(boxg(0.4, 0.42, 0.05), '#fff7ed', body, 0, 0.78, 0.37, false);
  part(boxg(0.2, 0.1, 0.02), '#e2b98f', body, 0, 0.72, 0.405, false);
  const arms = [-1, 1].map((d) => {
    const g = limb(d * 0.4, 1.1);
    const a = part(cap_(0.11, 0.28), coat, g, d * 0.06, -0.2, 0);
    a.rotation.z = d * 0.2;
    part(sph(0.12), '#5b3a29', g, d * 0.13, -0.45, 0);
    return g;
  });
  const sc = part(new THREE.TorusGeometry(0.27, 0.09, 10, 22), scarf, body, 0, 1.21, 0);
  sc.rotation.x = Math.PI / 2;
  part(boxg(0.14, 0.34, 0.07), scarf, body, 0.18, 1.05, 0.36);
  const head = new THREE.Group();
  head.position.y = 1.6;
  body.add(head);
  part(sph(0.4), '#ffd9b8', head);
  part(sph(0.42, 0, Math.PI * 2, 0, Math.PI * 0.55), '#6b3f2a', head, 0, 0.02, -0.04, false).rotation.x = -0.55;
  for (const d of [-1, 1]) {
    part(sph(0.07), '#2b2233', head, d * 0.14, 0.01, 0.365, false).scale.set(1, 1.35, 0.6);
    part(sph(0.022), '#ffffff', head, d * 0.14 + 0.025, 0.05, 0.415, false);
    part(sph(0.065), '#ff9d9d', head, d * 0.25, -0.1, 0.3, false).scale.set(1, 0.6, 0.35);
    part(sph(0.09), '#ffd9b8', head, d * 0.39, -0.02, 0);
  }
  part(sph(0.045), '#f2b991', head, 0, -0.07, 0.4, false);
  part(new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI), '#8a3b3b', head, 0, -0.15, 0.37, false).rotation.z =
    Math.PI;
  if (cape) {
    part(boxg(0.8, 0.85, 0.05), cape, body, 0, 0.78, -0.43).rotation.x = 0.12;
  }
  if (style === 'crown') {
    part(cylg(0.35, 0.31, 0.2), hat, head, 0, 0.4, -0.02);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(coneg(0.09, 0.22, 6), hat, head, Math.cos(a) * 0.28, 0.58, Math.sin(a) * 0.28 - 0.02);
    }
    part(sph(0.06), '#38bdf8', head, 0, 0.4, 0.33);
  } else if (style === 'brim') {
    part(sph(0.41, 0, Math.PI * 2, 0, Math.PI * 0.5), hat, head, 0, 0.12, -0.02);
    const b = part(cylg(0.66, 0.72, 0.05), hat, head, 0, 0.15, -0.05);
    b.rotation.x = -0.12;
  } else if (style === 'seal') {
    part(sph(0.45, 0, Math.PI * 2, 0, Math.PI * 0.5), hat, head, 0, 0.04, -0.03);
    part(sph(0.12), '#e2e8f0', head, 0, 0.36, 0.3);
    part(sph(0.05), '#2b2233', head, 0, 0.4, 0.42, false);
    for (const d of [-1, 1]) {
      part(sph(0.05), '#2b2233', head, d * 0.15, 0.42, 0.27, false);
      part(sph(0.13), '#6b7a94', head, d * 0.44, 0.12, -0.05);
    }
  } else if (style === 'band') {
    const b = part(new THREE.TorusGeometry(0.39, 0.055, 8, 24), hat, head, 0, 0.17, 0);
    b.rotation.x = Math.PI / 2 - 0.12;
    for (const d of [-1, 1]) {
      const k = part(boxg(0.07, 0.3, 0.04), hat, head, d * 0.07, 0.05, -0.45);
      k.rotation.z = d * 0.3;
    }
  } else if (chef) {
    part(cylg(0.3, 0.3, 0.2), hat, head, 0, 0.37, -0.03);
    for (const [x, z] of [
      [-0.18, 0],
      [0.18, 0],
      [0, -0.14],
      [0, 0.1],
    ])
      part(sph(0.22), hat, head, x, 0.56, z - 0.03);
  } else {
    part(sph(0.43, 0, Math.PI * 2, 0, Math.PI * 0.45), hat, head, 0, 0.06, -0.02);
    part(cylg(0.42, 0.42, 0.09), '#ffffff', head, 0, 0.15, -0.02);
    part(sph(0.12), '#ffffff', head, 0, 0.52, -0.02);
  }
  root.scale.setScalar(0.92);
  let ph = 0;
  root.userData.anim = (moving, holding, dt) => {
    ph += dt * (moving ? 13 : 2.5);
    const w = moving ? Math.sin(ph) : 0;
    legs[0].rotation.x = w * 0.8;
    legs[1].rotation.x = -w * 0.8;
    arms.forEach((a, i) => (a.rotation.x = holding ? -1.15 + w * 0.07 : (i ? w : -w) * 0.9));
    body.position.y = moving ? Math.abs(Math.cos(ph)) * 0.09 : Math.sin(ph) * 0.02;
    body.rotation.x = moving ? 0.07 : 0;
  };
  [...legs, ...arms, head].forEach((g) => bake(g));
  bake(body, [...legs, ...arms, head]);
  root.userData.wave = (t) => {
    arms[1].rotation.set(0, 0, 2.5 + Math.sin(t * 7) * 0.32);
    head.rotation.z = Math.sin(t * 1.7) * 0.08;
  };
  root.userData.calm = () => {
    arms[1].rotation.set(0, 0, 0);
    head.rotation.z = 0;
  };
  scene.add(root);
  return root;
}
const hero = person({ coat: '#f97316', hat: '#ffffff', scarf: '#dc2626', pants: '#334155', chef: true });
const back = new THREE.Group();
back.position.set(0, 0.75, -0.65);
hero.add(back);
const COL = { meat: '#e0485a', dish: '#f59e0b', tuna: '#2563eb', steak: '#92400e', wood: '#8a5231' };
const carry = {};
for (const k in COL) carry[k] = stack(back, k, 90, 90, 1);
const workers = [
  ['helper', '#8b5cf6', '#facc15'],
  ['waiter', '#0ea5e9', '#f43f5e'],
  ['clerk', '#22c55e', '#8b5cf6'],
  ['angler', '#f43f5e', '#38bdf8'],
  ['server', '#eab308', '#22c55e'],
].map(([id, coat, hat], i) => {
  const g = person({ coat, hat, scarf: '#fde047', pants: '#475569' });
  g.scale.setScalar(0.78);
  g.visible = false;
  const st = stack(g, ['meat', 'dish', 'cash', 'tuna', 'steak'][i], 24, 24, 1);
  st.g.position.set(0, 0.9, 0.65);
  return { id, g, st, n: 0, t: 0, go: 0 };
});

const pileStack = stack(scene, 'meat', 80, 10, 4);
pileStack.g.position.set(BX, 0.2, 3.6);
pileStack.g.scale.setScalar(SC);
const rawStack = stack(scene, 'meat', 42, 14, 3);
rawStack.g.position.set(-1.55, 0.18, -1.4);
rawStack.g.scale.setScalar(0.7);
const outStack = stack(scene, 'dish', 132, 44, 3);
outStack.g.position.set(3.2, 0.55, -1.6);
outStack.g.scale.setScalar(SC);
const sellStack = stack(scene, 'dish', 96, 24, 4);
sellStack.g.position.set(2, 0.86, 6.7);
sellStack.g.scale.setScalar(SC);
const cashStack = stack(scene, 'cash', 120, 20, 3);
cashStack.g.position.set(-2.3, 0.25, 5.6);
cashStack.g.scale.setScalar(SC);

/* 鋸子 */
const sawZ = [-8, -5, -2];
const hazard = tex(
  64,
  64,
  (c) => {
    c.fillStyle = '#facc15';
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#2b2233';
    for (let i = -1; i < 3; i++) {
      c.beginPath();
      c.moveTo(i * 32, 64);
      c.lineTo(i * 32 + 16, 64);
      c.lineTo(i * 32 + 48, 0);
      c.lineTo(i * 32 + 32, 0);
      c.fill();
    }
  },
  1,
  2,
);
const sawShape = new THREE.Shape();
for (let i = 0; i < 32; i++) {
  const a = (i / 32) * Math.PI * 2,
    q = i % 2 ? 0.88 : 1.12;
  sawShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
}
const sawG = new THREE.ExtrudeGeometry(sawShape, { depth: 0.07, bevelEnabled: false });
sawG.rotateX(-Math.PI / 2);
sawG.center();
const saws = sawZ.map((z) => {
  const g = new THREE.Group();
  g.position.set(BX, 1.25, z);
  g.visible = false;
  scene.add(g);
  P(rb(0.7, 1.7, 0.8), TM(hazard), 1.75, -0.4, 0, g);
  P(rb(0.8, 0.25, 0.9), '#2f7fe0', 1.75, 0.5, 0, g);
  P(rb(1.9, 0.2, 0.34), '#2f7fe0', 0.8, 0.25, 0, g);
  P(sph(0.13), '#ef4444', 1.75, 0.72, 0, g);
  const d = new THREE.Group();
  g.add(d);
  P(sawG, '#dbe4f0', 0, 0, 0, d, 0.04);
  P(cylg(0.36, 0.36, 0.14), '#ef4444', 0, 0.02, 0, d);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    P(cylg(0.09, 0.09, 0.1), '#8fa3bd', Math.cos(a) * 0.6, 0.02, Math.sin(a) * 0.6, d, 0);
  }
  bake(d);
  bake(g, [d]);
  d.position.y = 0.02;
  return { g, d, z };
});

/* 大魚（怪魚） */
const fishes = [];
const FG = {
  body: new THREE.SphereGeometry(1, 22, 16).scale(0.9, 0.8, 1),
  belly: new THREE.SphereGeometry(1, 18, 12).scale(0.76, 0.55, 0.9),
  eye: sph(0.25),
  pup: sph(0.13),
  glint: sph(0.05),
  lid: new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
  lip: new THREE.TorusGeometry(0.24, 0.08, 8, 18),
  cheek: sph(0.13),
  tail: coneg(0.6, 0.8, 5).scale(1, 1, 0.35),
  fin: coneg(0.34, 0.6, 5).scale(1, 1, 0.35),
  spike: coneg(0.14, 0.42, 7),
  spot: sph(0.15),
};
const FC = [
  ['#8b5cf6', '#c4b5fd'],
  ['#14b8a6', '#99f6e4'],
  ['#f472b6', '#fbcfe8'],
  ['#fb923c', '#fed7aa'],
];
const fishCache = {};
function makeFish([c, c2], fin = '#fde047') {
  const key = c + fin;
  if (fishCache[key]) {
    const q = new THREE.Group();
    for (const m of fishCache[key].children) {
      const n = new THREE.Mesh(m.geometry, m.material);
      n.castShadow = m.castShadow;
      n.receiveShadow = m.receiveShadow;
      q.add(n);
    }
    return q;
  }
  const g = new THREE.Group();
  P(FG.body, c, 0, 0, 0, g, 0.05);
  P(FG.belly, '#fff7ed', 0, -0.3, 0.08, g, 0);
  [-1, 1].forEach((d) => {
    P(FG.eye, '#ffffff', d * 0.36, 0.3, 0.76, g, 0.03);
    P(FG.pup, '#2b2233', d * 0.33, 0.3, 0.93, g, 0);
    P(FG.glint, '#ffffff', d * 0.33 + 0.05, 0.37, 1.04, g, 0);
    const l = P(FG.lid, c, d * 0.36, 0.32, 0.76, g, 0);
    l.rotation.set(0.35, 0, d * 0.3);
    P(FG.cheek, '#ff9d9d', d * 0.6, -0.02, 0.72, g, 0);
    const f = P(FG.fin, fin, d * 1, -0.1, -0.05, g, 0.03);
    f.rotation.set(0.2, 0, -d * 2);
    P(FG.spot, c2, d * 0.62, 0.42, -0.15, g, 0);
    P(FG.spot, c2, d * 0.5, 0.5, -0.5, g, 0);
  });
  P(FG.lip, '#ff7b7b', 0, -0.08, 0.98, g, 0.02).scale.y = 0.7;
  const t = P(FG.tail, fin, 0, 0.1, -1.25, g, 0.04);
  t.rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) P(FG.spike, fin, 0, 0.86 - Math.abs(i - 1.6) * 0.07, 0.45 - i * 0.3, g, 0.025);
  bake(g);
  fishCache[key] = g;
  return makeFish([c, c2], fin);
}
function spawnFish(gold) {
  const g = makeFish(gold ? ['#facc15', '#fef9c3'] : FC[Math.floor(Math.random() * 4)], gold ? '#fb923c' : '#fde047'),
    k = gold ? 1.3 : 1;
  g.position.set(BX, 1.2, -12);
  g.scale.setScalar(k);
  scene.add(g);
  fishes.push({ g, hit: 0, n: 0, gold, k, sq: 0 });
}

/* 粒子 */
const bits = [];
function burst(p, color, n) {
  for (let i = 0; i < n && bits.length < 160; i++) {
    const m = mesh('box', color, 0.18, 0.18, 0.18, p.x, p.y, p.z);
    m.castShadow = false;
    bits.push({ m, v: V(rnd(-3, 3), rnd(2, 6), rnd(-3, 3)), t: 0.7 });
  }
}
const flyers = [];
function fly(color, from, to) {
  if (flyers.length > 30 || onTitle) return;
  const m = mesh('box', color, 0.34, 0.18, 0.26, from.x, from.y, from.z);
  m.castShadow = false;
  flyers.push({ m, a: from.clone(), b: to.clone(), t: 0 });
}

/* 雪人客人：彩色毛帽，鏡頭從背後看也有辨識度 */
const lo = (q, ...a) => new THREE.SphereGeometry(q, 10, 8, ...a);
const MAXC = 280,
  parts = [
    ['#ffffff', lo(0.34), 0.32],
    ['#ffffff', lo(0.25), 0.76],
    ['#ffffff', new THREE.CylinderGeometry(0.21, 0.21, 0.1, 10), 0.58, 1],
    ['#ffffff', lo(0.265, 0, Math.PI * 2, 0, Math.PI * 0.5), 0.8, 2],
    ['#fff7ed', new THREE.CylinderGeometry(0.275, 0.275, 0.08, 10), 0.8],
    ['#fff7ed', lo(0.09), 1.08],
  ].map(([c, g, y, tint], i) => {
    const im = new THREE.InstancedMesh(g, new THREE.MeshToonMaterial({ color: c, gradientMap: ramp }), MAXC);
    im.castShadow = i < 2 || i === 3;
    im.frustumCulled = false;
    scene.add(im);
    return { im, y, tint };
  });
const crowd = [],
  PAL = ['#ef4444', '#0ea5e9', '#22c55e', '#f59e0b', '#a855f7', '#ec4899'].map((c) => new THREE.Color(c));
let COLS = 18;
for (let i = 0; i < MAXC; i++)
  /* id 決定帽子顏色；x、z 是現在位置，tx、tz 是座位；s 是剛入場時由小變大的比例 */
  crowd.push({
    id: i,
    x: 0,
    z: 0,
    tx: 0,
    tz: 0,
    ox: rnd(-0.08, 0.08),
    oz: rnd(-0.1, 0.1),
    p: rnd(0, 6),
    k: rnd(0.72, 0.92),
    j: 0,
    s: 1,
  });
/* 指定第 i 個座位的位置，並把帽子顏色換成坐在這裡的人 */
function seat(i) {
  const c = crowd[i],
    row = Math.floor(i / COLS);
  c.tx = (COLS > 18 ? -9.8 : -5.2) + (i % COLS) * 0.62 + (row % 2) * 0.3 + c.ox;
  c.tz = 8.4 + row * 0.56 + c.oz;
  for (const q of parts)
    if (q.tint) {
      q.im.setColorAt(i, PAL[(c.id * 7 + ((q.tint * c.id) % 5)) % 6]);
      q.im.instanceColor.needsUpdate = true;
    }
  return c;
}
function seatCrowd() {
  COLS = innerWidth / innerHeight > 1.15 ? 34 : 18;
  crowd.forEach((c, i) => {
    seat(i);
    c.x = c.tx;
    c.z = c.tz;
  });
}
seatCrowd();
addEventListener('resize', seatCrowd);
const dummy = new THREE.Object3D();
let advance = 0 /* 還沒離場的已出餐人數 */,
  left = 0;
/* 最前面一位吃飽離場，只有同一縱排往前遞補；他回到隊伍最後面，當成新客人 */
function leave(n) {
  let i = (left++ * 7) % COLS;
  if (i >= n) return;
  const c = crowd[i];
  for (; i + COLS < n; i += COLS) {
    crowd[i] = crowd[i + COLS];
    seat(i);
  }
  crowd[i] = c;
  seat(i);
  c.x = c.tx;
  c.z = c.tz;
  c.s = c.j = 0;
}
function cheer() {
  const c = crowd[Math.floor(rnd(0, COLS * 2))];
  c.j = 1;
}
function drawCrowd(n, t) {
  for (let k = Math.min(advance, COLS); k > 0; k--) leave(n);
  advance = 0;
  for (let i = 0; i < n; i++) {
    const c = crowd[i];
    c.j = Math.max(0, c.j - lastDt * 2.1);
    c.s = Math.min(1, c.s + lastDt * 5);
    const d = Math.hypot(c.tx - c.x, c.tz - c.z),
      go = d ? Math.min(1, (lastDt * 3) / d) : 0;
    c.x += (c.tx - c.x) * go;
    c.z += (c.tz - c.z) * go;
    const hop = Math.abs(Math.sin(t * 3 + c.p)) * 0.08 + Math.sin(c.j * Math.PI) * 0.8;
    for (const q of parts) {
      dummy.position.set(c.x, q.y * c.k + hop, c.z);
      dummy.rotation.set(0, 0, Math.sin(t * 2 + c.p) * 0.06);
      dummy.scale.setScalar(c.k * c.s);
      dummy.updateMatrix();
      q.im.setMatrixAt(i, dummy.matrix);
    }
  }
  for (const q of parts) {
    q.im.count = n;
    q.im.instanceMatrix.needsUpdate = true;
  }
}

/* 大漁場 */
const pond = new THREE.Group();
scene.add(pond);
pond.visible = false;
const disc = (q, c, y) => {
  const m = P(new THREE.CylinderGeometry(q, q, 0.1, 48).scale(1, 1, 0.62), c, 1.6, y, -14.4, pond, 0);
  m.castShadow = false;
  return m;
};
disc(7.7, '#f8fbff', 0.03);
disc(7.3, '#7dd3fc', 0.06);
disc(6.9, '#38a9e6', 0.09);
disc(5, '#1f8fd6', 0.1);
const floes = [
  [-2.4, -13.2, 0.7],
  [5.6, -13.8, 0.8],
  [2.4, -17, 0.6],
].map(([x, z, q]) => P(cylg(q, q, 0.16), '#f8fbff', x, 0.2, z, pond));
const JG = [
  new THREE.SphereGeometry(1, 16, 12).scale(0.38, 0.45, 1),
  new THREE.SphereGeometry(1, 14, 10).scale(0.32, 0.3, 0.88),
  coneg(0.45, 0.6, 5).scale(1, 1, 0.3),
];
const jumpers = [...Array(5)].map((_, i) => {
  const g = new THREE.Group();
  pond.add(g);
  P(JG[0], '#2563eb', 0, 0, 0, g);
  P(JG[1], '#e0f2fe', 0, -0.2, 0.03, g, 0);
  P(JG[2], '#1d4ed8', 0, 0.05, -1.15, g).rotation.x = Math.PI / 2;
  [-0.27, 0.27].forEach((x) => P(sph(0.09), '#2b2233', x, 0.12, 0.62, g, 0));
  return { g, p: i * 1.3, x: -2.6 + i * 2 };
});

/* 第二章：釣場與烤台 */
const dockZone = V(4.2, 0, -8),
  grillZone = V(4, 0, -4.4),
  steakZone = V(1.4, 0, -6.2);
const ch2 = new THREE.Group();
scene.add(ch2);
for (let i = 0; i < 5; i++)
  P(rb(0.42, 0.18, 3.8, 0.06), i % 2 ? '#c98a55' : '#b87a48', 3.3 + i * 0.45, 0.14, -9.4, ch2, 0.03);
[
  [3, -11],
  [5.4, -11],
  [3, -8],
  [5.4, -8],
].forEach(([x, z]) => {
  P(cylg(0.15, 0.17, 0.9), '#8a5231', x, 0.4, z, ch2);
  P(sph(0.17), '#f8fbff', x, 0.85, z, ch2, 0);
});
P(
  boxg(8, 0.12, 3),
  TM(
    tex(
      256,
      96,
      (c, w, h) => {
        for (let i = 0; i < 6; i++) {
          c.fillStyle = i % 2 ? '#cf8f58' : '#dba068';
          c.fillRect(0, i * 16, w, 16);
          c.fillStyle = '#a9683a';
          c.fillRect(0, i * 16, w, 2);
        }
      },
      2,
      1,
    ),
  ),
  2.4,
  0,
  -6.6,
  ch2,
  0.04,
);
mk = ch2.children.length;
P(rb(1.9, 0.6, 1.05), TM(brick), 4, 0.35, -5.7, ch2);
P(rb(1.7, 0.12, 0.9), '#ff6b2c', 4, 0.68, -5.7, ch2, 0);
for (let i = 0; i < 6; i++) P(boxg(0.08, 0.07, 0.98), '#2b2233', 3.3 + i * 0.28, 0.76, -5.7, ch2, 0);
shrink(mk, 4, -5.7, SC, ch2);
mk = ch2.children.length;
table(1.4, -7.2, 1.8, ch2);
shrink(mk, 1.4, -7.2, SC, ch2);
const ch2rings = [
  [dockZone, '🎣'],
  [grillZone, '🔥'],
  [steakZone, '🍽️'],
].map(([p, i]) => ring(p, '#38bdf8', i));
const dockStack = stack(ch2, 'tuna', 80, 20, 4);
dockStack.g.position.set(4.2, 0.35, -10.6);
const tunaStack = stack(scene, 'tuna', 42, 14, 3);
tunaStack.g.position.set(4, 0.72, -5.7);
tunaStack.g.scale.setScalar(SC);
const steakStack = stack(scene, 'steak', 120, 40, 3);
steakStack.g.position.set(1.4, 0.55, -7.2);
steakStack.g.scale.setScalar(SC);
const counterSteak = stack(scene, 'steak', 96, 24, 4);
counterSteak.g.scale.setScalar(SC);
counterSteak.g.position.set(2, 1.7, 6.7);
const tower = new THREE.Group();
scene.add(tower);
tower.position.set(-1.6, 0, -10.2);
for (let i = 0; i < 5; i++)
  P(cylg(1.02 - i * 0.13, 1.15 - i * 0.13, 1), i % 2 ? '#ffffff' : '#ef4444', 0, 0.5 + i, 0, tower);
P(cylg(0.72, 0.72, 0.14), '#2b2233', 0, 5.05, 0, tower, 0);
P(cylg(0.42, 0.42, 0.7), '#fde047', 0, 5.45, 0, tower);
P(coneg(0.75, 0.8, 16), '#ef4444', 0, 6.2, 0, tower);
P(rb(0.6, 1, 0.2), '#8a5231', 0, 0.5, 1.08, tower);
const beam = new THREE.Mesh(
  new THREE.ConeGeometry(1.3, 9, 20, 1, true).translate(0, -4.5, 0).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: '#fff3a3',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
);
beam.position.y = 5.45;
tower.add(beam);

/* 挑戰模式的事件物件 */
const woodZone = V(5.5, 0, 5.7),
  bossZone = V(-2.5, 0, -5.4);
const woodG = new THREE.Group();
scene.add(woodG);
const wd = ring(woodZone, '#fb923c', '🪵');
scene.remove(wd);
woodG.add(wd);
const wp = stack(woodG, 'wood', 12, 4, 3);
wp.g.position.set(6.6, 0.2, 5.7);
wp.g.rotation.y = 1.57;
wp.set(12);
function makeSeal() {
  const g = new THREE.Group();
  P(new THREE.SphereGeometry(1, 18, 12).scale(0.5, 0.45, 0.85), '#7c8ba5', 0, 0.42, -0.1, g);
  P(sph(0.42), '#8d9cb6', 0, 0.85, 0.55, g);
  P(sph(0.2), '#f1f5f9', 0, 0.76, 0.88, g, 0);
  P(sph(0.08), '#2b2233', 0, 0.86, 1.04, g, 0);
  [-1, 1].forEach((d) => {
    P(sph(0.075), '#2b2233', d * 0.19, 0.97, 0.88, g, 0);
    const f = P(new THREE.SphereGeometry(0.3, 10, 8).scale(1, 0.3, 0.6), '#6b7a94', d * 0.58, 0.18, 0.2, g);
    f.rotation.y = d * 0.5;
  });
  P(rb(0.86, 0.14, 0.5), '#2b2233', 0, 1.02, 0.62, g, 0);
  P(new THREE.SphereGeometry(0.3, 10, 8).scale(1, 0.35, 1), '#6b7a94', 0, 0.25, -1, g);
  bake(g);
  g.scale.setScalar(0.95);
  g.visible = false;
  scene.add(g);
  return g;
}
const seals = [0, 1].map(() => ({ g: makeSeal(), on: false, flee: false, t: 0 }));
function makeFox() {
  const g = new THREE.Group(),
    fur = '#f97316';
  P(new THREE.SphereGeometry(1, 16, 12).scale(0.3, 0.32, 0.6), fur, 0, 0.5, 0, g);
  P(new THREE.SphereGeometry(1, 14, 10).scale(0.2, 0.2, 0.3), '#fff7ed', 0, 0.42, 0.34, g, 0);
  P(new THREE.SphereGeometry(1, 16, 12).scale(0.32, 0.28, 0.3), fur, 0, 0.88, 0.58, g);
  P(coneg(0.13, 0.34).rotateX(Math.PI / 2), '#fff7ed', 0, 0.82, 0.94, g);
  P(sph(0.055), '#2b2233', 0, 0.83, 1.12, g, 0);
  [-1, 1].forEach((d) => {
    P(coneg(0.12, 0.3), fur, d * 0.19, 1.22, 0.52, g);
    P(sph(0.045), '#2b2233', d * 0.13, 0.95, 0.85, g, 0);
    for (const z of [-0.32, 0.32]) P(cylg(0.07, 0.06, 0.36), '#7c2d12', d * 0.17, 0.18, z, g);
  });
  P(new THREE.SphereGeometry(1, 14, 10).scale(0.2, 0.2, 0.5), fur, 0, 0.68, -0.85, g).rotation.x = 0.5;
  P(sph(0.17), '#fff7ed', 0, 0.92, -1.22, g);
  bake(g);
  g.visible = false;
  scene.add(g);
  return g;
}
const fox = { g: makeFox(), on: false, flee: false, t: 0, eat: 0 };
const king = makeFish(['#f43f5e', '#fda4af'], '#facc15');
king.scale.setScalar(2.1);
king.visible = false;
scene.add(king);
{
  const c = new THREE.Group();
  c.position.set(0, 0.95, 0.3);
  king.add(c);
  P(cylg(0.36, 0.32, 0.22), '#facc15', 0, 0, 0, c);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    P(coneg(0.1, 0.26, 6), '#facc15', Math.cos(a) * 0.28, 0.2, Math.sin(a) * 0.28, c, 0.02);
  }
  P(sph(0.07), '#38bdf8', 0, 0.02, 0.34, c, 0);
}
const danger = new THREE.Mesh(
  new THREE.CircleGeometry(2.3, 36),
  new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.4, depthWrite: false }),
);
danger.rotation.x = -Math.PI / 2;
danger.position.set(bossZone.x, 0.13, bossZone.z);
danger.visible = false;
scene.add(danger);
const bossRing = ring(bossZone, '#ef4444', '⚔️');

bake(king);
jumpers.forEach((j) => bake(j.g));
bake(
  pond,
  jumpers.map((j) => j.g),
);
bake(ch2);
bake(tower);
bake(scene, [
  hero,
  ...workers.map((w) => w.g),
  ...saws.map((q) => q.g),
  pond,
  ch2,
  tower,
  woodG,
  woods,
  ...seals.map((q) => q.g),
  fox.g,
  king,
  flame,
  soup,
  ladle,
  slats,
]);
