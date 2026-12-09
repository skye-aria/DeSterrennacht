import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildScene } from './sceneBuilder.js';

const hud = document.getElementById('hud');
const canvas = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1d45);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2, 48);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, -20);
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minPolarAngle = Math.PI * 0.25;
controls.maxPolarAngle = Math.PI * 0.6;

// —— 筆觸資料（含 data.count 與 data.scales）——
const data = buildScene();
const count = data.count;

const geo = new THREE.PlaneGeometry(1, 1);
geo.setAttribute('aColorBase', new THREE.InstancedBufferAttribute(data.colBase, 3));
geo.setAttribute('aColorAlt', new THREE.InstancedBufferAttribute(data.colAlt, 3));
geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(data.seeds, 1));
geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(data.kinds, 1));
geo.setAttribute('aRotation', new THREE.InstancedBufferAttribute(data.rotations, 1));
geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(data.scales, 2));

const mat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: true,
  vertexShader: `
    attribute vec3 aColorBase;
    attribute vec3 aColorAlt;
    attribute float aSeed;
    attribute float aKind;
    attribute float aRotation;
    attribute vec2 aScale;
    uniform float uTime;
    varying vec3 vColor;
    varying vec3 vColorAlt;
    varying float vSeed;
    varying vec2 vLocal;
    varying float vFade;
    void main() {
      vec2 quad = position.xy * 2.0;                 // [-1, 1]
      float cs = cos(aRotation), sn = sin(aRotation);
      vec2 rot = vec2(quad.x * cs - quad.y * sn, quad.x * sn + quad.y * cs);
      rot *= aScale;                                  // scaleX / scaleY
      vec4 center = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      float wind = 0.0;
      if (aKind < 0.5) wind = sin(uTime * 0.9 + aSeed * 6.2831 + center.x * 0.15) * 0.35;
      if (aKind > 3.0 && aKind < 4.0) wind = sin(uTime * 2.2 + aSeed * 6.2831) * 0.06;
      vec3 world = center.xyz + camRight * (rot.x + wind) + camUp * (rot.y + wind * 0.4);
      vec4 mv = viewMatrix * vec4(world, 1.0);
      gl_Position = projectionMatrix * mv;
      vLocal = quad;
      vColor = aColorBase;
      vColorAlt = aColorAlt;
      vSeed = aSeed;
      vFade = 1.0 - smoothstep(42.0, 95.0, -mv.z);     // 距離 LOD 淡出
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec3 vColor;
    varying vec3 vColorAlt;
    varying float vSeed;
    varying vec2 vLocal;
    varying float vFade;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    void main() {
      float x = vLocal.x, y = vLocal.y;
      float edge = 1.0 - smoothstep(0.82, 1.0, abs(x));
      float cap = 1.0 - smoothstep(0.55, 1.0, abs(y) + max(0.0, abs(x) - 0.55) * 1.5);
      float bristles = 0.85 + 0.15 * sin(y * 12.0 + vSeed * 40.0);   // 6 條刷毛
      float n = noise(vec2(vSeed * 9.0, y * 6.0 + x * 1.5));
      float shape = edge * cap * (0.72 + 0.28 * bristles) * (0.88 + 0.12 * n);
      if (shape < 0.2) discard;
      float hl = 0.5 + 0.5 * cos(y * 3.14159);                         // 法線高光
      vec3 col = mix(vColor, vColorAlt, smoothstep(-0.4, 0.9, y) * 0.45); // 雙色交融
      col *= 0.82 + 0.36 * hl;
      col += vec3(0.09, 0.09, 0.08) * smoothstep(0.85, 1.0, abs(x));      // 筆尖提亮
      gl_FragColor = vec4(col, clamp(shape, 0.0, 1.0) * vFade);
    }
  `
});

const mesh = new THREE.InstancedMesh(geo, mat, count);
mesh.frustumCulled = false;
mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const m4 = new THREE.Matrix4();
const q0 = new THREE.Quaternion();
const s1 = new THREE.Vector3(1, 1, 1);
const p3 = new THREE.Vector3();
for (let i = 0; i < count; i++) {
  p3.set(data.positions[i * 3], data.positions[i * 3 + 1], data.positions[i * 3 + 2]);
  m4.compose(p3, q0, s1);                            // 純平移，長寬由 aScale 控制
  mesh.setMatrixAt(i, m4);
}
mesh.instanceMatrix.needsUpdate = true;
scene.add(mesh);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let frames = 0, last = performance.now();
const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  mat.uniforms.uTime.value = clock.getElapsedTime();
  controls.update();
  renderer.render(scene, camera);
  frames++;
}
tick();

function updateHud() {
  const now = performance.now();
  const fps = Math.round(frames * 1000 / (now - last));
  frames = 0; last = now;
  if (hud) hud.textContent = `FPS ${fps} · 筆觸 ${count.toLocaleString()}`;
}
setInterval(updateHud, 500);
if (hud) hud.textContent = `FPS -- · 筆觸 ${count.toLocaleString()}`;