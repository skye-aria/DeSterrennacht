import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBrushMaterial } from './brushShader.js';

const TOTAL = 150000, SKY = 110000, HALO = 16000, HILL = 24000;
const MOON = new THREE.Vector3(21, 28, -40);

/* ---------------- 程序化雜訊 / Curl Noise ---------------- */
function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const L = (a, b, c) => hash3(ix + a, iy + b, iz + c);
  const x0 = L(0,0,0) + (L(1,0,0) - L(0,0,0)) * ux, x1 = L(0,1,0) + (L(1,1,0) - L(0,1,0)) * ux,
        x2 = L(0,0,1) + (L(1,0,1) - L(0,0,1)) * ux, x3 = L(0,1,1) + (L(1,1,1) - L(0,1,1)) * ux;
  const y0 = x0 + (x1 - x0) * uy, y1 = x2 + (x3 - x2) * uy;
  return y0 + (y1 - y0) * uz;
}
const POT1 = (x, y, z) => vnoise3(x, y, z);
const POT2 = (x, y, z) => vnoise3(x + 13.7, y + 5.1, z + 3.9);
const POT3 = (x, y, z) => vnoise3(x - 7.3, y + 19.2, z + 27.4);
const EPS = 0.55;
function curl(x, y, z, o) {
  const d3y = (POT3(x,y+EPS,z) - POT3(x,y-EPS,z)) / (2*EPS), d2z = (POT2(x,y,z+EPS) - POT2(x,y,z-EPS)) / (2*EPS);
  const d1z = (POT1(x,y,z+EPS) - POT1(x,y,z-EPS)) / (2*EPS), d3x = (POT3(x+EPS,y,z) - POT3(x-EPS,y,z)) / (2*EPS);
  const d2x = (POT2(x+EPS,y,z) - POT2(x-EPS,y,z)) / (2*EPS), d1y = (POT1(x,y+EPS,z) - POT1(x,y-EPS,z)) / (2*EPS);
  o.set(d3y - d2z, d1z - d3x, d2x - d1y);
}
const VORTEX = [
  { c: new THREE.Vector3(-17, 25, -68), ax: new THREE.Vector3(0.18, 0.12, 1).normalize(), s: 4.6 },
  { c: new THREE.Vector3( 31, 33, -44), ax: new THREE.Vector3(-0.42, 0.22, 1).normalize(), s: 3.2 },
];
const F = new THREE.Vector3();
function flowAt(x, y, z, o) {
  curl(x * 0.03, y * 0.03, z * 0.03, o);          // 低頻 curl：讓相鄰筆觸共享流向
  o.multiplyScalar(9.0);
  for (const v of VORTEX) {
    const rx = x - v.c.x, ry = y - v.c.y, rz = z - v.c.z;
    const r = Math.hypot(rx, ry, rz) + 1e-3, f = 34 / (r + 34);
    const tx = v.ax.y*rz - v.ax.z*ry, ty = v.ax.z*rx - v.ax.x*rz, tz = v.ax.x*ry - v.ax.y*rx;
    const k = v.s * f / r;
    o.x += tx * k; o.y += ty * k; o.z += tz * k;
    const p = 0.75 * f / r;
    o.x -= rx * p; o.y -= ry * p; o.z -= rz * p;
  }
}

/* ---------------- 場景 ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060e);
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 800);
camera.position.set(0, 14, 25);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 13, -40);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 10;
controls.maxDistance = 280;

/* ---------------- 單一 InstancedMesh ---------------- */
const geo = new THREE.PlaneGeometry(1, 1);
const mat = createBrushMaterial();
const mesh = new THREE.InstancedMesh(geo, mat, TOTAL);
mesh.frustumCulled = false;
scene.add(mesh);

