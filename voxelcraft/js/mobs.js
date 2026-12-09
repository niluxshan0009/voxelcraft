/* ==========================================================================
   mobs.js – 11 blocky 3D creatures:
             - Passive Land Animals: Cow, Sheep, Pig, Chicken, Deer
             - Hostile Wildlife & Undead: Wolf, Bear, and Abandoned City Zombie
             - Flying Sky Birds: Eagle, Crow, Parrot (circle & flap wings)
             - Physical 3D Collectible Loot Drops (Raw Meat, Feathers/Leather,
               Ammo Packs) with gravity, bounce, and magnetic auto-pickup
   ========================================================================== */
'use strict';

const MOB_TYPES = Object.freeze({
  cow: {
    name: 'Cow', hostile: false, maxHealth: 60,
    width: 0.95, height: 1.4, speed: 1.25, legHeight: 0.6,
    body: { w: 0.9, h: 0.75, l: 1.35, color: 0x5c3c24 },
    head: { w: 0.55, h: 0.55, l: 0.55, y: 1.18, z: 0.78, color: 0x4e321e },
    legColor: 0x4a2f1b,
    patches: 0xf2efe9,
    horns: true,
    mapColor: '#c89d7c',
    drop: { meat: 2, leather: 1, ammo: 0 },
  },
  sheep: {
    name: 'Sheep', hostile: false, maxHealth: 45,
    width: 0.9, height: 1.3, speed: 1.3, legHeight: 0.55,
    body: { w: 0.85, h: 0.7, l: 1.25, color: 0xf2f2f2 },
    head: { w: 0.5, h: 0.5, l: 0.55, y: 1.1, z: 0.72, color: 0xd9c3a5 },
    legColor: 0xd9c3a5,
    woolCap: true,
    mapColor: '#ffffff',
    drop: { meat: 1, leather: 1, ammo: 0 },
  },
  pig: {
    name: 'Pig', hostile: false, maxHealth: 45,
    width: 0.85, height: 0.95, speed: 1.45, legHeight: 0.35,
    body: { w: 0.8, h: 0.6, l: 1.15, color: 0xf1a3a3 },
    head: { w: 0.58, h: 0.56, l: 0.55, y: 0.75, z: 0.74, color: 0xf1a3a3 },
    legColor: 0xe58f8f,
    snout: 0xd97b7b,
    mapColor: '#ff8fb0',
    drop: { meat: 2, leather: 0, ammo: 0 },
  },
  chicken: {
    name: 'Chicken', hostile: false, maxHealth: 24,
    width: 0.55, height: 0.8, speed: 1.75, legHeight: 0.28, twoLegs: true,
    body: { w: 0.46, h: 0.42, l: 0.58, color: 0xfafafa },
    head: { w: 0.32, h: 0.38, l: 0.32, y: 0.72, z: 0.30, color: 0xfafafa },
    legColor: 0xf0a830,
    beak: true,
    mapColor: '#ffe680',
    drop: { meat: 1, feathers: 2, ammo: 0 },
  },
  deer: {
    name: 'Deer', hostile: false, maxHealth: 55,
    width: 0.9, height: 1.6, speed: 1.85, legHeight: 0.75,
    body: { w: 0.72, h: 0.62, l: 1.32, color: 0xb57c4a },
    head: { w: 0.44, h: 0.46, l: 0.56, y: 1.48, z: 0.76, color: 0xc28854 },
    legColor: 0x99653a,
    antlers: true,
    mapColor: '#e0a96d',
    drop: { meat: 2, leather: 1, ammo: 0 },
  },
  wolf: {
    name: 'Wolf', hostile: true, maxHealth: 65,
    aggroRange: 15, attackRange: 1.85, attackDamage: 11, attackCooldown: 1.0,
    width: 0.8, height: 1.05, speed: 1.65, chaseSpeed: 3.5, legHeight: 0.44,
    body: { w: 0.62, h: 0.52, l: 1.18, color: 0x8d949e },
    head: { w: 0.48, h: 0.46, l: 0.52, y: 0.84, z: 0.68, color: 0x9aa1ab },
    legColor: 0x7a8088,
    wolfFeatures: true,
    mapColor: '#ff4444',
    drop: { meat: 1, leather: 1, ammo: 10 },
  },
  bear: {
    name: 'Bear', hostile: true, maxHealth: 130,
    aggroRange: 13, attackRange: 2.15, attackDamage: 20, attackCooldown: 1.3,
    width: 1.2, height: 1.55, speed: 1.3, chaseSpeed: 3.05, legHeight: 0.56,
    body: { w: 1.12, h: 0.92, l: 1.55, color: 0x4b311f },
    head: { w: 0.68, h: 0.64, l: 0.62, y: 1.18, z: 0.92, color: 0x573925 },
    legColor: 0x3d2617,
    bearFeatures: true,
    mapColor: '#ff1111',
    drop: { meat: 3, leather: 2, ammo: 18 },
  },
  zombie: {
    name: 'Zombie', hostile: true, maxHealth: 85, humanoid: true,
    aggroRange: 22, attackRange: 1.75, attackDamage: 14, attackCooldown: 1.05,
    width: 0.72, height: 1.85, speed: 1.35, chaseSpeed: 3.25, legHeight: 0.75,
    body: { w: 0.56, h: 0.72, l: 0.32, color: 0x2b6e78 },
    head: { w: 0.48, h: 0.48, l: 0.48, y: 1.68, z: 0.0, color: 0x5a8c49 },
    legColor: 0x383a54,
    mapColor: '#77ff33',
    drop: { meat: 0, ammo: 24, grenade: 1 },
  },
  guard: {
    name: 'Spec-Ops Guard', hostile: true, maxHealth: 95, humanoid: true, tacticalGuard: true,
    aggroRange: 20, attackRange: 2.2, attackDamage: 13, attackCooldown: 0.95,
    width: 0.72, height: 1.85, speed: 1.7, chaseSpeed: 3.65, legHeight: 0.75,
    body: { w: 0.56, h: 0.72, l: 0.34, color: 0x2b3642 },
    head: { w: 0.46, h: 0.46, l: 0.46, y: 1.68, z: 0.0, color: 0xe6b892 },
    legColor: 0x1c232b,
    mapColor: '#ffaa22',
    drop: { meat: 0, ammo: 36, grenade: 1 },
  },
  boss_guard: {
    name: 'Armored Boss Guard', hostile: true, maxHealth: 380, humanoid: true, tacticalGuard: true, isBoss: true,
    aggroRange: 26, attackRange: 2.6, attackDamage: 24, attackCooldown: 0.9,
    width: 0.95, height: 2.25, speed: 1.5, chaseSpeed: 3.3, legHeight: 0.9,
    body: { w: 0.76, h: 0.92, l: 0.46, color: 0x1a1e24 },
    head: { w: 0.56, h: 0.56, l: 0.56, y: 2.0, z: 0.0, color: 0x242932 },
    legColor: 0x14181e,
    mapColor: '#ff0055',
    drop: { meat: 0, ammo: 95, grenade: 3 },
  },
  mech_drone: {
    name: 'Hostile Combat Mech', hostile: true, maxHealth: 280, humanoid: true, tacticalGuard: true, isBoss: true,
    aggroRange: 32, attackRange: 2.8, attackDamage: 20, attackCooldown: 0.9,
    width: 1.1, height: 2.4, speed: 1.8, chaseSpeed: 3.6, legHeight: 0.95,
    body: { w: 0.88, h: 0.96, l: 0.56, color: 0x3b4452 },
    head: { w: 0.56, h: 0.48, l: 0.56, y: 2.1, z: 0.0, color: 0xff3b30 },
    legColor: 0x252b34,
    mapColor: '#ff5500',
    drop: { meat: 0, ammo: 80, grenade: 2 },
  },
  shadow_stalker: {
    name: 'Shadow Stalker', hostile: true, maxHealth: 110, humanoid: true,
    aggroRange: 28, attackRange: 2.0, attackDamage: 16, attackCooldown: 0.85,
    width: 0.72, height: 1.9, speed: 2.2, chaseSpeed: 4.4, legHeight: 0.78,
    body: { w: 0.54, h: 0.74, l: 0.32, color: 0x180b28 },
    head: { w: 0.46, h: 0.46, l: 0.46, y: 1.72, z: 0.0, color: 0x2a1046 },
    legColor: 0x10071c,
    mapColor: '#c946ef',
    drop: { meat: 0, ammo: 40, grenade: 1 },
  },
  shadow_boss: {
    name: 'Shadow Wraith Boss', hostile: true, maxHealth: 480, humanoid: true, tacticalGuard: true, isBoss: true,
    aggroRange: 35, attackRange: 3.0, attackDamage: 28, attackCooldown: 0.85,
    width: 1.1, height: 2.5, speed: 2.0, chaseSpeed: 3.9, legHeight: 1.0,
    body: { w: 0.86, h: 1.05, l: 0.52, color: 0x240b3b },
    head: { w: 0.62, h: 0.62, l: 0.62, y: 2.2, z: 0.0, color: 0xd946ef },
    legColor: 0x140622,
    mapColor: '#ff00ff',
    drop: { meat: 0, ammo: 120, grenade: 4 },
  },
  eagle: {
    name: 'Eagle', hostile: false, flyingBird: true, maxHealth: 30,
    width: 0.9, height: 0.65, speed: 6.2, wingSpan: 0.95,
    bodyColor: 0x4a321f, headColor: 0xf5f5f0, wingColor: 0x3b2616,
    mapColor: '#ffd966',
    drop: { meat: 1, feathers: 3, ammo: 0 },
  },
  crow: {
    name: 'Crow', hostile: false, flyingBird: true, maxHealth: 18,
    width: 0.7, height: 0.55, speed: 5.6, wingSpan: 0.68,
    bodyColor: 0x1e2128, headColor: 0x181a20, wingColor: 0x262a33,
    mapColor: '#99a3b3',
    drop: { meat: 1, feathers: 2, ammo: 0 },
  },
  parrot: {
    name: 'Parrot', hostile: false, flyingBird: true, maxHealth: 20,
    width: 0.65, height: 0.55, speed: 5.4, wingSpan: 0.64,
    bodyColor: 0xe62e2e, headColor: 0xff4433, wingColor: 0x2277ee,
    mapColor: '#ff55aa',
    drop: { meat: 1, feathers: 2, ammo: 0 },
  },
});

