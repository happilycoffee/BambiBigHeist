import * as THREE from 'three';
import { resolveCircleVsBoxes } from './collision.js';

const WALK_SPEED = 4.2;
const SPRINT_SPEED = 5.6;
const SNEAK_SPEED = 1.9;
const CAT_RADIUS = 0.35;
const TURN_LERP = 0.22;
const GRAVITY = -22;
const JUMP_SPEED = 10;
const STEP_TOLERANCE = 0.1;

export class Cat {
  constructor(scene, startPos) {
    this.group = new THREE.Group();
    this.group.position.copy(startPos);
    this.facing = 0; // yaw radians
    this.isSneaking = false;
    this.isSprinting = false;
    this.isMoving = false;
    this.animTime = 0;

    this.physicsY = startPos.y;
    this.velocityY = 0;
    this.grounded = true;
    this._wasJumpPressed = false;

    this._buildModel();
    scene.add(this.group);
  }

  reset(startPos) {
    this.group.position.copy(startPos);
    this.group.rotation.y = 0;
    this.facing = 0;
    this.physicsY = startPos.y;
    this.velocityY = 0;
    this.grounded = true;
    this._wasJumpPressed = false;
  }

  _groundHeightAt(x, z, refY, platforms) {
    let ground = 0;
    for (const p of platforms) {
      if (p.topY <= refY + STEP_TOLERANCE && p.contains(x, z)) {
        ground = Math.max(ground, p.topY);
      }
    }
    return ground;
  }

