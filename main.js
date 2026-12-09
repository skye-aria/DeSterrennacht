import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBrushMaterial } from './brushShader.js';
import { populateScene } from './sceneBuilder.js';

const TOTAL = 220000;

const app = document.getElementById('app');
const hud = document.getElementById('hud');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0b1d45, 1);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1d45);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 2, 48);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, -20);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 120;
controls.minDistance = 8;
controls.minPolarAngle = Math.PI * 0.25;
controls.maxPolarAngle = Math.PI * 0.6;
controls.enablePan = false;

const geo = new THREE.PlaneGeometry(1, 1);
const mat = createBrushMaterial();

const mesh = new THREE.InstancedMesh(geo, mat, TOTAL);
mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
mesh.frustumCulled = false;
scene.add(mesh);

populateScene(mesh, geo, TOTAL);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let fps = 60;
let lastHud = 0;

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