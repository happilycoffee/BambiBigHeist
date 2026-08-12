import * as THREE from 'three';

// holdTime scales with points — the bigger the score, the longer Bambi has to stay put to eat it.
export const ITEM_DEFS = {
  steak: { points: 1250, color: 0xa1462f, accent: 0xd97a5a, label: 'Steak', holdTime: 2.0 },
  butter: { points: 1000, color: 0xf4e08a, accent: 0xfff6cc, label: 'Butter', holdTime: 1.6 },
  cheese: { points: 750, color: 0xf2b419, accent: 0xffe27a, label: 'Cheese', holdTime: 1.2 },
};

const PICKUP_RADIUS = 0.65;
const HOLD_DECAY_RATE = 2.5; // progress lost per second once Bambi steps away, faster than it builds

function buildItemMesh(type) {
  const def = ITEM_DEFS[type];
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: def.color, flatShading: true });
  const accentMat = new THREE.MeshLambertMaterial({ color: def.accent, flatShading: true });

  if (type === 'steak') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.28), mat);
    group.add(body);
    const fat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.06), accentMat);
    fat.position.set(0, 0.065, -0.08);
    group.add(fat);
  } else if (type === 'butter') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.14), mat);
    group.add(block);
    const wrapTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.16), accentMat);
    wrapTop.position.y = 0.09;
    group.add(wrapTop);
  } else {
    const wedge = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 3), mat);
    wedge.rotation.z = Math.PI / 2;
    wedge.rotation.y = Math.PI / 6;
    group.add(wedge);
  }

  return group;
}

export class FoodItem {
  constructor(scene, type, pos, minLevel = 1) {
    this.type = type;
    this.def = ITEM_DEFS[type];
    this.minLevel = minLevel;
    this.collected = false;
    this.active = true; // whether this item is "in play" for the current level
    this.basePos = pos.clone();
    this.mesh = buildItemMesh(type);
    this.mesh.position.copy(pos);
    this.spin = Math.random() * Math.PI * 2;
    this.holdTime = this.def.holdTime;
    this.holdProgress = 0;
    scene.add(this.mesh);
  }

  // Rooms that unlock on later levels keep their food dormant (invisible, uncollectable,
  // excluded from the "cleared the level" check) until the player actually reaches that level.
  setActive(active) {
    this.active = active;
    this.mesh.visible = active && !this.collected;
    if (!active) this.holdProgress = 0;
  }

  // Advances idle animation and hold-to-eat progress. Returns 'collected' the frame it
  // finishes, 'inRange' while Bambi is standing on it but not done yet, else null.
  tick(dt, catPos) {
    if (!this.active || this.collected) return null;

    this.spin += dt * 1.4;
    this.mesh.rotation.y = this.spin;
    this.mesh.position.y = this.basePos.y + Math.sin(this.spin * 1.6) * 0.05;

    const dx = catPos.x - this.mesh.position.x;
    const dz = catPos.z - this.mesh.position.z;
    const inRange = Math.hypot(dx, dz) < PICKUP_RADIUS;

    if (inRange) {
      this.holdProgress = Math.min(this.holdTime, this.holdProgress + dt);
    } else if (this.holdProgress > 0) {
      this.holdProgress = Math.max(0, this.holdProgress - dt * HOLD_DECAY_RATE);
    }

    const progressScale = 1 + 0.2 * (this.holdProgress / this.holdTime);
    this.mesh.scale.setScalar(progressScale);

    if (this.holdProgress >= this.holdTime) {
      this.collected = true;
      this.mesh.visible = false;
      return 'collected';
    }
    return inRange ? 'inRange' : null;
  }
}

export function spawnItems(scene, itemSpawns) {
  return itemSpawns.map((s) => new FoodItem(scene, s.type, s.pos, s.minLevel || 1));
}
