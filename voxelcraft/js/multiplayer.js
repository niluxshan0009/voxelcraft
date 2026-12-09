/* ==========================================================================
   multiplayer.js – Peer-to-Peer Online Multiplayer (PeerJS WebRTC + Local
                    BroadcastChannel), Tactical Avatar Overhaul & Mission Mode:
                    1. CRITICAL FIX – Forward-Aligned 3D Weapon Pivot:
                       Remote players' equipped weapons are mounted on a
                       dedicated shoulder/chest `weaponAimPivot` aligned
                       strictly along `-Z` (the avatar's forward vector) with
                       exact pitch & yaw tracking, two-handed/one-handed grip
                       stances, visible recoil kick, true barrel-tip muzzle
                       flashes, and ejecting brass shell casings.
                    2. Overhauled 3D Friend Avatars & True Visual Crouching:
                       Tactical helmet, front glowing visor goggles, chest
                       plate-carrier vest with mag pouches, shoulder pads,
                       3D backpack, natural walking/sprinting/jumping pose,
                       low 1-block visual crouch posture, and smart nametags
                       (distance scaling, wall occlusion in PvP, hidden in
                       Hide & Seek, and teammate chevron in Co-op).
                    3. Tactical Cover & Mission Arena Mode:
                       - Mission A: "Co-op Spec-Ops Raid" (Infiltrate compound,
                         steal 3 Secret Intel Briefcases, defeat Patrolling
                         Flashlight Guards & Armored Boss Guard, and survive
                         30s in the Green Smoke Extraction Zone).
                       - Mission B: "Friends Hide & Seek / Manhunt" (20s
                         blind prep countdown, hidden nametags, 1-block secret
                         vents & hollow bushes/trees, and 3 Decoy Beacons).
   ========================================================================== */
'use strict';

const MP_MAX_PLAYERS = 6;
const MP_PEER_PREFIX = 'voxelcraft-p2p-room-';

const EMOTE_DEFS = Object.freeze({
  dance: { id: 'dance', key: '1', icon: '💃', name: 'Party Dance', duration: 3.6 },
  wave: { id: 'wave', key: '2', icon: '👋', name: 'Friendly Wave', duration: 2.6 },
  backflip: { id: 'backflip', key: '3', icon: '🤸', name: '360° Backflip', duration: 1.4 },
  victory: { id: 'victory', key: '4', icon: '🏆', name: 'Victory Fist-Pump', duration: 3.0 },
  laugh: { id: 'laugh', key: '5', icon: '😂', name: 'Belly Laugh', duration: 2.8 },
});

const EMOTE_ORDER = ['dance', 'wave', 'backflip', 'victory', 'laugh'];
const ONE_HANDED_WEAPONS = new Set(['pistol', 'c4', 'grapple', 'portalgun', 'katana']);

const AVATAR_PALETTES = [
  { shirt: 0x2f7dd1, pants: 0x233142, skin: 0xf1c29b, helmet: 0x1f3a5c, visor: 0x33eeff, accent: '#4da6ff' },
  { shirt: 0xd9483b, pants: 0x2b2626, skin: 0xe6b48a, helmet: 0x4a1e1b, visor: 0xffaa33, accent: '#ff6b5b' },
  { shirt: 0x3ca35c, pants: 0x24332a, skin: 0xf4caa7, helmet: 0x1e462c, visor: 0x77ff99, accent: '#5ce080' },
  { shirt: 0xd99b26, pants: 0x2f2b22, skin: 0xd9a17c, helmet: 0x4d3812, visor: 0xffee55, accent: '#ffd24d' },
  { shirt: 0x8e44ad, pants: 0x262030, skin: 0xf0c4a0, helmet: 0x3b1c4a, visor: 0xe088ff, accent: '#c97bff' },
  { shirt: 0x22a6b3, pants: 0x1e2d33, skin: 0xe8b892, helmet: 0x15454a, visor: 0x55ffff, accent: '#4deeea' },
];

/* --------------------------------------------------------------------------
   RemotePlayer – Tactical 3D Avatar, Forward-Aligned Weapon Pivot & Stances
   -------------------------------------------------------------------------- */
class RemotePlayer {
  constructor(scene, world, id, info = {}, paletteIdx = 0) {
    this.scene = scene;
    this.world = world;
    this.id = id;
    this.name = (info.name || 'Player').slice(0, 18);
    this.isHost = !!info.isHost;
    this.isAiHider = !!info.isAiHider;
    this.palette = AVATAR_PALETTES[paletteIdx % AVATAR_PALETTES.length];

    this.position = new THREE.Vector3(info.x || 0, info.y || 20, info.z || 10);
    this.targetPos = this.position.clone();
    this.yaw = info.yaw || 0;
    this.targetYaw = this.yaw;
    this.pitch = info.pitch || 0;
    this.targetPitch = this.pitch;

    this.health = typeof info.health === 'number' ? info.health : 100;
    this.maxHealth = 100;
    this.kills = info.kills || 0;
    this.deaths = info.deaths || 0;
    this.pingMs = 16 + Math.floor(Math.random() * 12);

    this.weapon = info.weapon !== undefined ? info.weapon : 'rifle';
    this.blockId = info.blockId || BLOCK.GRASS;
    this.crouching = !!info.crouching;
    this.crouchLerp = this.crouching ? 1 : 0;
    this.vehicleType = info.vehicleType || null;
    this.vehiclePitch = 0;
    this.vehicleRoll = 0;
    this.roleTag = ''; // e.g. 'HUNTER' | 'HIDER' | ''

    // Active 3D Emote, Recoil & Grapple rope state
    this.activeEmote = null;
    this.emoteTimer = 0;
    this.emoteDuration = 0;
    this.recoilKick = 0;
    this.grappleTarget = null;
    this.grappleTimer = 0;

    this.walkPhase = 0;
    this.swingPhase = 0;
    this.hurtTimer = 0;
    this.muzzleTimer = 0;
    this.lastSeen = performance.now();
    this._coopMode = false;
    this.isSpeaking = false;
    this.propDisguiseType = null;
    this.propDisguiseMesh = null;
    this.carryingLootBag = false;
    this._headWorld = new THREE.Vector3();
    this._toHead = new THREE.Vector3();

    this.materials = [];
    this.root = new THREE.Group();
    this.buildAvatar();
    this.buildHeldModels();
    this.buildNameTag();
    this.buildRemoteAircraft();
    this.buildRemoteGrappleLine();

    this.root.position.copy(this.position);
    this.scene.add(this.root);
    this.setEquipped(this.weapon, this.blockId);
  }

