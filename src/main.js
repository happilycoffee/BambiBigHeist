import * as THREE from 'three';
import './style.css';
import { buildApartment } from './world.js';
import { Cat } from './cat.js';
import { Human } from './human.js';
import { spawnItems } from './items.js';
import { Hud } from './hud.js';
import { clampCameraXZ } from './collision.js';
import { BackgroundMusic, EatingSound, SfxKit } from './audio.js';

const music = new BackgroundMusic();
const eatingSound = new EatingSound();
const sfx = new SfxKit();
const muteBtn = document.getElementById('mute-btn');
muteBtn.addEventListener('click', () => {
  const muted = music.toggleMute();
  eatingSound.setMuted(muted);
  sfx.setMuted(muted);
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

// ---------------- Renderer / PS1 pipeline ----------------
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);

const RESOLUTION_DIVISOR = 3; // lower = sharper, higher = chunkier PS1 pixels

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1410);
scene.fog = new THREE.Fog(0x1a1410, 9, 21);

const camera = new THREE.PerspectiveCamera(66, 1, 0.1, 30);

function resize() {
  const w = Math.max(1, Math.floor(window.innerWidth / RESOLUTION_DIVISOR));
  const h = Math.max(1, Math.floor(window.innerHeight / RESOLUTION_DIVISOR));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------- Lighting ----------------
const ambient = new THREE.AmbientLight(0x8899bb, 0.65);
scene.add(ambient);
const keyLight = new THREE.DirectionalLight(0xfff2d8, 0.9);
keyLight.position.set(-6, 8, 4);
scene.add(keyLight);
const fillLight = new THREE.PointLight(0xffcf8a, 0.5, 14);
fillLight.position.set(5, 3, -4);
scene.add(fillLight);

// ---------------- World ----------------
const world = buildApartment(scene);
const cat = new Cat(scene, world.catStart);
const human1 = new Human(scene, world.humanPatrol);
let human2 = null; // spawned when level 2 begins
const humans = [human1];
const items = spawnItems(scene, world.itemSpawns);

function isCatHidden() {
  for (const spot of world.hideSpots) {
    if (spot.maxY !== undefined && cat.physicsY >= spot.maxY) continue;
    const dx = cat.position.x - spot.x;
    const dz = cat.position.z - spot.z;
    if (dx * dx + dz * dz < spot.radius * spot.radius) return true;
  }
  return false;
}

function resetItems() {
  for (const item of items) {
    item.collected = false;
    item.mesh.visible = true;
  }
}

// ---------------- HUD ----------------
const hud = new Hud();

// ---------------- Input ----------------
const input = { forward: false, back: false, left: false, right: false, sneak: false, sprint: false, jump: false };

// Shift and Ctrl both sneak — Shift alone can get eaten by Windows' Sticky Keys after a
// long hold, so Ctrl is there as a reliable fallback.
window.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': input.forward = true; break;
    case 'KeyS': case 'ArrowDown': input.back = true; break;
    case 'KeyA': case 'ArrowLeft': input.left = true; break;
    case 'KeyD': case 'ArrowRight': input.right = true; break;
    case 'ShiftLeft': case 'ShiftRight': case 'ControlLeft': case 'ControlRight': input.sneak = true; break;
    case 'CapsLock': input.sprint = true; break;
    case 'Space': input.jump = true; e.preventDefault(); break;
  }
});
window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': input.forward = false; break;
    case 'KeyS': case 'ArrowDown': input.back = false; break;
    case 'KeyA': case 'ArrowLeft': input.left = false; break;
    case 'KeyD': case 'ArrowRight': input.right = false; break;
    case 'ShiftLeft': case 'ShiftRight': case 'ControlLeft': case 'ControlRight': input.sneak = false; break;
    case 'CapsLock': input.sprint = false; break;
    case 'Space': input.jump = false; break;
  }
});
// If the window/tab loses focus mid-keypress, the matching keyup never fires — without
// this the cat could get stuck sneaking (or moving) forever.
window.addEventListener('blur', () => {
  input.forward = input.back = input.left = input.right = input.sneak = input.sprint = input.jump = false;
});

// ---------------- Camera controller (mouse-look via pointer lock) ----------------
let camYaw = Math.PI; // start facing into the apartment from the bedroom doorway
let camPitch = 0.28;
const CAM_DISTANCE = 4.4;
const CAM_BASE_HEIGHT = 0.9;
const SENSITIVITY = 0.0024;
const CAM_ALIGN_SPEED = 3.5; // how fast WASD eases the camera back to straight-behind
const CAM_WALL_BUFFER = 0.3; // how far in front of a wall the camera stops