const IM = mesh.instanceMatrix.array;
const CB = new Float32Array(TOTAL * 3), CA = new Float32Array(TOTAL * 3);
const SD = new Float32Array(TOTAL), FL = new Float32Array(TOTAL);
let cur = 0;
function push(x, y, z, dx, dy, dz, len, wid, br, bg, bb, ar, ag, ab, flow) {
  const i = cur++, o = i * 16, c = i * 3;
  IM[o] = dx*len; IM[o+1] = dy*len; IM[o+2] = dz*len; IM[o+3] = 0; IM[o+4] = wid; IM[o+5] = 0; IM[o+6] = 0; IM[o+7] = 0;
  IM[o+8] = 0; IM[o+9] = 0; IM[o+10] = 1; IM[o+11] = 0; IM[o+12] = x; IM[o+13] = y; IM[o+14] = z; IM[o+15] = 1;
  CB[c] = br; CB[c+1] = bg; CB[c+2] = bb;
  CA[c] = ar; CA[c+1] = ag; CA[c+2] = ab;
  SD[i] = Math.random(); FL[i] = flow;
}

/* ---- 1. 渦旋夜空穹頂：沿 Curl Noise / 渦旋流場排列 ---- */
const SKY_PAL = [
  [0.13,0.21,0.62, 0.040,0.070,0.270],
  [0.08,0.11,0.40, 0.030,0.040,0.190],
  [0.09,0.38,0.42, 0.030,0.140,0.190],
  [0.24,0.44,0.68, 0.070,0.150,0.320],
  [0.10,0.32,0.34, 0.035,0.110,0.150],
  [0.36,0.55,0.74, 0.120,0.210,0.380],
];
const STAR = [1.00, 0.95, 0.72, 1.00, 0.82, 0.40];
function buildSky() {
  let n = 0;
  while (n < SKY) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(1 - 1.22 * Math.random());
    const r = 80 + Math.random() * 18;
    let px = r*Math.sin(ph)*Math.cos(th), py = r*Math.cos(ph), pz = r*Math.sin(ph)*Math.sin(th);
    for (let k = 0; k < 60 && n < SKY; k++) {
      flowAt(px, py, pz, F);
      if (F.lengthSq() < 1e-8) F.set(0, 0, 1); F.normalize();
      const t = vnoise3(px*0.035, py*0.035, pz*0.035), idx = Math.floor((((t*2.4 + py*0.004) % 1) + 1) % 1 * SKY_PAL.length);
      const c = Math.random() < 0.012 ? STAR : SKY_PAL[idx];
      const j = 0.85 + Math.random() * 0.35;
      push(px, py, pz, F.x, F.y, F.z, 2.4 + Math.random()*1.6, 0.38 + Math.random()*0.28,
           c[0]*j, c[1]*j, c[2]*j, c[3], c[4], c[5], 1);
      n++;
      px += F.x * 2.6; py += F.y * 2.6; pz += F.z * 2.6;
      const rr = Math.hypot(px, py, pz);
      if (rr > 98) { px *= 98/rr; py *= 98/rr; pz *= 98/rr; }
      else if (rr < 80) { px *= 80/rr; py *= 80/rr; pz *= 80/rr; }
      if (py < -22) break;
    }
  }
}