  part(parent, w, h, d, color, x, y, z, emissive = 0x000000) {
    const mat = new THREE.MeshLambertMaterial({ color, emissive });
    this.materials.push(mat);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  buildAvatar() {
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);
    const pal = this.palette;

    // 1. Legs with knee pads & tactical boots (front is -Z)
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.13, 0.72, 0);
    this.part(this.leftLegPivot, 0.23, 0.72, 0.24, pal.pants, 0, -0.36, 0);
    this.part(this.leftLegPivot, 0.19, 0.14, 0.05, 0x1c222a, 0, -0.34, -0.13); // front knee pad (-Z)
    this.part(this.leftLegPivot, 0.24, 0.14, 0.28, 0x181b20, 0, -0.66, -0.02); // boot toe (-Z)

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.13, 0.72, 0);
    this.part(this.rightLegPivot, 0.23, 0.72, 0.24, pal.pants, 0, -0.36, 0);
    this.part(this.rightLegPivot, 0.19, 0.14, 0.05, 0x1c222a, 0, -0.34, -0.13);
    this.part(this.rightLegPivot, 0.24, 0.14, 0.28, 0x181b20, 0, -0.66, -0.02);

    // 2. Torso, Front Plate-Carrier Chest Vest & Rear 3D Tactical Backpack
    this.torso = new THREE.Group();
    this.torso.position.set(0, 1.08, 0);
    this.part(this.torso, 0.52, 0.72, 0.28, pal.shirt, 0, 0, 0);
    this.part(this.torso, 0.55, 0.48, 0.32, 0x222830, 0, -0.02, 0); // plate carrier vest
    // 3 front magazine pouches on -Z chest so front side is unmistakable
    for (const px of [-0.15, 0, 0.15]) {
      this.part(this.torso, 0.11, 0.16, 0.06, 0x323a45, px, -0.10, -0.18);
    }
    // Tactical Rucksack / Backpack on +Z back
    this.part(this.torso, 0.40, 0.48, 0.18, 0x262e38, 0, 0.02, 0.22);
    this.part(this.torso, 0.32, 0.18, 0.06, pal.helmet, 0, 0.12, 0.32);

    // 3. Head, Tactical Helmet & Front Glowing Visor Goggles (-Z is forward!)
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 1.44, 0);
    this.part(this.headPivot, 0.46, 0.46, 0.46, pal.skin, 0, 0.23, 0);
    // Tactical Helmet shell, front brim (-Z) & side ear-pro rails
    this.part(this.headPivot, 0.51, 0.20, 0.51, pal.helmet, 0, 0.39, 0);
    this.part(this.headPivot, 0.49, 0.26, 0.24, pal.helmet, 0, 0.26, 0.14); // rear helmet guard
    // Front Tactical Visor Goggles at z = -0.245 (instantly shows facing direction!)
    this.part(this.headPivot, 0.42, 0.14, 0.05, 0x161a20, 0, 0.25, -0.23);
    this.part(this.headPivot, 0.36, 0.09, 0.04, pal.visor, 0, 0.25, -0.245, pal.visor);

    // 4. Left & Right Arms with Shoulder Armor Pads
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.37, 1.38, 0);
    this.part(this.leftArmPivot, 0.24, 0.18, 0.25, pal.helmet, -0.01, -0.06, 0); // shoulder pad
    this.part(this.leftArmPivot, 0.21, 0.50, 0.22, pal.shirt, 0, -0.22, 0);
    this.part(this.leftArmPivot, 0.19, 0.20, 0.20, 0x22262e, 0, -0.52, 0); // tactical glove

    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.37, 1.38, 0);
    this.part(this.rightArmPivot, 0.24, 0.18, 0.25, pal.helmet, 0.01, -0.06, 0);
    this.part(this.rightArmPivot, 0.21, 0.50, 0.22, pal.shirt, 0, -0.22, 0);
    this.part(this.rightArmPivot, 0.19, 0.20, 0.20, 0x22262e, 0, -0.52, 0);

    this.bodyRoot.add(
      this.leftLegPivot,
      this.rightLegPivot,
      this.torso,
      this.headPivot,
      this.leftArmPivot,
      this.rightArmPivot
    );
  }

  /**
   * CRITICAL FIX: Dedicated `weaponAimPivot` mounted directly on `this.bodyRoot`
   * at shoulder/chest height `(0.20, 1.24, -0.24)`.
   * Every weapon inside `weaponAimPivot` has its stock at `z > 0` and its barrel
   * pointing strictly FORWARD along `-Z` (`z = -0.25` to `-0.88`), so it ALWAYS
   * points forward away from the avatar in the exact direction `(yaw, pitch)`.
   */
  buildHeldModels() {
    this.weaponAimPivot = new THREE.Group();
    this.weaponAimPivot.position.set(0.20, 1.24, -0.24);
    this.bodyRoot.add(this.weaponAimPivot);

    this.heldModels = {};
    const addBox = (grp, w, h, l, col, x, y, z, emissive = 0x000000) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, l),
        new THREE.MeshLambertMaterial({ color: col, emissive })
      );
      m.position.set(x, y, z);
      m.castShadow = true;
      grp.add(m);
      return m;
    };

    // 1. Pistol (grip at z=0, slide & barrel pointing forward along -Z to z=-0.38)
    const pistol = new THREE.Group();
    addBox(pistol, 0.075, 0.15, 0.085, 0x5c3c24, 0, -0.07, -0.02); // grip
    addBox(pistol, 0.08, 0.085, 0.34, 0xd4dce6, 0, 0.04, -0.16);   // slide forward (-Z)
    addBox(pistol, 0.02, 0.02, 0.02, 0xff4422, 0, 0.095, -0.31, 0x992200); // front sight
    pistol.userData = {
      muzzle: new THREE.Vector3(0, 0.045, -0.36),
      eject: new THREE.Vector3(0.05, 0.06, -0.14),
    };
    this.weaponAimPivot.add(pistol);
    this.heldModels.pistol = pistol;

    // 2. SMG (receiver & suppressor pointing forward along -Z to z=-0.56)
    const smg = new THREE.Group();
    addBox(smg, 0.06, 0.04, 0.18, 0x454e59, 0, 0.03, 0.08);        // rear stock (+Z)
    addBox(smg, 0.085, 0.11, 0.34, 0x2f353d, 0, 0.03, -0.14);      // receiver
    addBox(smg, 0.055, 0.22, 0.07, 0x3e4650, 0, -0.12, -0.20);     // front vertical mag
    addBox(smg, 0.045, 0.045, 0.24, 0x1c2026, 0, 0.035, -0.42);    // front suppressor (-Z)
    smg.userData = {
      muzzle: new THREE.Vector3(0, 0.035, -0.56),
      eject: new THREE.Vector3(0.06, 0.05, -0.16),
    };
    this.weaponAimPivot.add(smg);
    this.heldModels.smg = smg;

    // 3. Assault Rifle (stock at +Z, barrel pointing forward along -Z to z=-0.76)
    const rifle = new THREE.Group();
    addBox(rifle, 0.075, 0.11, 0.22, 0x2e343c, 0, 0.01, 0.12);     // rear stock (+Z)
    addBox(rifle, 0.065, 0.13, 0.075, 0x23272d, 0, -0.08, -0.02);  // pistol grip
    addBox(rifle, 0.09, 0.11, 0.36, 0x4e5763, 0, 0.03, -0.16);     // receiver
    addBox(rifle, 0.06, 0.11, 0.10, 0x20242a, 0, 0.11, -0.14);     // holographic optic
    addBox(rifle, 0.06, 0.20, 0.09, 0x2c3138, 0, -0.11, -0.24);    // curved magazine
    addBox(rifle, 0.078, 0.09, 0.26, 0x333942, 0, 0.03, -0.44);    // front handguard
    addBox(rifle, 0.04, 0.04, 0.24, 0x9aa4b0, 0, 0.035, -0.66);    // front barrel (-Z)
    rifle.userData = {
      muzzle: new THREE.Vector3(0, 0.035, -0.80),
      eject: new THREE.Vector3(0.06, 0.05, -0.18),
    };
    this.weaponAimPivot.add(rifle);
    this.heldModels.rifle = rifle;

    // 4. Shotgun (wood stock at +Z, twin barrel & pump pointing forward along -Z to z=-0.76)
    const shotgun = new THREE.Group();
    addBox(shotgun, 0.08, 0.11, 0.24, 0x7a4b22, 0, -0.02, 0.12);   // wood stock (+Z)
    addBox(shotgun, 0.09, 0.10, 0.28, 0x454d57, 0, 0.03, -0.12);   // receiver
    addBox(shotgun, 0.08, 0.075, 0.24, 0x8c582b, 0, 0.01, -0.40);  // wood pump handle
    addBox(shotgun, 0.05, 0.05, 0.54, 0x8f99a6, 0, 0.06, -0.48);   // long top barrel (-Z)
    shotgun.userData = {
      muzzle: new THREE.Vector3(0, 0.06, -0.78),
      eject: new THREE.Vector3(0.06, 0.05, -0.14),
    };
    this.weaponAimPivot.add(shotgun);
    this.heldModels.shotgun = shotgun;

    // 5. Sniper Rifle & Golden 1-Shot Sniper (barrel pointing forward along -Z to z=-0.94)
    const buildRemoteSniper = (bodyCol, barrelCol, scopeCol) => {
      const sn = new THREE.Group();
      addBox(sn, 0.075, 0.11, 0.26, bodyCol, 0, -0.01, 0.14);      // stock (+Z)
      addBox(sn, 0.085, 0.10, 0.40, bodyCol, 0, 0.02, -0.16);      // chassis
      addBox(sn, 0.06, 0.06, 0.32, scopeCol, 0, 0.12, -0.16);      // scope tube
      addBox(sn, 0.04, 0.04, 0.58, barrelCol, 0, 0.04, -0.62);     // long front barrel (-Z)
      sn.userData = {
        muzzle: new THREE.Vector3(0, 0.04, -0.94),
        eject: new THREE.Vector3(0.06, 0.05, -0.16),
      };
      return sn;
    };
    const sniper = buildRemoteSniper(0x3d5238, 0x22262c, 0x15191f);
    this.weaponAimPivot.add(sniper);
    this.heldModels.sniper = sniper;

    const goldsniper = buildRemoteSniper(0xffd700, 0xffea75, 0x2b220a);
    this.weaponAimPivot.add(goldsniper);
    this.heldModels.goldsniper = goldsniper;

    // 6. Rocket Launcher / RPG (exhaust bell at +Z, red warhead tip pointing forward along -Z!)
    const rpg = new THREE.Group();
    addBox(rpg, 0.14, 0.14, 0.12, 0x333940, 0, 0.04, 0.22);        // rear exhaust bell (+Z)
    addBox(rpg, 0.12, 0.12, 0.72, 0x4b5e3c, 0, 0.04, -0.18);       // launch tube
    addBox(rpg, 0.17, 0.17, 0.22, 0x6b784e, 0, 0.04, -0.62);       // front warhead cone (-Z)
    addBox(rpg, 0.09, 0.09, 0.12, 0xd9442b, 0, 0.04, -0.76);       // front warhead fuse tip (-Z)
    rpg.userData = {
      muzzle: new THREE.Vector3(0, 0.04, -0.84),
    };
    this.weaponAimPivot.add(rpg);
    this.heldModels.rpg = rpg;

    // 7. Rapid-Fire 6-Barrel Minigun (motor at +Z, 6 barrels pointing forward along -Z!)
    const minigun = new THREE.Group();
    addBox(minigun, 0.16, 0.16, 0.34, 0x2c333d, 0, 0.02, -0.06);   // motor housing
    addBox(minigun, 0.17, 0.16, 0.20, 0x3e5237, 0, -0.13, -0.12);  // ammo drum
    addBox(minigun, 0.12, 0.12, 0.56, 0xb8c4d0, 0, 0.02, -0.50);   // rotary barrel cluster (-Z)
    addBox(minigun, 0.14, 0.14, 0.05, 0xe8b923, 0, 0.02, -0.66);   // front clamp ring (-Z)
    minigun.userData = {
      muzzle: new THREE.Vector3(0, 0.02, -0.80),
      eject: new THREE.Vector3(0.09, 0.02, -0.12),
    };
    this.weaponAimPivot.add(minigun);
    this.heldModels.minigun = minigun;

    // 8. Remote Sticky C4 & Detonator
    const c4 = new THREE.Group();
    addBox(c4, 0.18, 0.12, 0.24, 0x4b5d3f, 0, 0.02, -0.16);
    addBox(c4, 0.06, 0.06, 0.06, 0xff2222, 0, 0.08, -0.18, 0xff0000);
    c4.userData = { muzzle: new THREE.Vector3(0, 0.04, -0.28) };
    this.weaponAimPivot.add(c4);
    this.heldModels.c4 = c4;

    // 9. Spider-Man Grappling Hook Launcher (claw at front -Z)
    const grapple = new THREE.Group();
    addBox(grapple, 0.09, 0.10, 0.38, 0x28303a, 0, 0.03, -0.16);
    addBox(grapple, 0.18, 0.04, 0.06, 0x55eeff, 0, 0.04, -0.38, 0x1188aa);
    grapple.userData = { muzzle: new THREE.Vector3(0, 0.04, -0.42) };
    this.weaponAimPivot.add(grapple);
    this.heldModels.grapple = grapple;

    // 10. Portal Gun (Mode 2: Aperture white shell + glowing cyan/orange core pointing forward along -Z)
    const portalgun = new THREE.Group();
    addBox(portalgun, 0.08, 0.12, 0.16, 0x222832, 0, -0.02, 0.10);
    addBox(portalgun, 0.13, 0.14, 0.34, 0xf2f6fa, 0, 0.04, -0.14);
    addBox(portalgun, 0.09, 0.09, 0.24, 0x00e5ff, 0, 0.05, -0.26, 0x0088cc);
    addBox(portalgun, 0.04, 0.04, 0.16, 0x1a2028, 0, 0.04, -0.44);
    portalgun.userData = { muzzle: new THREE.Vector3(0, 0.04, -0.56) };
    this.weaponAimPivot.add(portalgun);
    this.heldModels.portalgun = portalgun;

    // 11. Mythic Plasma Railgun (Mode 6: Twin glowing cyan/magenta accelerator rails pointing forward along -Z!)
    const railgun = new THREE.Group();
    addBox(railgun, 0.09, 0.13, 0.26, 0x1e1b2e, 0, 0.0, 0.14);      // stock (+Z)
    addBox(railgun, 0.12, 0.14, 0.38, 0x2a243d, 0, 0.03, -0.16);    // chassis
    addBox(railgun, 0.14, 0.06, 0.24, 0xd946ef, 0, 0.05, -0.18, 0x86198f); // magenta core
    addBox(railgun, 0.03, 0.04, 0.62, 0x00ffff, -0.045, 0.04, -0.60, 0x0088aa); // left rail (-Z)
    addBox(railgun, 0.03, 0.04, 0.62, 0x00ffff, 0.045, 0.04, -0.60, 0x0088aa);  // right rail (-Z)
    railgun.userData = { muzzle: new THREE.Vector3(0, 0.04, -0.94) };
    this.weaponAimPivot.add(railgun);
    this.heldModels.railgun = railgun;

    // 12. Mythic Energy Katana (Mode 6: Cyber hilt + glowing cyan/magenta plasma blade pointing forward along -Z!)
    const katana = new THREE.Group();
    addBox(katana, 0.05, 0.06, 0.24, 0x1c1926, 0, -0.02, 0.04);     // hilt
    addBox(katana, 0.14, 0.10, 0.03, 0xffd700, 0, 0.01, -0.09);     // guard
    addBox(katana, 0.025, 0.05, 0.72, 0x00ffff, 0, 0.04, -0.46, 0x00aacc); // plasma blade (-Z)
    katana.userData = { muzzle: new THREE.Vector3(0, 0.04, -0.82) };
    this.weaponAimPivot.add(katana);
    this.heldModels.katana = katana;

    // 13. Held Building Block
    this.heldBlockMat = new THREE.MeshLambertMaterial({ color: 0x6fb848 });
    const blockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), this.heldBlockMat);
    blockMesh.position.set(0, 0.0, -0.18);
    blockMesh.userData = { muzzle: new THREE.Vector3(0, 0, -0.25) };
    this.weaponAimPivot.add(blockMesh);
    this.heldModels.block = blockMesh;

    // Multi-layered Star Muzzle Flash positioned dynamically at the active gun's front barrel tip!
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xffaa22,
      transparent: true,
      opacity: 0.94,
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
    this.muzzleFlash = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), outerMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.06), outerMat);
    const bCore = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.26), coreMat);
    this.muzzleFlash.add(b1, b2, bCore);
    this.muzzleFlash.position.set(0, 0.04, -0.80);
    this.muzzleFlash.visible = false;
    this.weaponAimPivot.add(this.muzzleFlash);
  }

  buildRemoteGrappleLine() {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 1, 0),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0x55eeff });
    this.grappleLine = new THREE.Line(geo, mat);
    this.grappleLine.visible = false;
    this.grappleLine.frustumCulled = false;
    this.scene.add(this.grappleLine);
  }

  buildNameTag() {
    this.tagCanvas = document.createElement('canvas');
    this.tagCanvas.width = 300;
    this.tagCanvas.height = 84;
    this.tagCtx = this.tagCanvas.getContext('2d');

    this.tagTexture = new THREE.CanvasTexture(this.tagCanvas);
    this.tagTexture.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({
      map: this.tagTexture,
      transparent: true,
      depthTest: false,
    });
    this.tagSprite = new THREE.Sprite(mat);
    this.tagSprite.scale.set(2.2, 0.62, 1);
    this.tagSprite.position.set(0, 2.38, 0);
    this.tagSprite.renderOrder = 10;
    this.root.add(this.tagSprite);

    this.redrawNameTag();
  }

  redrawNameTag() {
    const ctx = this.tagCtx;
    const w = this.tagCanvas.width, h = this.tagCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Optional Co-op Teammate Chevron or Hunter/Hider Role Badge
    const borderCol = this.roleTag === 'HUNTER' ? '#ff3b30' : this._coopMode ? '#48df6f' : this.palette.accent;
    ctx.fillStyle = 'rgba(10, 15, 22, 0.84)';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 8, w - 20, h - 16, 12);
    ctx.fill();
    ctx.stroke();

    const emoteDef = this.activeEmote ? EMOTE_DEFS[this.activeEmote] : null;
    const emotePrefix = emoteDef ? `${emoteDef.icon} ` : '';
    const speakPrefix = this.isSpeaking ? '🔊 ' : '';
    const rolePrefix = this.roleTag === 'HUNTER' ? '😈 [HUNTER] ' : this._coopMode ? '▼ ' : (this.isHost ? '👑 ' : '');
    const title = `${speakPrefix}${emotePrefix}${rolePrefix}${this.name}`;
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.isSpeaking ? '#7ee787' : this.roleTag === 'HUNTER' ? '#ff8882' : '#ffffff';
    ctx.fillText(title, w / 2, 33);

    // Compact Health Bar
    const bx = 30, by = 45, bw = w - 60, bh = 15;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(bx, by, bw, bh);

    const pct = Math.max(0, Math.min(1, this.health / this.maxHealth));
    ctx.fillStyle = pct > 0.5 ? '#48df6f' : pct > 0.25 ? '#f5b82e' : '#ff4238';
    ctx.fillRect(bx + 2, by + 2, (bw - 4) * pct, bh - 4);

    ctx.font = 'bold 11.5px Consolas, monospace';
    ctx.fillStyle = '#ffffff';
    const subText = emoteDef
      ? `${emoteDef.name.toUpperCase()}!`
      : `${Math.round(this.health)} HP${this.crouching ? ' • [CROUCH]' : ''}`;
    ctx.fillText(subText, w / 2, by + 11.5);

    this.tagTexture.needsUpdate = true;
  }

  buildRemoteAircraft() {
    this.heliDummy = new Aircraft(this.world, 'helicopter', { x: 0, y: 0, z: 0 });
    this.planeDummy = new Aircraft(this.world, 'airplane', { x: 0, y: 0, z: 0 });
    this.heliDummy.mesh.visible = false;
    this.planeDummy.mesh.visible = false;
    this.root.add(this.heliDummy.mesh, this.planeDummy.mesh);
  }

  setEquipped(weapon, blockId) {
    this.weapon = weapon;
    if (blockId !== undefined && blockId !== null) this.blockId = blockId;

    for (const k of Object.keys(this.heldModels)) {
      this.heldModels[k].visible = false;
    }

    const activeMesh = (this.weapon && this.heldModels[this.weapon]) ? this.heldModels[this.weapon] : this.heldModels.block;
    activeMesh.visible = true;

    if (activeMesh === this.heldModels.block) {
      const def = BLOCK_DEFS[this.blockId];
      if (def && def.mapColor) {
        const [r, g, b] = def.mapColor;
        this.heldBlockMat.color.setRGB(r / 255, g / 255, b / 255);
      }
    }

    // Snap muzzleFlash strictly to the true front barrel tip of the equipped weapon!
    if (activeMesh.userData && activeMesh.userData.muzzle) {
      this.muzzleFlash.position.copy(activeMesh.userData.muzzle);
    }
  }

  triggerEmote(emoteId) {
    const def = EMOTE_DEFS[emoteId];
    if (!def) return;
    this.activeEmote = emoteId;
    this.emoteTimer = 0;
    this.emoteDuration = def.duration;
    this.redrawNameTag();
  }

  setGrapple(anchorPoint) {
    this.grappleTarget = anchorPoint.clone();
    this.grappleTimer = 1.8;
  }

  /** Morphs this remote player into a 3D Prop Hunt object (or restores human avatar if null). */
  setPropDisguise(propType) {
    this.propDisguiseType = propType || null;
    if (this.propDisguiseMesh) {
      this.root.remove(this.propDisguiseMesh);
      this.propDisguiseMesh = null;
    }
    if (this.propDisguiseType && typeof createPropDisguiseMesh === 'function') {
      this.propDisguiseMesh = createPropDisguiseMesh(this.propDisguiseType);
      this.root.add(this.propDisguiseMesh);
      this.bodyRoot.visible = false;
      this.tagSprite.visible = false;
    } else {
      this.bodyRoot.visible = true;
    }
  }

  /** Triggered when this remote player fires: barrel muzzle flash, recoil kick & shell ejection! */
  onRemoteShoot(weaponId, weaponSystem = null) {
    if (weaponId && weaponId !== this.weapon) {
      this.setEquipped(weaponId, this.blockId);
    }
    this.flashMuzzle();
    this.recoilKick = 0.16;

    if (weaponSystem && weaponSystem.spawnShellCasing) {
      const ejectPos = this.getEjectWorldPos();
      const fwd = this.getForwardDir();
      weaponSystem.spawnShellCasing(ejectPos, fwd);
    }
  }

  flashMuzzle() {
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleTimer = 0.075;
    this.swingPhase = 0.45;
  }

  flashHurt() {
    this.hurtTimer = 0.22;
    for (const m of this.materials) {
      m.emissive.setHex(0xaa1818);
    }
  }

  applyState(pkt) {
    this.lastSeen = performance.now();
    if (pkt.name && pkt.name !== this.name) {
      this.name = pkt.name.slice(0, 18);
      this.redrawNameTag();
    }
    if (typeof pkt.x === 'number') {
      this.targetPos.set(pkt.x, pkt.y, pkt.z);
    }
    if (typeof pkt.yaw === 'number') this.targetYaw = pkt.yaw;
    if (typeof pkt.pitch === 'number') this.targetPitch = pkt.pitch;
    if (typeof pkt.health === 'number' && Math.round(pkt.health) !== Math.round(this.health)) {
      if (pkt.health < this.health) this.flashHurt();
      this.health = pkt.health;
      this.redrawNameTag();
    }
    if (typeof pkt.kills === 'number') this.kills = pkt.kills;
    if (typeof pkt.deaths === 'number') this.deaths = pkt.deaths;
    if (pkt.weapon !== undefined || pkt.blockId !== undefined) {
      if (pkt.weapon !== this.weapon || pkt.blockId !== this.blockId) {
        this.setEquipped(pkt.weapon, pkt.blockId);
      }
    }
    const prevCrouch = this.crouching;
    this.crouching = !!pkt.crouching;
    if (this.crouching !== prevCrouch) this.redrawNameTag();

    this.vehicleType = pkt.vehicleType || null;
    this.vehiclePitch = pkt.vPitch || 0;
    this.vehicleRoll = pkt.vRoll || 0;
  }

  /** World position of the true front barrel tip (`userData.muzzle`) of the remote player's gun. */
  getMuzzleWorldPos() {
    this.root.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    this.muzzleFlash.getWorldPosition(v);
    return v;
  }

  /** World position of the right-side shell ejection port (`userData.eject`). */
  getEjectWorldPos() {
    this.root.updateMatrixWorld(true);
    const activeMesh = (this.weapon && this.heldModels[this.weapon]) ? this.heldModels[this.weapon] : null;
    const local = (activeMesh && activeMesh.userData && activeMesh.userData.eject)
      ? activeMesh.userData.eject.clone()
      : new THREE.Vector3(0.06, 0.05, -0.18);
    return this.weaponAimPivot.localToWorld(local);
  }

  /** Unit vector pointing in the exact 3D direction `(yaw, pitch)` that the remote player & gun are aiming. */
  getForwardDir() {
    const cosP = Math.cos(this.pitch);
    return new THREE.Vector3(
      -Math.sin(this.yaw) * cosP,
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * cosP
    ).normalize();
  }

  update(dt, localCamera = null, world = null, hideNametagMode = false, pvpMode = true) {
    // 1. Smooth 60 FPS Position & Rotation Interpolation
    const dx = this.targetPos.x - this.position.x;
    const dy = this.targetPos.y - this.position.y;
    const dz = this.targetPos.z - this.position.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist > 60) {
      this.position.copy(this.targetPos);
    } else {
      const lerp = Math.min(1, dt * 13);
      this.position.x += dx * lerp;
      this.position.y += dy * lerp;
      this.position.z += dz * lerp;
    }

    const horizSpeed = Math.hypot(dx, dz) * 10;
    const airborne = Math.abs(dy) > 0.08;
    if (horizSpeed > 0.22 && !this.vehicleType) {
      this.walkPhase += Math.min(15, horizSpeed * 1.45) * dt;
    } else {
      this.walkPhase *= Math.max(0, 1 - dt * 8);
    }

    let dYaw = ((this.targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.yaw += dYaw * Math.min(1, dt * 15);
    this.pitch += (this.targetPitch - this.pitch) * Math.min(1, dt * 15);
    this.recoilKick = Math.max(0, this.recoilKick - dt * 0.85);

    // Smooth visual crouching interpolation (ducks avatar low behind 1-block cover & into 1-block vents!)
    const targetCrouch = this.crouching ? 1 : 0;
    this.crouchLerp += (targetCrouch - this.crouchLerp) * Math.min(1, dt * 14);

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;

    // 2. Natural Walking/Sprinting Stride, Jumping Pose & True Low Crouch Posture
    const legSwing = Math.sin(this.walkPhase) * Math.min(0.8, horizSpeed * 0.15);
    const jumpTuck = airborne ? 0.32 : 0;
    const cr = this.crouchLerp;

    this.bodyRoot.position.set(0, -cr * 0.48, 0);
    this.bodyRoot.rotation.set(0, 0, 0);

    this.leftLegPivot.position.set(-0.13, 0.72 + cr * 0.16, cr * 0.12);
    this.rightLegPivot.position.set(0.13, 0.72 + cr * 0.10, -cr * 0.10);
    this.leftLegPivot.rotation.set(legSwing - cr * 0.65 + jumpTuck, 0, 0);
    this.rightLegPivot.rotation.set(-legSwing + cr * 0.55 - jumpTuck * 0.7, 0, 0);

    this.torso.position.set(0, 1.08 - cr * 0.06, 0);
    this.torso.rotation.set(-cr * 0.24 - Math.min(0.12, horizSpeed * 0.015), 0, 0);

    this.headPivot.position.set(0, 1.44 - cr * 0.08, -cr * 0.08);
    // Notice: +pitch in Three.js YXZ tilts -Z UPWARD, matching camera & weaponAimPivot!
    this.headPivot.rotation.set(this.pitch * 0.85, 0, 0);

    // 3. Forward-Aligned Weapon Pivot & Realistic Two-Handed / One-Handed Stances
    this.swingPhase = Math.max(0, this.swingPhase - dt * 4.5);
    const swing = Math.sin(this.swingPhase * Math.PI);
    const isOneHand = !this.weapon || ONE_HANDED_WEAPONS.has(this.weapon);

    // Position & orient weaponAimPivot strictly forward along -Z with pitch & recoil kick!
    this.weaponAimPivot.position.set(
      isOneHand ? 0.24 : 0.18,
      1.24 - cr * 0.08,
      -0.24 + this.recoilKick * 0.22
    );
    this.weaponAimPivot.rotation.set(
      this.pitch + this.recoilKick * 0.9 - swing * 0.35,
      0,
      0
    );

    // Right Arm & Left Arm stances reaching forward (+PI/2 rotates -Y arm forward into -Z!)
    const aimArmX = Math.PI / 2 + this.pitch + this.recoilKick * 0.7 - swing * 0.4;
    if (this.weapon && !isOneHand) {
      // Realistic Two-Handed Rifle / SMG / Shotgun / Sniper / Minigun / RPG Stance
      this.rightArmPivot.rotation.set(aimArmX - 0.06, -0.14, 0);
      this.leftArmPivot.rotation.set(aimArmX - 0.04, 0.52, 0);
    } else if (this.weapon && isOneHand) {
      // Tactical One-Handed Pistol / Gadget Stance
      this.rightArmPivot.rotation.set(aimArmX, -0.05, 0);
      this.leftArmPivot.rotation.set(0.45 - legSwing * 0.5, 0.22, 0);
    } else {
      // Build Mode Stance
      this.rightArmPivot.rotation.set(0.85 + this.pitch * 0.5 - swing * 0.6, -0.1, 0);
      this.leftArmPivot.rotation.set(-legSwing * 0.7, 0, 0);
    }

    // 4. 5 Synced 3D Emote & Dance Animations
    if (this.activeEmote) {
      this.emoteTimer += dt;
      const t = this.emoteTimer;
      if (this.activeEmote === 'dance') {
        this.bodyRoot.position.y = Math.abs(Math.sin(t * 9)) * 0.25;
        this.bodyRoot.rotation.y = Math.sin(t * 4.5) * 0.45;
        this.torso.rotation.z = Math.sin(t * 9) * 0.18;
        this.leftArmPivot.rotation.set(2.4 + Math.sin(t * 9) * 0.6, 0, -0.35);
        this.rightArmPivot.rotation.set(2.4 - Math.sin(t * 9) * 0.6, 0, 0.35);
        this.leftLegPivot.rotation.x = Math.sin(t * 9) * 0.55;
        this.rightLegPivot.rotation.x = -Math.sin(t * 9) * 0.55;
      } else if (this.activeEmote === 'wave') {
        this.rightArmPivot.rotation.set(2.75, 0, 0.35 + Math.sin(t * 14) * 0.45);
        this.headPivot.rotation.z = Math.sin(t * 7) * 0.12;
      } else if (this.activeEmote === 'backflip') {
        const p = Math.min(1, t / 0.95);
        this.bodyRoot.position.y = Math.sin(p * Math.PI) * 1.65;
        this.bodyRoot.rotation.x = p * Math.PI * 2;
        this.leftArmPivot.rotation.x = 2.6;
        this.rightArmPivot.rotation.x = 2.6;
      } else if (this.activeEmote === 'victory') {
        this.bodyRoot.position.y = Math.abs(Math.sin(t * 8)) * 0.20;
        const pump = Math.abs(Math.sin(t * 10)) * 0.45;
        this.rightArmPivot.rotation.set(2.85 + pump, 0, 0.2);
        this.leftArmPivot.rotation.set(2.65 + pump, 0, -0.2);
      } else if (this.activeEmote === 'laugh') {
        this.torso.rotation.x = -0.25 + Math.sin(t * 20) * 0.12;
        this.headPivot.rotation.x = -0.3 + Math.sin(t * 20) * 0.18;
        this.leftArmPivot.rotation.set(0.7, 0.3, 0);
        this.rightArmPivot.rotation.set(0.7, -0.3, 0);
      }

      if (this.emoteTimer >= this.emoteDuration) {
        this.activeEmote = null;
        this.emoteTimer = 0;
        this.redrawNameTag();
      }
    }

    // 5. Remote Grappling Hook Rope Line
    if (this.grappleTarget) {
      this.grappleTimer -= dt;
      if (this.grappleTimer <= 0) {
        this.grappleTarget = null;
        this.grappleLine.visible = false;
      } else {
        const posAttr = this.grappleLine.geometry.attributes.position;
        posAttr.setXYZ(0, this.position.x, this.position.y + 1.2, this.position.z);
        posAttr.setXYZ(1, this.grappleTarget.x, this.grappleTarget.y, this.grappleTarget.z);
        posAttr.needsUpdate = true;
        this.grappleLine.visible = true;
      }
    }

    // 6. Aircraft Piloting & Prop Hunt Disguise Visuals
    const inHeli = this.vehicleType === 'helicopter';
    const inPlane = this.vehicleType === 'airplane';
    this.heliDummy.mesh.visible = inHeli;
    this.planeDummy.mesh.visible = inPlane;
    this.bodyRoot.visible = !inHeli && !inPlane && !this.propDisguiseMesh;

    if (inHeli) {
      this.heliDummy.mainRotor.rotation.y += dt * 24;
      this.heliDummy.tailRotor.rotation.x += dt * 36;
      this.heliDummy.bodyGroup.rotation.set(this.vehiclePitch, 0, this.vehicleRoll);
    } else if (inPlane) {
      this.planeDummy.propeller.rotation.z += dt * 32;
      this.planeDummy.bodyGroup.rotation.set(this.vehiclePitch, 0, this.vehicleRoll);
    }

    // 7. Cleaner HUD Nametag: Distance Auto-Scale + Wall Occlusion in PvP + Hidden in Hide & Seek / Prop Hunt
    const coop = !pvpMode;
    if (coop !== this._coopMode) {
      this._coopMode = coop;
      this.redrawNameTag();
    }

    this.tagSprite.position.y = inHeli || inPlane ? 3.5 : (2.34 - cr * 0.58);

    if ((hideNametagMode && this.roleTag !== 'HUNTER') || this.propDisguiseMesh) {
      // Completely hide Hiders' & Disguised Props' nametags during Hide & Seek / Prop Hunt!
      this.tagSprite.visible = false;
    } else if (localCamera && world) {
      const headWorld = this._headWorld.set(this.position.x, this.position.y + (this.crouching ? 0.85 : 1.55), this.position.z);
      const toHead = this._toHead.copy(headWorld).sub(localCamera.position);
      const camDist = toHead.length();

      // Smooth distance auto-scaling so nametags look crisp both close-up and far away
      const scaleF = Math.max(1.65, Math.min(3.4, 1.35 + camDist * 0.045));
      this.tagSprite.scale.set(scaleF, scaleF * 0.28, 1);

      if (pvpMode && camDist > 2.0) {
        // In PvP, hide nametag if friend is occluded behind a wall/building or crouched in cover out of sight!
        const dir = toHead.normalize();
        const blockHit = world.raycast(localCamera.position, dir, camDist - 0.35);
        this.tagSprite.visible = !blockHit;
      } else {
        // In Co-op / Spec-Ops Raid, always show Teammate nametag & chevron
        this.tagSprite.visible = true;
      }
    } else {
      this.tagSprite.visible = !hideNametagMode;
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleFlash.visible = false;
    }

    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      if (this.hurtTimer <= 0) {
        for (const m of this.materials) m.emissive.setHex(0x000000);
      }
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.scene.remove(this.grappleLine);
    const geos = new Set();
    const mats = new Set();
    this.root.traverse((o) => {
      if (o.geometry && !geos.has(o.geometry)) {
        geos.add(o.geometry);
        o.geometry.dispose();
      }
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (m && !mats.has(m)) {
            mats.add(m);
            m.dispose();
          }
        }
      }
    });
    if (this.grappleLine) {
      if (this.grappleLine.geometry) this.grappleLine.geometry.dispose();
      if (this.grappleLine.material) this.grappleLine.material.dispose();
    }
    if (this.tagTexture) this.tagTexture.dispose();
  }
}

