/* ==========================================================================
   entity.js – shared physics body (AABB vs. voxel collision) with smooth
               step-up and ray intersection, used by player and mobs
   ========================================================================== */
'use strict';

const COLLISION_SKIN = 0.001;
const COLLISION_EPS = 1e-6;

class Entity {
  constructor(world, width, height) {
    this.world = world;
    this.width = width;
    this.height = height;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.onGround = false;
    this.hitWall = false;
    this.inWater = false;
  }

  collides() {
    const p = this.position;
    const hw = this.width / 2;
    const minX = Math.floor(p.x - hw), maxX = Math.floor(p.x + hw - COLLISION_EPS);
    const minY = Math.floor(p.y),      maxY = Math.floor(p.y + this.height - COLLISION_EPS);
    const minZ = Math.floor(p.z - hw), maxZ = Math.floor(p.z + hw - COLLISION_EPS);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          if (this.world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  moveAxis(axis, delta) {
    if (delta === 0) return;
    const p = this.position;
    const hw = this.width / 2;
    const h = this.height;

    p.setComponent(axis, p.getComponent(axis) + delta);
    if (!this.collides()) return;

    if (axis === 1) {
      if (delta < 0) {
        p.y = Math.floor(p.y) + 1;
        this.onGround = true;
      } else {
        p.y = Math.floor(p.y + h) - h - COLLISION_SKIN;
      }
    } else {
      // Smooth auto step-up over small lips/Thresholds when grounded
      if (this.onGround) {
        const savedY = p.y;
        const ceilY = Math.floor(p.y + 0.55);
        if (ceilY > savedY && ceilY - savedY <= 0.56) {
          p.y = ceilY;
          if (!this.collides()) return;
        }
        p.y = savedY;
      }
      const c = p.getComponent(axis);
      const fixed = delta > 0
        ? Math.floor(c + hw) - hw - COLLISION_SKIN
        : Math.floor(c - hw) + 1 + hw + COLLISION_SKIN;
      p.setComponent(axis, fixed);
      this.hitWall = true;
    }
    this.velocity.setComponent(axis, 0);
  }

  integrate(dt) {
    const v = this.velocity;
    const maxSpeed = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    const steps = Math.max(1, Math.ceil((maxSpeed * dt) / 0.25));
    const stepDt = dt / steps;

    this.onGround = false;
    this.hitWall = false;
    for (let i = 0; i < steps; i++) {
      this.moveAxis(0, v.x * stepDt);
      this.moveAxis(2, v.z * stepDt);
      this.moveAxis(1, v.y * stepDt);
    }
  }

  updateWaterState() {
    const p = this.position;
    this.inWater = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z)) === BLOCK.WATER;
  }

  blockUnderFeet() {
    const p = this.position;
    return this.world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z));
  }

  intersectsBlock(bx, by, bz) {
    const p = this.position;
    const hw = this.width / 2;
    return (
      p.x - hw < bx + 1 && p.x + hw > bx &&
      p.y < by + 1 && p.y + this.height > by &&
      p.z - hw < bz + 1 && p.z + hw > bz
    );
  }

  rayIntersect(origin, dir, maxDistance) {
    const p = this.position;
    const hw = this.width / 2;
    const min = [p.x - hw, p.y, p.z - hw];
    const max = [p.x + hw, p.y + this.height, p.z + hw];
    const o = [origin.x, origin.y, origin.z];
    const d = [dir.x, dir.y, dir.z];
    let tMin = 0, tMax = maxDistance;

    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < min[a] || o[a] > max[a]) return null;
        continue;
      }
      let t1 = (min[a] - o[a]) / d[a];
      let t2 = (max[a] - o[a]) / d[a];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
    return tMin;
  }
}