/* --------------------------------------------------------------------------
   Physical 3D Collectible Loot Drop (Raw Meat / Feather / Ammo Pack)
   -------------------------------------------------------------------------- */
class LootDrop {
  constructor(scene, world, pos, payload) {
    this.scene = scene;
    this.world = world;
    this.position = pos.clone();
    this.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 3.5,
      4.2 + Math.random() * 2.2,
      (Math.random() - 0.5) * 3.5
    );
    this.payload = payload; // { meat, feathers, leather, ammo, grenade }
    this.age = 0;
    this.maxAge = 45;
    this.mesh = this.buildMesh();
    this.mesh.position.copy(this.position);
    scene.add(this.mesh);
  }

  buildMesh() {
    const g = new THREE.Group();
    const isAmmo = !this.payload.meat && this.payload.ammo > 0;
    if (isAmmo) {
      // Glowing green/gold ammo box
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.26, 0.24),
        new THREE.MeshLambertMaterial({ color: 0x3b6e38, emissive: 0x183316 })
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.08, 0.26),
        new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x664400 })
      );
      g.add(box, stripe);
    } else {
      // Glowing 3D Raw Meat chop with bone
      const meat = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.16, 0.26),
        new THREE.MeshLambertMaterial({ color: 0xd93838, emissive: 0x440c0c })
      );
      const fat = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.18, 0.14),
        new THREE.MeshLambertMaterial({ color: 0xf7e8d4, emissive: 0x33281c })
      );
      fat.position.set(0.12, 0, 0.06);
      g.add(meat, fat);

      if (this.payload.feathers) {
        const feather = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.28, 0.14),
          new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 })
        );
        feather.position.set(-0.18, 0.12, 0);
        feather.rotation.z = 0.35;
        g.add(feather);
      }
    }
    return g;
  }

  update(dt, player) {
    this.age += dt;
    if (this.age >= this.maxAge) return 'expired';

    // Gravity & ground bounce
    this.velocity.y -= 20 * dt;
    this.position.addScaledVector(this.velocity, dt);
    const groundY = Math.max(WATER_LEVEL + 0.2, this.world.getSurfaceHeight(Math.floor(this.position.x), Math.floor(this.position.z)) + 1.22);
    if (this.position.y < groundY) {
      this.position.y = groundY;
      if (this.velocity.y < -1.5) {
        this.velocity.y = -this.velocity.y * 0.38;
      } else {
        this.velocity.y = 0;
      }
      this.velocity.x *= Math.max(0, 1 - dt * 7);
      this.velocity.z *= Math.max(0, 1 - dt * 7);
    }

    // Magnetic attraction when player walks within 3.2 blocks
    const pCenter = new THREE.Vector3(player.position.x, player.position.y + 0.9, player.position.z);
    const dist = this.position.distanceTo(pCenter);
    if (dist < 3.2) {
      this.position.lerp(pCenter, Math.min(1, dt * 11));
      if (dist < 1.25) return 'collected';
    }

    this.mesh.position.set(
      this.position.x,
      this.position.y + Math.sin(this.age * 4) * 0.08,
      this.position.z
    );
    this.mesh.rotation.y = this.age * 2.4;
    return 'active';
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}