/* --------------------------------------------------------------------------
   MultiplayerManager – PeerJS P2P + Tactical Cover & Mission Arena Engine
   -------------------------------------------------------------------------- */
class MultiplayerManager {
  constructor({ scene, world, player, weapons, vehicles, sky, mobs, sound, hud, onJoinWorldSeed }) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.weapons = weapons;
    this.vehicles = vehicles;
    this.sky = sky;
    this.mobs = mobs;
    this.sound = sound;
    this.hud = hud;
    this.onJoinWorldSeed = onJoinWorldSeed;

    this.localId = 'p_' + Math.random().toString(36).slice(2, 10);
    this.playerName = 'Nilukshan';
    this.roomCode = null;
    this.isHost = false;
    this.connected = false;
    this.pvpEnabled = true;

    // 1-Click Public Online Matchmaking state (separate from Private Room Codes)
    this.isPublicLobby = false;
    this.publicLobbyIndex = 1;
    this.publicLobbyType = 'freeroam'; // 'freeroam' | 'peaceful'
    this.publicMaxPlayers = 8;

    this.kills = 0;
    this.deaths = 0;

    this.pings = [];
    this.miniGame = null; // { mode: 'deathmatch'|'horde'|'raid'|'manhunt', ... }
    this.hordeWave = 0;

    // 3D Tactical Mission Props (Intel Briefcases, Extraction Smoke Zone, Decoy Beacons)
    this.missionProps = [];
    this.extractZoneMesh = null;
    this.extractSmokeTimer = 0;

    this.emoteWheelOpen = false;

    this.peer = null;
    this.hostConn = null;
    this.guestConns = new Map();
    this.bc = null;
    this.seenPackets = new Set();

    this.remotePlayers = new Map();
    this.paletteCounter = 1;
    this.syncTimer = 0;
    this.applyingRemoteEdit = false;

    this.chatOpen = false;
    this.chatHideTimer = null;
    this.voice = null;
    this.modes = null;

