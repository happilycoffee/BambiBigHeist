import * as THREE from 'three';
import { BoxCollider } from './collision.js';

const PALETTE = {
  floorLiving: 0x8a6a4b,
  floorKitchen: 0xb9b1a0,
  floorBedroom: 0x6f5a44,
  wall: 0xd8cdb8,
  wallTrim: 0x3a2f22,
  ceiling: 0x2a2420,
  counter: 0xcfcabd,
  cabinet: 0x5c4632,
  fridge: 0xe4e6e8,
  stove: 0x3a3a3a,
  table: 0x8a6338,
  chair: 0x6b4a2b,
  sofa: 0x7a3b3b,
  sofaCushion: 0x9a5252,
  tv: 0x141414,
  bed: 0x9fb4d8,
  bedFrame: 0x5a3d24,
  pillow: 0xf2eee2,
  dresser: 0x6b4a2b,
  rug: 0x7a2e2e,
  door: 0x4a3320,
  bookshelf: 0x4a3320,
  bookshelfBooks: 0x9a5252,
  armchair: 0x5c7a5f,
  armchairCushion: 0x7fa082,
  plantPot: 0x8a5a3a,
  plantLeaf: 0x4f7a4a,
  box: 0xc9a468,
  boxFlap: 0xa8814f,
  tunnelA: 0x3d7a8c,
  tunnelB: 0xe8dfc8,
  wardrobe: 0x4a3320,
  basket: 0xceb896,
  loveseat: 0x5a6a7a,
  loveseatCushion: 0x7a8a99,
  sideTable: 0xa8814f,
  floorOffice: 0x6b5a44,
  desk: 0x6b4a2b,
  officeChair: 0x3a3a3a,
  cabinetOffice: 0x4a5a5c,
  ottoman: 0x7a5c3d,
  trashCan: 0x555555,
  rugOffice: 0x3d5a4a,
  floorPantry: 0x7a6a4f,
  shelf: 0x5c4632,
  shelfBackdrop: 0x4a3728,
  crate: 0xb08a55,
  floorBathroom: 0x8fa8ad,
  tub: 0xe8ecec,
  curtainRod: 0x3a2f22,
  curtainPanel: 0x5a8aa0,
  sink: 0xdfe3e3,
  stool: 0x7a5c3d,
  floorLaundry: 0x9aa0a8,
  appliance: 0xd8dcdc,
  applianceDoor: 0x8899a5,
  laundryPile: 0xc9b896,
  floorStorage: 0x6b5f4f,
  storageBox: 0xa87d4f,
  storageBoxLid: 0x8a6338,
};

