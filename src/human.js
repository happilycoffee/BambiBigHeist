import * as THREE from 'three';
import { segmentIntersectsBox, resolveCircleVsBoxes } from './collision.js';

const WALK_SPEED = 1.6;
const HUMAN_RADIUS = 0.4;
const VISION_RANGE = 8.5;
const VISION_HALF_ANGLE = Math.PI / 3.6; // 50 deg cone each side
const SUSPICION_FILL_RATE = 95; // per second at close range, direct view
const SUSPICION_DRAIN_RATE = 16; // per second when unseen
const WAYPOINT_PAUSE = 1.4;

export class Human {
  constructor(scene, waypoints) {
    this.waypoints = waypoints;
    this.wpIndex = 0;
    this.pauseTimer = 0;
    this.suspicion = 0;
    this.caught = false;

    this.group = new THREE.Group();
    this.group.position.copy(waypoints[0]);
    this.facing = 0;
    this.animTime = 0;

    this._buildModel();
    scene.add(this.group);

    this.visionCone = this._buildVisionCone();
    scene.add(this.visionCone);
  }

  _buildModel() {
    const skin = new THREE.MeshLambertMaterial({ color: 0xe0a978, flatShading: true });
    const shirt = new THREE.MeshLambertMaterial({ color: 0x3d6b8a, flatShading: true });
    const pants = new THREE.MeshLambertMaterial({ color: 0x2e2e3a, flatShading: true });
    const hair = new THREE.MeshLambertMaterial({ color: 0x3a2a1a, flatShading: true });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.32), shirt);
    torso.position.set(0, 1.15, 0);
    torso.castShadow = true;
    this.group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.32), skin);
    head.position.set(0, 1.72, 0);
    head.castShadow = true;
    this.group.add(head);
    this.headMesh = head;

    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.34), hair);
    hairCap.position.set(0, 1.92, -0.01);
    this.group.add(hairCap);

    // Eyes on the front face of the head, so the facing direction reads at a glance
    const eyeGeo = new THREE.BoxGeometry(0.05, 0.05, 0.03);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.09, 1.74, 0.165);
    this.group.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;
    this.group.add(eyeR);

    const legGeo = new THREE.BoxGeometry(0.2, 0.7, 0.22);
    this.legL = new THREE.Mesh(legGeo, pants);
    this.legL.position.set(-0.15, 0.42, 0);
    this.legL.castShadow = true;
    this.group.add(this.legL);
    this.legR = this.legL.clone();
    this.legR.position.x = 0.15;
    this.group.add(this.legR);

    const armGeo = new THREE.BoxGeometry(0.16, 0.62, 0.16);
    this.armL = new THREE.Mesh(armGeo, shirt);
    this.armL.position.set(-0.36, 1.15, 0);
    this.armL.castShadow = true;
    this.group.add(this.armL);
    this.armR = this.armL.clone();
    this.armR.position.x = 0.36;
    this.group.add(this.armR);
  }

  _buildVisionCone() {
    const segments = 16;
    const shape = new THREE.BufferGeometry();
    const positions = [0, 0, 0];
    for (let i = 0; i <= segments; i++) {
      const a = -VISION_HALF_ANGLE + (i / segments) * VISION_HALF_ANGLE * 2;
      positions.push(Math.sin(a) * VISION_RANGE, 0, -Math.cos(a) * VISION_RANGE);
    }
    const indices = [];
    for (let i = 1; i <= segments; i++) indices.push(0, i, i + 1);
    shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    shape.setIndex(indices);
    shape.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(shape, mat);
    mesh.position.y = 0.05;
    mesh.renderOrder = 1;
    return mesh;
  }

  update(dt, catPos, catIsSneaking, sightColliders, catIsHidden, moveColliders) {
    if (this.caught) return { caught: true, suspicion: this.suspicion };

    this._patrol(dt, moveColliders);
    this._syncVisionCone();

    const detection = catIsHidden ? 0 : this._evaluateVision(catPos, catIsSneaking, sightColliders);
    if (detection) {
      this.suspicion = Math.min(100, this.suspicion + SUSPICION_FILL_RATE * detection * dt);
    } else {
      this.suspicion = Math.max(0, this.suspicion - SUSPICION_DRAIN_RATE * dt);
    }

    if (this.suspicion >= 100) {
      this.caught = true;
    }

    this._animate(dt);

    return { caught: this.caught, suspicion: this.suspicion, seen: !!detection };
  }

  _patrol(dt, moveColliders) {
    const target = this.waypoints[this.wpIndex];
    const dx = target.x - this.group.position.x;
    const dz = target.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.15) {
      this.pauseTimer += dt;
      this.isWalking = false;
      if (this.pauseTimer >= WAYPOINT_PAUSE) {
        this.pauseTimer = 0;
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
      }
      return;
    }

    this.isWalking = true;
    const nx = dx / dist;
    const nz = dz / dist;
    let px = this.group.position.x + nx * WALK_SPEED * dt;
    let pz = this.group.position.z + nz * WALK_SPEED * dt;

    if (moveColliders) {
      const resolved = resolveCircleVsBoxes(px, pz, HUMAN_RADIUS, moveColliders);
      px = resolved.x;
      pz = resolved.z;
    }
    this.group.position.x = px;
    this.group.position.z = pz;

    const targetFacing = Math.atan2(nx, nz);
    let diff = targetFacing - this.facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.facing += diff * 0.1;
    this.group.rotation.y = this.facing;
    this.visionCone.rotation.y = this.facing;
    this.visionCone.position.x = this.group.position.x;
    this.visionCone.position.z = this.group.position.z;
    this.visionCone.position.y = this.group.position.y + 0.05;
  }

  _syncVisionCone() {
    // Keep the cone glued to the human even while paused.
    this.visionCone.rotation.y = this.facing;
    this.visionCone.position.set(this.group.position.x, this.group.position.y + 0.05, this.group.position.z);
  }

  _evaluateVision(catPos, catIsSneaking, sightColliders) {
    const hx = this.group.position.x;
    const hz = this.group.position.z;
    const dx = catPos.x - hx;
    const dz = catPos.z - hz;
    const dist = Math.hypot(dx, dz);
    if (dist > VISION_RANGE || dist < 0.001) return 0;

    const toCatAngle = Math.atan2(dx, dz);
    let angleDiff = toCatAngle - this.facing;
    angleDiff = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
    if (Math.abs(angleDiff) > VISION_HALF_ANGLE) return 0;

    for (const box of sightColliders) {
      if (segmentIntersectsBox(hx, hz, catPos.x, catPos.z, box)) return 0;
    }

    // Strength falls off with distance and angle; sneaking only partially masks the cat.
    const distFactor = 1 - dist / VISION_RANGE;
    const angleFactor = 1 - Math.abs(angleDiff) / VISION_HALF_ANGLE;
    let strength = 0.55 + 0.45 * distFactor * angleFactor;
    if (catIsSneaking) strength *= 0.6;
    return strength;
  }

  _animate(dt) {
    this.animTime += dt * (this.isWalking ? 5 : 1.2);
    if (this.isWalking) {
      const swing = Math.sin(this.animTime) * 0.5;
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      this.armL.rotation.x = -swing;
      this.armR.rotation.x = swing;
    } else {
      this.legL.rotation.x *= 0.85;
      this.legR.rotation.x *= 0.85;
      this.armL.rotation.x *= 0.85;
      this.armR.rotation.x *= 0.85;
      this.headMesh.rotation.y = Math.sin(this.animTime * 0.4) * 0.3;
    }
  }
}