/* ---- 2. 金橘色滿月 + 同心圓放射狀亮黃光暈 ---- */
function buildHalo() {
  const RINGS = 12;                              // 12 圈同心環 + 放射筆畫
  for (let i = 0; i < HALO; i++) {
    const ring = Math.floor(Math.random() * RINGS);
    const rad = 6.0 + (ring / RINGS) * 18 + (Math.random() - 0.5) * 0.8;
    const ang = Math.random() * Math.PI * 2 + ring * 0.63;
    const px = MOON.x + Math.cos(ang) * rad, py = MOON.y + Math.sin(ang) * rad;
    const pz = MOON.z + (Math.random() - 0.5) * 9;
    let dx = Math.cos(ang), dy = Math.sin(ang), dz = (Math.random() - 0.5) * 0.12;
    if (Math.random() < 0.28) { dx = -Math.sin(ang); dy = Math.cos(ang); }
    const t = 1 - rad / 24, k = 0.22 + 0.78 * t * t;   // 由中心向外衰減
    push(px, py, pz, dx, dy, dz, 0.35 + Math.random()*0.45, 0.07 + Math.random()*0.06,
         0.98*k, (0.52 + 0.42*t)*k, (0.16 + 0.60*t)*k, 0.90*k, 0.42*k, 0.11*k, 0);
  }
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,248,214,1)');
  grd.addColorStop(0.22, 'rgba(255,216,132,0.55)');
  grd.addColorStop(1, 'rgba(255,186,72,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function buildMoon() {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(4.4, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff6d2 }));
  disc.position.copy(MOON);
  scene.add(disc);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, opacity: 0.55,
  }));
  glow.position.copy(MOON); glow.scale.set(17, 17, 1);
  scene.add(glow);
}

/* ---- 3. 前景起伏山丘 ---- */
const HILL_LAYERS = [
  { z: -26, base: -7, amp: 5.5, seed:  3.1, c: [0.055,0.140,0.135, 0.125,0.058,0.175] },
  { z: -46, base: -1, amp: 6.5, seed:  8.7, c: [0.065,0.165,0.160, 0.135,0.065,0.195] },
  { z: -68, base:  3, amp: 7.5, seed: 15.4, c: [0.075,0.190,0.185, 0.145,0.075,0.215] },
  { z: -92, base:  7, amp: 8.5, seed: 21.9, c: [0.085,0.210,0.200, 0.155,0.085,0.230] },
];
const COLS = 750, ROWS = 8, RH = 1.5;
function ridgeY(L, x) {
  return L.base + L.amp * (vnoise3(x*0.016, L.seed, 0.7) - 0.5) * 2 + Math.sin(x * 0.041 + L.seed) * L.amp * 0.22;
}
function buildHills() {
  let n = 0; while (n < HILL) {
    const layer = Math.floor(n / (COLS * ROWS));
    const k = n % (COLS * ROWS);
    const col = k % COLS, row = Math.floor(k / COLS);
    const L = HILL_LAYERS[Math.min(layer, HILL_LAYERS.length - 1)];
    const x = -150 + col * 0.4;
    const y0 = ridgeY(L, x);
    const dy = ridgeY(L, x + 0.5) - ridgeY(L, x - 0.5);
    const inv = 1 / Math.hypot(1, dy);
    const c = L.c, jj = 0.8 + Math.random() * 0.45;
    push(x + (Math.random()-0.5)*0.5, y0 - row*RH - Math.random()*0.4, L.z + (Math.random()-0.5)*7,
         inv, dy*inv, 0, 2.2 + Math.random()*1.4, 0.40 + Math.random()*0.22,
         c[0]*jj, c[1]*jj, c[2]*jj, c[3], c[4], c[5], 0);
    n++;
  }
}

/* ---------------- 生成 ---------------- */
buildSky(); buildHalo(); buildHills(); buildMoon();
geo.setAttribute('aColorBase', new THREE.InstancedBufferAttribute(CB, 3));
geo.setAttribute('aColorAlt',  new THREE.InstancedBufferAttribute(CA, 3));
geo.setAttribute('aSeed',      new THREE.InstancedBufferAttribute(SD, 1));
geo.setAttribute('aFlow',      new THREE.InstancedBufferAttribute(FL, 1));
mesh.instanceMatrix.needsUpdate = true;

/* ---------------- 主迴圈 + HUD ---------------- */
const hud = document.getElementById('hud');
let last = performance.now(), acc = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  acc += now - last; last = now; frames++;
  if (acc > 400) {
    hud.textContent = 'FPS ' + Math.round(frames * 1000 / acc) + '\n筆觸 ' + cur.toLocaleString();
    frames = 0; acc = 0;
  }
  mat.uniforms.uTime.value = now * 0.001;
  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
