/* ==========================================================================
   weapons.js – Next-Level AAA Gun Effects ("Juice"), 8 3D Weapons + Fun Gadgets:
     - Core Arsenal (1–6): Pistol, SMG, Assault Rifle, Shotgun, Sniper Rifle, RPG
     - Air-Drop Rare OP Weapons: Rapid-Fire Minigun & Golden 1-Shot Sniper
     - Fun Gadgets: Remote Sticky C4 (Key 8) & Spider-Man Grappling Hook (Key 9)
     - Ejecting 3D metallic brass shell casings (gravity + block bounce) &
       rising barrel gunsmoke wisps
     - Multi-layered star muzzle flash + sparks + dynamic wall/floor lighting
     - Weapon-specific bullet tracers & lingering Sniper vapor/gold trails
     - Snappy recoil kickback, upward camera punch & recovery, smooth equip/draw
       motion, and 3D detachable-magazine reload animations
     - Headshot detection ("DING!"), floating 3D Damage Numbers (-35 / CRIT -200!),
       and Surface-Specific Impact FX (stone sparks, wood splinters/dust, water
       splashes, and glass shattering)
     - Pooled & capped particle arrays for locked 60 FPS performance.
   ========================================================================== */
'use strict';

const WEAPON_DEFS = Object.freeze({
  pistol: {
    id: 'pistol', name: 'Pistol', keyLabel: '1',
    damage: 28, blockDmg: 34, pellets: 1, spread: 0.006,
    fireRate: 0.19, reloadTime: 0.95, magSize: 12, startReserve: 96,
    range: 75, auto: false, adsFov: 58,
    recoilKick: 0.075, recoilPitch: 0.22, camPunch: 0.018,
    adsOffset: [0, -0.145, -0.35],
    tracerColor: 0xffe484, tracerLife: 0.085,
  },
  smg: {
    id: 'smg', name: 'SMG', keyLabel: '2',
    damage: 17, blockDmg: 22, pellets: 1, spread: 0.021,
    fireRate: 0.072, reloadTime: 1.15, magSize: 35, startReserve: 210,
    range: 68, auto: true, adsFov: 56,
    recoilKick: 0.048, recoilPitch: 0.12, camPunch: 0.010,
    adsOffset: [0, -0.135, -0.36],
    tracerColor: 0xffe484, tracerLife: 0.08,
  },
  rifle: {
    id: 'rifle', name: 'Assault Rifle', keyLabel: '3',
    damage: 25, blockDmg: 35, pellets: 1, spread: 0.013,
    fireRate: 0.10, reloadTime: 1.30, magSize: 30, startReserve: 180,
    range: 100, auto: true, adsFov: 50,
    recoilKick: 0.062, recoilPitch: 0.15, camPunch: 0.014,
    adsOffset: [0, -0.145, -0.35],
    tracerColor: 0xffdd66, tracerLife: 0.095,
  },
  shotgun: {
    id: 'shotgun', name: 'Shotgun', keyLabel: '4',
    damage: 15, blockDmg: 24, pellets: 8, spread: 0.056,
    fireRate: 0.70, reloadTime: 1.45, magSize: 6, startReserve: 48,
    range: 44, auto: false, adsFov: 58,
    recoilKick: 0.16, recoilPitch: 0.38, camPunch: 0.038,
    adsOffset: [0, -0.125, -0.38],
    tracerColor: 0xffcc55, tracerLife: 0.08,
  },
  sniper: {
    id: 'sniper', name: 'Sniper Rifle', keyLabel: '5',
    damage: 125, blockDmg: 110, pellets: 1, spread: 0.0008,
    fireRate: 0.92, reloadTime: 1.60, magSize: 5, startReserve: 30,
    range: 190, auto: false, adsFov: 20, sniperScope: true,
    recoilKick: 0.18, recoilPitch: 0.44, camPunch: 0.048,
    adsOffset: [0, -0.13, -0.32],
    tracerColor: 0xd8f6ff, tracerLife: 0.48, vaporTrail: true,
  },
  goldsniper: {
    id: 'goldsniper', name: 'Golden 1-Shot Sniper', keyLabel: '5',
    damage: 260, blockDmg: 180, pellets: 1, spread: 0.0004,
    fireRate: 0.72, reloadTime: 1.35, magSize: 8, startReserve: 48,
    range: 230, auto: false, adsFov: 18, sniperScope: true,
    recoilKick: 0.15, recoilPitch: 0.36, camPunch: 0.042,
    adsOffset: [0, -0.13, -0.32],
    tracerColor: 0xffd700, tracerLife: 0.58, vaporTrail: true,
  },
  rpg: {
    id: 'rpg', name: 'Rocket Launcher', keyLabel: '6',
    damage: 165, blockDmg: 200, pellets: 1, spread: 0.004,
    fireRate: 1.15, reloadTime: 1.9, magSize: 1, startReserve: 10,
    range: 145, auto: false, adsFov: 52, projectile: 'rocket',
    recoilKick: 0.22, recoilPitch: 0.46, camPunch: 0.052,
    adsOffset: [0, -0.12, -0.35],
  },
  minigun: {
    id: 'minigun', name: 'Rapid-Fire Minigun', keyLabel: '6',
    damage: 22, blockDmg: 32, pellets: 1, spread: 0.024,
    fireRate: 0.046, reloadTime: 1.75, magSize: 150, startReserve: 450,
    range: 105, auto: true, adsFov: 58,
    recoilKick: 0.036, recoilPitch: 0.08, camPunch: 0.007,
    adsOffset: [0, -0.15, -0.38],
    tracerColor: 0xffaa22, tracerLife: 0.11,
  },
  c4: {
    id: 'c4', name: 'Remote Sticky C4', keyLabel: '8',
    gadget: 'c4', damage: 220, blockDmg: 250,
    fireRate: 0.35, reloadTime: 0.5, magSize: 6, startReserve: 18,
    range: 35, auto: false, adsFov: 68,
    recoilKick: 0.06, recoilPitch: 0.12, camPunch: 0.0,
    adsOffset: [0.15, -0.18, -0.4],
  },
  grapple: {
    id: 'grapple', name: 'Grappling Hook', keyLabel: '9',
    gadget: 'grapple', damage: 15, blockDmg: 0,
    fireRate: 0.35, reloadTime: 0.3, magSize: 1, startReserve: 99,
    range: 95, auto: false, adsFov: 68,
    recoilKick: 0.08, recoilPitch: 0.16, camPunch: 0.01,
    adsOffset: [0.12, -0.16, -0.38],
  },
  portalgun: {
    id: 'portalgun', name: 'Aperture Portal Gun', keyLabel: '8',
    gadget: 'portalgun', damage: 0, blockDmg: 0,
    fireRate: 0.25, reloadTime: 0.2, magSize: 2, startReserve: 99,
    range: 110, auto: false, adsFov: 68,
    recoilKick: 0.07, recoilPitch: 0.14, camPunch: 0.008,
    adsOffset: [0.10, -0.15, -0.36],
  },
  railgun: {
    id: 'railgun', name: 'Mythic Plasma Railgun', keyLabel: '5',
    damage: 320, blockDmg: 250, pellets: 1, spread: 0.0002,
    fireRate: 0.82, reloadTime: 1.35, magSize: 6, startReserve: 36,
    range: 210, auto: false, adsFov: 36, railPiercing: true,
    recoilKick: 0.18, recoilPitch: 0.38, camPunch: 0.042,
    adsOffset: [0, -0.13, -0.33],
    tracerColor: 0x00ffff, tracerLife: 0.65, vaporTrail: true,
  },
  katana: {
    id: 'katana', name: 'Mythic Energy Katana', keyLabel: '6',
    gadget: 'katana', damage: 145, blockDmg: 90,
    fireRate: 0.30, reloadTime: 0.2, magSize: 1, startReserve: 99,
    range: 5.5, auto: false, adsFov: 68,
    recoilKick: 0.12, recoilPitch: 0.22, camPunch: 0.01,
    adsOffset: [0.15, -0.16, -0.35],
  },
});

const WEAPON_ORDER = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper', 'rpg'];
const ALL_WEAPON_IDS = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper', 'goldsniper', 'rpg', 'minigun', 'c4', 'grapple', 'portalgun', 'railgun', 'katana'];

// Particle pool caps for locked 60 FPS
const MAX_SHELLS = 32;
const MAX_SMOKE = 30;
const MAX_DEBRIS = 68;
const MAX_DECALS = 55;
const MAX_DMG_NUMBERS = 24;

class WeaponSystem {
  constructor(scene, camera, world, mobs, sound) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.mobs = mobs;
    this.sound = sound;

    this.state = {};
    for (const id of ALL_WEAPON_IDS) {
      const d = WEAPON_DEFS[id];
      this.state[id] = { mag: d.magSize, reserve: d.startReserve };
    }
    this.grenades = 4;

    // Rare Air-Drop & Shadow Dimension Mythic unlocks
    this.unlockedGoldenSniper = false;
    this.unlockedMinigun = false;
    this.unlockedRailgun = false;
    this.unlockedKatana = false;
    this.onPortalFire = null; // callback(color: 'blue'|'orange') hooked by modes.js
    this.onShotBlockOrEntity = null; // callback({ blockHit, mobHit, playerHit }) hooked by Prop Hunt

    this.activeWeapon = 'rifle';
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.reloading = false;
    this.triggerHeld = false;
    this.drawProgress = 1.0; // 0 -> 1 equip animation
    this.minigunSpin = 0;

    // Aim Down Sights (ADS) state
    this.adsHeld = false;
    this.adsToggled = false;
    this.adsAmount = 0;

    this.recoil = 0;
    this.fireBloom = 0;
    this.swingPhase = 0;
    this.bobPhase = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.flashTimer = 0;

    this.tracers = [];
    this.debris = [];
    this.decals = [];
    this.shells = [];        // Ejecting 3D brass shell casings
    this.barrelSmoke = [];   // Rising barrel smoke & dust puffs
    this.damageNumbers = []; // Floating 3D damage numbers (-35 / CRIT -125!)
    this.projectiles = [];   // Active rockets, frag grenades & thrown sticky C4
    this.placedC4 = [];      // Planted sticky C4 charges waiting for Right-Click detonation
    this.explosions = [];
    this.blockDamage = new Map();

