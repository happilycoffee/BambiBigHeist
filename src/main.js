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

// One human patrols from the start; up to 9 more join, one per level, cycling through
// this pool of hand-verified routes (reused routes get staggered so they don't stack).
const patrolPool = [
  world.humanPatrol, world.humanPatrol2, world.humanPatrol3,
  world.humanPatrol4, world.humanPatrol5, world.humanPatrol6,
];
const human1 = new Human(scene, world.humanPatrol);
const humans = [human1];

function addHuman() {
  const idx = humans.length; // 0-based slot for the human about to be added
  const waypoints = patrolPool[idx % patrolPool.length];
  const human = new Human(scene, waypoints);
  const reuseCount = Math.floor(idx / patrolPool.length);
  if (reuseCount > 0) {
    const offset = Math.floor((reuseCount * waypoints.length) / 2) % waypoints.length;
    human.wpIndex = offset;
    human.group.position.copy(waypoints[offset]);
  }
  humans.push(human);
  return human;
}

const MAX_LEVEL = 10;
const ROOM_UNLOCK_MESSAGES = {
  3: 'The pantry is now stocked!',
  5: 'The bathroom is unlocked!',
  7: 'The laundry room is unlocked!',
  9: 'The storage closet is unlocked!',
};

function levelTimeLimit(lvl) {
  let t = 140 + (lvl - 1) * 15;
  if (ROOM_UNLOCK_MESSAGES[lvl]) t += 25; // extra ground to cover on room-unlock levels
  return t;
}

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

// Rooms unlock progressively — their food stays dormant (invisible, uncollectable, and
// excluded from the "cleared the level" check) until the player actually reaches that level.
function activateItemsForLevel(lvl) {
  for (const item of items) {
    item.collected = false;
    item.setActive(item.minLevel <= lvl);
  }
}
activateItemsForLevel(1); // gate level-3+ room items from the very first frame, not just on Start

// ---------------- HUD ----------------
const hud = new Hud();

// ---------------- Input ----------------
// moveForward/moveRight are the analog axes cat.js actually reads — keyboard always
// drives them to -1/0/1, a touch joystick can drive them to anything in between.
const input = {
  forward: false, back: false, left: false, right: false,
  moveForward: 0, moveRight: 0,
  sneak: false, sprint: false, jump: false,
};

const keys = { forward: false, back: false, left: false, right: false };
let joystickActive = false;

function syncMoveAxesFromKeys() {
  if (joystickActive) return; // the joystick has priority over stale keyboard state while touched
  input.forward = keys.forward;
  input.back = keys.back;
  input.left = keys.left;
  input.right = keys.right;
  input.moveForward = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
  input.moveRight = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
}

// Shift and Ctrl both sneak — Shift alone can get eaten by Windows' Sticky Keys after a
// long hold, so Ctrl is there as a reliable fallback.
window.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': keys.forward = true; break;
    case 'KeyS': case 'ArrowDown': keys.back = true; break;
    case 'KeyA': case 'ArrowLeft': keys.left = true; break;
    case 'KeyD': case 'ArrowRight': keys.right = true; break;
    case 'ShiftLeft': case 'ShiftRight': case 'ControlLeft': case 'ControlRight': input.sneak = true; break;
    case 'CapsLock': input.sprint = true; break;
    case 'Space': input.jump = true; e.preventDefault(); break;
  }
  syncMoveAxesFromKeys();
});
window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': keys.forward = false; break;
    case 'KeyS': case 'ArrowDown': keys.back = false; break;
    case 'KeyA': case 'ArrowLeft': keys.left = false; break;
    case 'KeyD': case 'ArrowRight': keys.right = false; break;
    case 'ShiftLeft': case 'ShiftRight': case 'ControlLeft': case 'ControlRight': input.sneak = false; break;
    case 'CapsLock': input.sprint = false; break;
    case 'Space': input.jump = false; break;
  }
  syncMoveAxesFromKeys();
});
// If the window/tab loses focus mid-keypress, the matching keyup never fires — without
// this the cat could get stuck sneaking (or moving) forever.
window.addEventListener('blur', () => {
  keys.forward = keys.back = keys.left = keys.right = false;
  input.sneak = input.sprint = input.jump = false;
  joystickActive = false;
  syncMoveAxesFromKeys();
});

// ---------------- Mobile touch controls (joystick + jump) ----------------
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const mobileControls = document.getElementById('mobile-controls');
if (isTouchDevice) {
  mobileControls.classList.remove('hidden');
  document.getElementById('desktop-controls-legend').classList.add('hidden');
  document.getElementById('touch-controls-legend').classList.remove('hidden');
}

const joystickBase = document.getElementById('joystick-base');
const joystickKnob = document.getElementById('joystick-knob');
const JOYSTICK_RADIUS = 44; // px the knob can travel from center before clamping
let joystickPointerId = null;
let joystickCenter = { x: 0, y: 0 };