/* --------------------------------------------------------------------------
   Mob Entity (Animals, Zombies & Flying Birds)
   -------------------------------------------------------------------------- */
class Mob extends Entity {
  constructor(world, type, rng) {
    const def = MOB_TYPES[type];
    super(world, def.width, def.height);
    this.type = type;
    this.def = def;
    this.rng = rng;

    this.maxHealth = def.maxHealth;
    this.health = def.maxHealth;
    this.dead = false;
    this.deathTimer = 0;

    this.yaw = rng() * Math.PI * 2;
    this.targetYaw = this.yaw;
    this.state = 'idle';
    this.stateTimer = rng() * 3;
    this.panicTimer = 0;
    this.aggroTimer = 0;
    this.attackTimer = 0;
    this.hurtTimer = 0;
    this.walkPhase = rng() * 6;
    this.soundTimer = 6 + rng() * 18;

    // Bird flight orbit parameters
    this.orbitCenter = new THREE.Vector3();
    this.orbitRadius = 12 + rng() * 18;
    this.orbitSpeed = (rng() < 0.5 ? 1 : -1) * (0.28 + rng() * 0.22);
    this.orbitAngle = rng() * Math.PI * 2;
    this.flightAlt = 14 + rng() * 14;

    this.materials = [];
    this.mesh = def.flyingBird ? this.buildBirdModel() : def.humanoid ? this.buildZombieModel() : this.buildModel();
  }

  material(color, emissive = 0x000000) {
    const m = new THREE.MeshLambertMaterial({ color, emissive });
    this.materials.push(m);
    return m;
  }

