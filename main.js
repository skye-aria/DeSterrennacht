import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBrushMaterial } from './brushShader.js';

const TOTAL = 150000;
const SKY = 120000, MOON_DISC = 1200, HALO = 16000, HILLS = 12800;

const app = document.getElementById('app');
const hud = document.getElementById('hud');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x020308, 1);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020308);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 8, 36);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 9, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 120;
controls.minDistance = 8;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const col = (hex) => new THREE.Color(hex);
const darken = (c, f) => c.clone().multiplyScalar(f);

const skyPalette = [0x2456c8, 0x1f3fbf, 0x2fb8a8, 0x1b7f78, 0x2e6fd8];
const haloPalette = [0xffd75a, 0xffc23d, 0xfff3b0, 0xffb347];
const moonDiscPalette = [0xfff3b0, 0xffe98a, 0xffd75a];
const hillPalette = [0x0f3d3e, 0x155e54, 0x2a1e4a, 0x3b2a5e, 0x123c52];

const geo = new THREE.PlaneGeometry(1, 1);
const mat = createBrushMaterial();
const mesh = new THREE.InstancedMesh(geo, mat, TOTAL);
mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
mesh.frustumCulled = false;

const aBase = new Float32Array(TOTAL * 3);
const aAlt = new Float32Array(TOTAL * 3);
const aSeed = new Float32Array(TOTAL);
const aKind = new Float32Array(TOTAL);
geo.setAttribute('aColorBase', new THREE.InstancedBufferAttribute(aBase, 3));
geo.setAttribute('aColorAlt', new THREE.InstancedBufferAttribute(aAlt, 3));
geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(aKind, 1));

const dummy = new THREE.Object3D();
let idx = 0;

function addBrush(pos, sx, sy, rotSeed, baseCol, altCol, kind) {
  dummy.position.copy(pos);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(sx, sy, 1);
  dummy.updateMatrix();
  mesh.setMatrixAt(idx, dummy.matrix);
  aBase[idx * 3] = baseCol.r; aBase[idx * 3 + 1] = baseCol.g; aBase[idx * 3 + 2] = baseCol.b;
  aAlt[idx * 3] = altCol.r; aAlt[idx * 3 + 1] = altCol.g; aAlt[idx * 3 + 2] = altCol.b;
  aSeed[idx] = rotSeed;
  aKind[idx] = kind;
  idx++;
}

// --- 渦旋夜空穹頂（流場） ---
const DC = new THREE.Vector3(0, 5, -20);
for (let i = 0; i < SKY; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(1 - Math.random() * 1.35); // cos phi in [-0.35, 1]
  const R = 30 + Math.random() * 10;
  const p = new THREE.Vector3(
    DC.x + R * Math.sin(phi) * Math.cos(theta),
    DC.y + R * Math.cos(phi) * 0.85,
    DC.z + R * Math.sin(phi) * Math.sin(theta)
  );
  p.x += Math.sin(p.y * 0.32 + p.z * 0.21) * 2.4;
  p.z += Math.cos(p.x * 0.28 + p.y * 0.19) * 2.4;
  const base = col(pick(skyPalette));
  addBrush(p, rand(1.5, 3.1), rand(0.5, 1.0), Math.random(), base, darken(base, 0.4), 0);
}

// --- 滿月與同心圓光暈 ---
const moonCenter = new THREE.Vector3(16, 20, -20);
for (let i = 0; i < MOON_DISC; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * 2.3;
  const p = moonCenter.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  const base = col(pick(moonDiscPalette));
  addBrush(p, rand(1.3, 2.3), rand(0.9, 1.3), Math.random(), base, darken(base, 0.55), 1);
}
const ringRadii = [4.6, 7.0, 10.5, 15.0, 21.0];
const perRing = Math.floor(HALO / ringRadii.length);
for (const rr of ringRadii) {
  for (let i = 0; i < perRing; i++) {
    const a = (i / perRing) * Math.PI * 2 + rand(-0.04, 0.04);
    const r2 = rr + rand(-0.5, 0.5);
    const p = moonCenter.clone().add(new THREE.Vector3(Math.cos(a) * r2, Math.sin(a) * r2, rand(-0.8, 0.8)));
    const base = col(pick(haloPalette));
    addBrush(p, rand(1.5, 2.6), rand(0.5, 0.85), a / (Math.PI * 2), base, darken(base, 0.5), 1);
  }
}

// --- 前景起伏山丘 ---
const hillRows = [
  { z: 12, yBase: -3.4, amp: 2.6, freq: 0.055, color: 0x0f3d3e },
  { z: 6, yBase: -3.0, amp: 3.4, freq: 0.075, color: 0x2a1e4a },
  { z: 0, yBase: -3.6, amp: 4.2, freq: 0.050, color: 0x155e54 },
  { z: -8, yBase: -3.2, amp: 5.0, freq: 0.045, color: 0x3b2a5e },
];
const hillsPerRow = Math.floor(HILLS / hillRows.length);
for (let r = 0; r < hillRows.length; r++) {
  const row = hillRows[r];
  for (let i = 0; i < hillsPerRow; i++) {
    const x = rand(-46, 46);
    const ridge = row.yBase + Math.sin(x * row.freq + r * 2.1) * row.amp + rand(-0.35, 0.35);
    const p = new THREE.Vector3(x, ridge, row.z + rand(-1.6, 1.6));
    const dy = Math.cos(x * row.freq + r * 2.1) * row.amp * row.freq;
    const ang = Math.atan2(dy, 1);
    const base = col(row.color).lerp(col(pick(hillPalette)), 0.45);
    addBrush(p, rand(3.2, 5.6), rand(1.3, 2.1), ang / (Math.PI * 2), base, darken(base, 0.38), 2);
  }
}
while (idx < TOTAL) {
  const x = rand(-46, 46);
  const p = new THREE.Vector3(x, rand(-5.5, 0.5), rand(-9, 13));
  const base = col(pick(hillPalette));
  addBrush(p, rand(3.2, 5.6), rand(1.3, 2.1), Math.random(), base, darken(base, 0.38), 2);
}

geo.attributes.aColorBase.needsUpdate = true;
geo.attributes.aColorAlt.needsUpdate = true;
geo.attributes.aSeed.needsUpdate = true;
geo.attributes.aKind.needsUpdate = true;
mesh.instanceMatrix.needsUpdate = true;
scene.add(mesh);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let fps = 60, lastHud = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  controls.update();
  mat.uniforms.uTime.value = t;
  if (dt > 0) fps += (1 / dt - fps) * 0.06;
  renderer.render(scene, camera);
  const now = performance.now();
  if (now - lastHud > 500) {
    hud.innerHTML = `<b>FPS</b> ${fps.toFixed(0)} &nbsp; <b>筆觸</b> ${TOTAL.toLocaleString()}`;
    lastHud = now;
  }
}
animate();