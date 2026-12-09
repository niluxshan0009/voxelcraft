/* ==========================================================================
   player.js – modern FPS controller: smooth acceleration/deceleration,
               crouching (Ctrl), sprint FOV boost, head-bobbing, landing
               camera dip, screen shake, fall damage, health & hunger bars,
               meat inventory (raw/cooked), and tactical flashlight (L)
   ========================================================================== */
'use strict';

const PLAYER_CONFIG = Object.freeze({
  width: 0.56,
  standHeight: 1.8,
  crouchHeight: 0.92,
  standEye: 1.62,
  crouchEye: 0.80,
  walkSpeed: 4.8,
  sprintSpeed: 7.5,
  crouchSpeed: 2.65,
  swimSpeed: 3.3,
  flySpeed: 12,
  jumpSpeed: 8.5,
  gravity: 27,
  maxFallSpeed: 52,
  waterGravity: 7.5,
  swimUpSpeed: 4.0,
  maxSinkSpeed: 2.8,
  groundAccel: 13,
  groundFriction: 11,
  airAccel: 4.5,
  waterAccel: 6.5,
  flyAccel: 9,
  mouseSensitivity: 0.0022,
  doubleTapTime: 0.3,
  stride: 1.85,
  maxHealth: 100,
  maxHunger: 100,
  regenDelay: 4.5,
  regenRate: 4.5,
});

/**
 * Emits events through `onEvent(type, data)`:
 *   'step', 'jump', 'land', 'splash', 'swim', 'fly', 'hurt', 'heal', 'die', 'hunger'
 */
class Player extends Entity {
  constructor(camera, world, scene) {
    super(world, PLAYER_CONFIG.width, PLAYER_CONFIG.standHeight);
    this.camera = camera;
    this.scene = scene;
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.flying = false;
    this.canFly = true;
    this.crouching = false;
    this.crouchToggled = false;
    this.sprinting = false;
    this.headInWater = false;

    this.currentEye = PLAYER_CONFIG.standEye;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.landingDip = 0;
    this.strafeTilt = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.baseFov = 75;
    this.currentFov = 75;

    this.stepDistance = 0;
    this.lastSpaceTap = -Infinity;

    this.maxHealth = PLAYER_CONFIG.maxHealth;
    this.health = this.maxHealth;
    this.maxHunger = PLAYER_CONFIG.maxHunger;
    this.hunger = this.maxHunger;
    this.maxOxygen = 100;
    this.oxygen = 100;
    this.bubbleTimer = 0;
    this.rawMeat = 1;
    this.cookedMeat = 2;
    this.feathers = 0;
    this.leather = 0;

    this.hurtCooldown = 0;
    this.timeSinceHit = 10;
    this.onEvent = null;

    // Camera recoil punch & recovery
    this.recoilPitch = 0;
    this.recoilYaw = 0;

    // Rechargeable Jetpack (unlocked via Supply Air Drops)
    this.hasJetpack = false;
    this.jetpackFuel = 100;
    this.maxJetpackFuel = 100;
    this.jetpackBoosting = false;
    this.jetpackSoundTimer = 0;

    // Spider-Man Grappling Hook state
    this.grapplePoint = null;
    this.grappleTimer = 0;

    // Active 3D Emote state ('dance' | 'wave' | 'backflip' | 'victory' | 'laugh' | null)
    this.activeEmote = null;
    this.emoteTimer = 0;
    this.emoteDuration = 0;

    // Mode modifiers: Shadow Dimension Low Gravity (0.4x), Virus Mutant (1.5x speed, 1.8x jump), Bank Heist Loot Bag (0.7x sprint)
    this.gravityScale = 1.0;
    this.speedScale = 1.0;
    this.jumpScale = 1.0;
    this.isMutant = false;
    this.carryingLootBag = false;
    this._fwd = new THREE.Vector3();

    this.setupFlashlight();
  }