  box(parent, w, h, l, color, x, y, z, emissive = 0x000000) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), this.material(color, emissive));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  buildHealthBar(group, yOffset, barW = 0.85) {
    this.hpGroup = new THREE.Group();
    this.hpGroup.position.set(0, yOffset, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(barW + 0.06, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x11151c, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
    );
    const fillGeo = new THREE.PlaneGeometry(barW, 0.09);
    fillGeo.translate(barW / 2, 0, 0);
    this.hpFillMat = new THREE.MeshBasicMaterial({
      color: this.def.hostile ? 0xff4433 : 0x48e05c,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.hpFill = new THREE.Mesh(fillGeo, this.hpFillMat);
    this.hpFill.position.set(-barW / 2, 0, 0.01);
    this.hpGroup.add(bg, this.hpFill);
    group.add(this.hpGroup);
  }

  /** Builds a flying Bird model (Eagle, Crow, Parrot) with hinged flapping wings. */
  buildBirdModel() {
    const d = this.def;
    const group = new THREE.Group();

    this.box(group, 0.32, 0.24, 0.56, d.bodyColor, 0, 0.25, 0);        // body
    this.box(group, 0.26, 0.1, 0.34, d.headColor, 0, 0.26, -0.38);     // tail feathers

    const head = new THREE.Group();
    head.position.set(0, 0.34, 0.32);
    this.box(head, 0.24, 0.22, 0.24, d.headColor, 0, 0, 0);
    this.box(head, 0.1, 0.09, 0.18, 0xf5b822, 0, -0.02, 0.18);         // beak
    this.box(head, 0.05, 0.05, 0.02, 0x111111, -0.11, 0.03, 0.12);
    this.box(head, 0.05, 0.05, 0.02, 0x111111, 0.11, 0.03, 0.12);
    group.add(head);
    this.head = head;

    const wSpan = d.wingSpan;
    const wingL = new THREE.Group();
    wingL.position.set(-0.16, 0.32, 0.04);
    const wGeoL = new THREE.BoxGeometry(wSpan, 0.06, 0.36);
    wGeoL.translate(-wSpan / 2, 0, 0);
    wingL.add(new THREE.Mesh(wGeoL, this.material(d.wingColor)));

    const wingR = new THREE.Group();
    wingR.position.set(0.16, 0.32, 0.04);
    const wGeoR = new THREE.BoxGeometry(wSpan, 0.06, 0.36);
    wGeoR.translate(wSpan / 2, 0, 0);
    wingR.add(new THREE.Mesh(wGeoR, this.material(d.wingColor)));

    group.add(wingL, wingR);
    this.wings = [wingL, wingR];
    this.legs = [];
    this.buildHealthBar(group, 0.85, 0.7);
    return group;
  }

  /** Builds a blocky humanoid Zombie OR Tactical Spec-Ops Guard / Armored Boss with Flashlight Vision Cone. */
  buildZombieModel() {
    const d = this.def;
    const group = new THREE.Group();
    const lh = d.legHeight;

    // Torso + tactical armor plate for Spec-Ops Guards & Boss
    this.box(group, d.body.w, d.body.h, d.body.l, d.body.color, 0, lh + d.body.h / 2, 0);
    if (d.tacticalGuard) {
      const vestCol = d.isBoss ? 0xd4af37 : 0x1b2028;
      this.box(group, d.body.w + 0.05, d.body.h * 0.65, d.body.l + 0.05, vestCol, 0, lh + d.body.h * 0.52, 0);
      this.box(group, d.body.w * 0.75, d.body.h * 0.6, 0.16, 0x20262e, 0, lh + d.body.h * 0.52, -d.body.l / 2 - 0.08); // backpack
    }

    // Head (+ Helmet & Glowing Visor + Flashlight Vision Cone for Guards)
    const head = new THREE.Group();
    head.position.set(0, lh + d.body.h + d.head.h / 2, 0);
    this.box(head, d.head.w, d.head.h, d.head.l, d.head.color, 0, 0, 0);
    if (d.tacticalGuard) {
      const helmCol = d.isBoss ? 0x161920 : 0x26323e;
      const visorCol = d.isBoss ? 0xff2222 : 0xffcc22;
      this.box(head, d.head.w + 0.06, d.head.h * 0.45, d.head.l + 0.06, helmCol, 0, d.head.h * 0.32, 0);
      this.box(head, d.head.w * 0.82, 0.12, 0.05, visorCol, 0, 0.04, d.head.l / 2 + 0.02, visorCol);
    } else {
      this.box(head, 0.1, 0.07, 0.03, 0xff2222, -0.11, 0.04, 0.24, 0xaa0000);
      this.box(head, 0.1, 0.07, 0.03, 0xff2222, 0.11, 0.04, 0.24, 0xaa0000);
      this.box(head, 0.2, 0.06, 0.03, 0x263d1e, 0, -0.12, 0.24);
    }
    group.add(head);
    this.head = head;

    // Outstretched Arms (+ Held Rifle & 3D Flashlight Vision Cone for Spec-Ops Guards)
    this.arms = [];
    for (const sx of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(sx * (d.body.w / 2 + 0.12), lh + d.body.h - 0.1, 0);
      const armGeo = new THREE.BoxGeometry(0.22, 0.22, 0.68);
      armGeo.translate(0, 0, 0.26);
      armPivot.add(new THREE.Mesh(armGeo, this.material(d.tacticalGuard ? d.body.color : d.head.color)));
      group.add(armPivot);
      this.arms.push(armPivot);
    }

    if (d.tacticalGuard) {
      // Tactical rifle held in front (+Z) + glowing 3D Flashlight Vision Cone!
      this.box(group, 0.10, 0.12, 0.68, d.isBoss ? 0xd4af37 : 0x3b434e, 0.16, lh + d.body.h - 0.12, 0.52);
      const coneGeo = new THREE.ConeGeometry(1.45, 5.8, 12, 1, true);
      coneGeo.translate(0, -2.9, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: d.isBoss ? 0xff3322 : 0xfff088,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0.16, lh + d.body.h - 0.12, 0.85);
      group.add(cone);
    }

    // 2 Legs
    this.legs = [];
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * (d.body.w * 0.27), lh, 0);
      const geo = new THREE.BoxGeometry(0.24, lh, 0.24);
      geo.translate(0, -lh / 2, 0);
      pivot.add(new THREE.Mesh(geo, this.material(d.legColor)));
      group.add(pivot);
      this.legs.push(pivot);
    }

    this.buildHealthBar(group, d.height + 0.38, d.isBoss ? 1.35 : 0.88);
    return group;
  }

  buildModel() {
    const d = this.def;
    const group = new THREE.Group();
    const lh = d.legHeight;

    this.box(group, d.body.w, d.body.h, d.body.l, d.body.color, 0, lh + d.body.h / 2, 0);

    if (d.patches) {
      this.box(group, d.body.w + 0.02, d.body.h * 0.55, d.body.l * 0.35, d.patches, 0, lh + d.body.h * 0.6, 0.12);
      this.box(group, d.body.w * 0.55, d.body.h * 0.4, d.body.l * 0.3, d.patches, 0.2, lh + d.body.h * 0.5, -0.32);
    }

    this.wings = null;
    if (d.beak) {
      const wL = this.box(group, 0.08, 0.28, 0.42, 0xf0f0f0, -d.body.w / 2 - 0.04, lh + d.body.h * 0.55, 0);
      const wR = this.box(group, 0.08, 0.28, 0.42, 0xf0f0f0, d.body.w / 2 + 0.04, lh + d.body.h * 0.55, 0);
      this.wings = [wL, wR];
    }

    if (d.antlers) {
      this.box(group, 0.32, 0.45, 0.32, d.body.color, 0, lh + d.body.h + 0.1, d.body.l / 2 - 0.15);
      this.box(group, 0.18, 0.22, 0.14, 0xf5eee4, 0, lh + d.body.h * 0.85, -d.body.l / 2 - 0.05);
    }

    const head = new THREE.Group();
    head.position.set(0, d.head.y, d.head.z);
    group.add(head);
    const hd = d.head;
    this.box(head, hd.w, hd.h, hd.l, hd.color, 0, 0, 0);

    const front = hd.l / 2 + 0.01;
    const eyeColor = d.hostile ? 0xffcc22 : 0x111111;
    this.box(head, 0.09, 0.09, 0.03, eyeColor, -hd.w * 0.28, hd.h * 0.12, front);
    this.box(head, 0.09, 0.09, 0.03, eyeColor, hd.w * 0.28, hd.h * 0.12, front);

    if (d.snout) {
      this.box(head, 0.3, 0.2, 0.1, d.snout, 0, -hd.h * 0.15, front + 0.04);
      this.box(head, 0.05, 0.05, 0.02, 0x6b3a3a, -0.07, -hd.h * 0.15, front + 0.1);
      this.box(head, 0.05, 0.05, 0.02, 0x6b3a3a, 0.07, -hd.h * 0.15, front + 0.1);
    } else if (d.woolCap) {
      this.box(head, hd.w + 0.06, hd.h * 0.35, hd.l * 0.7, d.body.color, 0, hd.h * 0.4, -hd.l * 0.12);
    } else if (d.horns) {
      this.box(head, 0.32, 0.2, 0.1, 0xd8c3a8, 0, -hd.h * 0.2, front + 0.04);
      this.box(head, 0.09, 0.24, 0.09, 0xe5dec9, -hd.w / 2 - 0.03, hd.h * 0.35, -0.05);
      this.box(head, 0.09, 0.24, 0.09, 0xe5dec9, hd.w / 2 + 0.03, hd.h * 0.35, -0.05);
    } else if (d.beak) {
      this.box(head, 0.16, 0.1, 0.16, 0xf2b024, 0, -0.02, front + 0.07);
      this.box(head, 0.1, 0.12, 0.1, 0xd92b2b, 0, -0.14, front + 0.04);
      this.box(head, 0.08, 0.14, 0.22, 0xd92b2b, 0, hd.h / 2 + 0.05, 0);
    } else if (d.antlers) {
      this.box(head, 0.22, 0.18, 0.16, 0x8c5c32, 0, -0.08, front + 0.06);
      for (const sx of [-1, 1]) {
        this.box(head, 0.06, 0.38, 0.06, 0xd8c5a3, sx * 0.16, hd.h / 2 + 0.18, -0.04);
        this.box(head, 0.22, 0.06, 0.06, 0xd8c5a3, sx * 0.24, hd.h / 2 + 0.28, 0.04);
        this.box(head, 0.06, 0.2, 0.06, 0xd8c5a3, sx * 0.32, hd.h / 2 + 0.38, 0.04);
      }
    } else if (d.wolfFeatures) {
      this.box(head, 0.24, 0.2, 0.26, 0xb8bfc9, 0, -0.08, front + 0.11);
      this.box(head, 0.12, 0.18, 0.08, 0x707780, -0.16, hd.h / 2 + 0.08, -0.06);
      this.box(head, 0.12, 0.18, 0.08, 0x707780, 0.16, hd.h / 2 + 0.08, -0.06);
      this.box(group, 0.16, 0.18, 0.55, 0x7d848d, 0, lh + d.body.h * 0.72, -d.body.l / 2 - 0.22);
    } else if (d.bearFeatures) {
      this.box(head, 0.34, 0.26, 0.24, 0x704c32, 0, -0.1, front + 0.1);
      this.box(head, 0.16, 0.16, 0.1, 0x3b2415, -0.24, hd.h / 2 + 0.06, -0.05);
      this.box(head, 0.16, 0.16, 0.1, 0x3b2415, 0.24, hd.h / 2 + 0.06, -0.05);
    }
    this.head = head;

    this.legs = [];
    const legCoords = d.twoLegs ? [[-1, 0], [1, 0]] : [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const legW = d.twoLegs ? 0.1 : d.bearFeatures ? 0.28 : 0.21;
    for (const [sx, sz] of legCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * (d.body.w / 2 - legW * 0.6), lh, sz * (d.body.l / 2 - 0.18));
      const geo = new THREE.BoxGeometry(legW, lh, legW);
      geo.translate(0, -lh / 2, 0);
      const legMesh = new THREE.Mesh(geo, this.material(d.legColor));
      legMesh.castShadow = true;
      legMesh.receiveShadow = true;
      pivot.add(legMesh);
      group.add(pivot);
      this.legs.push(pivot);
    }

    this.buildHealthBar(group, d.height + 0.45, d.bearFeatures ? 1.15 : 0.85);
    return group;
  }

  /* ------------------------------------------------------------------ AI */

  isDangerAhead(fx, fz) {
    const w = this.world, p = this.position;
    const ax = Math.floor(p.x + fx * 0.9), az = Math.floor(p.z + fz * 0.9);
    const y = Math.floor(p.y + 0.01);
    if (!w.inBounds(ax, 0, az)) return true;
    if (!this.inWater && (w.getBlock(ax, y, az) === BLOCK.WATER || w.getBlock(ax, y - 1, az) === BLOCK.WATER)) return true;
    return !w.isSolid(ax, y, az) && !w.isSolid(ax, y - 1, az) && !w.isSolid(ax, y - 2, az);
  }

  update(dt, player, camera, sound) {
    if (this.dead) {
      this.deathTimer -= dt;
      if (this.def.flyingBird) {
        this.velocity.y -= 22 * dt;
        this.position.addScaledVector(this.velocity, dt);
        this.mesh.position.copy(this.position);
        this.mesh.rotation.x += dt * 6;
      } else {
        this.mesh.rotation.z = Math.min(Math.PI / 2, (1 - this.deathTimer / 0.8) * (Math.PI / 2));
        this.mesh.position.y -= dt * 0.35;
      }
      const alpha = Math.max(0, this.deathTimer / 0.8);
      for (const m of this.materials) {
        m.transparent = true;
        m.opacity = alpha;
      }
      this.hpGroup.visible = false;
      return this.deathTimer > 0;
    }

    const d = this.def;
    const distToPlayer = Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z);
    const cullDist = ((this.world && this.world.renderDistance ? this.world.renderDistance : 4) + 1) * CHUNK_SIZE;
    if (distToPlayer > cullDist) {
      this.mesh.visible = false;
      this.hpGroup.visible = false;
      return true;
    }
    this.mesh.visible = true;

    // Flying Bird orbit & wing-flapping AI
    if (d.flyingBird) {
      this.orbitAngle += this.orbitSpeed * dt;
      const tx = this.orbitCenter.x + Math.cos(this.orbitAngle) * this.orbitRadius;
      const tz = this.orbitCenter.z + Math.sin(this.orbitAngle) * this.orbitRadius;
      const groundY = Math.max(WATER_LEVEL, this.world.getSurfaceHeight(Math.floor(tx), Math.floor(tz)));
      const ty = groundY + this.flightAlt + Math.sin(this.orbitAngle * 2) * 2.2;

      const dx = tx - this.position.x, dy = ty - this.position.y, dz = tz - this.position.z;
      this.position.x += dx * Math.min(1, dt * 2.5);
      this.position.y += dy * Math.min(1, dt * 2.0);
      this.position.z += dz * Math.min(1, dt * 2.5);
      this.yaw = Math.atan2(dx, dz);

      this.walkPhase += dt * 14;
      const flap = Math.sin(this.walkPhase) * 0.58;
      this.wings[0].rotation.z = flap;
      this.wings[1].rotation.z = -flap;

      this.mesh.position.copy(this.position);
      this.mesh.rotation.set(0, this.yaw, -this.orbitSpeed * 0.45);
    } else {
      const v = this.velocity, rng = this.rng;
      const toPlayerX = player.position.x - this.position.x;
      const toPlayerY = player.position.y - this.position.y;
      const toPlayerZ = player.position.z - this.position.z;

      this.attackTimer = Math.max(0, this.attackTimer - dt);
      this.aggroTimer = Math.max(0, this.aggroTimer - dt);
      this.panicTimer = Math.max(0, this.panicTimer - dt);

      // Stealth crouching behind cover or inside hollow bushes reduces enemy detection range by 55%!
      const stealthFactor = player.crouching ? 0.45 : 1.0;
      const effectiveAggro = d.aggroRange ? d.aggroRange * stealthFactor : 15;
      const isChasing = d.hostile && (distToPlayer <= effectiveAggro || this.aggroTimer > 0);

      if (isChasing) {
        this.state = 'chase';
        this.targetYaw = Math.atan2(toPlayerX, toPlayerZ);
        if (distToPlayer <= d.attackRange && Math.abs(toPlayerY) < 2.2 && this.attackTimer <= 0) {
          this.attackTimer = d.attackCooldown;
          if (this.onGround) v.y = 4.2;
          player.takeDamage(d.attackDamage, this.position);
          sound.playMob(this.type, this.position, true);
        }
      } else {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (rng() < 0.65) {
            this.state = 'walk';
            this.targetYaw = this.yaw + (rng() - 0.5) * Math.PI * 1.6;
            this.stateTimer = 2 + rng() * 5;
          } else {
            this.state = 'idle';
            this.stateTimer = 1.5 + rng() * 3.5;
          }
        }
      }

      const diff = Math.atan2(Math.sin(this.targetYaw - this.yaw), Math.cos(this.targetYaw - this.yaw));
      this.yaw += diff * Math.min(1, dt * (isChasing ? 7 : 4));
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);

      let moving = (this.state === 'walk' || this.state === 'chase') && Math.abs(diff) < 1.35;
      if (moving && !isChasing && this.panicTimer <= 0 && this.isDangerAhead(fx, fz)) {
        this.targetYaw = this.yaw + Math.PI * (0.6 + rng() * 0.8);
        moving = false;
      }

      const topSpeed = isChasing ? d.chaseSpeed : d.speed * (this.panicTimer > 0 ? 2.1 : 1);
      const speed = moving ? topSpeed : 0;
      const a = Math.min(1, (this.onGround || this.inWater ? 10 : 2.5) * dt);
      v.x += (fx * speed - v.x) * a;
      v.z += (fz * speed - v.z) * a;

      if (this.inWater) v.y = Math.max(-3, Math.min(2.2, v.y + 6 * dt));
      else v.y = Math.max(v.y - 28 * dt, -50);

      if (moving && this.hitWall && (this.onGround || this.inWater)) v.y = 8.3;

      this.integrate(dt);
      this.updateWaterState();
      if (this.position.y < -10) this.position.y = this.world.height;

      const hs = Math.hypot(v.x, v.z);
      this.walkPhase += hs * dt * 7.5;
      const swing = Math.sin(this.walkPhase) * Math.min(1.2, hs / d.speed) * 0.72;
      if (this.legs.length === 2) {
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
      } else if (this.legs.length === 4) {
        this.legs[0].rotation.x = this.legs[3].rotation.x = swing;
        this.legs[1].rotation.x = this.legs[2].rotation.x = -swing;
      }
      if (this.arms) {
        const armWave = Math.sin(performance.now() * 0.005 + this.walkPhase) * 0.12;
        this.arms[0].rotation.x = armWave;
        this.arms[1].rotation.x = -armWave;
      }
      if (this.wings) {
        const flap = (!this.onGround || hs > 1.2) ? Math.abs(Math.sin(performance.now() * 0.018)) * 0.65 : 0;
        this.wings[0].rotation.z = flap;
        this.wings[1].rotation.z = -flap;
      }

      this.head.rotation.x = this.state === 'idle' ? Math.sin(performance.now() / 900 + this.walkPhase) * 0.14 + 0.1 : 0;
      this.mesh.position.copy(this.position);
      this.mesh.rotation.y = this.yaw;
    }

    // Billboard health bar
    const ratio = Math.max(0, Math.min(1, this.health / this.maxHealth));
    this.hpFill.scale.x = Math.max(0.001, ratio);
    if (!d.hostile) {
      this.hpFillMat.color.setHex(ratio > 0.5 ? 0x48e05c : ratio > 0.25 ? 0xf5b82e : 0xff4433);
    }
    this.hpGroup.visible = distToPlayer < 28 || this.health < this.maxHealth;
    if (this.hpGroup.visible && camera) {
      this.hpGroup.lookAt(camera.position);
    }

    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      if (this.hurtTimer <= 0) {
        this.materials.forEach((m) => m.emissive.setHex(0x000000));
      }
    }

    this.soundTimer -= dt;
    if (this.soundTimer <= 0) {
      this.soundTimer = 8 + this.rng() * 18;
      sound.playMob(this.type, this.position, false);
    }
    return true;
  }

  takeDamage(amount, fromPosition, sound) {
    if (this.dead) return { killed: false, mob: this };
    this.health = Math.max(0, this.health - amount);
    this.hurtTimer = 0.26;
    this.materials.forEach((m) => m.emissive.setHex(0x991111));

    const dx = this.position.x - fromPosition.x;
    const dz = this.position.z - fromPosition.z;
    const len = Math.hypot(dx, dz) || 1;
    const knock = Math.min(9, 4.5 + amount * 0.05);
    this.velocity.set((dx / len) * knock, 4.6, (dz / len) * knock);

    if (this.def.hostile) {
      this.aggroTimer = 16;
      this.state = 'chase';
    } else if (!this.def.flyingBird) {
      this.state = 'walk';
      this.targetYaw = Math.atan2(dx, dz);
      this.stateTimer = 3.5;
      this.panicTimer = 3.5;
    }

    sound.playMob(this.type, this.position, true);

    if (this.health <= 0) {
      this.dead = true;
      this.deathTimer = 0.85;
      return { killed: true, mob: this };
    }
    return { killed: false, mob: this };
  }

  dispose() {
    this.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.materials.forEach((m) => m.dispose());
    this.hpFillMat.dispose();
  }
}