function joystickMove(clientX, clientY) {
  const dx = clientX - joystickCenter.x;
  const dy = clientY - joystickCenter.y;
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, JOYSTICK_RADIUS);
  const angle = Math.atan2(dy, dx);
  const kx = Math.cos(angle) * clampedDist;
  const ky = Math.sin(angle) * clampedDist;
  joystickKnob.style.transform = `translate(${kx}px, ${ky}px)`;

  input.moveRight = kx / JOYSTICK_RADIUS;
  input.moveForward = -ky / JOYSTICK_RADIUS; // screen Y is inverted vs. "forward"
}

function joystickReset() {
  joystickKnob.style.transform = 'translate(0px, 0px)';
  joystickActive = false;
  joystickPointerId = null;
  syncMoveAxesFromKeys(); // falls back to (likely all-zero) keyboard state
}

joystickBase.addEventListener('pointerdown', (e) => {
  if (gameState !== 'playing') return;
  joystickActive = true;
  joystickPointerId = e.pointerId;
  const rect = joystickBase.getBoundingClientRect();
  joystickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  joystickBase.setPointerCapture(e.pointerId);
  joystickMove(e.clientX, e.clientY);
  e.preventDefault();
});
joystickBase.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joystickPointerId) return;
  joystickMove(e.clientX, e.clientY);
  e.preventDefault();
});
function endJoystickTouch(e) {
  if (e.pointerId !== joystickPointerId) return;
  joystickReset();
}
joystickBase.addEventListener('pointerup', endJoystickTouch);
joystickBase.addEventListener('pointercancel', endJoystickTouch);

const jumpBtn = document.getElementById('jump-btn');
jumpBtn.addEventListener('pointerdown', (e) => {
  if (gameState !== 'playing') return;
  input.jump = true;
  e.preventDefault();
});
jumpBtn.addEventListener('pointerup', () => { input.jump = false; });
jumpBtn.addEventListener('pointercancel', () => { input.jump = false; });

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
// blocked in some embedded/iframed contexts (and doesn't exist on touch at all).
// Click-and-drag — via Pointer Events, so it doubles as touch-drag-to-look on mobile —
// works everywhere as a fallback, so look controls never silently do nothing.
let pointerLockSupported = true;
let isDragLooking = false;
let dragPointerId = null;

function requestLock() {
  if (!pointerLockSupported || isTouchDevice) return; // pointer lock isn't meaningful on touch
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') {
      result.catch(() => { pointerLockSupported = false; });
    }
  } catch {
    pointerLockSupported = false;
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (gameState !== 'playing' || isDragLooking) return;
  if (document.pointerLockElement !== canvas) {
    requestLock();
    isDragLooking = true;
    dragPointerId = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    hud.hideCrosshairHint();
  }
});

function endCanvasDrag(e) {
  if (e.pointerId !== dragPointerId) return;
  isDragLooking = false;
  dragPointerId = null;
}
window.addEventListener('pointerup', endCanvasDrag);
window.addEventListener('pointercancel', endCanvasDrag);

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

canvas.addEventListener('pointermove', (e) => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && (!isDragLooking || e.pointerId !== dragPointerId)) return;
  camYaw -= e.movementX * SENSITIVITY;
  camPitch -= e.movementY * SENSITIVITY;
  camPitch = Math.max(-0.1, Math.min(0.95, camPitch));
});

function updateCamera(dt) {
  // WASD (or the touch joystick) eases the camera back to directly behind Bambi, so
  // walls stop cutting across the view — dragging to look temporarily overrides this.
  const moving = Math.abs(input.moveForward) > 0.01 || Math.abs(input.moveRight) > 0.01;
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
    hud.showWin(score, bonus, humans.length);
    sfx.playWin();
  }
}

function startNextLevel(bonus) {
  level += 1;
  levelRemaining = levelTimeLimit(level);
  activateItemsForLevel(level);
  addHuman();

  const roomMsg = ROOM_UNLOCK_MESSAGES[level] || 'Someone else is home now...';
  hud.showLevelToast(`+${bonus.toLocaleString()} TIME BONUS\nLEVEL ${level} — ${roomMsg}`);
  sfx.playLevelUp();
}

function resetGame() {
  score = 0;
  level = 1;
  levelRemaining = levelTimeLimit(1);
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

  for (const human of humans.slice(1)) {
    scene.remove(human.group);
    scene.remove(human.visionCone);
  }
  humans.length = 1;

  activateItemsForLevel(1);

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
  levelRemaining = levelTimeLimit(1);
  hud.setTimer(levelRemaining);
  activateItemsForLevel(1);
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
      } else if (items.filter((it) => it.minLevel <= level).every((it) => it.collected)) {
        const bonus = computeTimeBonus(levelRemaining);
        score += bonus;
        hud.setScore(score);
        if (level < MAX_LEVEL) {
          startNextLevel(bonus);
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