  /** Applies snappy upward camera recoil punch that smoothly recovers. */
  addRecoilPunch(pitchKick, yawKick = 0) {
    const limit = Math.PI / 2 - 0.01;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch + pitchKick));
    this.yaw += yawKick;
    this.recoilPitch += pitchKick * 0.72;
    this.recoilYaw += yawKick * 0.5;
  }

  startGrapple(targetVec) {
    this.grapplePoint = targetVec.clone();
    this.grappleTimer = 3.2;
    this.flying = false;
    this.velocity.y = Math.max(this.velocity.y, 6.5);
  }

  stopGrapple(jumpBoost = false) {
    if (this.grapplePoint && jumpBoost) {
      this.velocity.y = Math.max(this.velocity.y, 9.2);
    }
    this.grapplePoint = null;
    this.grappleTimer = 0;
  }

  triggerEmote(emoteId, duration = 3.2) {
    this.activeEmote = emoteId;
    this.emoteTimer = 0;
    this.emoteDuration = duration;
    if (emoteId === 'backflip' && this.onGround) {
      this.velocity.y = 9.5;
    }
  }

  setupFlashlight() {
    this.flashlightOn = false;
    // True 360° Aimable Shadow-Casting SpotLight attached in world space & synced to camera look vector!
    this.flashlight = new THREE.SpotLight(0xfff6e0, 0, 52, Math.PI / 5.0, 0.42, 1.25);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.camera.near = 0.28;
    this.flashlight.shadow.camera.far = 48;
    this.flashlight.shadow.bias = -0.0005;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlight.target = this.flashlightTarget;
    if (this.scene) {
      this.scene.add(this.flashlight, this.flashlightTarget);
    } else {
      this.camera.add(this.flashlight, this.flashlightTarget);
    }
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? 3.2 : 0;
    return this.flashlightOn;
  }

  addShake(intensity = 0.25, duration = 0.35) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  emit(type, data) {
    if (this.onEvent) this.onEvent(type, data);
  }

  /* --------------------------------------------------------------- input */

  onKeyDown(code) {
    if (code === 'Space' && !this.keys.has('Space')) this.handleSpaceTap();
    this.keys.add(code);
  }

  onKeyUp(code) { this.keys.delete(code); }
  releaseAllKeys() { this.keys.clear(); }

  handleSpaceTap() {
    const now = performance.now() / 1000;
    if (this.canFly && now - this.lastSpaceTap < PLAYER_CONFIG.doubleTapTime) {
      this.flying = !this.flying;
      this.velocity.y = 0;
      this.lastSpaceTap = -Infinity;
      this.emit('fly', this.flying);
    } else {
      this.lastSpaceTap = now;
    }
  }

  setCanFly(canFly) {
    this.canFly = canFly;
    if (!canFly) this.flying = false;
  }

  onMouseMove(dx, dy, sensitivityScale = 1) {
    const s = PLAYER_CONFIG.mouseSensitivity * sensitivityScale;
    this.yaw -= dx * s;
    this.pitch -= dy * s;
    const limit = Math.PI / 2 - 0.01;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch));
  }

  /* ---------------------------------------------- health, hunger & food */

  takeDamage(amount, attackerPos = null, ignoreCooldown = false) {
    if ((!ignoreCooldown && this.hurtCooldown > 0) || amount <= 0) return false;
    this.health = Math.max(0, Math.round(this.health - amount));
    this.hurtCooldown = 0.5;
    this.timeSinceHit = 0;
    this.addShake(Math.min(0.35, 0.08 + amount * 0.006), 0.28);

    if (attackerPos) {
      const dx = this.position.x - attackerPos.x;
      const dz = this.position.z - attackerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      this.velocity.x += (dx / len) * 6.0;
      this.velocity.z += (dz / len) * 6.0;
      if (this.onGround) this.velocity.y = 4.4;
    }

    this.emit('hurt', this.health);
    if (this.health <= 0) {
      this.health = this.maxHealth;
      this.hunger = this.maxHunger;
      this.spawn();
      this.emit('die');
    }
    return true;
  }

  heal(amount) {
    if (amount <= 0) return;
    this.health = Math.min(this.maxHealth, Math.round(this.health + amount));
    this.emit('heal', this.health);
  }

  feed(amount) {
    this.hunger = Math.min(this.maxHunger, Math.max(0, this.hunger + amount));
    this.emit('hunger', Math.round(this.hunger));
  }

  /** Eat cooked meat (preferred) or raw meat (`H` key). */
  eatMeat() {
    if (this.cookedMeat > 0) {
      this.cookedMeat--;
      this.heal(45);
      this.feed(55);
      return { ok: true, cooked: true, msg: '🍖 Ate Cooked Steak! (+45 HP, +55 Hunger)' };
    }
    if (this.rawMeat > 0) {
      this.rawMeat--;
      this.heal(20);
      this.feed(28);
      return { ok: true, cooked: false, msg: '🥩 Ate Raw Meat (+20 HP, +28 Hunger) — Cook at Home Stove for double!' };
    }
    return { ok: false, msg: 'No meat to eat! Hunt animals or birds to collect Raw Meat.' };
  }

  /** Cook all raw meat into cooked steaks at the Player Home stove. */
  cookAllMeat() {
    if (this.rawMeat > 0) {
      const count = this.rawMeat;
      this.cookedMeat += count;
      this.rawMeat = 0;
      this.emit('hunger', Math.round(this.hunger));
      return { count, msg: `🍳 Cooked ${count} Raw Meat into savory Cooked Steaks!` };
    }
    this.cookedMeat += 2;
    this.emit('hunger', Math.round(this.hunger));
    return { count: 2, msg: '🍳 Prepared 2 fresh Cooked Steaks on the Kitchen Stove!' };
  }

  /* --------------------------------------------------------------- spawn */

  spawn() {
    const w = this.world;
    const lm = w.landmark;
    const cx = lm ? lm.x : 0;
    const cz = lm ? lm.z + lm.radius - 1 : 10;
    let spot = { x: cx, z: cz };

    const isOpen = (x, z) => {
      const y = w.getSurfaceHeight(x, z);
      const id = w.getBlock(x, y, z);
      if (id !== BLOCK.GRASS && id !== BLOCK.COBBLESTONE && id !== BLOCK.ASPHALT && id !== BLOCK.SAND) return false;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (let dy = 1; dy <= 3; dy++) {
            if (w.isSolid(x + dx, y + dy, z + dz)) return false;
          }
        }
      }
      return true;
    };

    search:
    for (let r = 0; r < 36; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (isOpen(cx + dx, cz + dz)) {
            spot = { x: cx + dx, z: cz + dz };
            break search;
          }
        }
      }
    }

    this.position.set(spot.x + 0.5, w.getSurfaceHeight(spot.x, spot.z) + 1, spot.z + 0.5);
    this.velocity.set(0, 0, 0);
    this.flying = false;
    this.crouching = false;
    this.landingDip = 0;
    this.pitch = 0;
    this.yaw = lm ? Math.atan2(-(lm.x + 0.5 - this.position.x), -(lm.z + 0.5 - this.position.z)) : 0;
    this.updateCamera(0);
  }

  /* -------------------------------------------------------------- update */

  /** Current movement inaccuracy factor for the dynamic crosshair (0..1+). */
  get spreadFactor() {
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    let f = hs / PLAYER_CONFIG.sprintSpeed;
    if (!this.onGround && !this.flying) f += 0.45;
    if (this.crouching) f *= 0.5;
    return f;
  }

  update(dt, targetFov = 75, parachuteOpen = false) {
    const cfg = PLAYER_CONFIG;
    const k = this.keys;
    const v = this.velocity;

    this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);
    this.timeSinceHit += dt;

    // Smooth camera recoil recovery after gunfire
    if (Math.abs(this.recoilPitch) > 0.0005 || Math.abs(this.recoilYaw) > 0.0005) {
      const rec = Math.min(1, dt * 11);
      const dp = this.recoilPitch * rec;
      const dy = this.recoilYaw * rec;
      const limit = Math.PI / 2 - 0.01;
      this.pitch = Math.max(-limit, Math.min(limit, this.pitch - dp));
      this.yaw -= dy;
      this.recoilPitch -= dp;
      this.recoilYaw -= dy;
    }

    // Active emote timer
    if (this.activeEmote) {
      this.emoteTimer += dt;
      if (this.emoteTimer >= this.emoteDuration) {
        this.activeEmote = null;
        this.emoteTimer = 0;
      }
    }

    // Gentle hunger drain while active, faster health regen when well-fed
    const movingHoriz = Math.hypot(v.x, v.z) > 0.5;
    const hungerDrain = (movingHoriz ? (this.sprinting ? 0.42 : 0.18) : 0.05) * dt;
    const prevHungerInt = Math.round(this.hunger);
    this.hunger = Math.max(0, this.hunger - hungerDrain);
    if (Math.round(this.hunger) !== prevHungerInt) this.emit('hunger', Math.round(this.hunger));

    if (this.health < this.maxHealth && this.timeSinceHit >= cfg.regenDelay && this.hunger > 25) {
      const rate = cfg.regenRate * (this.hunger > 70 ? 1.35 : 0.75);
      const next = Math.min(this.maxHealth, this.health + rate * dt);
      if (Math.floor(next) !== Math.floor(this.health)) {
        this.health = next;
        this.emit('heal', Math.round(this.health));
      } else {
        this.health = next;
      }
    }

    // Smooth Crouching (Hold Left/Right Ctrl OR Toggle with C on foot — slips into 1-block crawlspaces!)
    const holdCtrl = k.has('ControlLeft') || k.has('ControlRight');
    const wantCrouch = !this.flying && !this.inWater && (holdCtrl || this.crouchToggled);
    if (wantCrouch) {
      this.crouching = true;
      this.height = cfg.crouchHeight;
    } else if (this.crouching) {
      this.height = cfg.standHeight;
      if (this.collides()) {
        this.height = cfg.crouchHeight;
      } else {
        this.crouching = false;
      }
    }

    const forward = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const strafe = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    let mx = 0, mz = 0;
    if (forward !== 0 || strafe !== 0) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      mx = -sin * forward + cos * strafe;
      mz = -cos * forward - sin * strafe;
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
    }

    const shift = k.has('ShiftLeft') || k.has('ShiftRight');
    const space = k.has('Space');
    this.sprinting = !this.crouching && !this.inWater && !this.flying && shift && forward > 0;

    // Fluid acceleration & separate ground friction when stopping
    let speed, accel;
    if (this.flying) {
      speed = cfg.flySpeed;
      accel = cfg.flyAccel;
    } else if (this.inWater) {
      speed = cfg.swimSpeed;
      accel = cfg.waterAccel;
    } else {
      const bagPenalty = this.carryingLootBag ? 0.72 : 1.0;
      const mutantBoost = this.isMutant ? 1.5 : 1.0;
      const baseSpd = this.crouching ? cfg.crouchSpeed : this.sprinting ? cfg.sprintSpeed * bagPenalty : cfg.walkSpeed;
      speed = baseSpd * this.speedScale * mutantBoost;
      const hasInput = forward !== 0 || strafe !== 0;
      accel = this.onGround ? (hasInput ? cfg.groundAccel : cfg.groundFriction) : cfg.airAccel;
    }

    const a = Math.min(1, accel * dt);
    v.x += (mx * speed - v.x) * a;
    v.z += (mz * speed - v.z) * a;

    // Vertical & Grapple / Jetpack physics: Flying / Grappling / Swimming / Jumping & Realistic Gravity
    this.jetpackBoosting = false;
    if (this.grapplePoint) {
      this.grappleTimer -= dt;
      const toAnchor = new THREE.Vector3(
        this.grapplePoint.x - this.position.x,
        this.grapplePoint.y - (this.position.y + 1.0),
        this.grapplePoint.z - this.position.z
      );
      const dist = toAnchor.length();
      if (dist < 2.3 || this.grappleTimer <= 0) {
        this.stopGrapple(true);
      } else {
        toAnchor.normalize();
        const pullSpeed = Math.min(31, Math.max(18, dist * 1.4));
        v.x += (toAnchor.x * pullSpeed - v.x) * Math.min(1, dt * 10);
        v.y += (toAnchor.y * pullSpeed + 3.2 - v.y) * Math.min(1, dt * 10);
        v.z += (toAnchor.z * pullSpeed - v.z) * Math.min(1, dt * 10);
      }
    } else if (this.flying) {
      const vertical = (space ? 1 : 0) - (shift ? 1 : 0);
      v.y += (vertical * cfg.flySpeed - v.y) * Math.min(1, cfg.flyAccel * dt);
    } else if (this.inWater) {
      v.y -= cfg.waterGravity * dt;
      // Apply Minecraft Water Flow Current push vector!
      if (this.world.getWaterFlowVector) {
        const flow = this.world.getWaterFlowVector(this.position.x, this.position.y + 0.4, this.position.z);
        v.x += flow.x * 2.8 * dt;
        v.z += flow.z * 2.8 * dt;
        if (flow.y < 0) v.y += flow.y * 1.5 * dt;
      }
      if (space) v.y = Math.min(v.y + 28 * dt, cfg.swimUpSpeed);
      if (space && this.hitWall) v.y = Math.max(v.y, 6.2);
      if (shift || holdCtrl) v.y = Math.max(v.y - 16 * dt, -cfg.maxSinkSpeed * 1.45);
      v.y = Math.max(v.y, -cfg.maxSinkSpeed * 1.45);
    } else {
      if (space && this.onGround) {
        const jumpMult = (this.isMutant ? 1.65 : 1.0) * this.jumpScale * (this.gravityScale < 0.6 ? 1.35 : 1.0);
        v.y = cfg.jumpSpeed * jumpMult;
        this.emit('jump');
      } else if (space && !this.onGround && this.hasJetpack && this.jetpackFuel > 1) {
        // Rechargeable Jetpack mid-air boost!
        this.jetpackBoosting = true;
        this.jetpackFuel = Math.max(0, this.jetpackFuel - 26 * dt);
        v.y = Math.min(12.5, v.y + 42 * dt);
        v.x += mx * 9 * dt;
        v.z += mz * 9 * dt;
        this.jetpackSoundTimer -= dt;
        if (this.jetpackSoundTimer <= 0) {
          this.jetpackSoundTimer = 0.09;
          this.emit('jetpack');
        }
      } else {
        v.y = Math.max(v.y - cfg.gravity * this.gravityScale * dt, -cfg.maxFallSpeed);
      }
    }

    if (!this.jetpackBoosting && this.hasJetpack && this.jetpackFuel < this.maxJetpackFuel) {
      const rechargeRate = this.onGround ? 36 : 12;
      this.jetpackFuel = Math.min(this.maxJetpackFuel, this.jetpackFuel + rechargeRate * dt);
    }

    const wasOnGround = this.onGround;
    const wasInWater = this.inWater;
    const impactVy = v.y;

    this.integrate(dt);
    this.updateWaterState();

    // Landing camera dip, thud sound & fall damage from high drops
    if (this.onGround && !wasOnGround && !this.inWater) {
      if (impactVy < -5) {
        this.landingDip = Math.min(0.28, (-impactVy - 4) * 0.015);
        this.emit('land', this.blockUnderFeet());
      }
      // Fall damage when hitting hard ground faster than -16.8 m/s (~6.2 blocks) without Parachute/Jetpack/Grapple/LowGrav
      if (impactVy < -16.8 && !parachuteOpen && !this.canFly && !this.hasJetpack && !this.grapplePoint && this.gravityScale >= 0.8 && !this.isMutant) {
        const dmg = Math.round((-impactVy - 15.5) * 3.8);
        if (dmg > 0) this.takeDamage(dmg, null, true);
      }
    }

    if (this.inWater && !wasInWater && impactVy < -4) {
      this.landingDip = Math.min(0.18, -impactVy * 0.008);
      this.emit('splash');
    }
    if (this.flying && this.onGround) {
      this.flying = false;
      this.emit('fly', false);
    }

    const horizontalSpeed = Math.hypot(v.x, v.z);
    if (!this.flying && horizontalSpeed > 0.5 && (this.onGround || this.inWater)) {
      this.stepDistance += horizontalSpeed * dt;
      const stride = this.inWater ? cfg.stride * 1.6 : this.crouching ? cfg.stride * 0.85 : cfg.stride;
      if (this.stepDistance >= stride) {
        this.stepDistance = 0;
        this.emit(this.inWater ? 'swim' : 'step', this.blockUnderFeet());
      }
    }

    // Smooth eye height, head-bobbing, landing dip, strafe roll & FOV interpolation
    const targetEye = this.crouching ? cfg.crouchEye : cfg.standEye;
    this.currentEye += (targetEye - this.currentEye) * Math.min(1, dt * 14);
    this.landingDip *= Math.max(0, 1 - dt * 9);

    if (this.onGround && horizontalSpeed > 0.35 && !this.flying) {
      this.bobPhase += horizontalSpeed * dt * (this.crouching ? 2.2 : 2.65);
      const targetBob = Math.min(1, horizontalSpeed / cfg.walkSpeed) * (this.sprinting ? 0.055 : this.crouching ? 0.022 : 0.036);
      this.bobAmount += (targetBob - this.bobAmount) * Math.min(1, dt * 10);
    } else {
      this.bobAmount *= Math.max(0, 1 - dt * 10);
    }

    const targetTilt = -strafe * 0.016;
    this.strafeTilt += (targetTilt - this.strafeTilt) * Math.min(1, dt * 10);

    const sprintFovBoost = this.sprinting ? 6.5 : 0;
    const desiredFov = targetFov + sprintFovBoost;
    if (Math.abs(this.currentFov - desiredFov) > 0.05) {
      this.currentFov += (desiredFov - this.currentFov) * Math.min(1, dt * 14);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    const p = this.position;
    const eyeY = p.y + this.currentEye;
    const ex = Math.floor(p.x), ey = Math.floor(eyeY), ez = Math.floor(p.z);
    const eyeBlock = this.world.getBlock(ex, ey, ez);
    const waterTop = this.world.getBlock(ex, ey + 1, ez) === BLOCK.WATER
      ? ey + 1
      : ey + (this.world.getWaterLevel ? (0.10 + (this.world.getWaterLevel(ex, ey, ez) / 8) * (WATER_SURFACE - 0.10)) : WATER_SURFACE);
    this.headInWater = eyeBlock === BLOCK.WATER && eyeY < waterTop;

    // Underwater Oxygen Breath Bar & Rising Bubbles
    const prevOxyInt = Math.round(this.oxygen);
    if (this.headInWater) {
      this.oxygen = Math.max(0, this.oxygen - 6.5 * dt);
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) {
        this.bubbleTimer = 0.28;
        this.emit('bubble', { x: p.x, y: eyeY - 0.1, z: p.z });
      }
      if (this.oxygen <= 0 && !this.canFly) {
        this.takeDamage(8 * dt, null);
      }
    } else if (this.oxygen < this.maxOxygen) {
      this.oxygen = Math.min(this.maxOxygen, this.oxygen + 32 * dt);
    }
    if (Math.round(this.oxygen) !== prevOxyInt) {
      this.emit('oxygen', Math.round(this.oxygen));
    }

    if (p.y < -20) this.spawn();
    this.updateCamera(dt);
  }

  updateCamera() {
    const bobY = Math.sin(this.bobPhase * 2) * this.bobAmount;
    const bobX = Math.cos(this.bobPhase) * this.bobAmount * 0.6;
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);

    let sx = 0, sy = 0, sr = 0;
    if (this.shakeTimer > 0) {
      const s = this.shakeIntensity * (this.shakeTimer / 0.35);
      sx = (Math.random() - 0.5) * s * 0.4;
      sy = (Math.random() - 0.5) * s * 0.4;
      sr = (Math.random() - 0.5) * s * 0.12;
    }

    let emoteBobY = 0, emotePitch = 0, emoteRoll = 0;
    if (this.activeEmote) {
      const t = this.emoteTimer;
      if (this.activeEmote === 'dance') {
        emoteBobY = Math.abs(Math.sin(t * 9)) * 0.16;
        emoteRoll = Math.sin(t * 4.5) * 0.08;
      } else if (this.activeEmote === 'backflip' && t < 0.75) {
        emotePitch = (t / 0.75) * Math.PI * 2;
      } else if (this.activeEmote === 'victory') {
        emoteBobY = Math.abs(Math.sin(t * 8)) * 0.14;
      } else if (this.activeEmote === 'laugh') {
        emotePitch = Math.sin(t * 18) * 0.06 + 0.08;
      }
    }

    this.camera.position.set(
      this.position.x + cos * bobX + sx,
      this.position.y + this.currentEye + bobY + emoteBobY - this.landingDip + sy,
      this.position.z - sin * bobX
    );
    this.camera.rotation.set(this.pitch + emotePitch, this.yaw, this.strafeTilt + sr + emoteRoll);

    // Sync 360° Shadow-Casting Flashlight & Target strictly along camera forward look vector!
    if (this.flashlight && this.flashlightTarget) {
      const fwd = this._fwd;
      this.camera.getWorldDirection(fwd);
      this.flashlight.position.copy(this.camera.position);
      this.flashlightTarget.position.copy(this.camera.position).addScaledVector(fwd, 14);
      this.flashlight.updateMatrixWorld();
      this.flashlightTarget.updateMatrixWorld();
    }
  }

  /* --------------------------------------------------------- persistence */

  serialize() {
    const p = this.position;
    return {
      x: p.x, y: p.y, z: p.z,
      yaw: this.yaw, pitch: this.pitch,
      flying: this.flying,
      health: Math.round(this.health),
      hunger: Math.round(this.hunger),
      rawMeat: this.rawMeat,
      cookedMeat: this.cookedMeat,
    };
  }

  deserialize(s) {
    if (!s) return this.spawn();
    this.position.set(s.x, s.y, s.z);
    this.velocity.set(0, 0, 0);
    this.yaw = s.yaw || 0;
    this.pitch = s.pitch || 0;
    this.flying = !!s.flying && this.canFly;
    this.health = typeof s.health === 'number' ? Math.max(1, Math.min(this.maxHealth, s.health)) : this.maxHealth;
    this.hunger = typeof s.hunger === 'number' ? Math.max(0, Math.min(this.maxHunger, s.hunger)) : this.maxHunger;
    if (typeof s.rawMeat === 'number') this.rawMeat = s.rawMeat;
    if (typeof s.cookedMeat === 'number') this.cookedMeat = s.cookedMeat;
    this.updateCamera();
  }
}
