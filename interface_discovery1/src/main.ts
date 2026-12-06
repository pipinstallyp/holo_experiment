import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// --- 1. World Base (blank 3D plane + lights + camera) ---
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c0e14');

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
camera.position.fromArray(import.meta.hot?.data.cam ?? [6, 5, 8]);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.style.cssText = 'margin:0; overflow:hidden;';
document.body.replaceChildren(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.fromArray(import.meta.hot?.data.target ?? [0, 0, 0]);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight('#ffffff', '#222233', 1.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.5);
sun.position.set(5, 10, 5);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: '#141722', roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground, new THREE.GridHelper(40, 40, '#2a3045', '#1b1f2e'));

// Warm parameter. RAM is this object. HMR and cold storage only copy `count`.
const PARAMS_KEY = 'interface_discovery1.params';
const clampCount = (n: number) =>
  Math.min(100, Math.max(1, Number.isFinite(n) ? Math.round(n) : 1));

function loadCount(): number {
  const hot = import.meta.hot?.data.count;
  if (typeof hot === 'number') return clampCount(hot);
  const hashed = new URLSearchParams(location.hash.slice(1)).get('count');
  if (hashed !== null) return clampCount(Number(hashed));
  try {
    const saved = JSON.parse(localStorage.getItem(PARAMS_KEY) ?? '');
    if (typeof saved?.count === 'number') return clampCount(saved.count);
  } catch {
    /* missing or stale cold value */
  }
  return 1;
}

const params = { count: loadCount() };

function remember() {
  if (import.meta.hot) import.meta.hot.data.count = params.count;
  localStorage.setItem(PARAMS_KEY, JSON.stringify(params));
  const url = new URL(location.href);
  url.hash = `count=${params.count}`;
  history.replaceState(null, '', url);
}

// --- 2. Programmable Blocks (edit or ask your agent to add here) ---
type Block = {
  mesh: THREE.Object3D;
  update: (dt: number, t: number) => void;
};
const blocks: Block[] = [];

function makeBlock(i: number): Block {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: '#4f9eff' })
  );
  const col = i % 10;
  const row = Math.floor(i / 10);
  mesh.position.set((col - 4.5) * 1.6, 4, (row - 4.5) * 1.6);
  scene.add(mesh);
  let vy = 0;
  return {
    mesh,
    update: (dt) => {
      vy -= 9.8 * dt;
      mesh.position.y += vy * dt;
      if (mesh.position.y < 0.5) {
        mesh.position.y = 0.5;
        vy *= -0.7;
      }
    },
  };
}

function dropBlock(block: Block) {
  scene.remove(block.mesh);
  const mesh = block.mesh as THREE.Mesh;
  mesh.geometry.dispose();
  (mesh.material as THREE.Material).dispose();
}

// Slider only resizes the same list `tick` already walks.
function syncBlocks() {
  while (blocks.length < params.count) blocks.push(makeBlock(blocks.length));
  while (blocks.length > params.count) {
    const block = blocks.pop();
    if (block) dropBlock(block);
  }
}

if (!document.getElementById('count-slider-style')) {
  const style = document.createElement('style');
  style.id = 'count-slider-style';
  style.textContent = `
    #count-slider {
      position: fixed;
      left: 16px;
      top: 50%;
      transform: translateY(-50%);
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      color: #d5dcf0;
      font: 12px/1 system-ui, sans-serif;
      user-select: none;
    }
    #count-slider input {
      writing-mode: vertical-lr;
      direction: rtl;
      width: 22px;
      height: 58vh;
      margin: 0;
      accent-color: #4f9eff;
      cursor: pointer;
    }
  `;
  document.head.appendChild(style);
}

const sliderWrap = document.createElement('label');
sliderWrap.id = 'count-slider';
const readout = document.createElement('span');
const slider = document.createElement('input');
slider.type = 'range';
slider.min = '1';
slider.max = '100';
slider.step = '1';
slider.value = String(params.count);
readout.textContent = String(params.count);
sliderWrap.append(readout, slider);
document.body.append(sliderWrap);
slider.addEventListener('input', () => {
  params.count = clampCount(Number(slider.value));
  readout.textContent = String(params.count);
  syncBlocks();
  remember();
});
syncBlocks();
remember();

// --- 3. Tick Loop + Instant HMR ---
const clock = new THREE.Clock();
let raf = 0;
const tick = () => {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05); // clamp so tab-switching doesn't explode physics
  const t = clock.elapsedTime;
  for (const b of blocks) b.update(dt, t);
  controls.update();
  renderer.render(scene, camera);
};
tick();

import.meta.hot?.dispose((data) => {
  cancelAnimationFrame(raf);
  data.cam = camera.position.toArray();
  data.target = controls.target.toArray();
  data.count = params.count;
  localStorage.setItem(PARAMS_KEY, JSON.stringify(params));
  sliderWrap.remove();
  for (const block of blocks) dropBlock(block);
  controls.dispose();
  renderer.dispose();
});
import.meta.hot?.accept();
