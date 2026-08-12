// Axis-aligned box colliders on the XZ plane, resolved against a circle (the cat).
export class BoxCollider {
  constructor(minX, maxX, minZ, maxZ) {
    this.minX = minX;
    this.maxX = maxX;
    this.minZ = minZ;
    this.maxZ = maxZ;
  }

  static fromCenter(cx, cz, sizeX, sizeZ) {
    return new BoxCollider(cx - sizeX / 2, cx + sizeX / 2, cz - sizeZ / 2, cz + sizeZ / 2);
  }

  // A box collider tagged with a top height, used as a jumpable platform.
  static fromCenterWithTop(cx, cz, sizeX, sizeZ, topY) {
    const b = BoxCollider.fromCenter(cx, cz, sizeX, sizeZ);
    b.topY = topY;
    return b;
  }

  contains(x, z) {
    return x >= this.minX && x <= this.maxX && z >= this.minZ && z <= this.maxZ;
  }
}

// Pushes a circle (x, z, radius) out of any overlapping box colliders. Mutates and returns {x, z}.
export function resolveCircleVsBoxes(x, z, radius, boxes) {
  for (const box of boxes) {
    const closestX = Math.max(box.minX, Math.min(x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        // Circle center is exactly on the box edge/corner; push out along the shallowest axis.
        const overlapLeft = x - box.minX;
        const overlapRight = box.maxX - x;
        const overlapTop = z - box.minZ;
        const overlapBottom = box.maxZ - z;
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
        if (minOverlap === overlapLeft) x = box.minX - radius;
        else if (minOverlap === overlapRight) x = box.maxX + radius;
        else if (minOverlap === overlapTop) z = box.minZ - radius;
        else z = box.maxZ + radius;
      }
    }
  }
  return { x, z };
}

// 2D segment-vs-box intersection on the XZ plane. Returns the entry point as a
// parametric t in [0, 1] along the segment, or null if the segment misses the box.
export function raySegmentBoxEntryT(x1, z1, x2, z2, box) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  let tMin = 0;
  let tMax = 1;

  const clip = (p, q) => {
    if (Math.abs(p) < 1e-9) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > tMax) return false;
      if (t > tMin) tMin = t;
    } else {
      if (t < tMin) return false;
      if (t < tMax) tMax = t;
    }
    return true;
  };

  if (!clip(-dx, x1 - box.minX)) return null;
  if (!clip(dx, box.maxX - x1)) return null;
  if (!clip(-dz, z1 - box.minZ)) return null;
  if (!clip(dz, box.maxZ - z1)) return null;

  return tMin < tMax ? tMin : null;
}

// Line-of-sight check for stealth detection — did anything block this segment?
export function segmentIntersectsBox(x1, z1, x2, z2, box) {
  return raySegmentBoxEntryT(x1, z1, x2, z2, box) !== null;
}

// Pulls a desired camera XZ position back along the segment from `from` toward `desired`
// so it never clips through a wall/obstacle — stops just short of the nearest hit.
export function clampCameraXZ(fromX, fromZ, desiredX, desiredZ, colliders, buffer = 0.3, minDist = 1.0) {
  const dx = desiredX - fromX;
  const dz = desiredZ - fromZ;
  const fullDist = Math.hypot(dx, dz);
  if (fullDist < 1e-4) return { x: desiredX, z: desiredZ };

  let minT = 1;
  for (const box of colliders) {
    const t = raySegmentBoxEntryT(fromX, fromZ, desiredX, desiredZ, box);
    if (t !== null && t < minT) minT = t;
  }

  const bufferT = buffer / fullDist;
  const minDistT = Math.min(1, minDist / fullDist);
  const t = Math.min(1, Math.max(minDistT, minT - bufferT));
  return { x: fromX + dx * t, z: fromZ + dz * t };
}
