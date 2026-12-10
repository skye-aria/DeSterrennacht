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
controls.enablePan = true;
controls.panSpeed = 1.2;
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

// —— 滑鼠 3D 微風互動狀態 ——
const uMouse = { value: new THREE.Vector3(999, 999, -20) };
const pointer = new THREE.Vector2(999, 999);
const raycaster = new THREE.Raycaster();
const hoverPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 20);
const hitPoint = new THREE.Vector3();

window.addEventListener('pointermove', e => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
});

const mat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uMouse: uMouse },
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
    uniform vec3 uMouse;
    varying vec3 vColor;
    varying vec3 vColorAlt;
    varying float vSeed;
    varying vec2 vLocal;
    varying float vFade;
    varying float vGlow;
    varying float vFlicker;
    void main() {
      vec2 quad = position.xy * 2.0;                 // [-1, 1]
      float cs = cos(aRotation), sn = sin(aRotation);
      vec2 dir = vec2(cs, sn);
      vec2 perp = vec2(-sn, cs);

      // 星星光暈：柔和呼吸縮放脈動
      float pulse = 1.0;
      if (aKind > 1.5 && aKind < 2.5) pulse = 1.0 + 0.07 * sin(uTime * 1.15 + aSeed * 6.2831);
      // 小鎮橘色窗戶：微弱燭光閃爍
      float flicker = 0.0;
      if (aKind > 4.5 && aKind < 5.5) {
        flicker = 0.5 + 0.5 * sin(uTime * 11.0 + aSeed * 40.0) * sin(uTime * 3.3 + aSeed * 21.0);
      }

      vec2 rot = quad * (aScale * pulse);            // 先縮放（含脈動）…
      rot = vec2(rot.x * cs - rot.y * sn, rot.x * sn + rot.y * cs); // …再旋轉
      vec4 center = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

      // 天空氣流：沿筆觸自身方向推進
      float alongWind = 0.0;
      if (aKind < 0.5) alongWind = sin(uTime * 0.9 + aSeed * 6.2831 + center.x * 0.15) * 1.4;
      if (aKind > 3.0 && aKind < 4.0) alongWind = sin(uTime * 2.2 + aSeed * 6.2831) * 0.15;

      // 草地與絲柏樹：橫向掃過的陣風（tip 加權，perp 方向）
      float tip = smoothstep(-1.0, 1.0, quad.y);
      float sweep = sin(uTime * 1.6 - center.x * 0.14);
      float lateral = 0.0;
      if (aKind > 5.5 && aKind < 6.5) lateral = sweep * tip * 1.2;   // 草地
      if (aKind > 3.0 && aKind < 4.0) lateral = sweep * tip * 0.85;  // 絲柏樹

      // 滑鼠微風（附近局部旋動＋高光亮起）
      float d = distance(center.xyz, uMouse);
      float glow = smoothstep(12.0, 0.0, d);
      float flutter = glow * sin(uTime * 9.0 + aSeed * 12.56) * 0.9;

      vec2 disp = dir * alongWind + perp * (lateral + flutter);
      vec3 world = center.xyz + camRight * (rot.x + disp.x) + camUp * (rot.y + disp.y);
      vec4 mv = viewMatrix * vec4(world, 1.0);
      gl_Position = projectionMatrix * mv;
      vLocal = quad;
      vColor = aColorBase;
      vColorAlt = aColorAlt;
      vSeed = aSeed;
      vFade = 1.0 - smoothstep(180.0, 320.0, -mv.z);
      vGlow = glow;
      vFlicker = flicker;
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec3 vColor;
    varying vec3 vColorAlt;
    varying float vSeed;
    varying vec2 vLocal;
    varying float vFade;
    varying float vGlow;
    varying float vFlicker;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    float fbm(vec2 p) {
      return noise(p) * 0.55 + noise(p * 2.13 + 17.3) * 0.30 + noise(p * 4.7 + 41.2) * 0.15;
    }

    float heightAt(vec2 p) {
      float bristles = sin(p.y * 18.0 + vSeed * 40.0) * 0.55
                     + sin(p.y * 37.0 + vSeed * 80.0) * 0.30
                     + (noise(vec2(vSeed * 91.0, p.y * 14.0)) - 0.5) * 0.90;
      return bristles + fbm(vec2(p.x * 6.0 + vSeed * 53.0, p.y * 22.0)) * 0.60;
    }

    void main() {
      float x = vLocal.x;
      float y = vLocal.y;
      float px = vSeed * 37.0;

      float h = heightAt(vec2(x, y));

      float edge = 1.0 - smoothstep(0.82, 1.0, abs(x));
      float cap = 1.0 - smoothstep(0.55, 1.0, abs(y) + max(0.0, abs(x) - 0.55) * 1.5);

      float tipCut = 1.0;
      if (abs(x) > 0.6) {
        float t = noise(vec2(x * 9.0 + px, y * 9.0));
        tipCut = step(0.40, t);
      }

      float grain = fbm(vec2(x * 6.0 + vSeed * 53.0, y * 22.0 + px));
      float shape = edge * cap * (0.62 + 0.38 * h) * (0.78 + 0.22 * grain) * tipCut;
      if (shape < 0.18) discard;

      float eps = 0.08;
      float hx = heightAt(vec2(x + eps, y)) - heightAt(vec2(x - eps, y));
      float hy = heightAt(vec2(x, y + eps)) - heightAt(vec2(x, y - eps));
      vec3 N = normalize(vec3(-hx * 4.0, -hy * 4.0, 1.0));
      vec3 L = normalize(vec3(0.35, 0.65, 0.72));
      float diff = max(dot(N, L), 0.0);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);

      float lumJ = (hash(vec2(vSeed * 91.7, 3.1)) - 0.5) * 0.30;
      float mixJ = clamp(0.45 + (hash(vec2(vSeed * 13.3, 7.7)) - 0.5) * 0.60, 0.0, 1.0);

      vec3 col = mix(vColor, vColorAlt, mixJ);
      col *= 0.82 + 0.36 * diff;
      col *= 0.85 + 0.30 * grain;
      col *= 1.0 + lumJ;
      col += vec3(0.10, 0.10, 0.09) * spec;
      col += vec3(0.14, 0.12, 0.06) * vGlow;        // 微風高光亮起
      col += vec3(0.16, 0.07, 0.02) * vFlicker;     // 燭光閃爍（窗戶）
      col = clamp(col, 0.0, 1.0);

      float alpha = clamp(shape, 0.0, 1.0) * vFade;
      gl_FragColor = vec4(col, alpha);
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
  m4.compose(p3, q0, s1);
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
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.ray.intersectPlane(hoverPlane, hitPoint)) {
    uMouse.value.copy(hitPoint);
  }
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