    // Shared geometries/materials & scratch vectors for pooled particles (Zero-Stutter GC)
    this.shellGeo = new THREE.BoxGeometry(0.022, 0.022, 0.062);
    this.shellGeo.userData.shared = true;
    this.shellMat = new THREE.MeshLambertMaterial({ color: 0xf0c24b, emissive: 0x3a2805 });
    this.shellMat.userData.shared = true;
    this._unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this._unitBoxGeo.userData.shared = true;

    this._handWorld = new THREE.Vector3();
    this._stepVec = new THREE.Vector3();
    this._dirVec = new THREE.Vector3();
    this._nextVec = new THREE.Vector3();
    this._lookVec = new THREE.Vector3();
    this._tmpPt = new THREE.Vector3();
    this._upVec = new THREE.Vector3(0, 1, 0);

    // Grappling Hook 3D rope line
    this.grappleLine = this.buildGrappleLine();
    this.scene.add(this.grappleLine);

    this.onChange = null;
    this.onHit = null;
    this.multiplayer = null;

    this.buildViewModels();
  }

  _disposeObj(obj) {
    if (!obj) return;
    const geos = new Set();
    const mats = new Set();
    obj.traverse((o) => {
      if (o.geometry && !o.geometry.userData?.shared && !geos.has(o.geometry)) {
        geos.add(o.geometry);
        o.geometry.dispose();
      }
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (m && !m.userData?.shared && !mats.has(m)) {
            mats.add(m);
            if (m.map && !m.map.userData?.shared) m.map.dispose();
            m.dispose();
          }
        }
      }
    });
  }

  buildGrappleLine() {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 1, 0),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0x55eeff, linewidth: 2 });
    const line = new THREE.Line(geo, mat);
    line.visible = false;
    line.frustumCulled = false;
    return line;
  }

  /* ------------------------------------------------------ 3D view models */

  part(parent, w, h, l, color, x, y, z, emissive = 0x000000) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, l),
      new THREE.MeshLambertMaterial({ color, emissive })
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  buildViewModels() {
    this.root = new THREE.Group();
    this.hipPos = new THREE.Vector3(0.30, -0.26, -0.48);
    this.root.position.copy(this.hipPos);
    this.camera.add(this.root);

    this.models = {};

    // 1. Pistol
    const pistol = new THREE.Group();
    this.part(pistol, 0.068, 0.072, 0.28, 0xd4dce6, 0, 0.05, -0.04);
    this.part(pistol, 0.062, 0.035, 0.25, 0x3b424c, 0, 0.0, -0.03);
    this.part(pistol, 0.058, 0.14, 0.08, 0x5c3c24, 0, -0.07, 0.06);
    const pistolMag = this.part(pistol, 0.046, 0.13, 0.065, 0x22262c, 0, -0.075, 0.06);
    this.part(pistol, 0.014, 0.016, 0.02, 0xff4422, 0, 0.095, -0.16, 0x992200);
    this.part(pistol, 0.03, 0.016, 0.02, 0x22262c, 0, 0.095, 0.08);
    pistol.userData = {
      muzzle: new THREE.Vector3(0, 0.055, -0.22),
      eject: new THREE.Vector3(0.04, 0.07, -0.02),
      magMesh: pistolMag,
      magHomeY: -0.075,
    };
    this.root.add(pistol);
    this.models.pistol = pistol;

    // 2. SMG
    const smg = new THREE.Group();
    this.part(smg, 0.068, 0.085, 0.28, 0x2f353d, 0, 0.035, -0.04);
    this.part(smg, 0.032, 0.032, 0.16, 0x1c2026, 0, 0.035, -0.25);
    const smgMag = this.part(smg, 0.042, 0.19, 0.055, 0x3e4650, 0, -0.095, -0.08);
    this.part(smg, 0.052, 0.11, 0.065, 0x20242a, 0, -0.06, 0.06);
    this.part(smg, 0.045, 0.03, 0.18, 0x454e59, 0, 0.05, 0.18);
    this.part(smg, 0.018, 0.022, 0.02, 0x44ff88, 0, 0.09, -0.15, 0x11aa44);
    smg.userData = {
      muzzle: new THREE.Vector3(0, 0.035, -0.35),
      eject: new THREE.Vector3(0.045, 0.05, -0.06),
      magMesh: smgMag,
      magHomeY: -0.095,
    };
    this.root.add(smg);
    this.models.smg = smg;

    // 3. Assault Rifle
    const rifle = new THREE.Group();
    this.part(rifle, 0.072, 0.09, 0.30, 0x4e5763, 0, 0.03, 0.0);
    this.part(rifle, 0.065, 0.075, 0.24, 0x333942, 0, 0.035, -0.25);
    this.part(rifle, 0.032, 0.032, 0.22, 0x9aa4b0, 0, 0.04, -0.44);
    const rifleMag = this.part(rifle, 0.052, 0.16, 0.08, 0x2c3138, 0, -0.09, -0.06);
    this.part(rifle, 0.056, 0.12, 0.07, 0x23272d, 0, -0.07, 0.09);
    this.part(rifle, 0.064, 0.095, 0.22, 0x2e343c, 0, 0.01, 0.24);
    this.part(rifle, 0.055, 0.05, 0.09, 0x20242a, 0, 0.10, -0.02);
    this.part(rifle, 0.035, 0.025, 0.01, 0x33eeff, 0, 0.10, -0.02, 0x1199bb);
    rifle.userData = {
      muzzle: new THREE.Vector3(0, 0.04, -0.57),
      eject: new THREE.Vector3(0.048, 0.05, -0.05),
      magMesh: rifleMag,
      magHomeY: -0.09,
    };
    this.root.add(rifle);
    this.models.rifle = rifle;

    // 4. Shotgun
    const shotgun = new THREE.Group();
    this.part(shotgun, 0.075, 0.085, 0.26, 0x454d57, 0, 0.03, 0.02);
    this.part(shotgun, 0.042, 0.042, 0.48, 0x8f99a6, 0, 0.06, -0.32);
    this.part(shotgun, 0.038, 0.038, 0.42, 0x5e6670, 0, 0.02, -0.29);
    const pump = this.part(shotgun, 0.068, 0.065, 0.20, 0x8c582b, 0, 0.015, -0.24);
    this.part(shotgun, 0.068, 0.10, 0.24, 0x7a4b22, 0, -0.03, 0.24);
    shotgun.userData = {
      muzzle: new THREE.Vector3(0, 0.06, -0.58),
      eject: new THREE.Vector3(0.05, 0.05, -0.02),
      magMesh: pump,
      magHomeY: 0.015,
    };
    this.root.add(shotgun);
    this.models.shotgun = shotgun;

    // 5. Sniper Rifle
    const sniper = this.buildSniperModel(0x3d5238, 0x262b32, 0x181c22, 0x344730);
    this.root.add(sniper);
    this.models.sniper = sniper;

    // 5B. Golden 1-Shot Sniper (Air-Drop OP Weapon)
    const goldsniper = this.buildSniperModel(0xffd700, 0xffea75, 0x2b220a, 0xd4af37, 0x443000);
    this.root.add(goldsniper);
    this.models.goldsniper = goldsniper;

    // 6. Rocket Launcher (RPG)
    const rpg = new THREE.Group();
    this.part(rpg, 0.095, 0.095, 0.72, 0x4b5e3c, 0, 0.04, -0.10);
    this.part(rpg, 0.115, 0.115, 0.10, 0x333940, 0, 0.04, 0.28);
    this.part(rpg, 0.052, 0.12, 0.07, 0x5c3c24, 0, -0.06, -0.08);
    const warhead = this.part(rpg, 0.13, 0.13, 0.18, 0x6b784e, 0, 0.04, -0.52);
    this.part(rpg, 0.07, 0.07, 0.10, 0xd9442b, 0, 0.04, -0.64);
    this.part(rpg, 0.02, 0.06, 0.02, 0x20242a, 0, 0.11, -0.32);
    rpg.userData = {
      muzzle: new THREE.Vector3(0, 0.04, -0.68),
      magMesh: warhead,
      magHomeY: 0.04,
    };
    this.root.add(rpg);
    this.models.rpg = rpg;

    // 6B. Rapid-Fire 6-Barrel Rotary Minigun (Air-Drop OP Weapon)
    const minigun = new THREE.Group();
    this.part(minigun, 0.13, 0.13, 0.30, 0x2c333d, 0, 0.01, 0.04); // motor housing
    const mgDrum = this.part(minigun, 0.15, 0.15, 0.18, 0x3e5237, 0, -0.12, -0.02); // ammo box
    this.part(minigun, 0.04, 0.09, 0.04, 0x22262c, 0, 0.11, -0.04); // top carry handle
    const barrelCluster = new THREE.Group();
    barrelCluster.position.set(0, 0.01, -0.34);
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      this.part(barrelCluster, 0.022, 0.022, 0.48, 0xb8c4d0, Math.cos(ang) * 0.042, Math.sin(ang) * 0.042, 0);
    }
    this.part(barrelCluster, 0.11, 0.11, 0.04, 0xe8b923, 0, 0, -0.18); // barrel clamp ring
    minigun.add(barrelCluster);
    minigun.userData = {
      muzzle: new THREE.Vector3(0, 0.01, -0.62),
      eject: new THREE.Vector3(0.08, 0.02, -0.02),
      magMesh: mgDrum,
      magHomeY: -0.12,
      barrelCluster,
    };
    this.root.add(minigun);
    this.models.minigun = minigun;

    // 7. Remote Sticky C4 & Detonator Clacker (Key 8)
    const c4Model = new THREE.Group();
    this.part(c4Model, 0.12, 0.16, 0.08, 0x4b5d3f, -0.05, 0.02, -0.06); // C4 satchel
    this.part(c4Model, 0.03, 0.03, 0.03, 0xff2222, -0.05, 0.06, -0.10, 0xff0000); // LED
    this.part(c4Model, 0.065, 0.13, 0.045, 0x2b313a, 0.07, 0.0, 0.02); // clacker body
    this.part(c4Model, 0.03, 0.04, 0.03, 0xe03b2b, 0.07, 0.085, 0.02); // red trigger button
    c4Model.userData = { muzzle: new THREE.Vector3(0, 0.05, -0.2) };
    this.root.add(c4Model);
    this.models.c4 = c4Model;

    // 8. Spider-Man Grappling Hook Launcher (Key 9)
    const grappleModel = new THREE.Group();
    this.part(grappleModel, 0.07, 0.08, 0.28, 0x28303a, 0, 0.03, -0.02);
    this.part(grappleModel, 0.04, 0.04, 0.20, 0x55eeff, 0, 0.04, -0.24, 0x117799);
    this.part(grappleModel, 0.14, 0.025, 0.04, 0xd8e2ec, 0, 0.04, -0.35);
    this.part(grappleModel, 0.025, 0.14, 0.04, 0xd8e2ec, 0, 0.04, -0.35);
    this.part(grappleModel, 0.055, 0.12, 0.065, 0x1e2229, 0, -0.06, 0.06);
    grappleModel.userData = { muzzle: new THREE.Vector3(0, 0.04, -0.36) };
    this.root.add(grappleModel);
    this.models.grapple = grappleModel;

    // 8B. 3D Portal Gun (Mode 2: Left-Click Blue Portal, Right-Click Orange Portal)
    const portalModel = new THREE.Group();
    this.part(portalModel, 0.085, 0.095, 0.24, 0xf2f6fa, 0, 0.02, 0.05); // white shell rear
    this.part(portalModel, 0.06, 0.06, 0.22, 0x00e5ff, 0, 0.03, -0.14, 0x0088cc); // glowing core tube
    this.part(portalModel, 0.10, 0.10, 0.14, 0xffffff, 0, 0.03, -0.26); // front cowling
    this.part(portalModel, 0.02, 0.08, 0.10, 0x22262e, 0, 0.10, -0.34); // top claw
    this.part(portalModel, 0.08, 0.02, 0.10, 0x22262e, -0.06, 0.0, -0.34); // left claw
    this.part(portalModel, 0.08, 0.02, 0.10, 0x22262e, 0.06, 0.0, -0.34); // right claw
    portalModel.userData = { muzzle: new THREE.Vector3(0, 0.03, -0.40) };
    this.root.add(portalModel);
    this.models.portalgun = portalModel;

    // 8C. Mythic Plasma Railgun (Mode 6: Pierces walls & enemies with blinding cyan/violet laser)
    const railModel = new THREE.Group();
    this.part(railModel, 0.08, 0.11, 0.26, 0x1b162a, 0, 0.01, 0.12);
    this.part(railModel, 0.09, 0.10, 0.42, 0x2a2342, 0, 0.03, -0.16);
    this.part(railModel, 0.035, 0.035, 0.56, 0x00ffff, 0, 0.04, -0.42, 0x00aacc); // glowing plasma rail core
    for (const rz of [-0.22, -0.38, -0.54]) {
      this.part(railModel, 0.12, 0.12, 0.03, 0xd946ef, 0, 0.04, rz, 0x8811aa); // magnetic accelerator rings
    }
    railModel.userData = {
      muzzle: new THREE.Vector3(0, 0.04, -0.74),
      eject: new THREE.Vector3(0.06, 0.05, -0.15),
    };
    this.root.add(railModel);
    this.models.railgun = railModel;

    // 8D. Mythic Energy Katana (Mode 6: Neon plasma blade + Dash-Strike)
    const katanaModel = new THREE.Group();
    this.part(katanaModel, 0.045, 0.05, 0.22, 0x1b162a, 0, -0.06, 0.06); // hilt
    this.part(katanaModel, 0.11, 0.09, 0.03, 0xffd700, 0, -0.02, -0.06, 0x664400); // golden tsuba guard
    const blade = this.part(katanaModel, 0.022, 0.048, 0.72, 0x00ffff, 0, 0.08, -0.40, 0x00bbff);
    blade.rotation.x = 0.22;
    const edge = this.part(katanaModel, 0.026, 0.018, 0.70, 0xff00ff, 0, 0.10, -0.40, 0xcc00cc);
    edge.rotation.x = 0.22;
    katanaModel.userData = { muzzle: new THREE.Vector3(0, 0.12, -0.75) };
    this.root.add(katanaModel);
    this.models.katana = katanaModel;

    // 9. Held block for Build mode (Key 7)
    this.heldBlockMat = new THREE.MeshLambertMaterial({ color: 0x88c060 });
    const heldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), this.heldBlockMat);
    heldBlock.rotation.set(0.25, 0.65, 0.1);
    this.root.add(heldBlock);
    this.models.block = heldBlock;

    // Multi-layered Star Muzzle Flash + Dynamic Point Light
    this.muzzleFlash = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xffaa22,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.045), outerMat);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.045), outerMat);
    const f3 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), outerMat);
    f3.rotation.z = Math.PI / 4;
    const f4 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), outerMat);
    f4.rotation.z = -Math.PI / 4;
    const fCore = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.24), coreMat);
    this.muzzleLight = new THREE.PointLight(0xffaa33, 0, 15);
    this.muzzleFlash.add(f1, f2, f3, f4, fCore, this.muzzleLight);
    this.muzzleFlash.visible = false;
    this.root.add(this.muzzleFlash);

    this.syncVisibility();
  }

  buildSniperModel(chassisCol, barrelCol, scopeCol, stockCol, emissive = 0x000000) {
    const sniper = new THREE.Group();
    this.part(sniper, 0.068, 0.082, 0.36, chassisCol, 0, 0.02, -0.05, emissive);
    this.part(sniper, 0.03, 0.03, 0.56, barrelCol, 0, 0.045, -0.48, emissive);
    this.part(sniper, 0.046, 0.046, 0.09, 0x1a1e24, 0, 0.045, -0.76);
    this.part(sniper, 0.05, 0.05, 0.28, scopeCol, 0, 0.115, -0.04);
    this.part(sniper, 0.064, 0.064, 0.06, 0x11151a, 0, 0.115, -0.19);
    const sMag = this.part(sniper, 0.05, 0.11, 0.11, 0x232830, 0, -0.065, -0.06);
    this.part(sniper, 0.062, 0.10, 0.26, stockCol, 0, -0.01, 0.24, emissive);
    sniper.userData = {
      muzzle: new THREE.Vector3(0, 0.045, -0.82),
      eject: new THREE.Vector3(0.045, 0.05, -0.05),
      magMesh: sMag,
      magHomeY: -0.065,
    };
    return sniper;
  }

  syncVisibility() {
    const sniperScoped = this.isSniperScoped;
    for (const id of Object.keys(this.models)) {
      if (id === 'block') continue;
      this.models[id].visible = this.activeWeapon === id && !sniperScoped;
    }
    this.models.block.visible = this.activeWeapon === null;
    if (this.onChange) this.onChange();
  }

  setHeldBlockColor(blockId) {
    const def = BLOCK_DEFS[blockId];
    if (def && def.mapColor) {
      const [r, g, b] = def.mapColor;
      this.heldBlockMat.color.setRGB(r / 255, g / 255, b / 255);
    }
  }

  /** Unlocks rare OP Supply Air Drop gear! */
  unlockAirDropGear(gearType, player) {
    if (gearType === 'minigun') {
      this.unlockedMinigun = true;
      this.state.minigun.mag = WEAPON_DEFS.minigun.magSize;
      this.state.minigun.reserve = WEAPON_DEFS.minigun.startReserve;
      this.equip('minigun');
      return '🔥 Rapid-Fire 6-Barrel MINIGUN (Slot 6)';
    } else if (gearType === 'goldsniper') {
      this.unlockedGoldenSniper = true;
      this.state.goldsniper.mag = WEAPON_DEFS.goldsniper.magSize;
      this.state.goldsniper.reserve = WEAPON_DEFS.goldsniper.startReserve;
      this.equip('goldsniper');
      return '✨ Golden 1-Shot SNIPER RIFLE (Slot 5)';
    } else {
      player.hasJetpack = true;
      player.jetpackFuel = player.maxJetpackFuel;
      if (this.onChange) this.onChange();
      return '🚀 Rechargeable JETPACK (Hold [Space] in mid-air to boost-fly!)';
    }
  }

  /** Unlocks Mythic Shadow Dimension Weapons (Plasma Railgun & Energy Katana)! */
  unlockMythicWeapons() {
    this.unlockedRailgun = true;
    this.unlockedKatana = true;
    this.state.railgun.mag = WEAPON_DEFS.railgun.magSize;
    this.state.railgun.reserve = WEAPON_DEFS.railgun.startReserve;
    this.equip('railgun');
    if (this.onChange) this.onChange();
    return '⚡ Mythic PLASMA RAILGUN (Slot 5) & 🗡️ ENERGY KATANA (Slot 6)';
  }

  /* --------------------------------------------------- switching & ADS */

  get currentDef() {
    return this.activeWeapon ? WEAPON_DEFS[this.activeWeapon] : null;
  }

  get currentAmmo() {
    return this.activeWeapon ? this.state[this.activeWeapon] : null;
  }

  get isAiming() {
    if (!this.activeWeapon || this.reloading) return false;
    const def = this.currentDef;
    if (def && def.gadget) return false;
    return this.adsHeld || this.adsToggled;
  }

  get isSniperScoped() {
    return (this.activeWeapon === 'sniper' || this.activeWeapon === 'goldsniper') && this.adsAmount > 0.68;
  }

  get targetFov() {
    if (!this.activeWeapon) return 75;
    const adsFov = this.currentDef.adsFov || 55;
    return 75 + (adsFov - 75) * this.adsAmount;
  }

  setAdsHeld(held) {
    this.adsHeld = held;
    if (!held) this.adsToggled = false;
  }

  toggleAds() {
    if (!this.activeWeapon || (this.currentDef && this.currentDef.gadget)) return false;
    this.adsToggled = !this.adsToggled;
    return this.adsToggled;
  }

  equip(weaponId) {
    let next = WEAPON_DEFS[weaponId] ? weaponId : null;
    // Allow cycling or selecting upgraded slot 5 (Golden Sniper / Plasma Railgun) & slot 6 (Minigun / Energy Katana)
    if (next === 'sniper') {
      if (this.activeWeapon === 'sniper' && this.unlockedGoldenSniper) next = 'goldsniper';
      else if ((this.activeWeapon === 'sniper' || this.activeWeapon === 'goldsniper') && this.unlockedRailgun) next = 'railgun';
      else if (this.unlockedRailgun && this.activeWeapon !== 'railgun') next = 'railgun';
    } else if (next === 'rpg') {
      if (this.activeWeapon === 'rpg' && this.unlockedMinigun) next = 'minigun';
      else if ((this.activeWeapon === 'rpg' || this.activeWeapon === 'minigun') && this.unlockedKatana) next = 'katana';
      else if (this.unlockedKatana && this.activeWeapon !== 'katana') next = 'katana';
    }
    if (this.activeWeapon === next) return;

    // Reset magazine position on previously active gun
    if (this.activeWeapon && this.models[this.activeWeapon] && this.models[this.activeWeapon].userData.magMesh) {
      this.models[this.activeWeapon].userData.magMesh.position.y = this.models[this.activeWeapon].userData.magHomeY;
    }

    this.activeWeapon = next;
    this.reloading = false;
    this.reloadTimer = 0;
    this.adsHeld = false;
    this.adsToggled = false;
    this.adsAmount = 0;
    this.drawProgress = 0.0; // smooth equip draw motion
    this.recoil = 0.05;
    this.syncVisibility();
  }

  cycleGun() {
    const order = [
      'pistol', 'smg', 'rifle', 'shotgun',
      this.unlockedGoldenSniper ? 'goldsniper' : 'sniper',
      this.unlockedMinigun ? 'minigun' : 'rpg',
      'c4', 'grapple',
    ];
    if (!this.activeWeapon) {
      this.equip('pistol');
    } else {
      const idx = (order.indexOf(this.activeWeapon) + 1) % order.length;
      this.equip(order[idx]);
    }
    return this.currentDef;
  }

  swingHand() {
    this.swingPhase = 1.0;
  }

  addAmmo(amount) {
    for (const id of ALL_WEAPON_IDS) {
      const mult = id === 'minigun' ? 4 : id === 'smg' || id === 'rifle' ? 2 : id === 'rpg' || id === 'c4' ? 0.25 : 1;
      this.state[id].reserve += Math.max(1, Math.round(amount * mult));
    }
    this.grenades = Math.min(12, this.grenades + 1);
    if (this.onChange) this.onChange();
  }

  reload() {
    if (!this.activeWeapon || this.reloading) return false;
    const def = this.currentDef;
    if (def.gadget === 'grapple') return false;
    const st = this.currentAmmo;
    if (st.mag >= def.magSize || st.reserve <= 0) return false;
    this.reloading = true;
    this.reloadTimer = def.reloadTime;
    this.adsHeld = false;
    this.adsToggled = false;
    this.sound.playReload();
    if (this.onChange) this.onChange();
    return true;
  }

  /* ---------------------------------------------- shooting & gadgets */

  setTrigger(held) {
    this.triggerHeld = held;
    if (held) this.tryFire();
  }

  onMouseMove(dx, dy) {
    this.swayX = Math.max(-0.04, Math.min(0.04, this.swayX - dx * 0.00018));
    this.swayY = Math.max(-0.04, Math.min(0.04, this.swayY + dy * 0.00018));
  }

  tryFire(player = null) {
    if (!this.activeWeapon || this.reloading || this.cooldown > 0) return false;
    const def = this.currentDef;
    const st = this.currentAmmo;

    // 0. Virus Infection Mode: Super Mutant Melee Claw Swipe!
    if (player && player.isMutant) {
      return this.fireMutantClawSwipe(player);
    }

    // 1. Spider-Man Grappling Hook Gadget (Key 9)
    if (def.gadget === 'grapple') {
      return this.fireGrapple(player);
    }

    // 2. Remote Sticky C4 Throw (Key 8, Left-Click)
    if (def.gadget === 'c4') {
      return this.throwC4(player);
    }

    // 3. Aperture Portal Gun (Mode 2: Left-Click shoots Blue Portal)
    if (def.gadget === 'portalgun') {
      this.cooldown = 0.25;
      this.swingHand();
      if (this.onPortalFire) this.onPortalFire('blue');
      return true;
    }

    // 4. Mythic Energy Katana (Mode 6: Left-Click Plasma Slash + Shockwave Arc)
    if (def.gadget === 'katana') {
      return this.fireKatanaSlash(player, false);
    }

    if (st.mag <= 0) {
      if (!this.reload()) this.sound.playDryFire();
      return false;
    }

    st.mag--;
    this.cooldown = def.fireRate;
    const adsScale = 1 - this.adsAmount * 0.55;
    this.recoil = def.recoilKick * adsScale;
    this.fireBloom = Math.min(1.5, this.fireBloom + def.recoilKick * 4.5);
    this.sound.playGunshot(def.id);
    if (this.mobs && this.mobs.alertGuardsAt) {
      this.mobs.alertGuardsAt(this.camera.position);
    }

    // Upward camera recoil punch that smoothly recovers
    if (player && def.camPunch) {
      const yawJitter = (Math.random() - 0.5) * def.camPunch * 0.45 * adsScale;
      player.addRecoilPunch(def.camPunch * adsScale, yawJitter);
    }

    const model = this.models[this.activeWeapon];
    this.muzzleFlash.position.copy(model.userData.muzzle);
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    const fScale = def.id === 'shotgun' || def.id === 'sniper' || def.id === 'goldsniper' ? 1.45 : 1.0;
    this.muzzleFlash.scale.setScalar(fScale);
    this.muzzleFlash.visible = !this.isSniperScoped;
    this.muzzleLight.intensity = 4.2;
    this.flashTimer = 0.06;

    const barrelWorld = model.userData.muzzle.clone();
    this.root.localToWorld(barrelWorld);

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);

    // Eject 3D spinning brass shell casing + rising barrel gunsmoke wisp + muzzle sparks
    if (model.userData.eject) {
      const ejectWorld = model.userData.eject.clone();
      this.root.localToWorld(ejectWorld);
      this.spawnShellCasing(ejectWorld, forward);
    }
    this.spawnBarrelSmoke(barrelWorld, forward);
    if (!this.isSniperScoped) {
      this.spawnDebris(barrelWorld, 0xffcc44, 2, [forward.x, forward.y, forward.z]);
    }

    // Mythic Plasma Railgun: Blinding cyan/magenta beam that pierces straight through walls & all enemies!
    if (def.railPiercing) {
      if (this.sound.playRailgun) this.sound.playRailgun();
      const pierceRange = def.range;
      const endPoint = this.camera.position.clone().addScaledVector(forward, pierceRange);
      // Carve up to 5 blocks along the railgun beam
      for (let step = 1.5; step < 32; step += 1.0) {
        const pt = this.camera.position.clone().addScaledVector(forward, step);
        const bx = Math.floor(pt.x), by = Math.floor(pt.y), bz = Math.floor(pt.z);
        const bid = this.world.getBlock(bx, by, bz);
        if (bid !== BLOCK.AIR && bid !== BLOCK.WATER && !BLOCK_DEFS[bid].unbreakable) {
          this.world.setBlock(bx, by, bz, BLOCK.AIR);
          this.spawnDebris(pt, 0x00ffff, 4);
        }
      }
      // Pierce & damage all mobs within 1.4m of the laser line
      let hitAny = false, killedAny = false;
      for (const mob of this.mobs.mobs) {
        if (mob.dead) continue;
        const toMob = mob.position.clone().add(new THREE.Vector3(0, 0.9, 0)).sub(this.camera.position);
        const t = toMob.dot(forward);
        if (t > 0 && t < pierceRange) {
          const perp = this.camera.position.clone().addScaledVector(forward, t).distanceTo(mob.position.clone().add(new THREE.Vector3(0, 0.9, 0)));
          if (perp <= 1.5) {
            hitAny = true;
            this.spawnDamageNumber(mob.position.clone().add(new THREE.Vector3(0, 1.5, 0)), def.damage, true);
            const res = mob.takeDamage(def.damage, this.camera.position, this.sound);
            if (res.killed) { killedAny = true; this.mobs.spawnLootDrop(res.mob); }
          }
        }
      }
      this.spawnTracer(barrelWorld, endPoint, 0x00ffff, 0.65, true);
      this.spawnTracer(barrelWorld.clone().add(new THREE.Vector3(0.02, 0.02, 0)), endPoint, 0xff00ff, 0.55, false);
      if (this.multiplayer) this.multiplayer.broadcastShoot(def.id, barrelWorld, [endPoint]);
      if (hitAny) {
        this.sound.playHitMarker(killedAny, true);
        if (this.onHit) this.onHit({ killed: killedAny, headshot: true });
      }
      if (this.onChange) this.onChange();
      return true;
    }

    // Rocket Launcher fires a physical 3D rocket warhead
    if (def.projectile === 'rocket') {
      this.spawnRocket(barrelWorld, forward, false);
      if (this.multiplayer) {
        this.multiplayer.broadcastProjectile('rocket', barrelWorld, forward);
      }
      if (st.mag === 0 && st.reserve > 0) {
        setTimeout(() => { if (this.activeWeapon === def.id && this.currentAmmo.mag === 0) this.reload(); }, 250);
      }
      if (this.onChange) this.onChange();
      return true;
    }

    const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    let hitAnyTarget = false;
    let killedAnyTarget = false;
    let headshotAnyTarget = false;
    let killedMob = null;

    const crouchMult = player && player.crouching ? 0.55 : 1.0;
    const effectiveSpread = def.spread * (1 - this.adsAmount * 0.68) * crouchMult;
    const endPoints = [];

    for (let i = 0; i < def.pellets; i++) {
      const rx = (Math.random() - 0.5) * 2 * effectiveSpread;
      const ry = (Math.random() - 0.5) * 2 * effectiveSpread;
      const dir = forward.clone().addScaledVector(right, rx).addScaledVector(up, ry).normalize();

      const blockHit = this.world.raycast(this.camera.position, dir, def.range);
      const mobHit = this.mobs.raycast(this.camera.position, dir, def.range);
      const playerHit = (this.multiplayer && this.multiplayer.connected)
        ? this.multiplayer.raycastPlayers(this.camera.position, dir, def.range)
        : null;

      let endDist = def.range;
      const blockT = blockHit ? blockHit.t : Infinity;
      const mobT = mobHit ? mobHit.t : Infinity;
      const playerT = playerHit ? playerHit.t : Infinity;

      if (playerHit && playerT < blockT && playerT < mobT) {
        endDist = playerT;
        hitAnyTarget = true;
        const hitPoint = this.camera.position.clone().addScaledVector(dir, endDist);
        const isHead = !!playerHit.headshot;
        if (isHead) headshotAnyTarget = true;
        const dmg = Math.round(def.damage * (isHead ? 1.6 : 1.0));
        this.spawnDebris(hitPoint, this.multiplayer.pvpEnabled ? 0xff2222 : 0x55ccff, isHead ? 8 : 5);
        this.spawnDamageNumber(hitPoint, dmg, isHead);
        if (this.multiplayer.pvpEnabled) {
          const res = this.multiplayer.damageRemotePlayer(playerHit.player, dmg, def.name, isHead);
          if (res.killed) killedAnyTarget = true;
        }
      } else if (mobHit && mobT < blockT) {
        endDist = mobHit.t;
        hitAnyTarget = true;
        const hitPoint = this.camera.position.clone().addScaledVector(dir, endDist);
        const mob = mobHit.mob;
        const relY = hitPoint.y - mob.position.y;
        const isHead = relY >= (mob.def.height || 1.2) * 0.65;
        if (isHead) headshotAnyTarget = true;
        const dmg = Math.round(def.damage * (isHead ? 1.6 : 1.0));

        this.spawnDebris(hitPoint, isHead ? 0xffaa00 : 0xdd2222, isHead ? 8 : 4);
        this.spawnDamageNumber(hitPoint, dmg, isHead);

        const res = mob.takeDamage(dmg, this.camera.position, this.sound);
        if (res.killed) {
          killedAnyTarget = true;
          killedMob = res.mob;
          this.mobs.spawnLootDrop(res.mob);
        }
      } else if (blockHit) {
        endDist = blockHit.t;
        const hitPoint = this.camera.position.clone().addScaledVector(dir, endDist);
        this.handleBlockBulletImpact(blockHit, hitPoint, def.blockDmg);
      }

      const endPoint = this.camera.position.clone().addScaledVector(dir, endDist);
      this.spawnTracer(barrelWorld, endPoint, def.tracerColor, def.tracerLife, def.vaporTrail);
      endPoints.push(endPoint);

      if (i === 0 && this.onShotBlockOrEntity) {
        this.onShotBlockOrEntity({ blockHit, mobHit, playerHit, hitAnyTarget });
      }
    }

    if (this.multiplayer) {
      this.multiplayer.broadcastShoot(def.id, barrelWorld, endPoints);
    }

    if (hitAnyTarget) {
      this.sound.playHitMarker(killedAnyTarget, headshotAnyTarget);
      if (this.onHit) this.onHit({ killed: killedAnyTarget, headshot: headshotAnyTarget, mob: killedMob });
    }

    if (st.mag === 0 && st.reserve > 0) {
      setTimeout(() => { if (this.activeWeapon === def.id && this.currentAmmo.mag === 0) this.reload(); }, 180);
    }

    if (this.onChange) this.onChange();
    return true;
  }

  /* ------------------------------ Fun Gadgets: Remote Sticky C4 & Grapple */

  throwC4(player) {
    const st = this.state.c4;
    if (st.mag <= 0 && st.reserve <= 0) {
      this.sound.playDryFire();
      return false;
    }
    if (st.mag > 0) st.mag--;
    else st.reserve--;
    this.cooldown = 0.32;
    this.swingHand();
    this.sound.playC4Beep(false);
    if (this.onChange) this.onChange();

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const start = this.camera.position.clone().addScaledVector(dir, 0.7);
    const vel = dir.clone().multiplyScalar(16).add(new THREE.Vector3(0, 3.8, 0));
    if (player) vel.add(player.velocity);

    this.spawnStickyC4Projectile(start, vel, false);
    if (this.multiplayer) {
      this.multiplayer.broadcastProjectile('c4', start, vel);
    }
    return true;
  }

  spawnStickyC4Projectile(start, vel, remote = false) {
    const g = new THREE.Group();
    this.part(g, 0.24, 0.14, 0.32, 0x4b5d3f, 0, 0, 0);
    this.part(g, 0.26, 0.15, 0.08, 0x22262c, 0, 0, 0);
    const led = this.part(g, 0.07, 0.07, 0.07, 0xff2222, 0, 0.09, 0.04, 0xff0000);
    g.position.copy(start);
    this.scene.add(g);

    this.projectiles.push({
      kind: 'c4',
      mesh: g,
      led,
      vel: vel.clone(),
      fuse: 30.0,
      radius: 3.6,
      damage: 220,
      stuck: false,
      remote,
    });
  }

  /** Right-Click with C4 equipped (or C4 placed) remotely detonates all Sticky C4! */
  detonateAllC4(player) {
    const charges = [];
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i].kind === 'c4' && !this.projectiles[i].remote) {
        charges.push(this.projectiles[i]);
        this.projectiles.splice(i, 1);
      }
    }
    if (charges.length === 0) return 0;

    this.sound.playC4Beep(true);
    this.swingHand();
    charges.forEach((c, idx) => {
      setTimeout(() => {
        this.createExplosion(c.mesh.position.clone(), c.radius, c.damage, player, false);
        this.scene.remove(c.mesh);
      }, idx * 95);
    });
    return charges.length;
  }

  fireGrapple(player) {
    if (!player) return false;
    this.cooldown = 0.35;
    this.swingHand();

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const hit = this.world.raycast(this.camera.position, dir, WEAPON_DEFS.grapple.range);
    if (!hit) {
      this.sound.playDryFire();
      return false;
    }

    const anchor = this.camera.position.clone().addScaledVector(dir, hit.t);
    this.sound.playGrapple();
    this.spawnDebris(anchor, 0x55eeff, 6, hit.normal);
    player.startGrapple(anchor);

    if (this.multiplayer) {
      this.multiplayer.broadcastGrapple(anchor);
    }
    return true;
  }

  /** Mythic Energy Katana melee slash + crescent shockwave arc (Left-Click) or Cyber Dash-Strike (Right-Click). */
  fireKatanaSlash(player, isDash = false) {
    this.cooldown = isDash ? 0.55 : 0.28;
    this.swingHand();
    if (this.sound.playKatanaSlash) this.sound.playKatanaSlash(isDash);

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);

    if (isDash && player) {
      player.velocity.x = forward.x * 25;
      player.velocity.y = Math.max(4.5, forward.y * 16 + 4.5);
      player.velocity.z = forward.z * 25;
    }

    // Spawn glowing neon crescent shockwave visual
    const arcPos = this.camera.position.clone().addScaledVector(forward, 1.4);
    this.spawnDebris(arcPos, 0x00ffff, 6, [forward.x, forward.y, forward.z]);
    this.spawnDebris(arcPos, 0xff00ff, 4, [forward.x, forward.y, forward.z]);

    // Deflect nearby enemy projectiles & slice enemies within 5.2m frontal cone
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.mesh.position.distanceTo(this.camera.position) < 5.5) {
        p.vel.copy(forward).multiplyScalar(32);
      }
    }

    let hitAny = false, killedAny = false;
    const dmg = isDash ? 210 : 145;
    for (const mob of this.mobs.mobs) {
      if (mob.dead) continue;
      const d = mob.position.distanceTo(this.camera.position);
      if (d <= 5.5) {
        hitAny = true;
        this.spawnDamageNumber(mob.position.clone().add(new THREE.Vector3(0, 1.5, 0)), dmg, isDash);
        const res = mob.takeDamage(dmg, this.camera.position, this.sound);
        if (res.killed) { killedAny = true; this.mobs.spawnLootDrop(res.mob); }
      }
    }
    if (this.multiplayer && this.multiplayer.pvpEnabled) {
      for (const [, rp] of this.multiplayer.remotePlayers) {
        if (rp.position.distanceTo(this.camera.position) <= 5.2) {
          hitAny = true;
          this.spawnDamageNumber(rp.position.clone().add(new THREE.Vector3(0, 1.6, 0)), dmg, isDash);
          const res = this.multiplayer.damageRemotePlayer(rp, dmg, 'Energy Katana', isDash);
          if (res.killed) killedAny = true;
        }
      }
    }
    if (hitAny) {
      this.sound.playHitMarker(killedAny, isDash);
      if (this.onHit) this.onHit({ killed: killedAny, headshot: isDash });
    }
    return true;
  }

  /** Virus Infection Mode: Alpha Super Mutant melee claw swipe. */
  fireMutantClawSwipe(player) {
    this.cooldown = 0.35;
    this.swingHand();
    if (this.sound.playKatanaSlash) this.sound.playKatanaSlash(false);
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const clawPos = this.camera.position.clone().addScaledVector(forward, 1.3);
    this.spawnDebris(clawPos, 0x33ff44, 7, [forward.x, forward.y, forward.z]);

    if (this.multiplayer) {
      for (const [, rp] of this.multiplayer.remotePlayers) {
        if (rp.position.distanceTo(this.camera.position) <= 4.2) {
          this.spawnDamageNumber(rp.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 85, true);
          this.multiplayer.damageRemotePlayer(rp, 85, 'Mutant Claws', true);
          this.sound.playHitMarker(true, true);
        }
      }
    }
    return true;
  }

  /** Throw a physical bouncing Frag Grenade (`Q` key). */
  throwGrenade(player) {
    if (this.grenades <= 0) return false;
    this.grenades--;
    if (this.onChange) this.onChange();

    const g = new THREE.Group();
    this.part(g, 0.22, 0.28, 0.22, 0x3b5232, 0, 0, 0);
    this.part(g, 0.10, 0.08, 0.14, 0x88929e, 0, 0.17, 0);
    this.part(g, 0.06, 0.06, 0.06, 0xff2222, 0, 0.14, 0.1, 0xff0000);

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const start = this.camera.position.clone().addScaledVector(dir, 0.7);
    g.position.copy(start);
    this.scene.add(g);

    const vel = dir.multiplyScalar(17).add(new THREE.Vector3(0, 4.5, 0)).add(player.velocity);
    this.sound.playJump();
    this.projectiles.push({
      kind: 'grenade',
      mesh: g,
      vel,
      fuse: 2.2,
      radius: 2.7,
      damage: 145,
      remote: false,
    });
    if (this.multiplayer) {
      this.multiplayer.broadcastProjectile('grenade', start, vel);
    }
    return true;
  }

  spawnRemoteGrenade(start, vel) {
    const g = new THREE.Group();
    this.part(g, 0.22, 0.28, 0.22, 0x3b5232, 0, 0, 0);
    this.part(g, 0.10, 0.08, 0.14, 0x88929e, 0, 0.17, 0);
    this.part(g, 0.06, 0.06, 0.06, 0xff2222, 0, 0.14, 0.1, 0xff0000);
    g.position.copy(start);
    this.scene.add(g);
    this.projectiles.push({
      kind: 'grenade',
      mesh: g,
      vel: vel.clone(),
      fuse: 2.2,
      radius: 2.7,
      damage: 145,
      remote: true,
    });
  }

  spawnRocket(start, dir, remote = false) {
    const g = new THREE.Group();
    this.part(g, 0.14, 0.14, 0.55, 0x566642, 0, 0, 0);
    this.part(g, 0.1, 0.1, 0.14, 0xd9442b, 0, 0, -0.32, 0x882200);
    g.position.copy(start);
    g.lookAt(start.clone().add(dir));
    this.scene.add(g);

    this.projectiles.push({
      kind: 'rocket',
      mesh: g,
      vel: dir.clone().multiplyScalar(38),
      fuse: 4.0,
      radius: 2.9,
      damage: 165,
      remote,
    });
  }

  /* ------------------ Brass Shell Casings, Smoke & 3D Damage Numbers */

  spawnShellCasing(pos, forward) {
    if (this.shells.length >= MAX_SHELLS) {
      const old = this.shells.shift();
      this.scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(this.shellGeo, this.shellMat);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);

    const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
    const vel = right.multiplyScalar(2.4 + Math.random() * 1.4)
      .add(new THREE.Vector3(0, 2.2 + Math.random() * 1.1, 0))
      .addScaledVector(forward, -0.6 + Math.random() * 0.4);

    this.scene.add(mesh);
    this.shells.push({
      mesh,
      vel,
      rotVel: new THREE.Vector3(14 + Math.random() * 12, 10 + Math.random() * 12, 16),
      timer: 1.4,
      bounced: false,
    });
  }

  spawnBarrelSmoke(pos, forward, color = 0xcfd6df, size = 0.075) {
    if (this.barrelSmoke.length >= MAX_SMOKE) {
      const old = this.barrelSmoke.shift();
      this.scene.remove(old.mesh);
      old.mesh.material.dispose();
    }
    const mesh = new THREE.Mesh(
      this._unitBoxGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.48, depthWrite: false })
    );
    mesh.scale.setScalar(size);
    mesh.position.copy(pos).addScaledVector(forward, 0.08);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 0.45,
      0.65 + Math.random() * 0.55,
      (Math.random() - 0.5) * 0.45
    );
    this.scene.add(mesh);
    this.barrelSmoke.push({ mesh, vel, age: 0, maxAge: 0.55 });
  }

  /** Spawns a floating 3D Damage Number billboard (-28 or CRIT -125!) above hit targets. */
  spawnDamageNumber(worldPos, amount, isCrit = false) {
    if (this.damageNumbers.length >= MAX_DMG_NUMBERS) {
      const old = this.damageNumbers.shift();
      this.scene.remove(old.sprite);
      old.tex.dispose();
      old.sprite.material.dispose();
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    ctx.font = isCrit ? '900 40px "Segoe UI", Impact, sans-serif' : '800 34px "Segoe UI", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const label = isCrit ? `CRIT -${Math.round(amount)}!` : `-${Math.round(amount)}`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(label, 128, 40);
    ctx.fillStyle = isCrit ? '#ffd700' : '#ffffff';
    ctx.fillText(label, 128, 40);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(worldPos).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.35, (Math.random() - 0.5) * 0.4));
    const scale = isCrit ? 1.55 : 1.15;
    sprite.scale.set(scale * 1.6, scale * 0.5, 1);
    sprite.renderOrder = 15;
    this.scene.add(sprite);

    this.damageNumbers.push({
      sprite,
      tex,
      velY: isCrit ? 2.4 : 1.8,
      age: 0,
      maxAge: isCrit ? 0.95 : 0.75,
    });
  }

  /* ------------------------------------- Surface-Specific Impact FX */

  handleBlockBulletImpact(hit, hitPoint, dmg) {
    const def = BLOCK_DEFS[hit.id] || {};
    const snd = def.sound || 'stone';
    const rgb = def.mapColor || [180, 180, 180];
    const blockColor = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];

    // Check if the player shot just under/into water
    const nVec = new THREE.Vector3(hit.normal[0], hit.normal[1], hit.normal[2]);
    const adjBlock = this.world.getBlock(hit.x + hit.normal[0], hit.y + hit.normal[1], hit.z + hit.normal[2]);

    if (adjBlock === BLOCK.WATER || hit.id === BLOCK.WATER) {
      this.spawnDebris(hitPoint, 0x55ccff, 6, [0, 1, 0]);
      this.spawnDebris(hitPoint, 0xe0f8ff, 4, [0, 1, 0]);
    } else if (snd === 'stone') {
      // Stone / Basalt / Concrete / Asphalt -> bright orange-yellow sparks!
      this.spawnDebris(hitPoint, 0xffaa22, 5, hit.normal);
      this.spawnDebris(hitPoint, 0xffee88, 3, hit.normal);
      this.spawnDecal(hitPoint, hit.normal);
    } else if (snd === 'glass') {
      // Glass / Ice / Crystal -> crystalline shards
      this.spawnDebris(hitPoint, 0xd8f6ff, 8, hit.normal);
      dmg = Math.max(dmg, 100); // glass shatters cleanly!
    } else {
      // Wood / Dirt / Grass / Sand -> colored splinters + rising dust puff
      this.spawnDebris(hitPoint, blockColor, 6, hit.normal);
      this.spawnBarrelSmoke(hitPoint, nVec, blockColor, 0.14);
      this.spawnDecal(hitPoint, hit.normal);
    }

    if (this.sound.playBulletImpact) this.sound.playBulletImpact(hit.id, hitPoint);

    if (def.unbreakable) return;
    if (hit.id === BLOCK.TNT) {
      this.igniteTNT(hit.x, hit.y, hit.z, null, 3.0, false);
      return;
    }
    const key = `${hit.x},${hit.y},${hit.z}`;
    const total = (this.blockDamage.get(key) || 0) + dmg;

    if (total >= 100) {
      this.blockDamage.delete(key);
      this.world.setBlock(hit.x, hit.y, hit.z, BLOCK.AIR);
      this.sound.playBreak(hit.id, { x: hit.x + 0.5, y: hit.y + 0.5, z: hit.z + 0.5 });
      this.spawnDebris({ x: hit.x + 0.5, y: hit.y + 0.5, z: hit.z + 0.5 }, blockColor, 10);
    } else {
      this.blockDamage.set(key, total);
    }
  }

  /**
   * Ignites an Explodable TNT Block at `(x, y, z)` with a flashing 3-second
   * fuse before triggering a huge synced crater explosion & chain-reactions!
   */
  igniteTNT(x, y, z, player = null, fuseSeconds = 3.0, isRemote = false) {
    if (!this.activeTNTs) this.activeTNTs = [];
    this.world.setBlock(x, y, z, BLOCK.AIR);

    if (!isRemote && this.multiplayer && this.multiplayer.broadcastTntIgnite) {
      this.multiplayer.broadcastTntIgnite(x, y, z, fuseSeconds);
    }
    if (this.sound && this.sound.playC4Beep) {
      this.sound.playC4Beep(true);
    }

    const g = new THREE.Group();
    const redMat = new THREE.MeshLambertMaterial({ color: 0xda2c22, emissive: 0x000000 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f6, emissive: 0x000000 });
    const botMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 0.98), redMat);
    botMesh.position.y = -0.32;
    const midMesh = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.36, 0.99), whiteMat);
    midMesh.position.y = 0;
    const topMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 0.98), redMat);
    topMesh.position.y = 0.32;
    const fuseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.24, 0.10),
      new THREE.MeshBasicMaterial({ color: 0xffee55 })
    );
    fuseMesh.position.y = 0.58;
    g.add(botMesh, midMesh, topMesh, fuseMesh);

    const pos = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
    g.position.copy(pos);
    this.scene.add(g);

    this.activeTNTs.push({
      mesh: g,
      mats: [redMat, whiteMat],
      pos,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 3.8, (Math.random() - 0.5) * 1.4),
      timer: fuseSeconds,
      maxTimer: fuseSeconds,
      beepTimer: 0.45,
      player,
      isRemote,
    });
  }

  spawnDecal(hitPoint, normal) {
    if (!normal || (normal[0] === 0 && normal[1] === 0 && normal[2] === 0)) return;
    if (this.decals.length >= MAX_DECALS) {
      const old = this.decals.shift();
      this.scene.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.dispose();
    }

    const size = 0.16 + Math.random() * 0.08;
    const geo = new THREE.PlaneGeometry(size, size);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x16181c,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const nVec = new THREE.Vector3(normal[0], normal[1], normal[2]);
    mesh.position.copy(hitPoint).addScaledVector(nVec, 0.008);
    mesh.lookAt(mesh.position.clone().add(nVec));
    this.scene.add(mesh);
    this.decals.push({ mesh, timer: 12 });
  }

  spawnDebris(pos, color, count = 5, normal = null) {
    while (this.debris.length + count > MAX_DEBRIS && this.debris.length > 0) {
      const old = this.debris.shift();
      this.scene.remove(old.mesh);
      old.mesh.material.dispose();
    }
    const nx = normal ? normal[0] : 0;
    const ny = normal ? normal[1] : 0.5;
    const nz = normal ? normal[2] : 0;

    for (let i = 0; i < count; i++) {
      const s = 0.055 + Math.random() * 0.055;
      const mesh = new THREE.Mesh(
        this._unitBoxGeo,
        new THREE.MeshLambertMaterial({ color })
      );
      mesh.scale.setScalar(s);
      mesh.position.set(pos.x + nx * 0.08, pos.y + ny * 0.08, pos.z + nz * 0.08);
      const vel = new THREE.Vector3(
        nx * 2.5 + (Math.random() - 0.5) * 5.8,
        Math.max(1.5, ny * 3.5) + Math.random() * 4.2,
        nz * 2.5 + (Math.random() - 0.5) * 5.8
      );
      this.scene.add(mesh);
      this.debris.push({ mesh, vel, timer: 0.72 + Math.random() * 0.35 });
    }
  }

  createExplosion(center, radius, maxDamage, player, isRemote = false) {
    if (this.sound.playExplosion) this.sound.playExplosion(center);
    if (!isRemote && this.multiplayer) {
      this.multiplayer.broadcastExplosion(center, radius, maxDamage);
      this.multiplayer.applyExplosionDamageToPlayers(center, radius * 2.5, maxDamage);
    }

    if (player) {
      const dist = player.position.distanceTo(center);
      if (dist < 30) {
        player.addShake(Math.max(0.14, (1 - dist / 30) * 0.65), 0.48);
      }
    }

    const cx = Math.floor(center.x), cy = Math.floor(center.y), cz = Math.floor(center.z);
    const R = Math.ceil(radius);
    const home = this.world.homeOrigin;

    for (let dy = -R; dy <= R; dy++) {
      for (let dz = -R; dz <= R; dz++) {
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy + dz * dz > radius * radius) continue;
          const bx = cx + dx, by = cy + dy, bz = cz + dz;
          if (!this.world.inBounds(bx, by, bz) || by <= 1) continue;
          if (home && Math.abs(bx - home.x) <= 10 && Math.abs(bz - home.z) <= 8) continue;

          const id = this.world.getBlock(bx, by, bz);
          if (id === BLOCK.AIR || id === BLOCK.WATER || BLOCK_DEFS[id].unbreakable) continue;
          if (id === BLOCK.TNT) {
            this.igniteTNT(bx, by, bz, player, 0.55 + Math.random() * 0.35, isRemote);
            continue;
          }
          if ((dx + dy + dz) % 3 === 0) {
            const rgb = BLOCK_DEFS[id].mapColor || [150, 150, 150];
            const col = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
            this.spawnDebris({ x: bx + 0.5, y: by + 0.5, z: bz + 0.5 }, col, 1);
          }
          this.world.setBlock(bx, by, bz, BLOCK.AIR);
        }
      }
    }

    this.mobs.applyExplosionDamage(center, radius * 2.8, maxDamage, this.onHit);

    const light = new THREE.PointLight(0xff7722, 6, 28);
    light.position.copy(center);
    this.scene.add(light);

    const particles = [];
    const fireColors = [0xffdd44, 0xff7711, 0xff3300, 0x33363d, 0x555963];
    for (let i = 0; i < 26; i++) {
      const isSmoke = i >= 14;
      const size = isSmoke ? 0.45 + Math.random() * 0.4 : 0.32 + Math.random() * 0.35;
      const col = fireColors[isSmoke ? 3 + (i % 2) : i % 3];
      const m = new THREE.Mesh(
        this._unitBoxGeo,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 })
      );
      m.scale.setScalar(size);
      m.position.set(
        center.x + (Math.random() - 0.5) * 1.2,
        center.y + (Math.random() - 0.3) * 1.0,
        center.z + (Math.random() - 0.5) * 1.2
      );
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * (isSmoke ? 4 : 9),
        (isSmoke ? 3.5 : 2.0) + Math.random() * 6,
        (Math.random() - 0.5) * (isSmoke ? 4 : 9)
      );
      this.scene.add(m);
      particles.push({ mesh: m, vel, isSmoke, age: 0, maxAge: isSmoke ? 1.3 : 0.55 });
    }

    this.explosions.push({ light, particles, age: 0 });
  }

  spawnTracer(start, end, color = 0xffe484, duration = 0.09, vapor = false) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: vapor ? 0.96 : 0.88,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, timer: duration, max: duration });

    // Sniper vapor trail puffs along the beam
    if (vapor) {
      const dist = start.distanceTo(end);
      const steps = Math.min(10, Math.floor(dist / 8));
      for (let i = 1; i <= steps; i++) {
        this._tmpPt.copy(start).lerp(end, i / (steps + 1));
        this.spawnBarrelSmoke(this._tmpPt, this._upVec, color, 0.09);
      }
    }
  }

  /* -------------------------------------------------------------- update */

  update(dt, player) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.fireBloom = Math.max(0, this.fireBloom - dt * 4.2);
    this.drawProgress = Math.min(1, this.drawProgress + dt * 4.8);

    // Smooth ADS interpolation
    const targetAds = this.isAiming ? 1 : 0;
    const prevScoped = this.isSniperScoped;
    this.adsAmount += (targetAds - this.adsAmount) * Math.min(1, dt * 14);
    if (this.isSniperScoped !== prevScoped) this.syncVisibility();

    // Update 3D Detachable Magazine Reload Animation
    if (this.reloading) {
      this.reloadTimer -= dt;
      const def = this.currentDef;
      const model = this.activeWeapon ? this.models[this.activeWeapon] : null;
      if (def && model && model.userData.magMesh) {
        const p = 1 - Math.max(0, this.reloadTimer / def.reloadTime);
        // Drop mag down during 0.15..0.50, slide fresh mag up during 0.50..0.85
        let offset = 0;
        if (p < 0.45) offset = -Math.sin((p / 0.45) * (Math.PI / 2)) * 0.22;
        else if (p < 0.85) offset = -(1 - (p - 0.45) / 0.40) * 0.22;
        model.userData.magMesh.position.y = model.userData.magHomeY + offset;
      }

      if (this.reloadTimer <= 0) {
        const st = this.currentAmmo;
        if (def && st) {
          const needed = def.magSize - st.mag;
          const take = Math.min(needed, st.reserve);
          st.mag += take;
          st.reserve -= take;
        }
        if (model && model.userData.magMesh) {
          model.userData.magMesh.position.y = model.userData.magHomeY;
        }
        this.reloading = false;
        if (this.onChange) this.onChange();
      }
    }

    if (this.triggerHeld && this.currentDef && this.currentDef.auto) {
      this.tryFire(player);
    }

    // Rotate 6-barrel Minigun barrels when firing or spinning down
    if (this.models.minigun && this.models.minigun.userData.barrelCluster) {
      if (this.activeWeapon === 'minigun' && this.triggerHeld && !this.reloading) {
        this.minigunSpin = Math.min(28, this.minigunSpin + dt * 65);
      } else {
        this.minigunSpin = Math.max(0, this.minigunSpin - dt * 18);
      }
      this.models.minigun.userData.barrelCluster.rotation.z += this.minigunSpin * dt;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // View-model ADS centering, bob, mouse sway, recoil, equip draw & reload tilt
    this.recoil = Math.max(0, this.recoil - dt * 0.62);
    this.swingPhase = Math.max(0, this.swingPhase - dt * 4.5);
    this.swayX *= Math.max(0, 1 - dt * 10);
    this.swayY *= Math.max(0, 1 - dt * 10);

    const speed = player ? Math.hypot(player.velocity.x, player.velocity.z) : 0;
    if (player && player.onGround && speed > 0.3) this.bobPhase += speed * dt * 2.8;

    const swayScale = 1 - this.adsAmount * 0.75;
    const bobX = Math.cos(this.bobPhase) * 0.012 * swayScale;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * -0.014 * swayScale;
    const reloadDip = this.reloading ? Math.sin(Math.min(1, this.reloadTimer * 3)) * 0.12 : 0;
    const drawDip = (1 - this.drawProgress) * 0.28;
    const swing = Math.sin(this.swingPhase * Math.PI);

    const def = this.currentDef;
    const adsPos = def && def.adsOffset ? def.adsOffset : [0, -0.14, -0.35];
    const baseX = this.hipPos.x + (adsPos[0] - this.hipPos.x) * this.adsAmount;
    const baseY = this.hipPos.y + (adsPos[1] - this.hipPos.y) * this.adsAmount;
    const baseZ = this.hipPos.z + (adsPos[2] - this.hipPos.z) * this.adsAmount;

    this.root.position.set(
      baseX + bobX + this.swayX * swayScale - swing * 0.06,
      baseY + bobY + this.swayY * swayScale - reloadDip - drawDip - swing * 0.05,
      baseZ + this.recoil * 0.65 - swing * 0.08
    );
    const pitchMult = def && def.recoilKick ? def.recoilPitch / def.recoilKick : 2.2;
    this.root.rotation.set(
      this.recoil * pitchMult - reloadDip * 2.4 - drawDip * 1.6 - swing * 0.5,
      this.swayX * 1.4 * swayScale + swing * 0.3,
      (this.reloading ? 0.42 : 0) - this.swayX * 1.2 * swayScale
    );

    // Update Grappling Hook 3D Rope Line
    if (player && player.grapplePoint) {
      const handWorld = this._handWorld.set(0.25, -0.2, -0.4);
      this.camera.localToWorld(handWorld);
      const posAttr = this.grappleLine.geometry.attributes.position;
      posAttr.setXYZ(0, handWorld.x, handWorld.y, handWorld.z);
      posAttr.setXYZ(1, player.grapplePoint.x, player.grapplePoint.y, player.grapplePoint.z);
      posAttr.needsUpdate = true;
      this.grappleLine.visible = true;
    } else {
      this.grappleLine.visible = false;
    }

    // Update Rockets, Frag Grenades & Sticky C4
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.fuse -= dt;

      if (p.kind === 'rocket') {
        p.vel.y -= 3.5 * dt;
        const step = this._stepVec.copy(p.vel).multiplyScalar(dt);
        const dist = step.length();
        const dir = this._dirVec.copy(step).normalize();
        const blockHit = this.world.raycast(p.mesh.position, dir, dist + 0.3);
        const mobHit = this.mobs.raycast(p.mesh.position, dir, dist + 0.4);

        // Fiery rocket smoke trail
        this.spawnDebris(p.mesh.position, 0xff7722, 1);
        this.spawnBarrelSmoke(p.mesh.position, dir, 0x777d84, 0.14);

        if (blockHit || mobHit || p.fuse <= 0) {
          if (!p.remote) {
            this.createExplosion(this._tmpPt.copy(p.mesh.position), p.radius, p.damage, player, false);
          }
          this.scene.remove(p.mesh);
          this._disposeObj(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
        p.mesh.position.add(step);
        this._lookVec.copy(p.mesh.position).add(p.vel);
        p.mesh.lookAt(this._lookVec);
      } else if (p.kind === 'c4') {
        // Sticky C4: sticks immediately to any solid block/wall/vehicle
        if (p.led) {
          const blink = Math.floor(performance.now() / 220) % 2 === 0;
          p.led.material.emissive.setHex(blink ? 0xff0000 : 0x220000);
        }
        if (!p.stuck) {
          p.vel.y -= 24 * dt;
          const next = this._nextVec.copy(p.mesh.position).addScaledVector(p.vel, dt);
          if (this.world.isSolid(Math.floor(next.x), Math.floor(next.y), Math.floor(next.z))) {
            p.stuck = true;
            p.vel.set(0, 0, 0);
            this.sound.playC4Beep(false);
          } else {
            p.mesh.position.copy(next);
            p.mesh.rotation.x += dt * 5;
          }
        }
        if (p.fuse <= 0) {
          if (!p.remote) {
            this.createExplosion(this._tmpPt.copy(p.mesh.position), p.radius, p.damage, player, false);
          }
          this.scene.remove(p.mesh);
          this._disposeObj(p.mesh);
          this.projectiles.splice(i, 1);
        }
      } else {
        // Frag Grenade bounce physics
        p.vel.y -= 24 * dt;
        const nextX = p.mesh.position.x + p.vel.x * dt;
        const nextY = p.mesh.position.y + p.vel.y * dt;
        const nextZ = p.mesh.position.z + p.vel.z * dt;

        if (this.world.isSolid(Math.floor(nextX), Math.floor(p.mesh.position.y), Math.floor(p.mesh.position.z))) {
          p.vel.x = -p.vel.x * 0.45;
        } else {
          p.mesh.position.x = nextX;
        }

        if (this.world.isSolid(Math.floor(p.mesh.position.x), Math.floor(p.mesh.position.y), Math.floor(nextZ))) {
          p.vel.z = -p.vel.z * 0.45;
        } else {
          p.mesh.position.z = nextZ;
        }

        if (this.world.isSolid(Math.floor(p.mesh.position.x), Math.floor(nextY - 0.14), Math.floor(p.mesh.position.z))) {
          if (p.vel.y < -2.0) {
            p.vel.y = -p.vel.y * 0.42;
            this.sound.playStep(BLOCK.STONE);
          } else {
            p.vel.y = 0;
          }
          p.vel.x *= Math.max(0, 1 - dt * 5);
          p.vel.z *= Math.max(0, 1 - dt * 5);
        } else {
          p.mesh.position.y = nextY;
        }

        p.mesh.rotation.x += p.vel.z * dt * 1.5;
        p.mesh.rotation.z -= p.vel.x * dt * 1.5;

        if (p.fuse <= 0) {
          if (!p.remote) {
            this.createExplosion(this._tmpPt.copy(p.mesh.position), p.radius, p.damage, player, false);
          }
          this.scene.remove(p.mesh);
          this._disposeObj(p.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }

    // Update Ejecting Brass Shell Casings
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.timer -= dt;
      if (sh.timer <= 0) {
        this.scene.remove(sh.mesh);
        this.shells.splice(i, 1);
      } else {
        sh.vel.y -= 20 * dt;
        const ny = sh.mesh.position.y + sh.vel.y * dt;
        if (this.world.isSolid(Math.floor(sh.mesh.position.x), Math.floor(ny), Math.floor(sh.mesh.position.z))) {
          sh.vel.y = -sh.vel.y * 0.38;
          sh.vel.x *= 0.65;
          sh.vel.z *= 0.65;
          sh.rotVel.multiplyScalar(0.5);
        }
        sh.mesh.position.addScaledVector(sh.vel, dt);
        sh.mesh.rotation.x += sh.rotVel.x * dt;
        sh.mesh.rotation.y += sh.rotVel.y * dt;
        sh.mesh.rotation.z += sh.rotVel.z * dt;
      }
    }

    // Update Barrel Gunsmoke & Dust Puffs
    for (let i = this.barrelSmoke.length - 1; i >= 0; i--) {
      const sm = this.barrelSmoke[i];
      sm.age += dt;
      if (sm.age >= sm.maxAge) {
        this.scene.remove(sm.mesh);
        sm.mesh.material.dispose();
        this.barrelSmoke.splice(i, 1);
      } else {
        sm.mesh.position.addScaledVector(sm.vel, dt);
        sm.mesh.scale.addScalar(dt * 1.4);
        sm.mesh.material.opacity = (1 - sm.age / sm.maxAge) * 0.45;
      }
    }

    // Update Floating 3D Damage Numbers
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const dn = this.damageNumbers[i];
      dn.age += dt;
      if (dn.age >= dn.maxAge) {
        this.scene.remove(dn.sprite);
        dn.tex.dispose();
        dn.sprite.material.dispose();
        this.damageNumbers.splice(i, 1);
      } else {
        dn.sprite.position.y += dn.velY * dt;
        dn.velY *= Math.max(0, 1 - dt * 2.5);
        dn.sprite.material.opacity = 1 - Math.pow(dn.age / dn.maxAge, 1.5);
      }
    }

    // Update explosion fire, smoke & dynamic lights
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.age += dt;
      ex.light.intensity = Math.max(0, 6 * (1 - ex.age / 0.35));

      for (let j = ex.particles.length - 1; j >= 0; j--) {
        const pt = ex.particles[j];
        pt.age += dt;
        if (pt.age >= pt.maxAge) {
          this.scene.remove(pt.mesh);
          pt.mesh.material.dispose();
          ex.particles.splice(j, 1);
        } else {
          if (pt.isSmoke) {
            pt.vel.x *= Math.max(0, 1 - dt * 2);
            pt.vel.z *= Math.max(0, 1 - dt * 2);
            pt.mesh.scale.addScalar(dt * 1.4);
          } else {
            pt.vel.y -= 12 * dt;
          }
          pt.mesh.position.addScaledVector(pt.vel, dt);
          pt.mesh.material.opacity = (1 - pt.age / pt.maxAge) * 0.9;
        }
      }

      if (ex.particles.length === 0) {
        this.scene.remove(ex.light);
        this.explosions.splice(i, 1);
      }
    }

    // Update bullet tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.timer -= dt;
      if (tr.timer <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = (tr.timer / tr.max) * 0.9;
      }
    }

    // Update bouncing block debris chunks
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const sp = this.debris[i];
      sp.timer -= dt;
      if (sp.timer <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.material.dispose();
        this.debris.splice(i, 1);
      } else {
        sp.vel.y -= 22 * dt;
        const ny = sp.mesh.position.y + sp.vel.y * dt;
        if (this.world.isSolid(Math.floor(sp.mesh.position.x), Math.floor(ny), Math.floor(sp.mesh.position.z))) {
          sp.vel.y = -sp.vel.y * 0.35;
          sp.vel.x *= 0.7;
          sp.vel.z *= 0.7;
        }
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += dt * 7;
        sp.mesh.rotation.y += dt * 5;
      }
    }

    // Update bullet-hole decals
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.timer -= dt;
      if (d.timer <= 0) {
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        this.decals.splice(i, 1);
      } else if (d.timer < 2.0) {
        d.mesh.material.opacity = (d.timer / 2.0) * 0.78;
      }
    }

    // Update Primed Explodable TNT Blocks (3-second flashing fuse -> crater explosion!)
    if (this.activeTNTs && this.activeTNTs.length > 0) {
      for (let i = this.activeTNTs.length - 1; i >= 0; i--) {
        const tnt = this.activeTNTs[i];
        tnt.timer -= dt;
        tnt.beepTimer -= dt;

        // Simple gravity & ground bounce
        tnt.vel.y -= 18 * dt;
        const nextY = tnt.pos.y + tnt.vel.y * dt;
        if (this.world.isSolid(Math.floor(tnt.pos.x), Math.floor(nextY - 0.48), Math.floor(tnt.pos.z))) {
          tnt.vel.y = 0;
          tnt.vel.x *= 0.8;
          tnt.vel.z *= 0.8;
        } else {
          tnt.pos.y = nextY;
        }
        tnt.pos.x += tnt.vel.x * dt;
        tnt.pos.z += tnt.vel.z * dt;
        tnt.mesh.position.copy(tnt.pos);

        // Accelerating white flash + swelling pulse as detonation approaches
        const freq = tnt.timer < 1.0 ? 18 : 8;
        const flashWhite = Math.sin(tnt.timer * freq * Math.PI) > 0;
        const swell = 1 + (flashWhite ? 0.08 : 0) + Math.max(0, (0.6 - tnt.timer) * 0.25);
        tnt.mesh.scale.setScalar(swell);
        for (const m of tnt.mats) {
          m.emissive.setHex(flashWhite ? 0xffffff : 0x000000);
        }

        if (tnt.beepTimer <= 0) {
          tnt.beepTimer = tnt.timer < 1.0 ? 0.16 : 0.36;
          if (this.sound && this.sound.playC4Beep) this.sound.playC4Beep(true);
          this._tmpPt.copy(tnt.pos);
          this._tmpPt.y += 0.55;
          this.spawnBarrelSmoke(this._tmpPt, this._upVec, 0xeeeeee, 0.12);
        }

        if (tnt.timer <= 0) {
          this.scene.remove(tnt.mesh);
          this._disposeObj(tnt.mesh);
          this.activeTNTs.splice(i, 1);
          this.createExplosion(tnt.pos, 4.2, 220, tnt.player || player, tnt.isRemote);
        }
      }
    }
  }
}
