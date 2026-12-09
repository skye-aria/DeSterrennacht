import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const col = (h) => new THREE.Color(h);
const dark = (c, f) => c.clone().multiplyScalar(f);
const mix = (a, b, t) => col(a).lerp(col(b), t);

export function populateScene(mesh, geo, TOTAL) {
  const base = new Float32Array(TOTAL * 3);
  const alt = new Float32Array(TOTAL * 3);
  const seed = new Float32Array(TOTAL);
  const kind = new Float32Array(TOTAL);
  const rot = new Float32Array(TOTAL);

  geo.setAttribute('aColorBase', new THREE.InstancedBufferAttribute(base, 3));
  geo.setAttribute('aColorAlt', new THREE.InstancedBufferAttribute(alt, 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
  geo.setAttribute('aRotation', new THREE.InstancedBufferAttribute(rot, 1));

  const dummy = new THREE.Object3D();
  let idx = 0;

  function add(x, y, z, sx, sy, ang, bc, ac, k) {
    if (idx >= TOTAL) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    base[idx * 3] = bc.r; base[idx * 3 + 1] = bc.g; base[idx * 3 + 2] = bc.b;
    alt[idx * 3] = ac.r; alt[idx * 3 + 1] = ac.g; alt[idx * 3 + 2] = ac.b;
    seed[idx] = Math.random();
    kind[idx] = k;
    rot[idx] = ang;
    idx++;
  }

  // 1) 底層藍天：Z=-38~-35，最遠
  const skyPal = [0x0b1d45, 0x1d4ed8, 0x38bdf8, 0x2fb8a8, 0x0b1d45, 0x1d4ed8];
  for (let i = 0; i < 115000 && idx < TOTAL; i++) {
    const u = Math.random() * 2 - 1;
    const v = Math.random() * 2 - 1;
    const x = u * 60;
    const y = 8 + v * 37.5;
    const z = -38 + Math.random() * 3;
    const fx = Math.sin(y * 0.22 + x * 0.13) + Math.cos(x * 0.2);
    const fy = Math.cos(x * 0.24 + y * 0.16);
    const c = mix(pick(skyPal), pick([0x0b1d45, 0x38bdf8]), Math.random() * 0.55);
    add(x, y, z, rand(1.1, 2.5), rand(0.4, 0.8), Math.atan2(fy, fx), c, dark(c, 0.4), 0);
  }

  // 2) 雙渦旋 + 銀河光帶：Z=-33~-31，前於藍天
  const vort = [
    { cx: -12, cy: 8, R: 14, sgn: 1, colHex: 0x38bdf8 },
    { cx: 8, cy: 9, R: 8, sgn: -1, colHex: 0xbfe9ff }
  ];
  for (const v of vort) {
    for (let i = 0; i < 6200 && idx < TOTAL; i++) {
      const rr = Math.pow(Math.random(), 0.6) * v.R + 0.9;
      const th = rr * (v.sgn > 0 ? 0.55 : 0.85) * v.sgn + Math.random() * 0.2;
      const x = v.cx + Math.cos(th) * rr;
      const y = v.cy + Math.sin(th) * rr * 0.72;
      const tx = -Math.sin(th) * v.sgn;
      const ty = Math.cos(th) * v.sgn * 0.72;
      const c = mix(v.colHex, pick([0x1d4ed8, 0x5fd0d8, 0xffffff]), Math.random() * 0.5);
      add(x, y, rand(-33, -31), rand(1.2, 2.6), rand(0.42, 0.82), Math.atan2(ty, tx), c, dark(c, 0.42), 0);
    }
  }
  for (let i = 0; i < 12000 && idx < TOTAL; i++) {
    const x = rand(-36, 36);
    const y = 0.6 + Math.sin(x * 0.11) * 1.35 + rand(-0.8, 0.8);
    const c = Math.random() < 0.5 ? col(pick([0xffd75a, 0xfff3b0, 0xffc23d]))
                                   : col(pick([0xbfe9ff, 0xd8fbff, 0x7ee8e0]));
    add(x, y, rand(-33, -31), rand(1.7, 3.4), rand(0.42, 0.72),
        Math.atan2(Math.cos(x * 0.11) * 1.35 * 0.11, 1) + rand(-0.18, 0.18), c, dark(c, 0.45), 0);
  }

  // 3) 新月與星辰：Z=-29~-27，最前
  const mc = new THREE.Vector3(32, 22, -28);
  for (let i = 0; i < 3800 && idx < TOTAL; i++) {
    const a = Math.random() * Math.PI * 2;
    const R = rand(0.3, 4.5);
    const lx = Math.cos(a) * R;
    const ly = Math.sin(a) * R;
    if (lx > 2.8 && Math.random() < 0.6) continue;
    const lit = lx < 1.2;
    const c = lit ? col(pick([0xffb347, 0xff8f2e, 0xffd75a, 0xfff3b0]))
                  : col(pick([0x3a2410, 0x2a1a0e]));
    add(mc.x + lx, mc.y + ly, mc.z + rand(-1, 1), rand(0.9, 1.7), rand(0.68, 1.05),
        a + Math.PI / 2 + rand(-0.25, 0.25), c, dark(c, 0.5), 1);
  }
  for (const R of [6.2, 7.5, 9.0]) {
    const n = Math.floor(2600 / 3);
    for (let i = 0; i < n && idx < TOTAL; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      const rr = R + rand(-0.35, 0.35);
      const c = mix(col(0xfff3b0), col(0xbfe9ff), (R - 6.2) / 2.8 * 0.6);
      add(mc.x + Math.cos(a) * rr, mc.y + Math.sin(a) * rr, mc.z + rand(-1, 1),
          rand(1.0, 1.7), rand(0.32, 0.5), a + Math.PI / 2, c, dark(c, 0.55), 1);
    }
  }

  const starDefs = [
    [-24, 18, 3.2], [-8, 21, 2.4], [4, 22, 2.1], [24, 9, 2.4],
    [-22, 5, 2.2], [-10, 4, 2.5], [0, 14, 3.0], [10, 7, 2.3],
    [26, 19, 2.1], [2, 2.5, 4.2]
  ];
  for (const [sx, sy, size] of starDefs) {
    const sc = new THREE.Vector3(sx, sy, -28);
    for (let r = 0; r < 3 && idx < TOTAL; r++) {
      const n = Math.floor(110 + size * 32 - r * 14);
      const rr = r === 0 ? rand(0.2, 0.5) : (1.0 + r * 0.85 + rand(-0.25, 0.25)) * 0.62;
      for (let i = 0; i < n && idx < TOTAL; i++) {
        const a = (i / Math.max(n, 1)) * Math.PI * 2 + rand(-0.06, 0.06);
        const c = r === 0 ? col(pick([0xffffff, 0xfff7c8])) : mix(col(0xffe98a), col(0xbfe9ff), r / 3);
        add(sc.x + Math.cos(a) * rr, sc.y + Math.sin(a) * rr, sc.z + rand(-1, 1),
            rand(0.7, 1.35 + size * 0.16), rand(0.32, 0.52), a + Math.PI / 2, c, dark(c, 0.5), 1);
      }
    }
    for (let i = 0; i < 60 && idx < TOTAL; i++) {
      add(sc.x + rand(-0.8, 0.8), sc.y + rand(-0.8, 0.8), sc.z,
          rand(1.1, 1.8 + size * 0.22), rand(0.8, 1.3), Math.random() * Math.PI,
          col(0xfff7c8), col(0xffb347), 1);
    }
  }

  // 4) 左前景絲柏樹：圓柱深度，Z=5±4
  const treeX = -28;
  const flames = [{ ox: -2.2, w: 1.5 }, { ox: 0.0, w: 1.85 }, { ox: 2.2, w: 1.35 }];
  for (const f of flames) {
    for (let i = 0; i < 4800 && idx < TOTAL; i++) {
      const y = rand(-10, 24);
      const t = (y + 10) / 34;
      const sway = Math.sin(y * 0.24 + f.ox) * 1.8 + Math.sin(y * 0.63 + 1.3) * 0.55 - t * 1.7;
      const x = treeX + f.ox + sway + rand(-1, 1) * f.w * (1.4 - t * 0.85);
      const ang = Math.random() * Math.PI * 2;
      const rad = rand(0, 1) * rand(3.5, 5.0);
      const z = 5 + Math.cos(ang) * rad;
      const dx = Math.cos(y * 0.24 + f.ox) * 1.8 * 0.24 + Math.cos(y * 0.63 + 1.3) * 0.55 * 0.63 - 1.7 / 34;
      const c = mix(pick([0x0a1810, 0x0d241c, 0x071a12]), pick([0x4a2418, 0x6b3a22, 0x5c2a14]), Math.random() * 0.5);
      add(x, y, z, rand(0.7, 1.25), rand(2.4, 4.8) * (1.3 - t * 0.55), Math.atan2(1, dx), c, dark(c, 0.32), 3);
    }
  }

  // 5) 直立山脈：Z=-22~-16，X=-55~55，Y=-28~-8
  const hillLayers = [
    { z: -22, y: -22, amp: 6.5, f: 0.028, cols: [0x241b54, 0x1b164a, 0x123c52], edge: 0x9fd8c8 },
    { z: -16, y: -21, amp: 5.5, f: 0.04, cols: [0x123c52, 0x155e54, 0x0d2747], edge: 0xbfe9ff }
  ];
  for (const L of hillLayers) {
    for (let i = 0; i < 14000 && idx < TOTAL; i++) {
      const x = rand(-55, 55);
      const y = L.y + Math.sin(x * L.f + L.z) * L.amp + rand(-0.6, 0.6);
      const dy = Math.cos(x * L.f + L.z) * L.amp * L.f;
      const c = mix(pick(L.cols), pick([0x155e54, 0x2a1e4a]), Math.random() * 0.5);
      add(x, y, rand(L.z - 2, L.z + 2), rand(5.5, 9.5), rand(2.4, 4.2), Math.atan2(dy, 1), c, dark(c, 0.36), 2);
    }
    for (let x = -54; x < 54 && idx < TOTAL; x += 0.9) {
      const y = L.y + Math.sin(x * L.f + L.z) * L.amp + 0.8;
      const c = col(L.edge);
      add(x, y, rand(L.z - 1, L.z + 1), rand(2.2, 3.6), rand(0.32, 0.5),
          Math.atan2(Math.cos(x * L.f + L.z) * L.amp * L.f, 1), c, dark(c, 0.45), 2);
    }
  }

  // 6) 直立小鎮 + 教堂尖塔：Z=-14，Y=-24~-14，尖塔達 Y=-2
  const towerX = 12, towerZ = -14;
  for (let i = 0; i < 2400 && idx < TOTAL; i++) {
    const t = Math.random();
    const ty = -22 + t * 20;
    const w = 1.4 - t * 1.1;
    const c = t > 0.85 ? col(pick([0xffd75a, 0xfff3b0]))
                      : mix(col(0x3a4a6e), col(0x7fb4d8), Math.random() * 0.5);
    add(towerX + rand(-w, w) * 0.5, ty, towerZ + rand(-0.5, 0.5),
        rand(0.45, 0.75), rand(1.1, 2.0), rand(-0.05, 0.05), c, dark(c, 0.4), 2);
  }
  for (let i = 0; i < 15 && idx < TOTAL; i++) {
    const hx = rand(-16, 9);
    const hy = rand(-24, -16);
    const hz = -14 + rand(-0.8, 0.8);
    const w = rand(1.8, 3.0);
    const roof = col(pick([0x7fb4d8, 0x5f9fce, 0x9fc8e0]));
    add(hx, hy + w * 0.5, hz, w * 1.3, 0.45, rand(-0.06, 0.06), roof, dark(roof, 0.4), 2);
    const wall = col(pick([0x17142e, 0x1e1739]));
    add(hx, hy + w * 0.1, hz, w * 0.9, w * 0.6, rand(-0.05, 0.05), wall, dark(wall, 0.4), 2);
    const win = col(pick([0xffc23d, 0xff9a3d, 0xffd75a]));
    add(hx + rand(-0.5, 0.5), hy + w * 0.12, hz + 0.6, 0.34, 0.46, 0, win, col(0x7a3d18), 1);
  }
  for (let i = 0; i < 4200 && idx < TOTAL; i++) {
    const bx = rand(-17, 11);
    const by = rand(-24.5, -16);
    const bz = -14 + rand(-1, 1);
    const c = col(pick([0x0f3d3e, 0x155e54, 0x0b2f36]));
    add(bx, by, bz, rand(0.9, 1.6), rand(0.65, 1.1), rand(-0.4, 0.4), c, dark(c, 0.34), 2);
  }

  // 7) 填滿剩餘
  while (idx < TOTAL) {
    const x = rand(-55, 55);
    const y = rand(-27, -18);
    const z = rand(-22, -16);
    const c = col(pick([0x0d2747, 0x1b164a, 0x123c52, 0x241b54]));
    add(x, y, z, rand(4.5, 7.5), rand(2.0, 3.4), Math.atan2(0, 1), c, dark(c, 0.36), 2);
  }

  geo.attributes.aColorBase.needsUpdate = true;
  geo.attributes.aColorAlt.needsUpdate = true;
  geo.attributes.aSeed.needsUpdate = true;
  geo.attributes.aKind.needsUpdate = true;
  geo.attributes.aRotation.needsUpdate = true;
  mesh.instanceMatrix.needsUpdate = true;
}