function lerpAngle(a, b, t) {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

// Pointer Lock gives free-look without the cursor hitting the screen edge, but it's
// blocked in some embedded/iframed contexts. Click-and-drag works everywhere as a
// fallback, so mouse-look never silently does nothing.
let pointerLockSupported = true;
let isDragLooking = false;

function requestLock() {
  if (!pointerLockSupported) return;
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') {
      result.catch(() => { pointerLockSupported = false; });
    }
  } catch {
    pointerLockSupported = false;
  }
}

canvas.addEventListener('mousedown', () => {
  if (gameState !== 'playing') return;
  if (document.pointerLockElement !== canvas) {
    requestLock();
    isDragLooking = true;
    hud.hideCrosshairHint();
  }
});

window.addEventListener('mouseup', () => {
  isDragLooking = false;
});

document.addEventListener('pointerlockerror', () => {
  pointerLockSupported = false;
});

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    hud.hideCrosshairHint();
  } else if (gameState === 'playing') {
    hud.showCrosshairHint();
  }
});

document.addEventListener('mousemove', (e) => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && !isDragLooking) return;
  camYaw -= e.movementX * SENSITIVITY;
  camPitch -= e.movementY * SENSITIVITY;
  camPitch = Math.max(-0.1, Math.min(0.95, camPitch));
});

function updateCamera(dt) {
  // WASD eases the camera back to directly behind Bambi, so walls stop cutting across
  // the view — mouse-drag temporarily overrides this so the player can still look around.
  const moving = input.forward || input.back || input.left || input.right;
  if (moving && !isDragLooking) {
    const targetYaw = cat.facing + Math.PI;
    camYaw = lerpAngle(camYaw, targetYaw, 1 - Math.exp(-CAM_ALIGN_SPEED * dt));
  }

  const horizDist = CAM_DISTANCE * Math.cos(camPitch);
  const vertOffset = CAM_DISTANCE * Math.sin(camPitch) + CAM_BASE_HEIGHT;
  const desiredX = cat.position.x + Math.sin(camYaw) * horizDist;
  const desiredZ = cat.position.z + Math.cos(camYaw) * horizDist;
  const targetY = cat.position.y + vertOffset;

  // Keep the camera from clipping through walls/furniture between it and the cat.
  const clamped = clampCameraXZ(
    cat.position.x, cat.position.z,
    desiredX, desiredZ,
    world.sightColliders, CAM_WALL_BUFFER
  );

  camera.position.x += (clamped.x - camera.position.x) * 0.25;
  camera.position.y += (targetY - camera.position.y) * 0.25;
  camera.position.z += (clamped.z - camera.position.z) * 0.25;
  camera.lookAt(cat.position.x, cat.position.y + 0.55, cat.position.z);
}

// ---------------- Game state ----------------
let gameState = 'start'; // start | playing | gameover | win
let score = 0;
let level = 1;
let levelRemaining = 0; // seconds left on the clock for the current level

// The clock counts down — run out and the human finishes up and heads back in, game over.
// Whatever time is left when you clear a level converts to bonus points (linear, capped
// at 0 — no penalty for cutting it close, just no bonus).
const LEVEL_TIME_LIMIT = { 1: 140, 2: 175 };
const TIME_BONUS_RATE = 15; // points per second left on the clock

function computeTimeBonus(remainingSeconds) {
  return Math.max(0, Math.round(remainingSeconds * TIME_BONUS_RATE));
}

function projectToScreen(worldPos) {
  const v = worldPos.clone().project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * window.innerWidth,
    y: (-v.y * 0.5 + 0.5) * window.innerHeight,
  };
}

function collectItem(item) {
  score += item.def.points;
  hud.setScore(score);
  const screenPos = projectToScreen(item.mesh.position);
  hud.showPopup(`+${item.def.points.toLocaleString()} ${item.def.label}`, screenPos.x, screenPos.y);
  sfx.playCollect();
}

function resetHuman(human, waypoints) {
  human.group.position.copy(waypoints[0]);
  human.wpIndex = 0;
  human.pauseTimer = 0;
  human.suspicion = 0;
  human.caught = false;
  human.facing = 0;
}