  _buildModel() {
    // Classic brown tabby: tan/fawn base, dark-brown stripe banding, cream underside.
    const furColor = 0xc79a5f;
    const furDark = 0x8a6034;
    const stripeColor = 0x4a3323;
    const white = 0xf2e9d6;
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const stripeMat = mat(stripeColor);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.85), mat(furColor));
    body.position.set(0, 0.36, 0);
    body.castShadow = true;
    this.group.add(body);

    // Tabby banding across the back
    const stripeZs = [-0.3, -0.1, 0.1, 0.3];
    for (const z of stripeZs) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.07), stripeMat);
      stripe.position.set(0, 0.36, z);
      this.group.add(stripe);
    }

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.24), mat(white));
    chest.position.set(0, 0.28, 0.42);
    this.group.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 0.56, 0.5);
    this.headGroup = head;
    this.group.add(head);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.3), mat(furColor));
    head.add(skull);

    // Tabby "M" forehead mark
    const foreheadMark = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.06), stripeMat);
    foreheadMark.position.set(0, 0.12, 0.15);
    head.add(foreheadMark);
    const browStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.06), stripeMat);
    browStripeL.position.set(-0.1, 0.1, 0.12);
    browStripeL.rotation.z = 0.4;
    head.add(browStripeL);
    const browStripeR = browStripeL.clone();
    browStripeR.position.x = 0.1;
    browStripeR.rotation.z = -0.4;
    head.add(browStripeR);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.16), mat(white));
    snout.position.set(0, -0.06, 0.2);
    head.add(snout);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.04), mat(0x2a1a14));
    nose.position.set(0, -0.02, 0.29);
    head.add(nose);

    const earGeo = new THREE.ConeGeometry(0.11, 0.18, 4);
    const earL = new THREE.Mesh(earGeo, mat(furDark));
    earL.position.set(-0.13, 0.22, -0.02);
    earL.rotation.y = Math.PI / 4;
    head.add(earL);
    const earR = earL.clone();
    earR.position.x = 0.13;
    head.add(earR);

    const eyeGeo = new THREE.BoxGeometry(0.05, 0.05, 0.02);
    const eyeMat = mat(0x1a1a1a);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.1, 0.02, 0.28);
    head.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    head.add(eyeR);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.1, 0.38, 0.1);
    this.legs = [];
    const legPositions = [
      [-0.12, 0.19, 0.28], [0.12, 0.19, 0.28],
      [-0.12, 0.19, -0.28], [0.12, 0.19, -0.28],
    ];
    for (const [x, y, z] of legPositions) {
      const leg = new THREE.Mesh(legGeo, mat(furColor));
      leg.position.set(x, y, z);
      leg.castShadow = true;
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.06, 0.115), stripeMat);
      ring.position.set(0, 0.09, 0);
      leg.add(ring);
      this.group.add(leg);
      this.legs.push(leg);
    }

    // Tail (segmented for a slight curve + wag animation)
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.48, -0.42);
    this.tailGroup = tailGroup;
    this.group.add(tailGroup);

    const tailSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.35), mat(furColor));
    tailSeg1.position.set(0, 0, -0.15);
    tailGroup.add(tailSeg1);
    for (const z of [-0.05, -0.22]) {
      const tailRing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), stripeMat);
      tailRing.position.set(0, 0, z);
      tailGroup.add(tailRing);
    }

    const tailSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.3), mat(furDark));
    tailSeg2.position.set(0, 0.06, -0.4);
    tailGroup.add(tailSeg2);
    this.tailTip = tailSeg2;

    const tailTipDark = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.08), mat(0x2f2016));
    tailTipDark.position.set(0, 0.06, -0.54);
    tailGroup.add(tailTipDark);
  }

  get position() {
    return this.group.position;
  }

  update(dt, input, cameraYaw, colliders, platforms) {
    const forward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);

    // moveForward/moveRight are analog axes in [-1, 1] — main.js fills them in from
    // either keyboard (always -1/0/1) or a touch joystick (any value in between, for
    // partial-speed movement), so this code doesn't need to know which was used.
    const fAxis = Math.max(-1, Math.min(1, input.moveForward || 0));
    const rAxis = Math.max(-1, Math.min(1, input.moveRight || 0));

    let moveX = forward.x * fAxis + right.x * rAxis;
    let moveZ = forward.z * fAxis + right.z * rAxis;

    const len = Math.hypot(moveX, moveZ);
    this.isMoving = len > 0.001;
    this.isSneaking = !!input.sneak;
    this.isSprinting = !this.isSneaking && !!input.sprint;

    // Furniture only blocks horizontal movement while below its top; once the cat has
    // jumped up onto it, it becomes walkable floor instead of a wall.
    const activeColliders = colliders.filter(
      (c) => c.topY === undefined || this.physicsY < c.topY - STEP_TOLERANCE
    );

    let nx = this.group.position.x;
    let nz = this.group.position.z;

    if (this.isMoving) {
      const moveScale = Math.min(len, 1); // a lightly-pushed joystick moves slower, not instantly full speed
      moveX /= len;
      moveZ /= len;
      const speed = (this.isSneaking ? SNEAK_SPEED : (this.isSprinting ? SPRINT_SPEED : WALK_SPEED)) * moveScale;
      nx += moveX * speed * dt;
      nz += moveZ * speed * dt;

      const resolved = resolveCircleVsBoxes(nx, nz, CAT_RADIUS, activeColliders);
      nx = resolved.x;
      nz = resolved.z;
      this.group.position.x = nx;
      this.group.position.z = nz;

      // Backing up is a true reverse — the cat keeps its current facing and just slides
      // backward, instead of spinning around to face the direction it's walking.
      if (fAxis >= -0.001) {
        const targetFacing = Math.atan2(moveX, moveZ);
        let diff = targetFacing - this.facing;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.facing += diff * TURN_LERP;
        this.group.rotation.y = this.facing;
      }
    }

    // Vertical physics: gravity, jumping, and landing on platforms.
    const jumpPressed = !!input.jump;
    if (jumpPressed && !this._wasJumpPressed && this.grounded) {
      this.velocityY = JUMP_SPEED;
      this.grounded = false;
    }
    this._wasJumpPressed = jumpPressed;

    this.velocityY += GRAVITY * dt;
    let tentativeY = this.physicsY + this.velocityY * dt;
    const groundY = this._groundHeightAt(nx, nz, this.physicsY, platforms);
    if (tentativeY <= groundY) {
      tentativeY = groundY;
      this.velocityY = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
    this.physicsY = tentativeY;

    // Procedural animation
    this.animTime += dt * (this.isMoving ? (this.isSneaking ? 6 : (this.isSprinting ? 14 : 10)) : 2);
    let bobOffset = 0;
    if (this.grounded && this.isMoving) {
      bobOffset = Math.abs(Math.sin(this.animTime) * 0.035);
      this.legs[0].rotation.x = Math.sin(this.animTime) * 0.6;
      this.legs[1].rotation.x = -Math.sin(this.animTime) * 0.6;
      this.legs[2].rotation.x = -Math.sin(this.animTime) * 0.6;
      this.legs[3].rotation.x = Math.sin(this.animTime) * 0.6;
      this.tailGroup.rotation.y = Math.sin(this.animTime * 0.7) * 0.25;
    } else if (!this.grounded) {
      const stretch = this.velocityY > 0 ? -0.4 : 0.4;
      for (const leg of this.legs) leg.rotation.x = stretch;
      this.tailGroup.rotation.y = 0;
    } else {
      for (const leg of this.legs) leg.rotation.x *= 0.8;
      this.tailGroup.rotation.y = Math.sin(this.animTime * 0.5) * 0.15;
    }
    this.group.position.y = this.physicsY + bobOffset;
    this.headGroup.rotation.y = Math.sin(this.animTime * 0.3) * 0.05;
  }
}
