// App entry: renderer, camera, environment, the herd, FX, post-processing and
// UI wiring. Everything below the fold is procedural — a whole cast of animated
// characters falls out of a few integer seeds.

import * as THREE from 'three';
import { OrbitControls } from './controls.js';
import { PostFX } from './postfx.js';

import { makeRng } from './rng.js';
import { makePalette } from './palette.js';
import { generatePlan, KINDS } from './morphology.js';
import { Creature } from './creature.js';
import { DustSystem, ShadowBlob } from './particles.js';
import { makeSky, makeGround, SCENE_THEMES } from './environment.js';

// ---------------------------------------------------------------------------
//  Quality / device detection
// ---------------------------------------------------------------------------
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 760;
const QUALITY = isMobile ? 'medium' : 'high';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
// Cap DPR: the raymarch is fragment-bound, so extra pixels cost real time.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 2 : 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2.4, 8.2);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.05, 0);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 4;
controls.maxDistance = 22;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.5;

// ---------------------------------------------------------------------------
//  Environment + key light
// ---------------------------------------------------------------------------
let theme = SCENE_THEMES[0];
let sky = makeSky(theme);
let ground = makeGround(theme);
scene.add(sky, ground);

const LIGHT_DIR = new THREE.Vector3(0.45, 0.8, 0.5).normalize();

// ---------------------------------------------------------------------------
//  FX
// ---------------------------------------------------------------------------
const dust = new DustSystem(scene);
dust.setScale(window.innerHeight * 0.5 * renderer.getPixelRatio());

// ---------------------------------------------------------------------------
//  Post-processing (bloom) — the glow that makes the toon rim/spec pop.
// ---------------------------------------------------------------------------
// Threshold sits in HDR range (>1) so only the hottest toon speculars, rim
// peaks and eye highlights bloom — the bodies' bright diffuse and the sky stay
// crisp instead of hazing the whole frame to white.
// Bloom is keyed off the alpha bloom-mask (glints + eye sparkles only), so it is
// fully decoupled from body/sky brightness — no threshold tuning, no white-out.
const fx = new PostFX(renderer, scene, camera, { strength: 0.42, radius: 0.9, threshold: 0 });
let useBloom = !isMobile;

// ---------------------------------------------------------------------------
//  Herd management
// ---------------------------------------------------------------------------
const ARENA = 5.5;
let creatures = [];
let shadows = [];
let baseSeed = 0x51ee7 >>> 0;
let kindFilter = 'mixed';
let herdSize = isMobile ? 3 : 5;

const state = {
  speedScale: 1,
  gooeyScale: 1,
  outline: true,
};

function clearHerd() {
  creatures.forEach((c) => c.dispose());
  shadows.forEach((s) => s.dispose());
  creatures = [];
  shadows = [];
}

function spawnHerd() {
  clearHerd();
  const rng = makeRng(baseSeed);
  for (let i = 0; i < herdSize; i++) {
    const seed = (baseSeed + i * 0x9e3779b1) >>> 0;
    const crng = makeRng(seed);
    const kind = kindFilter === 'mixed' ? KINDS[i % KINDS.length] : kindFilter;
    const plan = generatePlan(crng, kind);
    const palette = makePalette(crng);
    const c = new Creature(plan, palette, scene, QUALITY);
    c.setLightDir(LIGHT_DIR);
    // spread on a ring, facing outward-ish
    const ang = (i / herdSize) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const rad = herdSize > 1 ? ARENA * 0.45 : 0;
    c.pos[0] = Math.cos(ang) * rad;
    c.pos[2] = Math.sin(ang) * rad;
    c.yaw = -ang;
    c.body.uniforms.uOutline.value = state.outline ? 0.02 : 0.0;
    creatures.push(c);
    shadows.push(new ShadowBlob(scene, palette.shadow));
  }
  updateReadout();
}

function shadowMetrics(c) {
  const k = c.plan.kind;
  const s = c.plan.scale;
  if (k === 'flyer') return { r: s * 1.0, h: 0.6 };
  if (k === 'hopper') {
    const h = THREE.MathUtils.clamp((c.pos[1] - c.plan.gait.restHeight) / (c.plan.gait.hopHeight || 1), 0, 1);
    return { r: s * 0.7, h };
  }
  return { r: s * 0.85, h: 0.06 };
}