class MobManager {
  constructor(scene, world, sound) {
    this.scene = scene;
    this.world = world;
    this.sound = sound;
    this.mobs = [];
    this.drops = [];
    this.peacefulMode = false;
    this.onLootCollected = null;
  }

  /** Enables or disables Gun-Free Peaceful Mode (removes all hostile mobs, keeps friendly animals). */
  setPeacefulMode(enabled) {
    this.peacefulMode = !!enabled;
    if (this.peacefulMode) {
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        if (m.def && m.def.hostile) {
          this.scene.remove(m.mesh);
          m.dispose();
          this.mobs.splice(i, 1);
        }
      }
    }
  }

  spawn(seed, count = 44, center = null) {
    this.clear();
    const rng = mulberry32(seed ^ 0x5bd1e995);
    const w = this.world;
    const cx = center ? center.x : 0;
    const cz = center ? center.z : 0;

    const landRoster = [
      'cow', 'sheep', 'pig', 'chicken', 'deer',
      'cow', 'sheep', 'pig', 'chicken', 'deer',
      'wolf', 'bear', 'cow', 'deer',
    ];
    const birdRoster = ['eagle', 'crow', 'parrot'];

    // 1. Spawn land animals around the player & world
    let attempts = 0;
    const landTarget = Math.max(18, count - 18);
    while (this.mobs.length < landTarget && attempts++ < 1500) {
      const type = landRoster[this.mobs.length % landRoster.length];
      const isHostile = MOB_TYPES[type].hostile;
      if (this.peacefulMode && isHostile) continue;
      const angle = rng() * Math.PI * 2;
      const minD = isHostile ? 18 : 8;
      const maxD = isHostile ? 85 : 70;
      const dist = minD + rng() * (maxD - minD);
      const x = Math.floor(cx + Math.cos(angle) * dist);
      const z = Math.floor(cz + Math.sin(angle) * dist);

      const y = w.getSurfaceHeight(x, z);
      const ground = w.getBlock(x, y, z);
      if (ground === BLOCK.WATER || y <= WATER_LEVEL) continue;
      if (w.isSolid(x, y + 1, z) || w.isSolid(x, y + 2, z)) continue;

      const mob = new Mob(w, type, rng);
      mob.position.set(x + 0.5, y + 1, z + 0.5);
      mob.mesh.position.copy(mob.position);
      this.scene.add(mob.mesh);
      this.mobs.push(mob);
    }

    // 2. Spawn Zombies in the Abandoned City (skipped in Peaceful Mode)
    const city = w.landmarks && w.landmarks.find((l) => l.name === 'Abandoned City');
    const cityX = city ? city.x : 135;
    const cityZ = city ? city.z : 135;
    let zombiesSpawned = 0;
    attempts = 0;
    while (!this.peacefulMode && zombiesSpawned < 10 && attempts++ < 400) {
      const x = cityX + Math.floor((rng() - 0.5) * 70);
      const z = cityZ + Math.floor((rng() - 0.5) * 70);
      const y = w.getSurfaceHeight(x, z);
      if (w.isSolid(x, y + 1, z) || w.isSolid(x, y + 2, z)) continue;
      const zomb = new Mob(w, 'zombie', rng);
      zomb.position.set(x + 0.5, y + 1, z + 0.5);
      zomb.mesh.position.copy(zomb.position);
      this.scene.add(zomb.mesh);
      this.mobs.push(zomb);
      zombiesSpawned++;
    }

    // 3. Spawn flocks of Flying Birds (Eagles, Crows, Parrots) circling in the sky
    for (let i = 0; i < 10; i++) {
      const bType = birdRoster[i % birdRoster.length];
      const bird = new Mob(w, bType, rng);
      const ox = bType === 'crow' && i % 2 === 0 ? cityX : cx + (rng() - 0.5) * 90;
      const oz = bType === 'crow' && i % 2 === 0 ? cityZ : cz + (rng() - 0.5) * 90;
      const gy = Math.max(WATER_LEVEL, w.getSurfaceHeight(Math.floor(ox), Math.floor(oz)));
      bird.orbitCenter.set(ox, gy + bird.flightAlt, oz);
      bird.position.set(
        ox + Math.cos(bird.orbitAngle) * bird.orbitRadius,
        gy + bird.flightAlt,
        oz + Math.sin(bird.orbitAngle) * bird.orbitRadius
      );
      bird.mesh.position.copy(bird.position);
      this.scene.add(bird.mesh);
      this.mobs.push(bird);
    }
  }

  spawnLootDrop(mob) {
    const d = mob.def.drop;
    if (!d) return;
    const dropPos = mob.position.clone();
    dropPos.y += 0.4;
    const drop = new LootDrop(this.scene, this.world, dropPos, { ...d, mobName: mob.def.name });
    this.drops.push(drop);
  }

  /** Alerts nearby Spec-Ops Guards & Zombies to investigate gunfire at `pos`. */
  alertGuardsAt(pos, radius = 52) {
    for (const mob of this.mobs) {
      if (mob.dead || !mob.def.hostile) continue;
      const dist = Math.hypot(mob.position.x - pos.x, mob.position.z - pos.z);
      if (dist <= radius) {
        mob.targetYaw = Math.atan2(pos.x - mob.position.x, pos.z - mob.position.z);
        mob.state = 'walk';
        mob.stateTimer = 5.5;
        if (dist <= 30) mob.aggroTimer = Math.max(mob.aggroTimer, 6.5);
      }
    }
  }

  /** Apply radial explosion damage and knockback to all mobs within `radius`. */
  applyExplosionDamage(center, radius, maxDamage, onHitCallback) {
    for (const mob of this.mobs) {
      if (mob.dead) continue;
      const dist = mob.position.distanceTo(center);
      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        const dmg = Math.round(maxDamage * (0.35 + 0.65 * falloff));
        const res = mob.takeDamage(dmg, center, this.sound);
        if (res.killed) this.spawnLootDrop(mob);
        if (onHitCallback) onHitCallback(res);
      }
    }
  }

  clear() {
    for (const mob of this.mobs) {
      this.scene.remove(mob.mesh);
      mob.dispose();
    }
    this.mobs = [];
    for (const drop of this.drops) drop.dispose();
    this.drops = [];
  }

  update(dt, player, camera) {
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const mob = this.mobs[i];
      const alive = mob.update(dt, player, camera, this.sound);
      if (!alive) {
        this.scene.remove(mob.mesh);
        mob.dispose();
        this.mobs.splice(i, 1);
      }
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      const status = drop.update(dt, player);
      if (status === 'collected') {
        if (this.onLootCollected) this.onLootCollected(drop.payload);
        drop.dispose();
        this.drops.splice(i, 1);
      } else if (status === 'expired') {
        drop.dispose();
        this.drops.splice(i, 1);
      }
    }
  }

  raycast(origin, dir, maxDistance) {
    let best = null;
    for (const mob of this.mobs) {
      if (mob.dead || !mob.mesh.visible) continue;
      const t = mob.rayIntersect(origin, dir, maxDistance);
      if (t !== null && (!best || t < best.t)) best = { mob, t };
    }
    return best;
  }

  anyIntersects(bx, by, bz) {
    return this.mobs.some((m) => !m.dead && m.intersectsBlock(bx, by, bz));
  }

  serialize() {
    return this.mobs.filter((m) => !m.dead).map((m) => ({
      type: m.type,
      x: m.position.x,
      y: m.position.y,
      z: m.position.z,
      yaw: m.yaw,
      health: m.health,
    }));
  }

  deserialize(list, seed) {
    this.clear();
    const rng = mulberry32((seed || 1) ^ 0x5bd1e995);
    for (const s of list) {
      if (!MOB_TYPES[s.type]) continue;
      const mob = new Mob(this.world, s.type, rng);
      mob.position.set(s.x, s.y, s.z);
      mob.orbitCenter.set(s.x, s.y, s.z);
      mob.yaw = mob.targetYaw = s.yaw || 0;
      if (typeof s.health === 'number') mob.health = Math.max(1, Math.min(mob.maxHealth, s.health));
      mob.mesh.position.copy(mob.position);
      mob.mesh.rotation.y = mob.yaw;
      this.scene.add(mob.mesh);
      this.mobs.push(mob);
    }
  }
}