function box(scene, w, h, d, color, x, y, z, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rotY) mesh.rotation.y = opts.rotY;
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function cylinder(scene, radiusTop, radiusBottom, h, color, x, y, z, segments = 8) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, h, segments);
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function buildApartment(scene) {
  const moveColliders = [];
  const sightColliders = [];

  const WALL_H = 3.2;
  const WALL_T = 0.3;

  // ---- Floors ----
  const livingKitchenFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 7),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorLiving })
  );
  livingKitchenFloor.rotation.x = -Math.PI / 2;
  livingKitchenFloor.position.set(0, 0, -3.5);
  livingKitchenFloor.receiveShadow = true;
  scene.add(livingKitchenFloor);

  const kitchenAccent = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorKitchen })
  );
  kitchenAccent.rotation.x = -Math.PI / 2;
  kitchenAccent.position.set(5.4, 0.01, -3.5);
  kitchenAccent.receiveShadow = true;
  scene.add(kitchenAccent);

  const bedroomFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 7),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorBedroom })
  );
  bedroomFloor.rotation.x = -Math.PI / 2;
  bedroomFloor.position.set(0, 0, 3.5);
  bedroomFloor.receiveShadow = true;
  scene.add(bedroomFloor);

  // ---- Ceiling ----
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 14),
    new THREE.MeshLambertMaterial({ color: PALETTE.ceiling })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, WALL_H, 0);
  scene.add(ceiling);

  // ---- Outer walls (rect -9..9 x, -7..7 z) ----
  function addWall(cx, cz, sizeX, sizeZ) {
    box(scene, sizeX, WALL_H, sizeZ, PALETTE.wall, cx, WALL_H / 2, cz, { castShadow: false });
    moveColliders.push(BoxCollider.fromCenter(cx, cz, sizeX, sizeZ));
    sightColliders.push(BoxCollider.fromCenter(cx, cz, sizeX, sizeZ));
  }

  addWall(0, -7 + WALL_T / 2, 18, WALL_T); // back (north)

  // South (front) wall — split with a doorway gap (x: -8..-6) leading into the bathroom
  addWall(-8.5, 7 - WALL_T / 2, 1, WALL_T);
  addWall(1.5, 7 - WALL_T / 2, 15, WALL_T);
  box(scene, 2, 0.15, WALL_T, PALETTE.wallTrim, -7, WALL_H - 0.1, 7 - WALL_T / 2, { castShadow: false });

  addWall(-9 + WALL_T / 2, 0, WALL_T, 14); // west

  // East wall — split with a doorway gap (z: -4..-2) leading into the den, and another
  // gap (z: 0.3..3.3) leading into the storage closet
  addWall(9 - WALL_T / 2, -5.5, WALL_T, 3);
  addWall(9 - WALL_T / 2, -0.85, WALL_T, 2.3);
  addWall(9 - WALL_T / 2, 5.15, WALL_T, 3.7);
  box(scene, WALL_T, 0.15, 2, PALETTE.wallTrim, 9 - WALL_T / 2, WALL_H - 0.1, -3, { castShadow: false });
  box(scene, WALL_T, 0.15, 3, PALETTE.wallTrim, 9 - WALL_T / 2, WALL_H - 0.1, 1.8, { castShadow: false });

  // ---- Interior wall separating bedroom from living/kitchen (z=0), doorway gap x:-1..1 ----
  addWall(-5, 0, 8, WALL_T);
  addWall(5, 0, 8, WALL_T);
  // door frame trim
  box(scene, 2, 0.15, 0.35, PALETTE.wallTrim, 0, WALL_H - 0.1, 0, { castShadow: false });

  // ================= LIVING ROOM (x: -9..2, z: -7..0) =================
  // Sofa against west wall
  box(scene, 1.0, 0.9, 3.4, PALETTE.sofa, -8.2, 0.45, -3.5);
  box(scene, 1.1, 0.5, 3.6, PALETTE.sofaCushion, -8.15, 0.75, -3.5);
  moveColliders.push(BoxCollider.fromCenter(-8.2, -3.5, 1.4, 3.8));
  sightColliders.push(BoxCollider.fromCenter(-8.2, -3.5, 1.4, 3.8));

  // TV stand + TV against north wall
  box(scene, 2.4, 0.6, 0.6, PALETTE.cabinet, -5.5, 0.3, -6.5);
  box(scene, 2.0, 1.1, 0.15, PALETTE.tv, -5.5, 1.15, -6.7);
  moveColliders.push(BoxCollider.fromCenter(-5.5, -6.5, 2.6, 0.8));

  // Coffee table
  cylinder(scene, 0.7, 0.7, 0.4, PALETTE.table, -6.3, 0.2, -3.5, 10);
  moveColliders.push(BoxCollider.fromCenter(-6.3, -3.5, 1.4, 1.4));

  // Rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 2.5),
    new THREE.MeshLambertMaterial({ color: PALETTE.rug })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-6.3, 0.02, -3.5);
  scene.add(rug);

  // Houseplant near the doorway corner
  cylinder(scene, 0.28, 0.32, 0.4, PALETTE.plantPot, -7.8, 0.2, -0.6, 8);
  cylinder(scene, 0.4, 0.05, 0.7, PALETTE.plantLeaf, -7.8, 0.75, -0.6, 6);
  moveColliders.push(BoxCollider.fromCenter(-7.8, -0.6, 0.6, 0.6));

  // Bookshelf against the north wall
  box(scene, 1.6, 2.0, 0.5, PALETTE.bookshelf, -2.7, 1.0, -6.6);
  for (let i = 0; i < 3; i++) {
    box(scene, 1.4, 0.08, 0.4, PALETTE.bookshelfBooks, -2.7, 0.5 + i * 0.6, -6.55, { castShadow: false });
  }
  const bookshelfCollider = BoxCollider.fromCenter(-2.7, -6.6, 1.6, 0.5);
  moveColliders.push(bookshelfCollider);
  sightColliders.push(bookshelfCollider);

  // Armchair
  box(scene, 0.9, 0.6, 0.9, PALETTE.armchair, -3.6, 0.3, -2.3);
  box(scene, 1.0, 0.5, 0.2, PALETTE.armchairCushion, -3.6, 0.55, -2.7);
  const armchairCollider = BoxCollider.fromCenter(-3.6, -2.3, 1.0, 1.0);
  moveColliders.push(armchairCollider);
  sightColliders.push(armchairCollider);

  // Loveseat — a second couch, opposite the armchair
  box(scene, 1.6, 0.7, 0.8, PALETTE.loveseat, -6.0, 0.35, -1.8);
  box(scene, 1.7, 0.4, 0.2, PALETTE.loveseatCushion, -6.0, 0.6, -2.15);
  const loveseatCollider = BoxCollider.fromCenter(-6.0, -1.8, 1.7, 0.9);
  moveColliders.push(loveseatCollider);
  sightColliders.push(loveseatCollider);

  // Side table next to the loveseat — jumpable, holds a snack
  box(scene, 0.4, 0.4, 0.4, PALETTE.sideTable, -4.8, 0.2, -1.6);
  const sideTableCollider = BoxCollider.fromCenterWithTop(-4.8, -1.6, 0.4, 0.4, 0.4);
  moveColliders.push(sideTableCollider);
  sightColliders.push(sideTableCollider);

  // Cardboard box — a hiding spot Bambi can duck into, walkable (no move collider)
  box(scene, 0.7, 0.55, 0.7, PALETTE.box, -3.0, 0.275, -5.0, { castShadow: false });
  box(scene, 0.75, 0.06, 0.3, PALETTE.boxFlap, -3.0, 0.58, -5.32, { castShadow: false });

  // Cat tunnel — open-ended, walkable, a hiding spot along its length
  const tunnelGroup = new THREE.Group();
  tunnelGroup.position.set(-1.5, 0.4, -3.0);
  tunnelGroup.rotation.z = Math.PI / 2;
  const tunnelSegA = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12, 1, true),
    new THREE.MeshLambertMaterial({ color: PALETTE.tunnelA, side: THREE.DoubleSide, flatShading: true })
  );
  tunnelSegA.position.y = -0.5;
  tunnelGroup.add(tunnelSegA);
  const tunnelSegB = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12, 1, true),
    new THREE.MeshLambertMaterial({ color: PALETTE.tunnelB, side: THREE.DoubleSide, flatShading: true })
  );
  tunnelSegB.position.y = 0.5;
  tunnelGroup.add(tunnelSegB);
  scene.add(tunnelGroup);

  // ================= KITCHEN (x: 2..9, z: -7..0) =================
  // Counter run along the north (back) wall — jumpable, its footprint also covers the stove
  box(scene, 6.4, 0.95, 0.7, PALETTE.counter, 5.4, 0.475, -6.6);
  const counterCollider = BoxCollider.fromCenterWithTop(5.4, -6.6, 6.4, 0.9, 0.95);
  moveColliders.push(counterCollider);
  sightColliders.push(counterCollider);

  // Cabinets under counter accent
  box(scene, 6.4, 0.4, 0.6, PALETTE.cabinet, 5.4, 0.2, -6.55);

  // Fridge (east end of counter run) — jumpable
  box(scene, 1.0, 1.9, 0.9, PALETTE.fridge, 8.3, 0.95, -6.4);
  const fridgeCollider = BoxCollider.fromCenterWithTop(8.3, -6.4, 1.1, 1.1, 1.9);
  moveColliders.push(fridgeCollider);
  sightColliders.push(fridgeCollider);

  // Stove (footprint sits within the counter run's collider, no separate collider needed)
  box(scene, 0.9, 0.95, 0.7, PALETTE.stove, 3.6, 0.475, -6.6);

  // Kitchen island / dining table with chairs — jumpable
  box(scene, 1.8, 0.85, 1.0, PALETTE.table, 5.4, 0.425, -3.0);
  const tableCollider = BoxCollider.fromCenterWithTop(5.4, -3.0, 2.0, 1.4, 0.85);
  moveColliders.push(tableCollider);
  sightColliders.push(tableCollider);

  const chairPositions = [
    [4.3, -3.0], [6.5, -3.0], [5.4, -1.9], [5.4, -4.1],
  ];
  for (const [cx, cz] of chairPositions) {
    box(scene, 0.45, 0.85, 0.45, PALETTE.chair, cx, 0.425, cz);
  }

  // ================= DEN (x: 9..15, z: -7..0) — new room off the kitchen =================
  const denFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 7),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorOffice })
  );
  denFloor.rotation.x = -Math.PI / 2;
  denFloor.position.set(12, 0, -3.5);
  denFloor.receiveShadow = true;
  scene.add(denFloor);

  const denCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 7),
    new THREE.MeshLambertMaterial({ color: PALETTE.ceiling })
  );
  denCeiling.rotation.x = Math.PI / 2;
  denCeiling.position.set(12, WALL_H, -3.5);
  scene.add(denCeiling);

  // North wall — split with a doorway gap (x: 9..10.8) leading into the pantry
  addWall(12.9, -7 + WALL_T / 2, 4.2, WALL_T);
  box(scene, 1.8, 0.15, WALL_T, PALETTE.wallTrim, 9.9, WALL_H - 0.1, -7 + WALL_T / 2, { castShadow: false });

  addWall(12, 0, 6, WALL_T); // south, continues the z=0 divider line

  // East wall — split with a doorway gap (z: -6..-4) leading into the laundry room
  addWall(15 - WALL_T / 2, -6.5, WALL_T, 1);
  addWall(15 - WALL_T / 2, -2, WALL_T, 4);
  box(scene, WALL_T, 0.15, 2, PALETTE.wallTrim, 15 - WALL_T / 2, WALL_H - 0.1, -5, { castShadow: false });

  // Rug
  const denRug = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 4),
    new THREE.MeshLambertMaterial({ color: PALETTE.rugOffice })
  );
  denRug.rotation.x = -Math.PI / 2;
  denRug.position.set(12, 0.02, -3.5);
  scene.add(denRug);

  // Desk against the north wall — jumpable
  box(scene, 1.8, 0.75, 0.7, PALETTE.desk, 12, 0.375, -6.3);
  const deskCollider = BoxCollider.fromCenterWithTop(12, -6.3, 1.8, 0.7, 0.75);
  moveColliders.push(deskCollider);
  sightColliders.push(deskCollider);

  // Office chair
  box(scene, 0.5, 0.85, 0.5, PALETTE.officeChair, 10.7, 0.425, -5.6);
  const officeChairCollider = BoxCollider.fromCenter(10.7, -5.6, 0.5, 0.5);
  moveColliders.push(officeChairCollider);

  // Filing cabinet against the east wall — jumpable
  box(scene, 0.6, 1.2, 0.5, PALETTE.cabinetOffice, 14.3, 0.6, -1.2);
  const cabinetCollider = BoxCollider.fromCenterWithTop(14.3, -1.2, 0.6, 0.5, 1.2);
  moveColliders.push(cabinetCollider);
  sightColliders.push(cabinetCollider);

  // Ottoman — a low, easy jump
  cylinder(scene, 0.35, 0.35, 0.4, PALETTE.ottoman, 12, 0.2, -3.2, 10);
  const ottomanCollider = BoxCollider.fromCenterWithTop(12, -3.2, 0.7, 0.7, 0.4);
  moveColliders.push(ottomanCollider);
  sightColliders.push(ottomanCollider);

  // Trash can (purely decorative)
  cylinder(scene, 0.2, 0.25, 0.4, PALETTE.trashCan, 10.8, 0.2, -6.3, 8);

  // ================= BEDROOM (x: -9..9, z: 0..7) =================
  // Bed against east wall — jumpable
  box(scene, 2.6, 0.55, 3.6, PALETTE.bedFrame, 7.2, 0.275, 4.0);
  box(scene, 2.4, 0.35, 3.4, PALETTE.bed, 7.2, 0.65, 4.0);
  box(scene, 2.2, 0.25, 0.8, PALETTE.pillow, 7.2, 0.9, 2.5);
  const bedCollider = BoxCollider.fromCenterWithTop(7.2, 4.0, 2.8, 3.8, 0.8);
  moveColliders.push(bedCollider);
  sightColliders.push(bedCollider);

  // Nightstand
  box(scene, 0.6, 0.55, 0.6, PALETTE.dresser, 5.6, 0.275, 2.3);
  moveColliders.push(BoxCollider.fromCenter(5.6, 2.3, 0.7, 0.7));

  // Dresser against south wall
  box(scene, 2.2, 1.0, 0.6, PALETTE.dresser, -3.5, 0.5, 6.6);
  moveColliders.push(BoxCollider.fromCenter(-3.5, 6.6, 2.3, 0.8));
  sightColliders.push(BoxCollider.fromCenter(-3.5, 6.6, 2.3, 0.8));

  // Rug in bedroom
  const rug2 = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 2),
    new THREE.MeshLambertMaterial({ color: 0x4a5a7a })
  );
  rug2.rotation.x = -Math.PI / 2;
  rug2.position.set(4.0, 0.02, 4.5);
  scene.add(rug2);

  // Wardrobe against the west wall
  box(scene, 0.9, 2.1, 1.6, PALETTE.wardrobe, -8.15, 1.05, 3.0);
  const wardrobeCollider = BoxCollider.fromCenter(-8.15, 3.0, 0.9, 1.6);
  moveColliders.push(wardrobeCollider);
  sightColliders.push(wardrobeCollider);

  // Laundry basket — a hiding spot, walkable (no move collider)
  cylinder(scene, 0.35, 0.3, 0.5, PALETTE.basket, -1.5, 0.25, 6.0, 10);

  // Curtain + window against the south wall, between the wardrobe and dresser — a hiding spot
  box(scene, 0.9, 2.2, 0.1, PALETTE.wallTrim, -6.5, 1.6, 6.75, { castShadow: false });
  box(scene, 0.28, 1.9, 0.15, PALETTE.loveseat, -6.85, 1.5, 6.7, { castShadow: false });
  box(scene, 0.28, 1.9, 0.15, PALETTE.loveseat, -6.15, 1.5, 6.7, { castShadow: false });

  // ================= PANTRY (x: 9..12, z: -9.85..-6.85) — unlocked level 3 =================
  const pantryFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorPantry })
  );
  pantryFloor.rotation.x = -Math.PI / 2;
  pantryFloor.position.set(10.5, 0, -8.35);
  scene.add(pantryFloor);
  const pantryCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshLambertMaterial({ color: PALETTE.ceiling })
  );
  pantryCeiling.rotation.x = Math.PI / 2;
  pantryCeiling.position.set(10.5, WALL_H, -8.35);
  scene.add(pantryCeiling);
  addWall(10.5, -10.0, 3, WALL_T); // north
  addWall(9.15, -8.35, WALL_T, 3); // west
  addWall(11.85, -8.35, WALL_T, 3); // east

  // Shelving unit — jumpable, with a tall non-collidable backdrop for bulk
  box(scene, 2.2, 1.0, 0.4, PALETTE.shelf, 10.5, 0.5, -9.5);
  box(scene, 2.2, 1.8, 0.3, PALETTE.shelfBackdrop, 10.5, 0.9, -9.65, { castShadow: false });
  const pantryShelfCollider = BoxCollider.fromCenterWithTop(10.5, -9.5, 2.2, 0.4, 1.0);
  moveColliders.push(pantryShelfCollider);
  sightColliders.push(pantryShelfCollider);

  // Crates — a hiding spot, walkable (no move collider)
  box(scene, 0.6, 0.6, 0.6, PALETTE.crate, 9.6, 0.3, -7.3, { castShadow: false });

  // ================= BATHROOM (x: -8.7..-5.3, z: 6.85..10.25) — unlocked level 5 =================
  const bathFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorBathroom })
  );
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.position.set(-7, 0, 8.55);
  scene.add(bathFloor);
  const bathCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshLambertMaterial({ color: PALETTE.ceiling })
  );
  bathCeiling.rotation.x = Math.PI / 2;
  bathCeiling.position.set(-7, WALL_H, 8.55);
  scene.add(bathCeiling);
  addWall(-7, 10.4, 3.4, WALL_T); // south
  addWall(-8.85, 8.55, WALL_T, 3.4); // west
  addWall(-5.15, 8.55, WALL_T, 3.4); // east

  // Bathtub — jumpable — with a shower curtain hiding spot around it
  box(scene, 0.7, 0.6, 1.8, PALETTE.tub, -5.9, 0.3, 8.55);
  const tubCollider = BoxCollider.fromCenterWithTop(-5.9, 8.55, 0.7, 1.8, 0.6);
  moveColliders.push(tubCollider);
  sightColliders.push(tubCollider);
  box(scene, 0.06, 2.0, 2.0, PALETTE.curtainRod, -5.55, 1.6, 8.55, { castShadow: false });
  box(scene, 0.05, 1.8, 0.5, PALETTE.curtainPanel, -5.55, 1.5, 7.7, { castShadow: false });
  box(scene, 0.05, 1.8, 0.5, PALETTE.curtainPanel, -5.55, 1.5, 9.4, { castShadow: false });

  // Sink against the west wall
  box(scene, 0.5, 0.85, 0.4, PALETTE.sink, -8.3, 0.425, 7.3);
  const sinkCollider = BoxCollider.fromCenterWithTop(-8.3, 7.3, 0.5, 0.4, 0.85);
  moveColliders.push(sinkCollider);
  sightColliders.push(sinkCollider);

  // Small stool — an easy jump
  box(scene, 0.4, 0.35, 0.4, PALETTE.stool, -7, 0.175, 9.5);
  const stoolCollider = BoxCollider.fromCenterWithTop(-7, 9.5, 0.4, 0.4, 0.35);
  moveColliders.push(stoolCollider);
  sightColliders.push(stoolCollider);

  // ================= LAUNDRY ROOM (x: 15..18, z: -6.5..-3.5) — unlocked level 7 =================
  const laundryFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorLaundry })
  );
  laundryFloor.rotation.x = -Math.PI / 2;
  laundryFloor.position.set(16.5, 0, -5);
  scene.add(laundryFloor);
  const laundryCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshLambertMaterial({ color: PALETTE.ceiling })
  );
  laundryCeiling.rotation.x = Math.PI / 2;
  laundryCeiling.position.set(16.5, WALL_H, -5);
  scene.add(laundryCeiling);
  addWall(17.85, -5, WALL_T, 3); // east
  addWall(16.5, -6.65, 3, WALL_T); // north
  addWall(16.5, -3.35, 3, WALL_T); // south

  // Washer + dryer — both jumpable
  box(scene, 0.7, 0.85, 0.7, PALETTE.appliance, 15.8, 0.425, -6.2);
  box(scene, 0.3, 0.3, 0.05, PALETTE.applianceDoor, 15.8, 0.425, -5.83, { castShadow: false });
  const washerCollider = BoxCollider.fromCenterWithTop(15.8, -6.2, 0.7, 0.7, 0.85);
  moveColliders.push(washerCollider);
  sightColliders.push(washerCollider);

  box(scene, 0.7, 0.85, 0.7, PALETTE.appliance, 16.6, 0.425, -6.2);
  box(scene, 0.3, 0.3, 0.05, PALETTE.applianceDoor, 16.6, 0.425, -5.83, { castShadow: false });
  const dryerCollider = BoxCollider.fromCenterWithTop(16.6, -6.2, 0.7, 0.7, 0.85);
  moveColliders.push(dryerCollider);
  sightColliders.push(dryerCollider);

  // Laundry pile — a hiding spot, walkable (no move collider)
  box(scene, 0.9, 0.4, 0.7, PALETTE.laundryPile, 17.3, 0.2, -3.9, { castShadow: false });

  // ================= STORAGE CLOSET (x: 9..12, z: 0.3..3.3) — unlocked level 9 =================
  const storageFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshLambertMaterial({ color: PALETTE.floorStorage })
  );
  storageFloor.rotation.x = -Math.PI / 2;
  storageFloor.position.set(10.5, 0, 1.8);
  scene.add(storageFloor);
  const storageCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshLambertMaterial({ color: PALETTE.ceiling })
  );
  storageCeiling.rotation.x = Math.PI / 2;
  storageCeiling.position.set(10.5, WALL_H, 1.8);
  scene.add(storageCeiling);
  addWall(11.85, 1.8, WALL_T, 3); // east
  addWall(10.5, 0.15, 3, WALL_T); // north
  addWall(10.5, 3.45, 3, WALL_T); // south

  // Stacked boxes — jumpable
  box(scene, 0.7, 1.0, 0.7, PALETTE.storageBox, 11.6, 0.5, 1.2);
  box(scene, 0.75, 0.15, 0.75, PALETTE.storageBoxLid, 11.6, 1.03, 1.2, { castShadow: false });
  const storageBoxCollider = BoxCollider.fromCenterWithTop(11.6, 1.2, 0.7, 0.7, 1.1);
  moveColliders.push(storageBoxCollider);
  sightColliders.push(storageBoxCollider);

  // Spare furniture clutter — a hiding spot, walkable (no move collider)
  box(scene, 0.6, 0.5, 0.6, PALETTE.crate, 9.6, 0.25, 2.8, { castShadow: false });

  // Jumpable platforms are just the tagged colliders above (furniture with a topY).
  const platforms = moveColliders.filter((c) => c.topY !== undefined);

  // Hiding spots: while Bambi is inside one of these radii (and below maxY, if set —
  // "under" spots stop counting once Bambi has jumped up on top of the furniture instead
  // of crouching beneath it), detection is fully suppressed regardless of line of sight.
  const hideSpots = [
    { x: -3.0, z: -5.0, radius: 0.6 }, // cardboard box
    { x: -1.5, z: -3.0, radius: 1.1 }, // cat tunnel
    { x: -1.5, z: 6.0, radius: 0.6 }, // laundry basket
    { x: -8.15, z: 4.3, radius: 0.5 }, // squeezed behind the wardrobe
    { x: -6.5, z: 6.75, radius: 0.55 }, // behind the curtain
    { x: 12, z: -6.3, radius: 0.55, maxY: 0.65 }, // under the den desk
    { x: 5.4, z: -3.0, radius: 0.75, maxY: 0.75 }, // under the kitchen table
    { x: 9.6, z: -7.3, radius: 0.55 }, // pantry crates
    { x: 9.6, z: 2.8, radius: 0.5 }, // storage clutter
  ];

  return {
    moveColliders,
    sightColliders,
    platforms,
    hideSpots,
    catStart: new THREE.Vector3(-6, 0, 5.5),
    // Every patrol route below is a chain of hand-verified waypoints: each consecutive
    // pair has a clear straight-line path (doorway gaps are always crossed through an
    // explicit transit point on each side), so the human's simple "walk straight at the
    // next waypoint" movement never tries to cut through a solid wall.
    humanPatrol: [
      new THREE.Vector3(-7.2, 0, -1.0), // sofa
      new THREE.Vector3(-5.5, 0, -1.0), // living room mid
      new THREE.Vector3(2.5, 0, -1.0), // kitchen entrance
      new THREE.Vector3(5.4, 0, -4.6), // kitchen table
      new THREE.Vector3(2.5, 0, -1.0), // kitchen entrance
      new THREE.Vector3(0, 0, -1.0), // main doorway, living side
      new THREE.Vector3(0, 0, 1.0), // main doorway, bedroom side (peek through)
      new THREE.Vector3(0, 0, -1.0), // main doorway, living side
      new THREE.Vector3(-5.5, 0, -1.0), // living room mid
    ],
    humanPatrol2: [
      new THREE.Vector3(-6, 0, 5.5), // bedroom west
      new THREE.Vector3(-2, 0, 3.0), // bedroom mid
      new THREE.Vector3(0, 0, 1.0), // main doorway, bedroom side
      new THREE.Vector3(0, 0, -1.0), // main doorway, living side
      new THREE.Vector3(-2.0, 0, -1.0), // living room, clear of the armchair/side table
      new THREE.Vector3(-1.5, 0, -4.5), // near the cat tunnel
      new THREE.Vector3(-2.0, 0, -1.0), // living room
      new THREE.Vector3(0, 0, -1.0), // main doorway, living side
      new THREE.Vector3(0, 0, 1.0), // main doorway, bedroom side
      new THREE.Vector3(-2, 0, 3.0), // bedroom mid
    ],
    // Extra routes reaching the newer rooms — not wired into the game loop yet, but kept
    // ready (and verified clear of walls) for whenever more humans join the patrol.
    humanPatrol3: [
      new THREE.Vector3(2.5, 0, -1.0), // kitchen entrance
      new THREE.Vector3(5.4, 0, -4.6), // kitchen table
      new THREE.Vector3(7.8, 0, -3.0), // den doorway, kitchen side
      new THREE.Vector3(9.9, 0, -3.0), // den doorway, den side
      new THREE.Vector3(12, 0, -3.5), // den center
      new THREE.Vector3(9.9, 0, -6.0), // pantry doorway, den side
      new THREE.Vector3(9.9, 0, -7.7), // pantry doorway, pantry side
      new THREE.Vector3(10.5, 0, -8.35), // pantry center
      new THREE.Vector3(9.9, 0, -7.7),
      new THREE.Vector3(9.9, 0, -6.0),
      new THREE.Vector3(12, 0, -3.5),
      new THREE.Vector3(9.9, 0, -3.0),
      new THREE.Vector3(7.8, 0, -3.0),
    ],
    humanPatrol4: [
      new THREE.Vector3(12, 0, -3.5), // den center
      new THREE.Vector3(14.0, 0, -5.0), // laundry doorway, den side
      new THREE.Vector3(15.5, 0, -5.0), // laundry doorway, laundry side
      new THREE.Vector3(16.5, 0, -5.0), // laundry center
      new THREE.Vector3(15.5, 0, -5.0),
      new THREE.Vector3(14.0, 0, -5.0),
      new THREE.Vector3(12, 0, -3.5),
      new THREE.Vector3(9.9, 0, -3.0), // den doorway, den side
      new THREE.Vector3(7.8, 0, -3.0), // den doorway, kitchen side
      new THREE.Vector3(2.5, 0, -1.0), // kitchen entrance
    ],
    humanPatrol5: [
      new THREE.Vector3(-6, 0, 5.5), // bedroom west
      new THREE.Vector3(-7, 0, 6.0), // bathroom doorway, bedroom side
      new THREE.Vector3(-7, 0, 7.7), // bathroom doorway, bathroom side
      new THREE.Vector3(-7, 0, 8.55), // bathroom center
      new THREE.Vector3(-7, 0, 7.7),
      new THREE.Vector3(-7, 0, 6.0),
      new THREE.Vector3(-6, 0, 5.5),
      new THREE.Vector3(-2, 0, 3.0), // bedroom mid
    ],
    humanPatrol6: [
      new THREE.Vector3(-2, 0, 3.0), // bedroom mid
      new THREE.Vector3(7.0, 0, 1.0), // bedroom east
      new THREE.Vector3(7.8, 0, 1.8), // storage doorway, bedroom side
      new THREE.Vector3(9.9, 0, 1.8), // storage doorway, storage side
      new THREE.Vector3(10.5, 0, 1.8), // storage center
      new THREE.Vector3(9.9, 0, 1.8),
      new THREE.Vector3(7.8, 0, 1.8),
      new THREE.Vector3(7.0, 0, 1.0),
    ],
    itemSpawns: [
      // Kitchen
      { type: 'steak', pos: new THREE.Vector3(5.4, 0.95, -3.0) }, // on kitchen table — needs a jump
      { type: 'butter', pos: new THREE.Vector3(4.6, 1.05, -6.6) }, // on counter — needs a jump
      { type: 'cheese', pos: new THREE.Vector3(6.2, 1.05, -6.6) }, // on counter — needs a jump
      { type: 'cheese', pos: new THREE.Vector3(8.3, 2.0, -6.4) }, // on fridge top — needs a jump
      { type: 'steak', pos: new THREE.Vector3(3.6, 1.05, -6.6) }, // on counter — needs a jump
      { type: 'butter', pos: new THREE.Vector3(5.9, 0.95, -2.7) }, // on kitchen table — needs a jump
      // Living room
      { type: 'cheese', pos: new THREE.Vector3(-4.8, 0.5, -1.6) }, // on the side table — needs a jump
      // Den
      { type: 'steak', pos: new THREE.Vector3(12, 0.85, -6.3) }, // on the desk — needs a jump
      { type: 'cheese', pos: new THREE.Vector3(14.3, 1.3, -1.2) }, // on the filing cabinet — needs a jump
      { type: 'butter', pos: new THREE.Vector3(12, 0.5, -3.2) }, // on the ottoman — needs a jump
      // Pantry — unlocked level 3
      { type: 'steak', pos: new THREE.Vector3(9.9, 1.1, -9.5), minLevel: 3 }, // on the shelf
      { type: 'cheese', pos: new THREE.Vector3(11.1, 1.1, -9.5), minLevel: 3 }, // on the shelf
      // Bathroom — unlocked level 5
      { type: 'butter', pos: new THREE.Vector3(-8.3, 0.95, 7.3), minLevel: 5 }, // on the sink
      { type: 'cheese', pos: new THREE.Vector3(-7, 0.45, 9.5), minLevel: 5 }, // on the stool
      // Laundry room — unlocked level 7
      { type: 'cheese', pos: new THREE.Vector3(15.8, 0.95, -6.2), minLevel: 7 }, // on the washer
      { type: 'steak', pos: new THREE.Vector3(16.6, 0.95, -6.2), minLevel: 7 }, // on the dryer
      // Storage closet — unlocked level 9
      { type: 'butter', pos: new THREE.Vector3(11.6, 1.2, 1.2), minLevel: 9 }, // on the stacked boxes
    ],
  };
}