// ---------------------------------------------------------------------------
//  Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 1 / 30);

  const ctx = {
    speedScale: state.speedScale,
    gooeyScale: state.gooeyScale,
    arenaR: ARENA,
    groundY: 0,
    dust: (pos, palette, strength) => dust.burst(pos, palette, strength),
  };

  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    c.update(dt, ctx);
    const m = shadowMetrics(c);
    shadows[i].update(c.pos, m.r, m.h);
  }

  dust.update(dt);
  controls.update();

  if (useBloom) fx.render();
  else renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
//  Resize
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  fx.setSize(renderer.domElement.width, renderer.domElement.height);
  dust.setScale(window.innerHeight * 0.5 * renderer.getPixelRatio());
});

// ---------------------------------------------------------------------------
//  UI
// ---------------------------------------------------------------------------
function updateReadout() {
  const el = document.getElementById('readout');
  if (!el) return;
  const moods = [...new Set(creatures.map((c) => c.palette.mood))].join(', ');
  el.innerHTML = `seed <b>0x${baseSeed.toString(16)}</b> · ${creatures.length} chars · ${kindFilter} · <span class="mood">${moods}</span>`;
}

function setKind(k) {
  kindFilter = k;
  document.querySelectorAll('.kind').forEach((b) => b.classList.toggle('active', b.dataset.kind === k));
  spawnHerd();
}

function reseed() {
  baseSeed = (Math.imul(baseSeed, 1664525) + 1013904223) >>> 0;
  spawnHerd();
}

function cycleTheme() {
  const idx = (SCENE_THEMES.indexOf(theme) + 1) % SCENE_THEMES.length;
  theme = SCENE_THEMES[idx];
  scene.remove(sky, ground);
  sky.geometry.dispose(); sky.material.dispose();
  ground.geometry.dispose(); ground.material.dispose();
  sky = makeSky(theme);
  ground = makeGround(theme);
  scene.add(sky, ground);
  document.getElementById('themeName').textContent = theme.name;
}

function bindUI() {
  document.querySelectorAll('.kind').forEach((b) => b.addEventListener('click', () => setKind(b.dataset.kind)));
  document.getElementById('reseed').addEventListener('click', reseed);
  document.getElementById('theme').addEventListener('click', cycleTheme);

  const speed = document.getElementById('speed');
  speed.addEventListener('input', () => { state.speedScale = parseFloat(speed.value); });
  const gooey = document.getElementById('gooey');
  gooey.addEventListener('input', () => { state.gooeyScale = parseFloat(gooey.value); });
  const size = document.getElementById('size');
  size.addEventListener('input', () => {
    herdSize = parseInt(size.value, 10);
    document.getElementById('sizeVal').textContent = herdSize;
    spawnHerd();
  });

  const bloomT = document.getElementById('bloom');
  bloomT.checked = useBloom;
  bloomT.addEventListener('change', () => { useBloom = bloomT.checked; });
  const outlineT = document.getElementById('outlineT');
  outlineT.checked = state.outline;
  outlineT.addEventListener('change', () => {
    state.outline = outlineT.checked;
    creatures.forEach((c) => { c.body.uniforms.uOutline.value = state.outline ? 0.02 : 0.0; });
  });
  const rotT = document.getElementById('rot');
  rotT.checked = true;
  rotT.addEventListener('change', () => { controls.autoRotate = rotT.checked; });

  document.getElementById('sizeVal').textContent = herdSize;
  document.getElementById('themeName').textContent = theme.name;
  document.querySelector('.kind[data-kind="mixed"]').classList.add('active');

  // Hide the intro overlay on first interaction.
  const intro = document.getElementById('intro');
  const hide = () => intro && intro.classList.add('gone');
  canvas.addEventListener('pointerdown', hide, { once: true });
  setTimeout(hide, 6000);
}

bindUI();
spawnHerd();
animate();

// Debug / power-user handle (also used by the automated smoke test).
window.__demo = {
  THREE, scene, camera, controls, fx, state,
  get creatures() { return creatures; },
  spawnHerd, setKind, reseed,
};