    this.bindUI();
    this.updateStatusUI();
    this.ensurePeerJsCdnLoaded();
  }

  ensurePeerJsCdnLoaded() {
    if (typeof Peer !== 'undefined' || window.__skipPeerBroker) return;
    if (document.getElementById('peerjs-cdn-script')) return;
    setTimeout(() => {
      if (typeof Peer !== 'undefined' || window.__skipPeerBroker) return;
      const s = document.createElement('script');
      s.id = 'peerjs-cdn-script';
      s.async = true;
      s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.addEventListener('load', () => {
        if (this.connected && !this.peer) {
          this.initPeerJS(this.isHost ? this.peerIdForRoom(this.roomCode) : null, this.isHost);
        }
      });
      s.addEventListener('error', () => { });
      document.head.appendChild(s);
    }, 150);
  }

  /* --------------------------------------------------- UI & Mission Bindings */

  bindUI() {
    const $ = (id) => document.getElementById(id);
    this.nameInput = $('mp-name-input');
    this.hostBtn = $('mp-host-btn');
    this.joinInput = $('mp-join-input');
    this.joinBtn = $('mp-join-btn');
    this.copyBtn = $('mp-copy-btn');
    this.pvpBtn = $('mp-pvp-btn');
    this.leaveBtn = $('mp-leave-btn');
    this.roomBox = $('mp-room-box');
    this.roomCodeEl = $('mp-room-code');
    this.menuStatusEl = $('mp-menu-status');
    this.hudStatusEl = $('mp-status-pill');

    // Mini-Game, Tactical Mission & Air-Drop Starter buttons
    this.dmBtn = $('mp-dm-btn');
    this.hordeBtn = $('mp-horde-btn');
    this.airdropBtn = $('mp-airdrop-btn');
    this.raidBtn = $('mp-raid-btn');
    this.manhuntBtn = $('mp-manhunt-btn');
    this.minigameBannerEl = $('minigame-banner');
    this.missionHudEl = $('mission-hud');

    this.emoteWheelEl = $('emote-wheel');
    this.scoreboardModalEl = $('scoreboard-modal');
    this.scoreboardBodyEl = $('scoreboard-body');

    this.chatContainer = $('chat-container');
    this.chatMessagesEl = $('chat-messages');
    this.chatInputRow = $('chat-input-row');
    this.chatInput = $('chat-input');
    this.chatSendBtn = $('chat-send-btn');

    if (this.nameInput) {
      this.nameInput.value = this.playerName;
      this.nameInput.addEventListener('input', () => {
        this.playerName = (this.nameInput.value.trim() || 'Nilukshan').slice(0, 18);
      });
    }

    if (this.hostBtn) {
      this.hostBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hostRoom();
      });
    }

    if (this.joinBtn) {
      this.joinBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const code = this.joinInput ? this.joinInput.value : '';
        this.joinRoom(code);
      });
    }

    if (this.joinInput) {
      this.joinInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') this.joinRoom(this.joinInput.value);
      });
    }

    if (this.copyBtn) {
      this.copyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.roomCode) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(this.roomCode).catch(() => { });
        }
        this.hud.toast(`📋 Copied Room Code: ${this.roomCode}`);
      });
    }

    if (this.pvpBtn) {
      this.pvpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.isHost && this.connected) {
          this.hud.toast('Only the Room Host can toggle Friendly Fire (PvP)');
          return;
        }
        this.setPvp(!this.pvpEnabled, true);
      });
    }

    if (this.leaveBtn) {
      this.leaveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.disconnect('Left multiplayer room.');
      });
    }

    if (this.dmBtn) {
      this.dmBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startDeathmatch(true);
      });
    }

    if (this.hordeBtn) {
      this.hordeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startZombieHorde(true);
      });
    }

    if (this.airdropBtn) {
      this.airdropBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.vehicles.spawnAirDrop();
      });
    }

    if (this.raidBtn) {
      this.raidBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startSpecOpsRaid(true);
      });
    }

    if (this.manhuntBtn) {
      this.manhuntBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startManhunt(true);
      });
    }

    this.quickFreeroamBtn = $('mp-quick-freeroam-btn');
    this.quickPeacefulBtn = $('mp-quick-peaceful-btn');
    if (this.quickFreeroamBtn) {
      this.quickFreeroamBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.joinPublicMatchmaking('freeroam');
      });
    }
    if (this.quickPeacefulBtn) {
      this.quickPeacefulBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.joinPublicMatchmaking('peaceful');
      });
    }

    document.querySelectorAll('[data-emote]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-emote');
        this.performEmote(id);
        this.toggleEmoteWheel(false, true);
      });
    });

    if (this.chatInput) {
      this.chatInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitChatInput();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.closeChat(true);
        }
      });
    }

    if (this.chatSendBtn) {
      this.chatSendBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.submitChatInput();
      });
    }

    this.addChatMessage('SYSTEM', 'Welcome to VoxelCraft! Try the new 🎯 Tactical Missions (Co-op Spec-Ops Raid & Friends Hide & Seek) in the menu!', '#8fd16a');
  }

  /* ----------------------- Tactical Cover & Mission Arena Mode (Raid & Manhunt) */

  _disposeObj(obj) {
    if (!obj) return;
    const geos = new Set();
    const mats = new Set();
    obj.traverse((o) => {
      if (o.geometry && !geos.has(o.geometry)) {
        geos.add(o.geometry);
        o.geometry.dispose();
      }
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (m && !mats.has(m)) {
            mats.add(m);
            if (m.map) m.map.dispose();
            m.dispose();
          }
        }
      }
    });
  }

  clearMissionProps() {
    for (const p of this.missionProps) {
      this.scene.remove(p.mesh);
      this._disposeObj(p.mesh);
    }
    this.missionProps = [];

    if (this.extractZoneMesh) {
      this.scene.remove(this.extractZoneMesh);
      this._disposeObj(this.extractZoneMesh);
      this.extractZoneMesh = null;
    }

    // Remove any AI practice Hiders
    for (const [id, rp] of this.remotePlayers) {
      rp.roleTag = '';
      if (rp.isAiHider) {
        rp.dispose();
        this.remotePlayers.delete(id);
      } else {
        rp.redrawNameTag();
      }
    }
  }

  teleportToTacticalArena(offsetX = 0, offsetZ = -35) {
    const tac = this.world.tacticalOrigin || { x: 75, y: 18, z: 75 };
    this.vehicles.active = null;
    this.vehicles.passengerOf = null;
    this.weapons.root.visible = true;
    const tx = tac.x + offsetX;
    const tz = tac.z + offsetZ;
    this.world.updateStreaming(tx, tz, true);
    const ty = Math.max(tac.y + 1, this.world.getSurfaceHeight(Math.floor(tx), Math.floor(tz)) + 1);
    this.player.position.set(tx + 0.5, ty, tz + 0.5);
    this.player.velocity.set(0, 0, 0);
    this.player.yaw = Math.atan2(-(tac.x - tx), -(tac.z - tz));
    this.player.pitch = 0;
    this.player.updateCamera();
  }

  buildIntelBriefcaseMesh(color = 0xffd700) {
    const g = new THREE.Group();
    const box = (w, h, l, col, x, y, z, em = 0x000000) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, l),
        new THREE.MeshLambertMaterial({ color: col, emissive: em })
      );
      m.position.set(x, y, z);
      g.add(m);
    };
    box(0.56, 0.38, 0.16, 0x1e242d, 0, 0.25, 0);
    box(0.58, 0.08, 0.18, color, 0, 0.25, 0, 0x664400);
    box(0.20, 0.08, 0.06, color, 0, 0.46, 0, 0x664400); // handle
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beam.position.y = 4;
    g.add(beam);
    return g;
  }

  buildExtractionZoneMesh(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.06, pos.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 3.8, 28),
      new THREE.MeshBasicMaterial({ color: 0x33ff77, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 3.5, 16, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x33ff77, side: THREE.DoubleSide, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beacon.position.y = 8;
    g.add(ring, beacon);
    return g;
  }

  /**
   * Mission A — "Co-op Spec-Ops Raid":
   *   1. Infiltrate Tactical Compound using cover, bushes & 1-block vents
   *   2. Find & steal 3 glowing Secret Intel Briefcases inside guarded buildings
   *   3. Eliminate the Armored Boss Guard (and patrolling Flashlight Guards)
   *   4. Reach the Green Smoke Extraction Zone & survive 30 seconds!
   */
  startSpecOpsRaid(broadcast = true) {
    this.clearMissionProps();
    this.setPvp(false, false); // Co-op mode with teammate chevrons!
    this.teleportToTacticalArena(0, -35);

    const tac = this.world.tacticalOrigin || {
      x: 75, y: 18, z: 75,
      intelSpots: [
        { x: 63, y: 15, z: 63, label: 'Command HQ Basement Vault' },
        { x: 87, y: 23, z: 63, label: 'Barracks 2nd-Floor Office' },
        { x: 62, y: 24, z: 86, label: 'Warehouse Attic Crawlspace' },
      ],
      extractPos: { x: 75, y: 19, z: 101 },
    };

    // Spawn 3 glowing Secret Intel Briefcases
    tac.intelSpots.forEach((sp, idx) => {
      const mesh = this.buildIntelBriefcaseMesh(0xffd700);
      mesh.position.set(sp.x + 0.5, sp.y + 0.2, sp.z + 0.5);
      this.scene.add(mesh);
      this.missionProps.push({
        id: `intel_${idx}`,
        kind: 'intel',
        label: sp.label,
        x: sp.x + 0.5,
        y: sp.y + 0.2,
        z: sp.z + 0.5,
        mesh,
      });
    });

    // Spawn Extraction Green Smoke Zone
    this.extractZoneMesh = this.buildExtractionZoneMesh(tac.extractPos);
    this.scene.add(this.extractZoneMesh);

    // Remove previous guards/boss and spawn 6 Patrolling Spec-Ops Flashlight Guards + 1 Armored Boss Guard
    for (let i = this.mobs.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs.mobs[i];
      if (m.type === 'guard' || m.type === 'boss_guard') {
        this.scene.remove(m.mesh);
        m.dispose();
        this.mobs.mobs.splice(i, 1);
      }
    }

    const rng = mulberry32((this.world.seed ^ 0x991155) >>> 0);
    const guardCoords = [
      [tac.x - 10, tac.z - 2], [tac.x + 10, tac.z - 2],
      [tac.x - 10, tac.z + 10], [tac.x + 10, tac.z + 10],
      [tac.x, tac.z - 16], [tac.x, tac.z + 16],
    ];
    for (const [gx, gz] of guardCoords) {
      const gy = this.world.getSurfaceHeight(gx, gz);
      const guard = new Mob(this.world, 'guard', rng);
      guard.position.set(gx + 0.5, gy + 1, gz + 0.5);
      guard.mesh.position.copy(guard.position);
      this.scene.add(guard.mesh);
      this.mobs.mobs.push(guard);
    }

    const bossY = this.world.getSurfaceHeight(tac.x, tac.z);
    const boss = new Mob(this.world, 'boss_guard', rng);
    boss.position.set(tac.x + 0.5, bossY + 1, tac.z + 0.5);
    boss.mesh.position.copy(boss.position);
    this.scene.add(boss.mesh);
    this.mobs.mobs.push(boss);

    this.miniGame = {
      mode: 'raid',
      infiltrated: false,
      intelCollected: 0,
      intelTotal: 3,
      bossDefeated: false,
      extractTimer: 30.0,
      extractPos: tac.extractPos,
    };

    const msg = '🎯 CO-OP SPEC-OPS RAID STARTED! Infiltrate the Tactical Arena, steal 3 Intel Briefcases & defeat the Boss Guard!';
    this.hud.showDiscovery(msg);
    this.addChatMessage('SYSTEM', msg, '#48df6f');
    this.updateMiniGameBanner();
    this.updateMissionHud();

    if (broadcast && this.connected) {
      this.sendPacket({ type: 'minigame_start', senderId: this.localId, mode: 'raid' });
    }
  }

  /**
   * Mission B — "Friends Hide & Seek / Manhunt":
   *   - 20-second Hunter Blind/Prep Countdown while Hiders dash into buildings,
   *     hollow bushes, hollow tree trunks, attic rafters & 1-block secret vents!
   *   - Nametags are completely hidden for Hiders!
   *   - Hiders win by surviving 02:30 OR collecting 3 Decoy Beacons; Hunter wins
   *     by finding and eliminating all Hiders!
   */
  startManhunt(broadcast = true, assignedHunterId = null) {
    this.clearMissionProps();
    this.setPvp(true, false);

    const tac = this.world.tacticalOrigin || {
      x: 75, y: 18, z: 75,
      intelSpots: [
        { x: 63, y: 15, z: 63, label: 'Basement Beacon' },
        { x: 87, y: 23, z: 63, label: 'Balcony Beacon' },
        { x: 62, y: 24, z: 86, label: 'Attic Beacon' },
      ],
      hidingSpots: [
        { x: 62, y: 19, z: 59, label: 'HQ Under-Stair Cubby' },
        { x: 60, y: 24, z: 85, label: 'Warehouse Attic Rafters' },
        { x: 51, y: 19, z: 69, label: 'Hollow Ancient Tree Trunk' },
      ],
    };

    // Determine Hunter vs Hider role
    const allIds = [this.localId, ...Array.from(this.remotePlayers.keys())];
    const hunterId = assignedHunterId || allIds[0];
    const isHunter = hunterId === this.localId;

    if (isHunter) {
      this.teleportToTacticalArena(0, -35);
    } else {
      this.teleportToTacticalArena(-4, -4);
    }

    // If playing solo (or fewer than 2 remote friends), spawn 3 stealthy AI Hiders tucked inside secret hiding spots!
    if (this.remotePlayers.size === 0) {
      const hiderNames = ['Ghost_Sam', 'Shadow_Kai', 'Stealth_Ria'];
      (tac.hidingSpots || []).slice(0, 3).forEach((sp, i) => {
        const id = `ai_hider_${i}`;
        const rp = new RemotePlayer(this.scene, this.world, id, {
          name: hiderNames[i],
          x: sp.x + 0.5,
          y: sp.y,
          z: sp.z + 0.5,
          yaw: (i * 1.7) % 6.28,
          pitch: 0,
          health: 100,
          weapon: 'pistol',
          crouching: true,
          isAiHider: true,
        }, i + 2);
        rp.roleTag = 'HIDER';
        this.remotePlayers.set(id, rp);
      });
    }

    for (const [id, rp] of this.remotePlayers) {
      rp.roleTag = id === hunterId ? 'HUNTER' : 'HIDER';
      rp.health = 100;
      rp.redrawNameTag();
    }

    // Spawn 3 glowing cyan Decoy Beacons for Hiders to collect
    (tac.intelSpots || []).forEach((sp, idx) => {
      const mesh = this.buildIntelBriefcaseMesh(0x00ffcc);
      mesh.position.set(sp.x + 0.5, sp.y + 0.2, sp.z + 0.5);
      this.scene.add(mesh);
      this.missionProps.push({
        id: `beacon_${idx}`,
        kind: 'beacon',
        label: sp.label,
        x: sp.x + 0.5,
        y: sp.y + 0.2,
        z: sp.z + 0.5,
        mesh,
      });
    });

    this.miniGame = {
      mode: 'manhunt',
      hunterId,
      isHunter,
      prepTimer: 20.0,
      huntTimer: 150.0,
      beaconsCollected: 0,
      beaconsTotal: 3,
    };

    const roleMsg = isHunter
      ? '😈 YOU ARE THE HUNTER! Wait 20s while Hiders hide in buildings, hollow bushes & 1-block secret vents!'
      : '🕵️ YOU ARE A HIDER! Use [Ctrl]/[C] to crouch into 1-block secret vents, hollow bushes & attics (Nametags Hidden)!';
    this.hud.showDiscovery(roleMsg);
    this.addChatMessage('SYSTEM', roleMsg, '#ffd55a');
    this.updateMiniGameBanner();
    this.updateMissionHud();

    if (broadcast && this.connected) {
      this.sendPacket({
        type: 'minigame_start',
        senderId: this.localId,
        mode: 'manhunt',
        hunterId,
      });
    }
  }

  getNearbyMissionProp(maxDist = 2.6) {
    for (const p of this.missionProps) {
      const d = Math.hypot(
        p.x - this.player.position.x,
        p.y - this.player.position.y,
        p.z - this.player.position.z
      );
      if (d <= maxDist) return p;
    }
    return null;
  }

  collectMissionProp(prop, broadcast = true) {
    const idx = this.missionProps.indexOf(prop);
    if (idx === -1) return;
    this.scene.remove(prop.mesh);
    this._disposeObj(prop.mesh);
    this.missionProps.splice(idx, 1);
    this.sound.playLootCrate();

    if (this.miniGame && this.miniGame.mode === 'raid') {
      this.miniGame.intelCollected++;
      const msg = `💼 Stole Secret Intel Briefcase (${this.miniGame.intelCollected}/${this.miniGame.intelTotal}) — ${prop.label}!`;
      this.hud.toast(msg);
      this.addChatMessage('SYSTEM', msg, '#ffd700');
    } else if (this.miniGame && this.miniGame.mode === 'manhunt') {
      this.miniGame.beaconsCollected++;
      const msg = `📡 Activated Hider Decoy Beacon (${this.miniGame.beaconsCollected}/${this.miniGame.beaconsTotal})!`;
      this.hud.toast(msg);
      this.addChatMessage('SYSTEM', msg, '#00ffcc');
    }

    this.updateMissionHud();
    if (broadcast && this.connected) {
      this.sendPacket({
        type: 'mission_prop_claim',
        senderId: this.localId,
        propId: prop.id,
      });
    }
  }

  updateMissionHud() {
    if (!this.missionHudEl) return;
    if (!this.miniGame || (this.miniGame.mode !== 'raid' && this.miniGame.mode !== 'manhunt')) {
      this.missionHudEl.classList.add('hidden');
      return;
    }
    this.missionHudEl.classList.remove('hidden');

    if (this.miniGame.mode === 'raid') {
      const m = this.miniGame;
      const s1 = m.infiltrated ? '✅' : '⬜';
      const s2 = m.intelCollected >= m.intelTotal ? '✅' : '⬜';
      const s3 = m.bossDefeated ? '✅' : '⬜';
      const s4 = m.extractTimer <= 0 ? '✅' : '⬜';
      this.missionHudEl.innerHTML = `
        <div class="mh-title">🎯 CO-OP SPEC-OPS RAID OBJECTIVES</div>
        <div class="mh-step ${m.infiltrated ? 'done' : ''}">${s1} 1. Infiltrate Tactical Compound (Use bushes &amp; 1-block vents)</div>
        <div class="mh-step ${m.intelCollected >= m.intelTotal ? 'done' : ''}">${s2} 2. Steal 3 Secret Intel Briefcases (${m.intelCollected}/${m.intelTotal}) [Walk over / F]</div>
        <div class="mh-step ${m.bossDefeated ? 'done' : ''}">${s3} 3. Eliminate the Armored Boss Guard (${m.bossDefeated ? '1/1' : '0/1'})</div>
        <div class="mh-step">${s4} 4. Hold Green Smoke Extraction Zone (${Math.ceil(m.extractTimer)}s left)</div>
      `;
    } else if (this.miniGame.mode === 'manhunt') {
      const m = this.miniGame;
      const hidersAlive = Array.from(this.remotePlayers.values()).filter((r) => r.roleTag === 'HIDER' && r.health > 0).length + (m.isHunter ? 0 : 1);
      const phaseText = m.prepTimer > 0
        ? `⏳ Prep Phase: ${Math.ceil(m.prepTimer)}s (Hiders hide in 1-block vents, trees &amp; bushes!)`
        : `🔥 Hunt Active: ${Math.ceil(m.huntTimer)}s remaining`;
      this.missionHudEl.innerHTML = `
        <div class="mh-title">🕵️ FRIENDS HIDE &amp; SEEK / MANHUNT (${m.isHunter ? '😈 HUNTER' : '🕵️ HIDER'})</div>
        <div class="mh-step">${phaseText}</div>
        <div class="mh-step">👤 Hiders Remaining: <strong>${hidersAlive}</strong> (Nametags Hidden!)</div>
        <div class="mh-step">📡 Hider Decoy Beacons: <strong>${m.beaconsCollected}/${m.beaconsTotal}</strong></div>
        <div class="mh-step">💡 Tip: Press <kbd>Ctrl</kbd> or <kbd>C</kbd> to crouch into 1-block vents &amp; hollow bushes!</div>
      `;
    }
  }

  /* --------------------------------------- Emotes & Dances (B Key Wheel) */

  toggleEmoteWheel(force, relock = false) {
    if (!this.emoteWheelEl) return;
    this.emoteWheelOpen = typeof force === 'boolean' ? force : !this.emoteWheelOpen;
    this.emoteWheelEl.classList.toggle('hidden', !this.emoteWheelOpen);

    if (this.emoteWheelOpen) {
      this.player.releaseAllKeys();
      this.weapons.setTrigger(false);
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (_) { }
      }
    } else if (relock) {
      const canvas = document.querySelector('#game canvas');
      if (canvas && document.getElementById('overlay').classList.contains('hidden')) {
        try {
          const res = canvas.requestPointerLock();
          if (res && typeof res.catch === 'function') res.catch(() => { });
        } catch (_) { }
      }
    }
  }

  performEmote(emoteId) {
    const def = EMOTE_DEFS[emoteId];
    if (!def) return;
    this.player.triggerEmote(def.id, def.duration);
    this.weapons.swingHand();
    if (this.sound.playEmote) this.sound.playEmote();

    const msg = `${def.icon} ${this.playerName} performed ${def.name}!`;
    this.hud.toast(msg);
    this.addChatMessage('SYSTEM', msg, '#ffe28a');

    if (this.connected) {
      this.sendPacket({
        type: 'emote',
        senderId: this.localId,
        senderName: this.playerName,
        emoteId: def.id,
      });
    }
  }

  /* ------------------------------------- Quick 3D Tactical Ping (Z Key) */

  sendTacticalPing() {
    const dir = new THREE.Vector3();
    this.player.camera.getWorldDirection(dir);
    const hit = this.world.raycast(this.player.camera.position, dir, 160);
    const pt = hit
      ? this.player.camera.position.clone().addScaledVector(dir, hit.t)
      : this.player.camera.position.clone().addScaledVector(dir, 45);

    this.spawnPingMarker(pt.x, pt.y, pt.z, this.playerName, '#00ffcc');
    if (this.sound.playPing) this.sound.playPing();
    this.hud.toast(`📍 Pinged location (${Math.round(pt.x)}, ${Math.round(pt.y)}, ${Math.round(pt.z)})`);

    if (this.connected) {
      this.sendPacket({
        type: 'ping',
        senderId: this.localId,
        senderName: this.playerName,
        x: Number(pt.x.toFixed(1)),
        y: Number(pt.y.toFixed(1)),
        z: Number(pt.z.toFixed(1)),
      });
    }
  }

  spawnPingMarker(x, y, z, senderName = 'Player', colorHex = '#00ffcc') {
    while (this.pings.length >= 6) {
      const old = this.pings.shift();
      this.scene.remove(old.group);
    }

    const group = new THREE.Group();
    group.position.set(x, y, z);

    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: 0x00ffcc })
    );
    diamond.position.y = 1.6;
    group.add(diamond);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 36, 8),
      new THREE.MeshBasicMaterial({
        color: 0x00ffcc,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pillar.position.y = 18;
    group.add(pillar);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.55, 20),
      new THREE.MeshBasicMaterial({
        color: 0x00ffcc,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(10, 20, 28, 0.86)';
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 8, 236, 48, 12);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00ffcc';
    ctx.fillText(`📍 ${senderName}`, 128, 39);

    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(2.2, 0.55, 1);
    sprite.position.y = 2.65;
    sprite.renderOrder = 14;
    group.add(sprite);

    this.scene.add(group);
    this.pings.push({
      group,
      diamond,
      ring,
      tex,
      x, y, z,
      name: `${senderName}'s Ping`,
      icon: '📍',
      color: colorHex,
      timer: 9.0,
      maxTimer: 9.0,
    });
  }

  /* --------------------------- Live Scoreboard (Tab) & Mini-Games */

  setScoreboardVisible(visible) {
    if (!this.scoreboardModalEl) return;
    this.scoreboardModalEl.classList.toggle('hidden', !visible);
    if (visible) this.renderScoreboard();
  }

  renderScoreboard() {
    if (!this.scoreboardBodyEl) return;
    const rows = [
      {
        id: this.localId,
        name: `${this.playerName} (You)`,
        role: this.connected ? (this.isHost ? '👑 Host' : '🟢 Guest') : '🎮 Solo',
        kills: this.kills,
        deaths: this.deaths,
        ping: '0 ms',
        voiceHtml: this.voice && this.voice.enabled
          ? (this.voice.micMuted ? '🔇 Muted' : this.voice.isLocalSpeaking ? '🔊 Speaking' : '🎙️ Live')
          : '🎙️ Off',
        self: true,
      },
    ];

    for (const [id, rp] of this.remotePlayers) {
      const muted = this.voice && this.voice.isPeerMuted(id);
      const voiceBtn = rp.isAiHider
        ? '🤖 AI'
        : `<button class="sb-mute-btn" data-mute-peer="${id}">${muted ? '🔇 Unmute' : (rp.isSpeaking ? '🔊 Speaking' : '🔊 Mute')}</button>`;
      rows.push({
        id,
        name: rp.name,
        role: rp.isAiHider ? '🤖 AI Hider' : rp.isHost ? '👑 Host' : '🟢 Online',
        kills: rp.kills || 0,
        deaths: rp.deaths || 0,
        ping: `${rp.pingMs} ms`,
        voiceHtml: voiceBtn,
        self: false,
      });
    }

    rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

    this.scoreboardBodyEl.innerHTML = rows.map((r, i) => {
      const kd = r.deaths === 0 ? r.kills.toFixed(1) : (r.kills / r.deaths).toFixed(1);
      return `<tr class="${r.self ? 'sb-self' : ''}">
        <td>#${i + 1}</td>
        <td><strong>${r.name}</strong></td>
        <td>${r.role}</td>
        <td>${r.kills}</td>
        <td>${r.deaths}</td>
        <td>${kd}</td>
        <td>${r.ping}</td>
        <td>${r.voiceHtml}</td>
      </tr>`;
    }).join('');

    this.scoreboardBodyEl.querySelectorAll('[data-mute-peer]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        const pid = btn.getAttribute('data-mute-peer');
        if (this.voice) {
          const nowMuted = this.voice.togglePeerMute(pid);
          this.hud.toast(nowMuted ? '🔇 Muted player voice' : '🔊 Unmuted player voice');
          this.renderScoreboard();
        }
      });
    });
  }

  startDeathmatch(broadcast = true) {
    this.clearMissionProps();
    this.setPvp(true, false);
    this.kills = 0;
    this.deaths = 0;
    for (const [, rp] of this.remotePlayers) {
      rp.kills = 0;
      rp.deaths = 0;
    }
    this.miniGame = { mode: 'deathmatch', timer: 180 };
    this.hud.showDiscovery('⚔️ 3-MIN PVP DEATHMATCH STARTED! Most kills wins!');
    this.addChatMessage('SYSTEM', '⚔️ 3-Minute PvP Deathmatch started! Friendly Fire is ON.', '#ff6b5b');
    this.updateMiniGameBanner();
    this.updateMissionHud();

    if (broadcast && this.connected) {
      this.sendPacket({ type: 'minigame_start', senderId: this.localId, mode: 'deathmatch', duration: 180 });
    }
  }

  startZombieHorde(broadcast = true) {
    this.clearMissionProps();
    this.setPvp(false, false);
    this.hordeWave = (this.hordeWave || 0) + 1;
    const waveCount = 10 + this.hordeWave * 3;
    this.miniGame = { mode: 'horde', wave: this.hordeWave, timer: 0 };

    const rng = mulberry32((this.world.seed + this.hordeWave * 997) >>> 0);
    for (let i = 0; i < waveCount; i++) {
      const ang = (i / waveCount) * Math.PI * 2;
      const dist = 20 + (i % 3) * 6;
      const zx = Math.round(this.player.position.x + Math.cos(ang) * dist);
      const zz = Math.round(this.player.position.z + Math.sin(ang) * dist);
      const zy = this.world.getSurfaceHeight(zx, zz);
      const zomb = new Mob(this.world, 'zombie', rng);
      zomb.position.set(zx + 0.5, zy + 1, zz + 0.5);
      zomb.mesh.position.copy(zomb.position);
      this.scene.add(zomb.mesh);
      this.mobs.mobs.push(zomb);
    }

    const title = `🧟 CO-OP ZOMBIE HORDE WAVE ${this.hordeWave} (${waveCount} Zombies Incoming!)`;
    this.hud.showDiscovery(title);
    this.addChatMessage('SYSTEM', title, '#63e87c');
    this.updateMiniGameBanner();
    this.updateMissionHud();

    if (broadcast && this.connected) {
      this.sendPacket({ type: 'minigame_start', senderId: this.localId, mode: 'horde', wave: this.hordeWave });
    }
  }

  updateMiniGameBanner() {
    if (!this.minigameBannerEl) return;
    if (!this.miniGame) {
      this.minigameBannerEl.classList.add('hidden');
      return;
    }
    this.minigameBannerEl.classList.remove('hidden');

    if (this.miniGame.mode === 'deathmatch') {
      const sec = Math.max(0, Math.ceil(this.miniGame.timer));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      let leader = this.playerName;
      let bestK = this.kills;
      for (const [, rp] of this.remotePlayers) {
        if ((rp.kills || 0) > bestK) {
          bestK = rp.kills;
          leader = rp.name;
        }
      }
      this.minigameBannerEl.textContent = `⚔️ PVP DEATHMATCH [${mm}:${ss}] • 🏆 Leader: ${leader} (${bestK} Kills)`;
    } else if (this.miniGame.mode === 'horde') {
      const zombiesLeft = this.mobs.mobs.filter((m) => !m.dead && m.type === 'zombie').length;
      this.minigameBannerEl.textContent = `🧟 CO-OP ZOMBIE HORDE (WAVE ${this.miniGame.wave}) • 🎯 ${zombiesLeft} Zombies Remaining`;
    } else if (this.miniGame.mode === 'raid') {
      const m = this.miniGame;
      this.minigameBannerEl.textContent = `🎯 SPEC-OPS RAID • 💼 Intel: ${m.intelCollected}/${m.intelTotal} • 🛡️ Boss: ${m.bossDefeated ? 'DEFEATED' : 'ACTIVE'} • 🚁 Extract: ${Math.ceil(m.extractTimer)}s`;
    } else if (this.miniGame.mode === 'manhunt') {
      const m = this.miniGame;
      const hidersAlive = Array.from(this.remotePlayers.values()).filter((r) => r.roleTag === 'HIDER' && r.health > 0).length + (m.isHunter ? 0 : 1);
      const timerTxt = m.prepTimer > 0 ? `Prep ${Math.ceil(m.prepTimer)}s` : `${Math.ceil(m.huntTimer)}s`;
      this.minigameBannerEl.textContent = `🕵️ HIDE & SEEK [${timerTxt}] • 👤 Hiders: ${hidersAlive} • 📡 Beacons: ${m.beaconsCollected}/${m.beaconsTotal}`;
    }
  }

  /* --------------------------------------------------- In-Game Chat (T) */

  openChat() {
    if (!this.chatContainer || !this.chatInput) return;
    this.chatOpen = true;
    this.chatContainer.classList.add('active', 'visible');
    this.chatInputRow.classList.remove('hidden');
    clearTimeout(this.chatHideTimer);
    this.player.releaseAllKeys();
    this.weapons.setTrigger(false);
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch (_) { }
    }
    setTimeout(() => {
      if (this.chatInput) this.chatInput.focus();
    }, 20);
  }

  closeChat(relock = false) {
    if (!this.chatContainer) return;
    this.chatOpen = false;
    this.chatContainer.classList.remove('active');
    if (this.chatInputRow) this.chatInputRow.classList.add('hidden');
    if (this.chatInput) this.chatInput.blur();
    this.scheduleChatFade();

    if (relock) {
      const canvas = document.querySelector('#game canvas');
      if (canvas && document.getElementById('overlay').classList.contains('hidden')) {
        try {
          const res = canvas.requestPointerLock();
          if (res && typeof res.catch === 'function') res.catch(() => { });
        } catch (_) { }
      }
    }
  }

  scheduleChatFade() {
    clearTimeout(this.chatHideTimer);
    this.chatHideTimer = setTimeout(() => {
      if (!this.chatOpen && this.chatContainer) {
        this.chatContainer.classList.remove('visible');
      }
    }, 8500);
  }

  submitChatInput() {
    const text = this.chatInput ? this.chatInput.value.trim() : '';
    if (this.chatInput) this.chatInput.value = '';
    if (text) this.sendChatMessage(text);
    this.closeChat(true);
  }

  sendChatMessage(text) {
    const clean = String(text).slice(0, 140);
    if (!clean) return;
    this.addChatMessage(this.playerName, clean, '#ffd55a');
    if (this.connected) {
      this.sendPacket({
        type: 'chat',
        senderId: this.localId,
        senderName: this.playerName,
        text: clean,
      });
    }
  }

  addChatMessage(sender, text, color = '#7dd3fc') {
    if (!this.chatMessagesEl || !this.chatContainer) return;
    const row = document.createElement('div');
    row.className = 'chat-line';
    const tag = document.createElement('strong');
    tag.style.color = color;
    tag.textContent = sender === 'SYSTEM' ? '🌐 ' : `[${sender}]: `;
    const body = document.createElement('span');
    body.textContent = text;
    if (sender === 'SYSTEM') body.style.color = color;
    row.append(tag, body);

    this.chatMessagesEl.appendChild(row);
    while (this.chatMessagesEl.children.length > 35) {
      this.chatMessagesEl.removeChild(this.chatMessagesEl.firstChild);
    }
    this.chatMessagesEl.scrollTop = this.chatMessagesEl.scrollHeight;
    this.chatContainer.classList.add('visible');
    this.scheduleChatFade();
  }

  /* -------------------------------------------- Room Code Host & Join */

  generateRoomCode() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = 'VC-';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  normalizeRoomCode(raw) {
    const cleaned = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) return '';
    if (cleaned.startsWith('VC') && cleaned.length === 6) return `VC-${cleaned.slice(2)}`;
    if (cleaned.length === 4) return `VC-${cleaned}`;
    return cleaned.slice(0, 10);
  }

  peerIdForRoom(code) {
    return MP_PEER_PREFIX + code.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  hostRoom(customCode = null) {
    this.disconnect();
    this.isPublicLobby = false;
    if (this.nameInput && this.nameInput.value.trim()) {
      this.playerName = this.nameInput.value.trim().slice(0, 18);
    }
    this.roomCode = customCode ? this.normalizeRoomCode(customCode) : this.generateRoomCode();
    this.isHost = true;
    this.connected = true;

    this.openBroadcastChannel(this.roomCode);
    this.initPeerJS(this.peerIdForRoom(this.roomCode), true);

    this.updateStatusUI(`🟢 Hosting Room ${this.roomCode} — Share code with friends!`);
    this.hud.toast(`🌐 Hosting Multiplayer Room: ${this.roomCode} (Seed: ${this.world.seed})`);
    this.addChatMessage('SYSTEM', `Hosting Room ${this.roomCode} as ${this.playerName}. Share this code with friends to join!`, '#5ce080');
    return this.roomCode;
  }

  /**
   * 1-Click "🌐 Online (Quick Play)" Public Matchmaking!
   * Scans the pool of 5 fixed serverless PeerJS public lobby IDs
   * (`voxelcraft-public-lobby-1`..`5` or `voxelcraft-peaceful-lobby-1`..`5`, max 8 players).
   * Joins the first open public lobby automatically, or claims & hosts the first available slot!
   */
  joinPublicMatchmaking(lobbyType = 'freeroam') {
    this.disconnect();
    this.isPublicLobby = false;
    if (this.nameInput && this.nameInput.value.trim()) {
      this.playerName = this.nameInput.value.trim().slice(0, 18);
    }

    this.isPublicLobby = true;
    this.publicLobbyType = lobbyType === 'peaceful' ? 'peaceful' : 'freeroam';
    this.publicLobbyIndex = 1;
    const prefix = this.publicLobbyType === 'peaceful'
      ? 'voxelcraft-peaceful-lobby-'
      : 'voxelcraft-public-lobby-';

    this.roomCode = this.publicLobbyType === 'peaceful' ? 'PEACE-1' : 'PUBLIC-1';
    this.connected = true;
    this.isHost = false;

    if (this.modes) {
      this.modes.launchMode(this.publicLobbyType === 'peaceful' ? 'peaceful' : 'freeroam', false);
    }
    if (this.publicLobbyType === 'peaceful') {
      this.setPvp(false, false);
    }

    this.updateStatusUI('🌐 Finding Online Players...');
    this.hud.toast('🌐 Finding Online Players — Scanning Public Lobbies #1–#5...');

    // Local BroadcastChannel instant matchmaking across same-PC / LAN browser tabs
    const bcKey = `${prefix}1`;
    this.openBroadcastChannel(bcKey);
    let answeredOnBc = false;
    const origOnPacket = this.onPacketReceived.bind(this);
    this._onWelcomeHook = () => { answeredOnBc = true; };

    this.sendPacket({
      type: 'join_request',
      senderId: this.localId,
      name: this.playerName,
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
    });

    const finalizeAsPublicHost = (slotIdx) => {
      if (!this.connected || answeredOnBc) return;
      this.publicLobbyIndex = slotIdx;
      this.roomCode = this.publicLobbyType === 'peaceful' ? `PEACE-${slotIdx}` : `PUBLIC-${slotIdx}`;
      this.isHost = true;
      const label = this.publicLobbyType === 'peaceful' ? '🌿 PEACEFUL ONLINE' : '🌐 PUBLIC ONLINE';
      this.updateStatusUI(`🟢 ${label} • Lobby #${slotIdx} • ${this.playerCount}/${this.publicMaxPlayers} Players`);
      this.hud.toast(`🟢 ${label} Connected (Lobby #${slotIdx} • ${this.playerCount}/${this.publicMaxPlayers} Players)!`);
      this.addChatMessage('SYSTEM', `${label}: Joined Public Lobby #${slotIdx} (${this.playerCount}/${this.publicMaxPlayers} Players). Anyone clicking "🌐 Online" will join automatically!`, '#4ade80');
    };

    if (window.__skipPeerBroker || typeof Peer === 'undefined') {
      setTimeout(() => {
        if (!answeredOnBc) finalizeAsPublicHost(1);
      }, 180);
      return this.roomCode;
    }

    // Serverless PeerJS Public Lobby Pool Scanner (Lobbies 1..5)
    const tryLobbySlot = (slotIdx) => {
      if (!this.connected || slotIdx > 5) {
        finalizeAsPublicHost(1);
        return;
      }
      this.publicLobbyIndex = slotIdx;
      const lobbyPeerId = `${prefix}${slotIdx}`;
      try {
        // Attempt to claim the lobby ID; if already taken by an active Host, connect to that Host!
        const candidatePeer = new Peer(lobbyPeerId);
        let handled = false;

        candidatePeer.on('open', () => {
          if (handled) return;
          handled = true;
          this.peer = candidatePeer;
          if (this.voice) this.voice.onPeerReady(candidatePeer);
          candidatePeer.on('connection', (conn) => {
            if (this.peer !== candidatePeer || !this.isHost) return;
            this.setupPeerConnection(conn, true);
          });
          finalizeAsPublicHost(slotIdx);
        });

        candidatePeer.on('error', (err) => {
          if (handled) return;
          handled = true;
          try { candidatePeer.destroy(); } catch (_) { }
          if (err && err.type === 'unavailable-id') {
            // Lobby #slotIdx is currently active! Connect to it as a Guest!
            const guestPeer = new Peer();
            this.peer = guestPeer;
            guestPeer.on('open', () => {
              if (this.voice) this.voice.onPeerReady(guestPeer);
              const conn = guestPeer.connect(lobbyPeerId, { reliable: true });
              this.hostConn = conn;
              this.isHost = false;
              this.roomCode = this.publicLobbyType === 'peaceful' ? `PEACE-${slotIdx}` : `PUBLIC-${slotIdx}`;
              this.setupPeerConnection(conn, false);
              // If full or unreachable after 2.2s, advance to Lobby #(slotIdx + 1)
              setTimeout(() => {
                if (this.connected && !this.isHost && this.remotePlayers.size === 0 && slotIdx < 5) {
                  try { guestPeer.destroy(); } catch (_) { }
                  tryLobbySlot(slotIdx + 1);
                }
              }, 2200);
            });
            guestPeer.on('error', () => {
              tryLobbySlot(slotIdx + 1);
            });
          } else {
            finalizeAsPublicHost(slotIdx);
          }
        });
      } catch (_) {
        finalizeAsPublicHost(slotIdx);
      }
    };

    tryLobbySlot(1);
    return this.roomCode;
  }

  joinRoom(rawCode) {
    const code = this.normalizeRoomCode(rawCode);
    if (!code) {
      this.hud.toast('Please enter a valid 6-character Room Code (e.g. VC-4821)');
      return false;
    }
    this.disconnect();
    this.isPublicLobby = false;
    if (this.nameInput && this.nameInput.value.trim()) {
      this.playerName = this.nameInput.value.trim().slice(0, 18);
    }
    if (this.joinInput) this.joinInput.value = code;

    this.roomCode = code;
    this.isHost = false;
    this.connected = true;

    this.openBroadcastChannel(this.roomCode);
    this.initPeerJS(null, false);

    this.sendPacket({
      type: 'join_request',
      senderId: this.localId,
      name: this.playerName,
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
    });

    this.updateStatusUI(`🟡 Connecting to Room ${this.roomCode}...`);
    this.hud.toast(`🌐 Connecting to Room ${this.roomCode}...`);
    return true;
  }

  openBroadcastChannel(code) {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc = new BroadcastChannel(`voxelcraft_room_${code}`);
      this.bc.onmessage = (ev) => {
        if (ev && ev.data) this.onPacketReceived(ev.data, null);
      };
    } catch (_) { }
  }

  initPeerJS(peerId, asHost) {
    if (window.__skipPeerBroker) return;
    if (typeof Peer === 'undefined') {
      this.ensurePeerJsCdnLoaded();
      return;
    }
    try {
      const peer = peerId ? new Peer(peerId) : new Peer();
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer) return;
        if (this.voice) this.voice.onPeerReady(peer);
        if (asHost) {
          this.updateStatusUI(`🟢 Hosting Room ${this.roomCode} (P2P Online)`);
        } else {
          const hostPeerId = this.peerIdForRoom(this.roomCode);
          const conn = peer.connect(hostPeerId, { reliable: true });
          this.hostConn = conn;
          this.setupPeerConnection(conn, false);
        }
      });

      peer.on('connection', (conn) => {
        if (this.peer !== peer || !this.isHost) return;
        this.setupPeerConnection(conn, true);
      });

      peer.on('error', () => { });
    } catch (_) { }
  }

  setupPeerConnection(conn, isIncomingOnHost) {
    conn.on('open', () => {
      if (isIncomingOnHost) {
        if (this.playerCount >= MP_MAX_PLAYERS) {
          conn.send({ type: 'room_full', max: MP_MAX_PLAYERS });
          setTimeout(() => conn.close(), 300);
          return;
        }
        this.guestConns.set(conn.peer, conn);
      } else {
        this.sendPacket({
          type: 'join_request',
          senderId: this.localId,
          name: this.playerName,
          x: this.player.position.x,
          y: this.player.position.y,
          z: this.player.position.z,
        });
      }
    });

    conn.on('data', (data) => this.onPacketReceived(data, conn));

    conn.on('close', () => {
      if (isIncomingOnHost) {
        this.guestConns.delete(conn.peer);
        if (conn._vcPlayerId) this.removeRemotePlayer(conn._vcPlayerId, true);
      } else if (this.hostConn === conn) {
        this.addChatMessage('SYSTEM', 'Disconnected from Host.', '#ff7766');
        this.updateStatusUI();
      }
    });

    conn.on('error', () => { });
  }

  disconnect(reason = '') {
    if (this.connected) {
      this.sendPacket({
        type: 'player_leave',
        senderId: this.localId,
        name: this.playerName,
      });
    }

    if (this.bc) {
      try { this.bc.close(); } catch (_) { }
      this.bc = null;
    }
    if (this.hostConn) {
      try { this.hostConn.close(); } catch (_) { }
      this.hostConn = null;
    }
    for (const [, c] of this.guestConns) {
      try { c.close(); } catch (_) { }
    }
    this.guestConns.clear();
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) { }
      this.peer = null;
    }

    this.clearMissionProps();
    for (const [, rp] of this.remotePlayers) rp.dispose();
    this.remotePlayers.clear();
    this.vehicles.passengerOf = null;

    this.roomCode = null;
    this.isHost = false;
    this.connected = false;
    this.isPublicLobby = false;
    this.updateStatusUI();

    if (reason) {
      this.hud.toast(`🌐 ${reason}`);
      this.addChatMessage('SYSTEM', reason, '#ffaa66');
    }
  }

  /* --------------------------------------------------- Packet Transport */

  sendPacket(payload) {
    if (!this.connected) return;
    const pkt = {
      ...payload,
      _pid: payload._pid || `${this.localId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    this.seenPackets.add(pkt._pid);
    if (this.seenPackets.size > 600) {
      const first = this.seenPackets.values().next().value;
      this.seenPackets.delete(first);
    }

    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch (_) { }
    }

    if (this.isHost) {
      for (const [, conn] of this.guestConns) {
        if (conn.open) {
          try { conn.send(pkt); } catch (_) { }
        }
      }
    } else if (this.hostConn && this.hostConn.open) {
      try { this.hostConn.send(pkt); } catch (_) { }
    }
  }

  onPacketReceived(pkt, sourceConn) {
    if (!pkt || typeof pkt !== 'object') return;
    if (pkt.senderId === this.localId) return;
    if (pkt._pid) {
      if (this.seenPackets.has(pkt._pid)) return;
      this.seenPackets.add(pkt._pid);
    }

    if (this.isHost && sourceConn) {
      if (pkt.senderId) sourceConn._vcPlayerId = pkt.senderId;
      for (const [, conn] of this.guestConns) {
        if (conn !== sourceConn && conn.open) {
          try { conn.send(pkt); } catch (_) { }
        }
      }
      if (this.bc) {
        try { this.bc.postMessage(pkt); } catch (_) { }
      }
    }

    switch (pkt.type) {
      case 'join_request':
        if (this.isHost) {
          const maxCap = this.isPublicLobby ? this.publicMaxPlayers : MP_MAX_PLAYERS;
          if (this.playerCount >= maxCap && !this.remotePlayers.has(pkt.senderId)) {
            this.sendPacket({ type: 'room_full', targetId: pkt.senderId, max: maxCap });
            return;
          }
          const rp = this.getOrCreateRemotePlayer(pkt.senderId, {
            name: pkt.name,
            x: pkt.x,
            y: pkt.y,
            z: pkt.z,
            isHost: false,
          });
          const allEdits = this.world.serializeEdits();
          const initialBatch = allEdits.slice(0, 500);
          this.sendPacket({
            type: 'welcome',
            senderId: this.localId,
            targetId: pkt.senderId,
            hostId: this.localId,
            hostName: this.playerName,
            seed: this.world.seed,
            edits: initialBatch,
            time: this.sky.time,
            weather: this.sky.weather,
            pvp: this.pvpEnabled,
            hostState: this.buildLocalStatePacket(),
          });
          if (allEdits.length > 500) {
            this.streamWorldEditsToPeers(this.world.seed, allEdits.slice(500), pkt.senderId, false);
          }
          this.addChatMessage('SYSTEM', `🟢 ${rp.name} joined Room ${this.roomCode}! (${this.playerCount}/${MP_MAX_PLAYERS})`, '#5ce080');
          this.hud.toast(`🟢 ${rp.name} joined the game!`);
          this.updateStatusUI();
        }
        break;

      case 'room_full':
        if (!pkt.targetId || pkt.targetId === this.localId) {
          this.disconnect(`Room is full (max ${MP_MAX_PLAYERS} players).`);
        }
        break;

      case 'welcome':
        if (!this.isHost) {
          if (typeof pkt.seed === 'number' && pkt.seed !== this.world.seed && this.onJoinWorldSeed) {
            this.applyingRemoteEdit = true;
            this.onJoinWorldSeed(pkt.seed, pkt.edits || []);
            this.applyingRemoteEdit = false;
          } else if (Array.isArray(pkt.edits) && pkt.edits.length > 0) {
            this.applyingRemoteEdit = true;
            for (const [bx, by, bz, bid] of pkt.edits) {
              this.world.setBlock(bx, by, bz, bid);
            }
            this.applyingRemoteEdit = false;
          }
          if (typeof pkt.time === 'number') this.sky.time = pkt.time;
          if (pkt.weather) {
            this.sky.setWeather(pkt.weather);
            this.hud.setWeatherLabel(this.sky.weather);
          }
          this.setPvp(!!pkt.pvp, false);

          if (pkt.hostState) {
            const hostRp = this.getOrCreateRemotePlayer(pkt.hostId, {
              ...pkt.hostState,
              isHost: true,
            });
            hostRp.applyState(pkt.hostState);
          }

          if (pkt.targetId === this.localId) {
            if (this._onWelcomeHook) this._onWelcomeHook();
            this.addChatMessage('SYSTEM', `🟢 Connected to ${pkt.hostName}'s World (${this.roomCode} • Seed ${pkt.seed})`, '#5ce080');
            this.hud.toast(`🟢 Joined ${pkt.hostName}'s World (${this.roomCode})!`);
          }
          this.updateStatusUI();
        }
        break;

      case 'player_state': {
        const rp = this.getOrCreateRemotePlayer(pkt.senderId, pkt);
        rp.applyState(pkt);
        break;
      }

      case 'player_leave':
        this.removeRemotePlayer(pkt.senderId, true);
        break;

      case 'block_edit':
        this.applyingRemoteEdit = true;
        this.world.setBlock(pkt.x, pkt.y, pkt.z, pkt.id);
        this.applyingRemoteEdit = false;
        break;

      case 'shoot': {
        const rp = this.remotePlayers.get(pkt.senderId);
        if (rp) rp.onRemoteShoot(pkt.weaponId, this.weapons);
        const start = rp
          ? rp.getMuzzleWorldPos()
          : new THREE.Vector3(pkt.sx, pkt.sy, pkt.sz);
        if (this.sound && this.sound.playGunshot) {
          const d = this.player.position.distanceTo(start);
          if (d < 110) this.sound.playGunshot(pkt.weaponId || 'rifle', start);
        }
        const def = WEAPON_DEFS[pkt.weaponId] || WEAPON_DEFS.rifle;
        if (Array.isArray(pkt.ends)) {
          for (const [ex, ey, ez] of pkt.ends) {
            const end = new THREE.Vector3(ex, ey, ez);
            this.weapons.spawnTracer(start, end, def.tracerColor, def.tracerLife, def.vaporTrail);
            this.weapons.spawnDebris(end, 0xffcc55, 3);
          }
        }
        break;
      }

      case 'projectile': {
        const start = new THREE.Vector3(pkt.sx, pkt.sy, pkt.sz);
        const dir = new THREE.Vector3(pkt.dx, pkt.dy, pkt.dz);
        if (pkt.kind === 'rocket') {
          this.weapons.spawnRocket(start, dir, true);
        } else if (pkt.kind === 'grenade') {
          this.weapons.spawnRemoteGrenade(start, dir);
        } else if (pkt.kind === 'c4') {
          this.weapons.spawnStickyC4Projectile(start, dir, true);
        }
        break;
      }

      case 'grapple': {
        const rp = this.remotePlayers.get(pkt.senderId);
        if (rp) rp.setGrapple(new THREE.Vector3(pkt.x, pkt.y, pkt.z));
        break;
      }

      case 'emote': {
        const rp = this.remotePlayers.get(pkt.senderId);
        if (rp) rp.triggerEmote(pkt.emoteId);
        const def = EMOTE_DEFS[pkt.emoteId];
        if (def) {
          this.addChatMessage('SYSTEM', `${def.icon} ${pkt.senderName || 'Player'} performed ${def.name}!`, '#ffe28a');
        }
        break;
      }

      case 'ping':
        this.spawnPingMarker(pkt.x, pkt.y, pkt.z, pkt.senderName || 'Friend', '#00ffcc');
        if (this.sound.playPing) this.sound.playPing();
        this.addChatMessage('SYSTEM', `📍 ${pkt.senderName || 'Friend'} pinged (${pkt.x}, ${pkt.y}, ${pkt.z})`, '#00ffcc');
        break;

      case 'airdrop_spawn':
        this._receivingAirDrop = true;
        this.vehicles.spawnAirDrop(pkt.x, pkt.z, pkt.reward, pkt.dropId);
        this._receivingAirDrop = false;
        break;

      case 'airdrop_claim': {
        const found = this.vehicles.airDrops.find((d) => d.id === pkt.dropId);
        if (found) this.vehicles.claimAirDrop(found, true);
        this.addChatMessage('SYSTEM', `📦 ${pkt.claimerName} looted the Supply Air Drop (${pkt.rewardLabel})!`, '#ffd55a');
        break;
      }

      case 'minigame_start':
        if (pkt.mode === 'deathmatch') this.startDeathmatch(false);
        else if (pkt.mode === 'horde') this.startZombieHorde(false);
        else if (pkt.mode === 'raid') this.startSpecOpsRaid(false);
        else if (pkt.mode === 'manhunt') this.startManhunt(false, pkt.hunterId);
        break;

      case 'mission_prop_claim': {
        const prop = this.missionProps.find((p) => p.id === pkt.propId);
        if (prop) this.collectMissionProp(prop, false);
        break;
      }

      case 'explosion': {
        const center = new THREE.Vector3(pkt.cx, pkt.cy, pkt.cz);
        this.applyingRemoteEdit = true;
        this.weapons.createExplosion(center, pkt.radius || 2.8, pkt.damage || 150, this.player, true);
        this.applyingRemoteEdit = false;
        break;
      }

      case 'player_damage':
        if (pkt.targetId === this.localId && this.pvpEnabled) {
          const fromPos = new THREE.Vector3(pkt.ax || 0, pkt.ay || 20, pkt.az || 0);
          const prevHp = this.player.health;
          if (prevHp > 0 && prevHp <= pkt.amount) {
            this.deaths++;
            const killerRp = this.remotePlayers.get(pkt.attackerId);
            if (killerRp) killerRp.kills = (killerRp.kills || 0) + 1;
            this.sendPacket({
              type: 'kill_feed',
              senderId: this.localId,
              killerId: pkt.attackerId,
              killerName: pkt.attackerName || 'Player',
              victimId: this.localId,
              victimName: this.playerName,
              weaponName: pkt.weaponName || 'Weapon',
              headshot: !!pkt.headshot,
            });
            this.onKillFeed(pkt.attackerName || 'Player', this.playerName, pkt.weaponName || 'Weapon', !!pkt.headshot);
          }
          this.player.takeDamage(pkt.amount, fromPos);
        } else if (this.remotePlayers.has(pkt.targetId)) {
          const rp = this.remotePlayers.get(pkt.targetId);
          rp.flashHurt();
        }
        break;

      case 'kill_feed':
        if (pkt.killerId === this.localId) this.kills++;
        else if (this.remotePlayers.has(pkt.killerId)) {
          const krp = this.remotePlayers.get(pkt.killerId);
          krp.kills = (krp.kills || 0) + 1;
        }
        if (this.remotePlayers.has(pkt.victimId)) {
          const vrp = this.remotePlayers.get(pkt.victimId);
          vrp.deaths = (vrp.deaths || 0) + 1;
        }
        this.onKillFeed(pkt.killerName, pkt.victimName, pkt.weaponName, !!pkt.headshot);
        break;

      case 'pvp_toggle':
        this.setPvp(!!pkt.pvp, false);
        break;

      case 'chat':
        this.addChatMessage(pkt.senderName || 'Player', pkt.text || '', '#7dd3fc');
        break;

      case 'mode_launch':
        if (this.modes && pkt.modeId) {
          this.modes.launchMode(pkt.modeId, false);
        }
        break;

      case 'prop_morph': {
        const rp = this.remotePlayers.get(pkt.senderId);
        if (rp) rp.setPropDisguise(pkt.propType);
        break;
      }

      case 'portal_place':
        if (this.modes) {
          this.modes.placePortal(
            pkt.color,
            new THREE.Vector3(pkt.x, pkt.y, pkt.z),
            new THREE.Vector3(pkt.nx, pkt.ny, pkt.nz),
            false
          );
        }
        break;

      case 'voice_speaking': {
        const rp = this.remotePlayers.get(pkt.senderId);
        if (rp) {
          rp.isSpeaking = !!pkt.speaking;
          rp.redrawNameTag();
        }
        break;
      }

      case 'tnt_ignite':
        if (this.weapons && this.weapons.igniteTNT) {
          this.weapons.igniteTNT(pkt.x, pkt.y, pkt.z, this.player, pkt.fuse || 3.0, true);
        }
        break;

      case 'world_sync_start':
        if (!this.isHost && (!pkt.targetId || pkt.targetId === this.localId)) {
          this.applyingRemoteEdit = true;
          if (typeof pkt.seed === 'number' && this.onJoinWorldSeed) {
            this.onJoinWorldSeed(pkt.seed, []);
          }
          if (typeof pkt.time === 'number') this.sky.time = pkt.time;
          if (pkt.weather) {
            this.sky.setWeather(pkt.weather);
            this.hud.setWeatherLabel(this.sky.weather);
          }
          this.applyingRemoteEdit = false;
        }
        break;

      case 'world_sync_batch':
        if (!this.isHost && (!pkt.targetId || pkt.targetId === this.localId)) {
          if (Array.isArray(pkt.edits) && pkt.edits.length > 0) {
            this.applyingRemoteEdit = true;
            this.world.applySerializedEdits(pkt.edits, true);
            this.applyingRemoteEdit = false;
          }
        }
        break;

      case 'world_sync_end':
        if (!this.isHost && (!pkt.targetId || pkt.targetId === this.localId)) {
          this.world.updateStreaming(this.player.position.x, this.player.position.z, true);
          this.hud.toast(`🌐 Synced Host's Saved World (${(pkt.totalBlocks || 0).toLocaleString()} custom blocks)!`);
        }
        break;
    }
  }

  /* -------------------------------------- Remote Player Management & PvP */

  get playerCount() {
    return 1 + this.remotePlayers.size;
  }

  getOrCreateRemotePlayer(id, info = {}) {
    let rp = this.remotePlayers.get(id);
    if (!rp) {
      rp = new RemotePlayer(this.scene, this.world, id, info, this.paletteCounter++);
      this.remotePlayers.set(id, rp);
      this.updateStatusUI();
    }
    return rp;
  }

  removeRemotePlayer(id, announce = false) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    if (this.vehicles.passengerOf === rp) {
      this.vehicles.passengerOf = null;
    }
    const name = rp.name;
    rp.dispose();
    this.remotePlayers.delete(id);
    this.updateStatusUI();
    if (announce && !rp.isAiHider) {
      this.addChatMessage('SYSTEM', `🔴 ${name} left the room.`, '#ff8877');
      this.hud.toast(`🔴 ${name} disconnected`);
    }
  }

  setPvp(enabled, broadcast = false) {
    this.pvpEnabled = !!enabled;
    this.updateStatusUI();
    if (broadcast && this.connected) {
      this.sendPacket({
        type: 'pvp_toggle',
        senderId: this.localId,
        pvp: this.pvpEnabled,
      });
    }
    if (broadcast) {
      const msg = this.pvpEnabled
        ? '⚔️ Friendly Fire: PvP ON (Players can damage each other)'
        : '🛡️ Friendly Fire: Co-op Mode (PvP OFF)';
      this.hud.toast(msg);
      this.addChatMessage('SYSTEM', msg, this.pvpEnabled ? '#ff9955' : '#63e87c');
    }
  }

  onKillFeed(killer, victim, weapon, headshot = false) {
    const hs = headshot ? ' 🎯HEADSHOT' : '';
    const line = `⚔️ ${killer} eliminated ${victim} [${weapon}${hs}]`;
    this.addChatMessage('SYSTEM', line, '#ff6b5b');
    this.hud.showDiscovery(line);
  }

  /** Raycasts against all connected 3D player avatars (or AI Hiders) for PvP combat. */
  raycastPlayers(origin, dir, maxDist) {
    let best = null;
    let bestT = maxDist;

    for (const [, rp] of this.remotePlayers) {
      if (rp.health <= 0 && rp.isAiHider) continue;
      const hOffset = rp.crouching ? 0.62 : 0.95;
      const halfH = rp.crouching ? 0.65 : 1.05;
      const center = rp.position.clone().add(new THREE.Vector3(0, hOffset, 0));
      const toCenter = center.sub(origin);
      const t = toCenter.dot(dir);
      if (t < 0.4 || t > bestT) continue;

      const closest = origin.clone().addScaledVector(dir, t);
      const dx = closest.x - rp.position.x;
      const dz = closest.z - rp.position.z;
      const dy = closest.y - (rp.position.y + hOffset);

      if (Math.hypot(dx, dz) <= 0.55 && Math.abs(dy) <= halfH) {
        bestT = t;
        best = { player: rp, t, headshot: dy > halfH * 0.38 };
      }
    }
    return best;
  }

  damageRemotePlayer(rp, amount, weaponName = 'Weapon', headshot = false) {
    if ((!this.connected && !rp.isAiHider) || !this.pvpEnabled || !rp) return { killed: false };
    rp.flashHurt();
    const killed = rp.health > 0 && rp.health - amount <= 0;
    rp.health = Math.max(0, rp.health - amount);
    if (killed) {
      this.kills++;
      rp.deaths = (rp.deaths || 0) + 1;
      if (rp.isAiHider) {
        this.onKillFeed(this.playerName, rp.name, weaponName, headshot);
        setTimeout(() => this.removeRemotePlayer(rp.id, false), 650);
      } else {
        setTimeout(() => {
          rp.health = rp.maxHealth;
          rp.redrawNameTag();
        }, 900);
      }
    }
    rp.redrawNameTag();

    if (this.connected && !rp.isAiHider) {
      this.sendPacket({
        type: 'player_damage',
        senderId: this.localId,
        targetId: rp.id,
        attackerId: this.localId,
        attackerName: this.playerName,
        amount: Math.round(amount),
        weaponName,
        headshot,
        ax: this.player.position.x,
        ay: this.player.position.y,
        az: this.player.position.z,
      });
    }
    return { killed, player: rp };
  }

  applyExplosionDamageToPlayers(center, radius, maxDamage) {
    if (!this.pvpEnabled) return;
    for (const [, rp] of this.remotePlayers) {
      const dist = rp.position.distanceTo(center);
      if (dist <= radius) {
        const dmg = Math.round(maxDamage * (1 - dist / (radius + 0.5)));
        if (dmg > 4) this.damageRemotePlayer(rp, dmg, 'Explosion', false);
      }
    }
  }

  /* ----------------------------------- Event Broadcast Helpers for Game */

  broadcastBlockEdit(x, y, z, id) {
    if (!this.connected || this.applyingRemoteEdit) return;
    this.sendPacket({ type: 'block_edit', senderId: this.localId, x, y, z, id });
  }

  broadcastTntIgnite(x, y, z, fuse = 3.0) {
    if (!this.connected || this.applyingRemoteEdit) return;
    this.sendPacket({ type: 'tnt_ignite', senderId: this.localId, x, y, z, fuse });
  }

  /**
   * Streams a saved world's seed and all custom `blockEdits` in clean batches
   * of 500 blocks per packet so joining friends receive massive builds with zero lag.
   */
  streamWorldEditsToPeers(seed, edits = null, targetId = null, sendResetStart = true) {
    if (!this.connected || !this.isHost) return;
    const allEdits = Array.isArray(edits) ? edits : this.world.serializeEdits();
    const BATCH_SIZE = 500;

    if (sendResetStart) {
      this.sendPacket({
        type: 'world_sync_start',
        senderId: this.localId,
        targetId,
        seed,
        totalBlocks: allEdits.length,
        time: this.sky.time,
        weather: this.sky.weather,
      });
    }

    for (let i = 0; i < allEdits.length; i += BATCH_SIZE) {
      const batch = allEdits.slice(i, i + BATCH_SIZE);
      this.sendPacket({
        type: 'world_sync_batch',
        senderId: this.localId,
        targetId,
        batchIndex: Math.floor(i / BATCH_SIZE),
        edits: batch,
      });
    }

    this.sendPacket({
      type: 'world_sync_end',
      senderId: this.localId,
      targetId,
      seed,
      totalBlocks: allEdits.length,
    });
  }

  broadcastShoot(weaponId, start, endPoints) {
    if (!this.connected) return;
    this.sendPacket({
      type: 'shoot',
      senderId: this.localId,
      weaponId,
      sx: Number(start.x.toFixed(2)),
      sy: Number(start.y.toFixed(2)),
      sz: Number(start.z.toFixed(2)),
      ends: endPoints.map((v) => [Number(v.x.toFixed(2)), Number(v.y.toFixed(2)), Number(v.z.toFixed(2))]),
    });
  }

  broadcastProjectile(kind, start, dir) {
    if (!this.connected) return;
    this.sendPacket({
      type: 'projectile',
      senderId: this.localId,
      kind,
      sx: Number(start.x.toFixed(2)),
      sy: Number(start.y.toFixed(2)),
      sz: Number(start.z.toFixed(2)),
      dx: Number(dir.x.toFixed(3)),
      dy: Number(dir.y.toFixed(3)),
      dz: Number(dir.z.toFixed(3)),
    });
  }

  broadcastGrapple(anchor) {
    if (!this.connected) return;
    this.sendPacket({
      type: 'grapple',
      senderId: this.localId,
      x: Number(anchor.x.toFixed(2)),
      y: Number(anchor.y.toFixed(2)),
      z: Number(anchor.z.toFixed(2)),
    });
  }

  broadcastExplosion(center, radius, damage) {
    if (!this.connected || this.applyingRemoteEdit) return;
    this.sendPacket({
      type: 'explosion',
      senderId: this.localId,
      cx: Number(center.x.toFixed(2)),
      cy: Number(center.y.toFixed(2)),
      cz: Number(center.z.toFixed(2)),
      radius,
      damage,
    });
  }

  broadcastAirDropSpawn(drop) {
    if (!this.connected || this._receivingAirDrop) return;
    this.sendPacket({
      type: 'airdrop_spawn',
      senderId: this.localId,
      dropId: drop.id,
      x: Math.round(drop.x),
      z: Math.round(drop.z),
      reward: drop.reward,
    });
  }

  broadcastAirDropClaim(drop, rewardLabel) {
    if (!this.connected) return;
    this.sendPacket({
      type: 'airdrop_claim',
      senderId: this.localId,
      dropId: drop.id,
      claimerName: this.playerName,
      rewardLabel,
    });
  }

  buildLocalStatePacket() {
    const p = this.player.position;
    const v = this.vehicles.active;
    return {
      type: 'player_state',
      senderId: this.localId,
      name: this.playerName,
      isHost: this.isHost,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      yaw: Number(this.player.yaw.toFixed(3)),
      pitch: Number(this.player.pitch.toFixed(3)),
      health: Math.round(this.player.health),
      kills: this.kills,
      deaths: this.deaths,
      weapon: this.weapons.activeWeapon,
      blockId: this.hud && this.hud._lastBlockId ? this.hud._lastBlockId : BLOCK.GRASS,
      crouching: !!this.player.crouching,
      vehicleType: v ? v.type : null,
      vPitch: v ? Number(v.pitch.toFixed(3)) : 0,
      vRoll: v ? Number(v.roll.toFixed(3)) : 0,
    };
  }

  updateStatusUI(customMenuMsg = '') {
    const count = this.playerCount;
    const maxCap = this.isPublicLobby ? this.publicMaxPlayers : MP_MAX_PLAYERS;
    const pvpBadge = this.pvpEnabled ? '⚔️ PvP ON' : '🛡️ Co-op';

    if (this.pvpBtn) {
      this.pvpBtn.textContent = this.pvpEnabled ? '⚔️ Friendly Fire: PvP ON' : '🛡️ Friendly Fire: Co-op';
    }
    if (this.roomBox) {
      this.roomBox.classList.toggle('hidden', !this.connected);
    }
    if (this.roomCodeEl) {
      this.roomCodeEl.textContent = this.roomCode || '—';
    }
    if (this.menuStatusEl) {
      if (customMenuMsg) {
        this.menuStatusEl.textContent = customMenuMsg;
      } else if (this.connected && this.isPublicLobby) {
        const label = this.publicLobbyType === 'peaceful' ? '🌿 PEACEFUL ONLINE' : '🌐 PUBLIC ONLINE';
        this.menuStatusEl.textContent = `🟢 ${label} • Lobby #${this.publicLobbyIndex} • 👥 ${count}/${maxCap} Players • ${pvpBadge}`;
      } else if (this.connected) {
        const role = this.isHost ? 'Hosting' : 'Connected';
        this.menuStatusEl.textContent = `🟢 ${role} Room ${this.roomCode} • 👥 ${count}/${maxCap} Players Online • ${pvpBadge}`;
      } else {
        this.menuStatusEl.textContent = '🌐 Offline (Single-Player) — Click "🌐 Online (Quick Play)" or Host a Private Room Code!';
      }
    }

    if (this.hudStatusEl) {
      if (this.connected && this.isPublicLobby) {
        const label = this.publicLobbyType === 'peaceful' ? '🌿 PEACEFUL ONLINE' : '🌐 PUBLIC ONLINE';
        this.hudStatusEl.textContent = `${label} • Lobby #${this.publicLobbyIndex} • ${count}/${maxCap} Players`;
        this.hudStatusEl.classList.add('online');
      } else if (this.connected) {
        this.hudStatusEl.textContent = `🟢 Room: ${this.roomCode} • 👥 ${count}/${maxCap} Online • ${pvpBadge}`;
        this.hudStatusEl.classList.add('online');
      } else {
        this.hudStatusEl.textContent = '🌐 Solo Mode (Esc → 🌐 Online or Private Room)';
        this.hudStatusEl.classList.remove('online');
      }
    }
  }

  /* ---------------------------------------------------------- Frame Loop */

  update(dt) {
    if (this.connected) {
      this.syncTimer += dt;
      if (this.syncTimer >= 0.055) {
        this.syncTimer = 0;
        this.sendPacket(this.buildLocalStatePacket());
      }
    }

    // Rotate, distance-cull & auto-pickup 3D Mission Props (Secret Intel Briefcases & Decoy Beacons)
    const cullDist = ((this.world && this.world.renderDistance ? this.world.renderDistance : 4) + 1) * CHUNK_SIZE;
    for (let i = this.missionProps.length - 1; i >= 0; i--) {
      const p = this.missionProps[i];
      const d = Math.hypot(
        p.x - this.player.position.x,
        p.y - this.player.position.y,
        p.z - this.player.position.z
      );
      p.mesh.visible = d <= cullDist;
      if (p.mesh.visible) {
        p.mesh.rotation.y += dt * 2.2;
        if (d < 1.85) {
          this.collectMissionProp(p, true);
        }
      }
    }

    // Update 3D Tactical Pings
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const pg = this.pings[i];
      pg.timer -= dt;
      if (pg.timer <= 0) {
        this.scene.remove(pg.group);
        pg.tex.dispose();
        this.pings.splice(i, 1);
      } else {
        pg.diamond.rotation.y += dt * 3.5;
        pg.diamond.position.y = 1.6 + Math.sin(pg.timer * 5) * 0.2;
        const pulse = 1 + ((pg.maxTimer - pg.timer) * 2.2) % 2.4;
        pg.ring.scale.setScalar(pulse);
      }
    }

    // Update Active Mini-Game / Tactical Mission
    if (this.miniGame && dt > 0) {
      if (this.miniGame.mode === 'deathmatch') {
        this.miniGame.timer -= dt;
        if (this.miniGame.timer <= 0) {
          let winner = this.playerName;
          let bestK = this.kills;
          for (const [, rp] of this.remotePlayers) {
            if ((rp.kills || 0) > bestK) {
              bestK = rp.kills;
              winner = rp.name;
            }
          }
          const msg = `🏆 DEATHMATCH ENDED! Winner: ${winner} (${bestK} Kills)!`;
          this.hud.showDiscovery(msg);
          this.addChatMessage('SYSTEM', msg, '#ffd700');
          this.miniGame = null;
        }
      } else if (this.miniGame.mode === 'horde') {
        const zombiesLeft = this.mobs.mobs.filter((m) => !m.dead && m.type === 'zombie').length;
        if (zombiesLeft === 0) {
          const msg = `🏆 ZOMBIE HORDE WAVE ${this.miniGame.wave} CLEARED! Supply Air Drop Incoming!`;
          this.hud.showDiscovery(msg);
          this.addChatMessage('SYSTEM', msg, '#63e87c');
          this.miniGame = null;
          this.vehicles.spawnAirDrop();
        }
      } else if (this.miniGame.mode === 'raid') {
        const m = this.miniGame;
        const tac = this.world.tacticalOrigin || { x: 75, z: 75 };
        if (!m.infiltrated && Math.hypot(this.player.position.x - tac.x, this.player.position.z - tac.z) < 28) {
          m.infiltrated = true;
          this.hud.toast('✅ Objective 1 Complete: Compound Infiltrated! Find the 3 Secret Intel Briefcases!');
        }
        const bossAlive = this.mobs.mobs.some((mob) => !mob.dead && mob.type === 'boss_guard');
        if (!bossAlive && !m.bossDefeated) {
          m.bossDefeated = true;
          this.hud.toast('✅ Objective 3 Complete: Armored Boss Guard Eliminated! Head to Green Extraction Smoke!');
        }
        // Green flare smoke rising at the Extraction Zone
        this.extractSmokeTimer -= dt;
        if (this.extractSmokeTimer <= 0 && m.extractPos) {
          this.extractSmokeTimer = 0.22;
          this.weapons.spawnBarrelSmoke(
            new THREE.Vector3(m.extractPos.x, m.extractPos.y + 0.5, m.extractPos.z),
            new THREE.Vector3(0, 1, 0),
            0x33ff77,
            0.28
          );
        }
        if (m.intelCollected >= m.intelTotal && m.bossDefeated && m.extractPos) {
          const dExt = Math.hypot(this.player.position.x - m.extractPos.x, this.player.position.z - m.extractPos.z);
          if (dExt <= 6.5) {
            m.extractTimer -= dt;
            if (m.extractTimer <= 0) {
              const winMsg = '🚁 SPEC-OPS RAID VICTORY! Extraction Complete — Rare OP Gear Unlocked!';
              this.hud.showDiscovery(winMsg);
              this.addChatMessage('SYSTEM', winMsg, '#ffd700');
              this.weapons.unlockAirDropGear('minigun', this.player);
              this.weapons.unlockAirDropGear('goldsniper', this.player);
              this.weapons.unlockAirDropGear('jetpack', this.player);
              this.clearMissionProps();
              this.miniGame = null;
            }
          }
        }
        this.updateMissionHud();
      } else if (this.miniGame.mode === 'manhunt') {
        const m = this.miniGame;
        if (m.prepTimer > 0) {
          m.prepTimer -= dt;
          if (m.prepTimer <= 0) {
            this.hud.showDiscovery('🔥 THE HUNT BEGINS! Hunter is released!');
          }
        } else {
          m.huntTimer -= dt;
          const aiHidersLeft = Array.from(this.remotePlayers.values()).filter((r) => r.roleTag === 'HIDER' && r.health > 0).length;
          if ((m.isHunter && aiHidersLeft === 0) || m.beaconsCollected >= m.beaconsTotal || m.huntTimer <= 0) {
            const hidersWon = m.beaconsCollected >= m.beaconsTotal || m.huntTimer <= 0;
            const winMsg = hidersWon
              ? '🏆 HIDERS WIN MANHUNT! Survived and outsmarted the Hunter!'
              : '🏆 HUNTER WINS MANHUNT! All Hiders were found and eliminated!';
            this.hud.showDiscovery(winMsg);
            this.addChatMessage('SYSTEM', winMsg, '#ffd700');
            this.clearMissionProps();
            this.miniGame = null;
          }
        }
        this.updateMissionHud();
      }
      this.updateMiniGameBanner();
    }

    const hideNametags = !!(this.miniGame && this.miniGame.mode === 'manhunt');
    const now = performance.now();
    for (const [id, rp] of this.remotePlayers) {
      rp.update(dt, this.player.camera, this.world, hideNametags, this.pvpEnabled);
      if (!rp.isAiHider && now - rp.lastSeen > 18000) {
        this.removeRemotePlayer(id, true);
      }
    }
  }
}