function endGame(reason, bonus = 0) {
  // reason: 'caught' | 'time' | null (win)
  gameState = reason ? 'gameover' : 'win';
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  hud.hideCrosshairHint();
  hud.setHidden(false);
  hud.setSneaking(false);
  hud.setPickupProgress(null);
  eatingSound.stop();
  if (reason === 'caught') {
    hud.showGameOver(score, 'CAUGHT!', 'The human noticed you.');
    sfx.playCaught();
  } else if (reason === 'time') {
    hud.showGameOver(score, 'OUT OF TIME!', 'The human finished dinner and is heading this way...');
    sfx.playTimeUp();
  } else {
    hud.showWin(score, bonus);
    sfx.playWin();
  }
}

function startLevel2(bonus) {
  level = 2;
  levelRemaining = LEVEL_TIME_LIMIT[2];
  resetItems();

  human2 = new Human(scene, world.humanPatrol2);
  humans.push(human2);

  hud.showLevelToast(`+${bonus.toLocaleString()} TIME BONUS\nLEVEL 2 — Someone else is home now...`);
  sfx.playLevelUp();
}

function resetGame() {
  score = 0;
  level = 1;
  levelRemaining = LEVEL_TIME_LIMIT[1];
  hud.setScore(0);
  hud.setSuspicion(0);
  hud.setTimer(levelRemaining);
  hud.hideGameOver();
  hud.hideWin();
  hud.setHidden(false);
  hud.setSneaking(false);
  hud.setPickupProgress(null);
  eatingSound.stop();

  cat.reset(world.catStart);
  wasGrounded = true;
  resetHuman(human1, world.humanPatrol);

  if (human2) {
    scene.remove(human2.group);
    scene.remove(human2.visionCone);
    humans.splice(humans.indexOf(human2), 1);
    human2 = null;
  }

  resetItems();

  camYaw = Math.PI;
  camPitch = 0.28;

  gameState = 'playing';
  requestLock();
  hud.showCrosshairHint();
  music.start();
}

document.getElementById('start-btn').addEventListener('click', () => {
  hud.hideStart();
  gameState = 'playing';
  levelRemaining = LEVEL_TIME_LIMIT[1];
  hud.setTimer(levelRemaining);
  requestLock();
  hud.showCrosshairHint();
  music.start();
});
document.getElementById('restart-btn').addEventListener('click', resetGame);
document.getElementById('restart-btn-win').addEventListener('click', resetGame);

// ---------------- Main loop ----------------
const clock = new THREE.Clock();
let wasGrounded = true;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (gameState === 'playing') {
    cat.update(dt, input, camYaw, world.moveColliders, world.platforms);
    hud.setSneaking(cat.isSneaking);

    if (wasGrounded && !cat.grounded && cat.velocityY > 0) sfx.playJump();
    else if (!wasGrounded && cat.grounded) sfx.playLand();
    wasGrounded = cat.grounded;

    levelRemaining -= dt;
    hud.setTimer(Math.max(0, levelRemaining));

    if (levelRemaining <= 0) {
      endGame('time');
    } else {
      let activeHoldItem = null;
      for (const item of items) {
        const status = item.tick(dt, cat.position);
        if (status === 'collected') {
          collectItem(item);
        } else if (status === 'inRange') {
          activeHoldItem = item;
        }
      }
      hud.setPickupProgress(
        activeHoldItem
          ? { label: activeHoldItem.def.label, pct: activeHoldItem.holdProgress / activeHoldItem.holdTime }
          : null
      );
      if (activeHoldItem) eatingSound.start(); else eatingSound.stop();

      const hidden = isCatHidden();
      hud.setHidden(hidden);

      // Furniture the cat is currently standing on top of shouldn't block the human's
      // view of it — otherwise the table/counter itself makes the cat "invisible" while
      // perched on it, which is backwards (standing up on furniture should be riskier).
      const sightCollidersForCat = world.sightColliders.filter(
        (c) => c.topY === undefined || cat.physicsY < c.topY - 0.05
      );

      let caught = false;
      let maxSuspicion = 0;
      for (const h of humans) {
        const result = h.update(dt, cat.position, cat.isSneaking, sightCollidersForCat, hidden, world.moveColliders);
        if (result.caught) caught = true;
        maxSuspicion = Math.max(maxSuspicion, result.suspicion);
      }
      hud.setSuspicion(maxSuspicion);

      if (caught) {
        endGame('caught');
      } else if (items.every((it) => it.collected)) {
        const bonus = computeTimeBonus(levelRemaining);
        score += bonus;
        hud.setScore(score);
        if (level === 1) {
          startLevel2(bonus);
        } else {
          endGame(null, bonus);
        }
      }
    }
  }

  updateCamera(dt);
  renderer.render(scene, camera);
}

tick();
