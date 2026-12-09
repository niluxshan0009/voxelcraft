/* ==========================================================================
   modes.js – Central "Game Modes Hub" & 6 Special Playable Modes (Synced in
              PeerJS Multiplayer & Playable Solo):
              - Free Roam (Infinite World)
              - Tactical Mission Arena (Spec-Ops Raid & Hide & Seek)
              - Mode 1: 🎭 Prop Hunt (Morph into 3D Chair, Crate, Barrel, Bush,
                        TV, Small Tree, or Chicken with E; Lock rotation with Q;
                        Hunter takes -15 HP penalty on wrong-prop shots!)
              - Mode 2: 🌀 Portal & Time-Rewind Sandbox (3D Portal Gun shoots
                        linked Blue & Orange Portals that teleport players,
                        bullets & grenades + 5-Second Time-Rewind on X key!)
              - Mode 3: 🤖 Titan Mech Drop Arena (Call down Giant 3D Combat
                        Mech on G, pilot with F, smash blocks, Twin Gatling
                        Guns, 6-Rocket Salvo, Thruster Dash & Shoulder Riding!)
              - Mode 4: 💰 Bank / Military Vault Heist (4-Stage Heist: Hack
                        Generator to disable Red Lasers, Thermal Drill Vault
                        Breach with Alarms & Guard Waves, Grab Gold Duffel
                        Bags, and Escape by Helicopter!)
              - Mode 5: ☣️ Virus Infection Survival (Abandoned City outbreak:
                        Alpha Super Mutant with 1.5x speed, leap jump, Night
                        Vision, melee claw swipe & infection chain + heartbeat!)
              - Mode 6: 🌌 Shadow Dimension & Mythic Weapons (Swirling Rift
                        Portal warps to low-gravity 0.4x crimson-violet Shadow
                        Dimension with floating shards, Shadow Wraith Boss &
                        unlockable Mythic Plasma Railgun & Energy Katana!)
   ========================================================================== */
'use strict';

const PROP_CATALOG = Object.freeze({
  chair:   { id: 'chair',   name: 'Wooden Chair',    icon: '🪑' },
  crate:   { id: 'crate',   name: 'Supply Crate',    icon: '📦' },
  barrel:  { id: 'barrel',  name: 'Fuel Barrel',     icon: '🛢️' },
  bush:    { id: 'bush',    name: 'Garden Bush',     icon: '🌿' },
  tv:      { id: 'tv',      name: 'Widescreen TV',   icon: '📺' },
  tree:    { id: 'tree',    name: 'Small Pine Tree', icon: '🌲' },
  chicken: { id: 'chicken', name: 'Blocky Chicken',  icon: '🐔' },
});

const PROP_KEYS = Object.keys(PROP_CATALOG);

/** Builds a detailed 3D blocky mesh for any Prop Hunt disguise object. */
function createPropDisguiseMesh(propType) {
  const g = new THREE.Group();
  const box = (w, h, l, col, x, y, z, em = 0x000000) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, l),
      new THREE.MeshLambertMaterial({ color: col, emissive: em })
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  switch (propType) {
    case 'chair':
      box(0.65, 0.10, 0.65, 0x8b5a2b, 0, 0.48, 0);
      box(0.65, 0.65, 0.10, 0x734822, 0, 0.85, 0.28);
      for (const [lx, lz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) {
        box(0.10, 0.48, 0.10, 0x5c3a1a, lx, 0.24, lz);
      }
      break;
    case 'barrel':
      box(0.72, 1.12, 0.72, 0xc83228, 0, 0.56, 0);
      box(0.76, 0.10, 0.76, 0x282e36, 0, 0.22, 0);
      box(0.76, 0.10, 0.76, 0x282e36, 0, 0.90, 0);
      break;
    case 'bush':
      box(1.15, 0.95, 1.15, 0x3b8c2a, 0, 0.48, 0);
      box(0.85, 0.35, 0.85, 0x4ca638, 0, 1.02, 0);
      break;
    case 'tv':
      box(0.45, 0.08, 0.32, 0x20242c, 0, 0.04, 0);
      box(0.12, 0.28, 0.12, 0x2a303a, 0, 0.20, 0);
      box(1.25, 0.78, 0.12, 0x161a20, 0, 0.68, 0);
      box(1.14, 0.66, 0.14, 0x28a8ff, 0, 0.68, 0, 0x0e4477);
      break;
    case 'tree':
      box(0.32, 0.90, 0.32, 0x6b4828, 0, 0.45, 0);
      box(1.10, 0.75, 1.10, 0x2e7a24, 0, 1.15, 0);
      box(0.75, 0.65, 0.75, 0x3a942e, 0, 1.72, 0);
      break;
    case 'chicken':
      box(0.46, 0.42, 0.58, 0xfafafa, 0, 0.48, 0);
      box(0.32, 0.38, 0.32, 0xfafafa, 0, 0.78, -0.28);
      box(0.14, 0.10, 0.16, 0xf0a830, 0, 0.78, -0.48);
      box(0.08, 0.28, 0.08, 0xf0a830, -0.12, 0.14, 0);
      box(0.08, 0.28, 0.08, 0xf0a830, 0.12, 0.14, 0);
      break;
    case 'crate':
    default:
      box(0.96, 0.96, 0.96, 0xa87a40, 0, 0.48, 0);
      box(1.00, 0.14, 1.00, 0x5c4224, 0, 0.12, 0);
      box(1.00, 0.14, 1.00, 0x5c4224, 0, 0.84, 0);
      break;
  }
  g.userData.propType = propType;
  return g;
}

/* --------------------------------------------------------------------------
   TitanMech – Giant Pilotable 3D Combat Mech Robot (Mode 3)
   -------------------------------------------------------------------------- */
class TitanMech {
  constructor(scene, world, x, y, z, ownerName = 'Nilukshan') {
    this.scene = scene;
    this.world = world;
    this.ownerName = ownerName;
    this.position = new THREE.Vector3(x, y + 42, z);
    this.groundY = y;
    this.velocity = new THREE.Vector3(0, -34, 0);
    this.yaw = 0;
    this.landed = false;
    this.health = 500;
    this.maxHealth = 500;
    this.walkPhase = 0;
    this.stompTimer = 0;
    this.gatlingCooldown = 0;
    this.salvoCooldown = 0;
    this.dashCooldown = 0;

    this.mesh = this.buildMechMesh();
    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  box(parent, w, h, l, col, x, y, z, em = 0x000000) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, l),
      new THREE.MeshLambertMaterial({ color: col, emissive: em })
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  buildMechMesh() {
    const root = new THREE.Group();

    // Heavy Armored Legs (pivots at y = 1.8)
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.75, 1.8, 0);
    this.box(this.leftLeg, 0.65, 1.6, 0.72, 0x36414f, 0, -0.8, 0);
    this.box(this.leftLeg, 0.82, 0.35, 1.05, 0x222832, 0, -1.62, -0.1);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.75, 1.8, 0);
    this.box(this.rightLeg, 0.65, 1.6, 0.72, 0x36414f, 0, -0.8, 0);
    this.box(this.rightLeg, 0.82, 0.35, 1.05, 0x222832, 0, -1.62, -0.1);

    // Armored Cockpit Torso & Glowing Reactor Core + Nilukshan Titan Badge
    this.torso = new THREE.Group();
    this.torso.position.set(0, 2.8, 0);
    this.box(this.torso, 2.1, 1.9, 1.45, 0x2b3644, 0, 0, 0);
    this.box(this.torso, 1.5, 0.65, 0.16, 0x33eeff, 0, 0.35, -0.74, 0x1188aa); // cockpit visor (-Z)
    this.box(this.torso, 0.55, 0.55, 0.18, 0xffaa00, 0, -0.25, -0.74, 0xcc6600); // core
    // Left & Right Shoulder Seats + 6-Rocket Shoulder Pod
    this.box(this.torso, 0.85, 0.32, 0.95, 0x455264, -1.35, 0.85, 0);
    this.box(this.torso, 0.85, 0.32, 0.95, 0x455264, 1.35, 0.85, 0);
    this.box(this.torso, 0.65, 0.58, 0.75, 0x5c3228, 0.95, 1.25, -0.1); // 6-rocket pod

    // Twin Arm Gatling Guns pointing strictly forward along -Z!
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-1.45, 2.75, 0);
    this.box(this.leftArm, 0.52, 0.65, 0.75, 0x36414f, 0, 0, 0);
    this.box(this.leftArm, 0.32, 0.32, 1.55, 0x9aa6b4, 0, -0.05, -0.95);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(1.45, 2.75, 0);
    this.box(this.rightArm, 0.52, 0.65, 0.75, 0x36414f, 0, 0, 0);
    this.box(this.rightArm, 0.32, 0.32, 1.55, 0x9aa6b4, 0, -0.05, -0.95);

    root.add(this.leftLeg, this.rightLeg, this.torso, this.leftArm, this.rightArm);
    return root;
  }

  dispose() {
    this.scene.remove(this.mesh);
    const geos = new Set();
    const mats = new Set();
    this.mesh.traverse((o) => {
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
  }
}

/* --------------------------------------------------------------------------
   GameModeManager – Orchestrates the Game Modes Hub & All 6 Special Modes
   -------------------------------------------------------------------------- */
class GameModeManager {
  constructor({ scene, camera, world, sky, player, mobs, weapons, vehicles, multiplayer, sound, hud }) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.sky = sky;
    this.player = player;
    this.mobs = mobs;
    this.weapons = weapons;
    this.vehicles = vehicles;
    this.multiplayer = multiplayer;
    this.sound = sound;
    this.hud = hud;

    this.activeMode = 'freeroam'; // 'freeroam'|'tactical'|'prophunt'|'portal'|'mech'|'heist'|'infection'|'shadow'
    this.modeTimer = 0;

    // Mode 1: Prop Hunt state
    this.propHuntProps = [];      // World & AI disguise props
    this.playerDisguiseMesh = null;
    this.playerDisguiseType = null;
    this.propRotationLocked = false;
    this.lockedPropYaw = 0;

    // Mode 2: Portal & Time-Rewind state
    this.portals = { blue: null, orange: null };
    this.portalTeleportCooldown = 0;
    this.rewindHistory = [];      // 5s ring buffer of { x, y, z, yaw, pitch, health }
    this.rewindSampleTimer = 0;
    this.rewinding = false;
    this.rewindCooldown = 0;

    // Mode 3: Titan Mech Drop Arena state
    this.mechCharge = 100;
    this.titanMech = null;
    this.pilotingMech = false;
    this.shoulderRidingOf = null;

    // Mode 4: Bank / Military Vault Heist state
    this.heistStage = 0;          // 1=Disable Lasers, 2=Drill Vault, 3=Loot Gold Bags, 4=Chopper Escape
    this.heistHackProgress = 0;
    this.heistDrillTimer = 0;
    this.heistBagsCollected = 0;
    this.heistBagsDeposited = 0;
    this.heistLaserGroup = null;
    this.heistLootMeshes = [];
    this.heistSirenTimer = 0;

    // Mode 5: Virus Infection Survival state
    this.infectionCountdown = 15;
    this.infectionStarted = false;
    this.heartbeatTimer = 0;

    // Mode 6: Shadow Dimension & Mythic Weapons state
    this.inShadowDimension = false;
    this.riftPortals = [];        // Main world Rift & Shadow Dimension Return Rift
    this.shadowShards = [];
    this.riftAltarMesh = null;
    this.bossOrbTimer = 0;

    // Pre-allocated scratch vectors for zero-GC update loop
    this._tmpV1 = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._upVec = new THREE.Vector3(0, 1, 0);

    this.bindHooks();
    this.spawnMainWorldRiftPortal();
  }

  _disposeGroup(obj) {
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

  bindHooks() {
    const $ = (id) => document.getElementById(id);
    this.modesModalEl = $('modes-modal');
    this.openModesBtn = $('open-modes-btn');
    this.closeModesBtn = $('close-modes-btn');
    this.rewindOverlayEl = $('rewind-overlay');
    this.mutantOverlayEl = $('mutant-vision');

    if (this.openModesBtn) {
      this.openModesBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setModesModalVisible(true);
      });
    }
    if (this.closeModesBtn) {
      this.closeModesBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setModesModalVisible(false);
      });
    }

    document.querySelectorAll('[data-launch-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modeId = btn.getAttribute('data-launch-mode');
        this.setModesModalVisible(false);
        this.launchMode(modeId, true);
      });
    });

    // Hook Portal Gun Left/Right click
    this.weapons.onPortalFire = (color) => {
      this.firePortalBolt(color);
    };

    // Hook Prop Hunt wrong-prop Hunter penalty
    this.weapons.onShotBlockOrEntity = ({ blockHit, mobHit, playerHit, hitAnyTarget }) => {
      if (this.activeMode !== 'prophunt') return;
      // Check if shot hit one of the disguised AI props
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      for (let i = this.propHuntProps.length - 1; i >= 0; i--) {
        const p = this.propHuntProps[i];
        if (!p.isDisguisedPlayer) continue;
        const toP = p.pos.clone().add(new THREE.Vector3(0, 0.5, 0)).sub(this.camera.position);
        const t = toP.dot(dir);
        if (t > 0 && t < 65) {
          const perp = this.camera.position.clone().addScaledVector(dir, t).distanceTo(p.pos.clone().add(new THREE.Vector3(0, 0.5, 0)));
          if (perp <= 0.85) {
            p.hp -= 35;
            this.weapons.spawnDamageNumber(p.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 35, true);
            this.sound.playHitMarker(p.hp <= 0, true);
            this.hud.flashHitMarker(p.hp <= 0, true);
            if (p.hp <= 0) {
              this.scene.remove(p.mesh);
              this._disposeGroup(p.mesh);
              this.propHuntProps.splice(i, 1);
              this.hud.toast(`🎯 Found & Eliminated Disguised Prop (${p.propName})!`);
            } else {
              this.hud.toast(`🎯 Hit Disguised Prop (${p.propName})!`);
            }
            return;
          }
        }
      }
      // If Hunter shot a fake decoy prop or world block without hitting a real player -> -15 HP penalty!
      if (!hitAnyTarget && blockHit) {
        this.sound.playBuzzer();
        this.player.takeDamage(15, null, true);
        this.hud.toast('❌ Wrong Prop! -15 HP Hunter Penalty!');
      }
    };
  }

  setModesModalVisible(visible) {
    if (!this.modesModalEl) return;
    this.modesModalEl.classList.toggle('hidden', !visible);
  }

  /* ------------------------------------ Clean Mode Reset & Switching */

  cleanupCurrentMode() {
    // 1. Clean up Prop Hunt props & disguise
    for (const p of this.propHuntProps) {
      this.scene.remove(p.mesh);
      this._disposeGroup(p.mesh);
    }
    this.propHuntProps = [];
    if (this.playerDisguiseMesh) {
      this.scene.remove(this.playerDisguiseMesh);
      this._disposeGroup(this.playerDisguiseMesh);
      this.playerDisguiseMesh = null;
    }
    this.playerDisguiseType = null;
    this.propRotationLocked = false;

    // 2. Clean up Portals
    for (const col of ['blue', 'orange']) {
      if (this.portals[col]) {
        this.scene.remove(this.portals[col].mesh);
        this._disposeGroup(this.portals[col].mesh);
        this.portals[col] = null;
      }
    }
    if (this.rewindOverlayEl) this.rewindOverlayEl.classList.add('hidden');
    this.rewinding = false;

    // 3. Clean up Titan Mech
    if (this.titanMech) {
      this.titanMech.dispose();
      this.titanMech = null;
    }
    this.pilotingMech = false;
    this.shoulderRidingOf = null;
    this.weapons.root.visible = !this.vehicles.active;

    // 4. Clean up Bank Heist lasers & loot bags
    if (this.heistLaserGroup) {
      this.scene.remove(this.heistLaserGroup);
      this._disposeGroup(this.heistLaserGroup);
      this.heistLaserGroup = null;
    }
    for (const m of this.heistLootMeshes) {
      this.scene.remove(m.mesh);
      this._disposeGroup(m.mesh);
    }
    this.heistLootMeshes = [];
    this.player.carryingLootBag = false;

    // 5. Clean up Virus Infection Mutant state
    this.player.isMutant = false;
    if (this.mutantOverlayEl) this.mutantOverlayEl.classList.add('hidden');

    // 6. Clean up Shadow Dimension low-gravity & shards
    this.exitShadowDimension(true);

    // 7. Restore normal mobs/combat if leaving Peaceful Builder Mode
    if (this.mobs && this.mobs.setPeacefulMode) {
      this.mobs.setPeacefulMode(false);
    }

    this.multiplayer.clearMissionProps();
    this.multiplayer.miniGame = null;
    this.multiplayer.updateMiniGameBanner();
    this.multiplayer.updateMissionHud();
  }

  launchMode(modeId, broadcast = true) {
    if (this.multiplayer.connected && !this.multiplayer.isHost && broadcast) {
      this.hud.toast('Only the Room Host can switch the active Game Mode for the room');
      return;
    }

    this.cleanupCurrentMode();
    this.activeMode = modeId;

    if (broadcast && this.multiplayer.connected) {
      this.multiplayer.sendPacket({
        type: 'mode_launch',
        senderId: this.multiplayer.localId,
        modeId,
      });
    }

    switch (modeId) {
      case 'freeroam':
        if (window.__voxelcraft && window.__voxelcraft.setBuildMode) {
          window.__voxelcraft.setBuildMode(false, false);
        }
        this.hud.showDiscovery('🌍 FREE ROAM (INFINITE WORLD) — Explore, Fly & Build!');
        break;
      case 'peaceful':
        this.startPeacefulBuilderMode();
        break;
      case 'tactical':
        this.multiplayer.startSpecOpsRaid(false);
        break;
      case 'prophunt':
        this.startPropHunt();
        break;
      case 'portal':
        this.startPortalSandbox();
        break;
      case 'mech':
        this.startTitanMechArena();
        break;
      case 'heist':
        this.startBankHeist();
        break;
      case 'infection':
        this.startVirusInfection();
        break;
      case 'shadow':
        this.enterShadowDimension();
        break;
    }
  }

  /* ==========================================================================
     MODE 0: 🌿 PEACEFUL BUILDER (NO GUNS)
     ========================================================================== */
  startPeacefulBuilderMode() {
    this.multiplayer.setPvp(false, false);
    if (this.mobs && this.mobs.setPeacefulMode) {
      this.mobs.setPeacefulMode(true);
    }
    this.weapons.setAdsHeld(false);
    this.weapons.setTrigger(false);
    this.weapons.equip(null);
    if (window.__voxelcraft && window.__voxelcraft.setBuildMode) {
      window.__voxelcraft.setBuildMode(true, false);
    }
    this.hud.showDiscovery('🌿 PEACEFUL BUILDER MODE (NO GUNS) — Build with 90+ Blocks, Flowing Water & Friendly Wildlife!');
    this.multiplayer.addChatMessage('SYSTEM', '🌿 Peaceful Builder Mode Active: All firearms, explosives & hostile monsters disabled. Press [I] for 90+ Blocks!', '#86efac');
    this.updateModeHud();
  }

  /* ==========================================================================
     MODE 1: 🎭 PROP HUNT (Comedy Hide & Seek)
     ========================================================================== */
  startPropHunt() {
    this.multiplayer.teleportToTacticalArena(0, -18);
    const tac = this.world.tacticalOrigin || { x: 75, y: 18, z: 75 };
    const fy = tac.y + 1;

    // Scatter 14 interactive world props + 4 disguised AI Props around the compound
    const spots = [
      [-6, -4, 'chair', false], [6, -4, 'barrel', false], [-8, 6, 'crate', false],
      [8, 6, 'tv', false], [0, -8, 'bush', false], [-14, 0, 'tree', false],
      [14, 0, 'chicken', false], [-4, 10, 'chair', false], [5, 11, 'barrel', false],
      [-3, -2, 'barrel', true], [4, 2, 'chair', true], [-10, -8, 'tv', true], [9, -9, 'chicken', true],
    ];

    spots.forEach(([dx, dz, pType, isDisguised], idx) => {
      const mesh = createPropDisguiseMesh(pType);
      const pos = new THREE.Vector3(tac.x + dx + 0.5, fy, tac.z + dz + 0.5);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.propHuntProps.push({
        id: `ph_${idx}`,
        propType: pType,
        propName: PROP_CATALOG[pType].name,
        pos,
        mesh,
        isDisguisedPlayer: isDisguised,
        hp: 70,
      });
    });

    this.modeTimer = 180;
    this.hud.showDiscovery('🎭 PROP HUNT STARTED! Look at any object & press [E] to Morph • [Q] Lock Rotation!');
    this.multiplayer.addChatMessage('SYSTEM', '🎭 Prop Hunt: Press [E] near any Chair, Crate, Barrel, Bush, TV, Tree or Chicken to morph! Shooting a wrong prop costs the Hunter -15 HP!', '#ffd55a');
    this.updateModeHud();
  }

  /** Press `E` in Prop Hunt to morph into the nearest prop (or cycle through all 7 props!). */
  morphIntoNearbyProp() {
    let chosen = null;
    let bestD = 5.5;
    for (const p of this.propHuntProps) {
      const d = p.pos.distanceTo(this.player.position);
      if (d < bestD) {
        bestD = d;
        chosen = p.propType;
      }
    }
    if (!chosen) {
      const nextIdx = (PROP_KEYS.indexOf(this.playerDisguiseType) + 1) % PROP_KEYS.length;
      chosen = PROP_KEYS[nextIdx];
    }

    this.playerDisguiseType = chosen;
    if (this.playerDisguiseMesh) this.scene.remove(this.playerDisguiseMesh);
    this.playerDisguiseMesh = createPropDisguiseMesh(chosen);
    this.scene.add(this.playerDisguiseMesh);
    this.sound.playEmote();

    const def = PROP_CATALOG[chosen];
    this.hud.toast(`🎭 Morphed into ${def.icon} ${def.name}! Press [Q] to Lock Rotation & hide!`);
    if (this.multiplayer.connected) {
      this.multiplayer.sendPacket({
        type: 'prop_morph',
        senderId: this.multiplayer.localId,
        propType: chosen,
      });
    }
    this.updateModeHud();
  }

  togglePropRotationLock() {
    this.propRotationLocked = !this.propRotationLocked;
    this.lockedPropYaw = this.player.yaw;
    this.hud.toast(this.propRotationLocked
      ? '🔒 Prop Rotation LOCKED — You can look around without moving your prop body!'
      : '🔓 Prop Rotation UNLOCKED');
    this.updateModeHud();
  }

  /* ==========================================================================
     MODE 2: 🌀 PORTAL & TIME-REWIND SANDBOX
     ========================================================================== */
  startPortalSandbox() {
    this.weapons.equip('portalgun');
    this.rewindHistory = [];
    this.rewindCooldown = 0;
    this.hud.showDiscovery('🌀 PORTAL & TIME-REWIND SANDBOX! [L-Click] Blue Portal • [R-Click] Orange Portal • [X] Rewind 5s!');
    this.multiplayer.addChatMessage('SYSTEM', '🌀 Portal Gun Equipped! Shoot Blue [L-Click] & Orange [R-Click] Portals on walls/floors, or press [X] to Rewind Time 5 seconds!', '#00e5ff');
    this.updateModeHud();
  }

  firePortalBolt(color) {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const hit = this.world.raycast(this.camera.position, dir, 110);
    if (!hit) {
      this.sound.playDryFire();
      return false;
    }
    const normal = new THREE.Vector3(hit.normal[0], hit.normal[1], hit.normal[2]);
    const pos = new THREE.Vector3(
      hit.x + 0.5 + normal.x * 0.52,
      hit.y + 0.5 + normal.y * 0.52,
      hit.z + 0.5 + normal.z * 0.52
    );
    this.placePortal(color, pos, normal, true);
    return true;
  }

  placePortal(color, pos, normal, broadcast = true) {
    if (this.portals[color]) {
      this.scene.remove(this.portals[color].mesh);
      this._disposeGroup(this.portals[color].mesh);
    }
    const hex = color === 'blue' ? 0x00c8ff : 0xff7700;
    const coreHex = color === 'blue' ? 0x0044aa : 0x882200;

    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.92, 24),
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide })
    );
    outer.scale.set(0.85, 1.35, 1);
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(0.70, 24),
      new THREE.MeshBasicMaterial({ color: coreHex, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    inner.scale.set(0.85, 1.35, 1);
    inner.position.z = -0.01;
    const light = new THREE.PointLight(hex, 2.2, 10);
    group.add(outer, inner, light);

    group.position.copy(pos);
    group.lookAt(pos.clone().add(normal));
    this.scene.add(group);

    this.portals[color] = { color, pos: pos.clone(), normal: normal.clone(), mesh: group };
    this.sound.playPortalWarp(false);
    this.weapons.spawnDebris(pos, hex, 7, [normal.x, normal.y, normal.z]);
    this.hud.toast(color === 'blue' ? '🔵 Blue Portal Opened!' : '🟠 Orange Portal Opened!');

    if (broadcast && this.multiplayer.connected) {
      this.multiplayer.sendPacket({
        type: 'portal_place',
        senderId: this.multiplayer.localId,
        color,
        x: pos.x, y: pos.y, z: pos.z,
        nx: normal.x, ny: normal.y, nz: normal.z,
      });
    }
    this.updateModeHud();
  }

  /** Press `X` to smoothly rewind the player 5 seconds backward in time! */
  triggerTimeRewind() {
    if (this.rewinding) return false;
    if (this.rewindCooldown > 0) {
      this.hud.toast(`⏳ Time-Rewind recharging (${Math.ceil(this.rewindCooldown)}s)...`);
      return false;
    }
    if (this.rewindHistory.length < 4) {
      this.hud.toast('⏳ Recording timeline... move around for a moment then press [X]!');
      return false;
    }

    this.rewinding = true;
    this.rewindCooldown = 12.0;
    this.sound.playTimeRewind();
    if (this.rewindOverlayEl) this.rewindOverlayEl.classList.remove('hidden');
    this.hud.showDiscovery('⏪ REWINDING TIME (-5.0 SECONDS)...');
    return true;
  }

  /* ==========================================================================
     MODE 3: 🤖 TITAN MECH DROP ARENA
     ========================================================================== */
  startTitanMechArena() {
    this.mechCharge = 100;
    this.hud.showDiscovery('🤖 TITAN MECH DROP ARENA! Press [G] to Call Titan Mech • [F] Pilot or Ride Shoulder!');
    this.multiplayer.addChatMessage('SYSTEM', '🤖 Titan Core at 100%! Press [G] to call your Giant Combat Mech from orbit, then press [F] to Pilot or Ride on a friend\'s Mech shoulder!', '#33eeff');

    // Spawn 3 hostile Enemy Combat Mechs to battle
    const rng = mulberry32((this.world.seed ^ 0x448811) >>> 0);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const mx = Math.round(this.player.position.x + Math.cos(ang) * 24);
      const mz = Math.round(this.player.position.z + Math.sin(ang) * 24);
      const my = this.world.getSurfaceHeight(mx, mz);
      const drone = new Mob(this.world, 'mech_drone', rng);
      drone.position.set(mx + 0.5, my + 1, mz + 0.5);
      drone.mesh.position.copy(drone.position);
      this.scene.add(drone.mesh);
      this.mobs.mobs.push(drone);
    }
    this.updateModeHud();
  }

  callTitanMechDrop() {
    if (this.mechCharge < 100 && !this.titanMech) {
      this.hud.toast(`🤖 Titan Core Charging: ${Math.floor(this.mechCharge)}%`);
      return false;
    }
    if (this.titanMech) {
      this.pilotingMech = false;
      this.titanMech.dispose();
    }

    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    const tx = Math.round(this.player.position.x + fwd.x * 7);
    const tz = Math.round(this.player.position.z + fwd.z * 7);
    const ty = Math.max(WATER_LEVEL + 1, this.world.getSurfaceHeight(tx, tz) + 1);

    this.titanMech = new TitanMech(this.scene, this.world, tx + 0.5, ty, tz + 0.5, this.multiplayer.playerName);
    this.titanMech.yaw = this.player.yaw;
    this.hud.showDiscovery('☄️ STANDBY FOR TITANFALL! Giant Combat Mech Dropping!');
    this.sound.playPing();
    this.updateModeHud();
    return true;
  }

  togglePilotOrRideMech() {
    if (this.pilotingMech) {
      this.pilotingMech = false;
      this.weapons.root.visible = true;
      this.player.position.set(this.titanMech.position.x + 2.4, this.titanMech.position.y + 0.5, this.titanMech.position.z);
      this.hud.toast('Exited Titan Mech Cockpit');
      this.updateModeHud();
      return true;
    }
    if (this.shoulderRidingOf) {
      this.shoulderRidingOf = null;
      this.hud.toast('Jumped off Friend\'s Mech Shoulder');
      return true;
    }
    if (this.titanMech && this.titanMech.position.distanceTo(this.player.position) <= 6.5) {
      this.pilotingMech = true;
      this.weapons.root.visible = false;
      this.sound.playMechStomp(false);
      this.hud.toast('🤖 Piloting TITAN MECH! [WASD] Smash & Walk • [L-Click] Twin Gatling • [R-Click] 6-Rocket Salvo • [Space] Boost Dash • [F] Exit');
      this.updateModeHud();
      return true;
    }
    // Check if a friend is piloting a Mech nearby -> Hop onto their Mech's Shoulder!
    for (const [, rp] of this.multiplayer.remotePlayers) {
      if (rp.vehicleType === 'mech' && rp.position.distanceTo(this.player.position) <= 7.5) {
        this.shoulderRidingOf = rp;
        this.weapons.root.visible = true;
        this.hud.toast(`🤖 Hopped onto ${rp.name}'s Titan Mech Shoulder! Shoot freely!`);
        return true;
      }
    }
    return false;
  }

  fireMechGatling() {
    if (!this.titanMech || this.titanMech.gatlingCooldown > 0) return;
    this.titanMech.gatlingCooldown = 0.065;
    this.sound.playGunshot('minigun');

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const hit = this.world.raycast(this.camera.position, dir, 110);
    const mobHit = this.mobs.raycast(this.camera.position, dir, 110);
    let endDist = 110;

    if (mobHit && (!hit || mobHit.t < hit.t)) {
      endDist = mobHit.t;
      const pt = this.camera.position.clone().addScaledVector(dir, endDist);
      this.weapons.spawnDamageNumber(pt, 36, true);
      const res = mobHit.mob.takeDamage(36, this.camera.position, this.sound);
      if (res.killed) this.mobs.spawnLootDrop(res.mob);
      this.sound.playHitMarker(res.killed, true);
      this.hud.flashHitMarker(res.killed, true);
    } else if (hit) {
      endDist = hit.t;
      const pt = this.camera.position.clone().addScaledVector(dir, endDist);
      this.weapons.handleBlockBulletImpact(hit, pt, 55);
    }

    const endPt = this.camera.position.clone().addScaledVector(dir, endDist);
    const leftMuzzle = this.titanMech.position.clone().add(new THREE.Vector3(-1.3, 2.7, 0));
    const rightMuzzle = this.titanMech.position.clone().add(new THREE.Vector3(1.3, 2.7, 0));
    this.weapons.spawnTracer(leftMuzzle, endPt, 0xffaa22, 0.10, false);
    this.weapons.spawnTracer(rightMuzzle, endPt, 0xffaa22, 0.10, false);
  }

  fireMechRocketSalvo() {
    if (!this.titanMech || this.titanMech.salvoCooldown > 0) return;
    this.titanMech.salvoCooldown = 2.4;
    this.hud.toast('🚀 Launched 6-Rocket Shoulder Barrage!');

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        if (!this.titanMech) return;
        this.sound.playGunshot('rpg');
        const spreadDir = forward.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 0.12,
          0.06 + (Math.random() - 0.5) * 0.08,
          (Math.random() - 0.5) * 0.12
        )).normalize();
        const podPos = this.titanMech.position.clone().add(new THREE.Vector3(0.9, 3.8, 0));
        this.weapons.spawnRocket(podPos, spreadDir, false);
      }, i * 110);
    }
  }

  /* ==========================================================================
     MODE 4: 💰 BANK / MILITARY VAULT HEIST
     ========================================================================== */
  startBankHeist() {
    this.multiplayer.setPvp(false, false);
    const bank = this.world.bankOrigin || {
      x: -75, y: 18, z: -75,
      generatorPos: { x: -67.5, y: 19, z: -71.5 },
      vaultDoorPos: { x: -74.5, y: 19, z: -77.5 },
      vaultBlocks: [],
      lootBagSpots: [
        { x: -78.5, y: 19, z: -82.5 },
        { x: -74.5, y: 19, z: -83.5 },
        { x: -70.5, y: 19, z: -82.5 },
      ],
      helipadPos: { x: -74.5, y: 19, z: -59.5 },
    };

    this.world.updateStreaming(bank.x, bank.z, true);
    this.player.position.set(bank.x + 0.5, bank.y + 1, bank.z + 18.5);
    this.player.yaw = 0;
    this.player.pitch = 0;
    this.player.updateCamera();

    this.heistStage = 1;
    this.heistHackProgress = 0;
    this.heistDrillTimer = 0;
    this.heistBagsCollected = 0;
    this.heistBagsDeposited = 0;

    // Build 3D Glowing Red Laser Tripwire Grid guarding the Vault Corridor
    this.heistLaserGroup = new THREE.Group();
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xff1122 });
    for (const ly of [bank.y + 1.4, bank.y + 2.3, bank.y + 3.1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10, 0.05, 0.05), laserMat);
      beam.position.set(bank.x, ly, bank.z + 1.0);
      this.heistLaserGroup.add(beam);
    }
    this.scene.add(this.heistLaserGroup);

    // Spawn 3 Glowing Gold Bullion & Cash Duffel Bags inside the Vault
    bank.lootBagSpots.forEach((sp, i) => {
      const g = new THREE.Group();
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.42, 0.45),
        new THREE.MeshLambertMaterial({ color: 0xffd700, emissive: 0x664400 })
      );
      bag.position.y = 0.22;
      g.add(bag);
      g.position.set(sp.x, sp.y, sp.z);
      this.scene.add(g);
      this.heistLootMeshes.push({ id: `bag_${i}`, pos: new THREE.Vector3(sp.x, sp.y, sp.z), mesh: g });
    });

    this.hud.showDiscovery('💰 BANK VAULT HEIST STARTED! Stage 1: Disable the Power Generator [E]!');
    this.multiplayer.addChatMessage('SYSTEM', '💰 Bank Heist: 1. Hack Power Generator [E] to disable Red Lasers • 2. Plant Thermal Drill on Vault Door [E] • 3. Grab Gold Bags [E] • 4. Escape at Helipad!', '#ffd700');
    this.updateModeHud();
  }

  handleHeistInteract() {
    const bank = this.world.bankOrigin;
    if (!bank) return false;
    const p = this.player.position;

    if (this.heistStage === 1) {
      const dGen = Math.hypot(p.x - bank.generatorPos.x, p.z - bank.generatorPos.z);
      if (dGen <= 6.5) {
        this.heistStage = 2;
        if (this.heistLaserGroup) {
          this.scene.remove(this.heistLaserGroup);
          this._disposeGroup(this.heistLaserGroup);
          this.heistLaserGroup = null;
        }
        this.sound.playLootCrate();
        this.hud.showDiscovery('⚡ SECURITY DISABLED! Red Laser Traps OFF — Plant Thermal Drill on Vault Door [E]!');
        this.updateModeHud();
        return true;
      }
    } else if (this.heistStage === 2) {
      const dVault = Math.hypot(p.x - bank.vaultDoorPos.x, p.z - bank.vaultDoorPos.z);
      if (dVault <= 6.5) {
        this.sound.playAlarmSiren();
        // Blast the 3x3 steel vault door open!
        for (const [vx, vy, vz] of (bank.vaultBlocks || [])) {
          this.world.setBlock(vx, vy, vz, BLOCK.AIR);
        }
        this.weapons.createExplosion(new THREE.Vector3(bank.vaultDoorPos.x, bank.vaultDoorPos.y + 1, bank.vaultDoorPos.z), 1.8, 40, this.player, false);
        this.heistStage = 3;

        // Spawn SWAT / Guard reinforcement wave!
        const rng = mulberry32((this.world.seed ^ 0x552299) >>> 0);
        for (let i = 0; i < 4; i++) {
          const g = new Mob(this.world, 'guard', rng);
          g.position.set(bank.x - 6 + i * 4, bank.y + 1, bank.z + 11);
          g.mesh.position.copy(g.position);
          this.scene.add(g.mesh);
          this.mobs.mobs.push(g);
        }
        this.hud.showDiscovery('🚨 VAULT BREACHED! Grab the 3 Gold Bullion & Cash Bags inside [E]!');
        this.updateModeHud();
        return true;
      }
    } else if (this.heistStage === 3) {
      for (let i = this.heistLootMeshes.length - 1; i >= 0; i--) {
        const b = this.heistLootMeshes[i];
        if (b.pos.distanceTo(p) <= 4.5) {
          this.scene.remove(b.mesh);
          this._disposeGroup(b.mesh);
          this.heistLootMeshes.splice(i, 1);
          this.heistBagsCollected++;
          this.player.carryingLootBag = true;
          this.sound.playLootCrate();
          this.hud.toast(`💰 Grabbed Gold Duffel Bag (${this.heistBagsCollected}/3)! Sprint speed -30% while carrying.`);
          if (this.heistBagsCollected >= 3) {
            this.heistStage = 4;
            this.hud.showDiscovery('🚁 ALL GOLD BAGS SECURED! Fight to the Courtyard Escape Helipad [E]!');
          }
          this.updateModeHud();
          return true;
        }
      }
    } else if (this.heistStage === 4) {
      const dHeli = Math.hypot(p.x - bank.helipadPos.x, p.z - bank.helipadPos.z);
      if (dHeli <= 7.5) {
        this.player.carryingLootBag = false;
        this.sound.playLootCrate();
        this.weapons.unlockAirDropGear('goldsniper', this.player);
        this.weapons.unlockAirDropGear('minigun', this.player);
        this.hud.showDiscovery('🏆 BANK HEIST COMPLETE! $3,000,000 Gold Looted — Golden Sniper & Minigun Unlocked!');
        this.multiplayer.addChatMessage('SYSTEM', '🏆 BANK HEIST VICTORY! The crew escaped with $3,000,000 in Gold Bullion!', '#ffd700');
        this.heistStage = 5;
        this.updateModeHud();
        return true;
      }
    }
    return false;
  }

  /* ==========================================================================
     MODE 5: ☣️ VIRUS INFECTION SURVIVAL
     ========================================================================== */
  startVirusInfection() {
    const city = this.world.cityOrigin || { x: 135, y: 18, z: 135 };
    this.world.updateStreaming(city.x, city.z, true);
    const fy = Math.max(city.y + 1, this.world.getSurfaceHeight(city.x, city.z - 10) + 1);
    this.player.position.set(city.x + 0.5, fy, city.z - 10.5);
    this.player.updateCamera();

    // Set atmospheric dusk/night & turn on Tactical Flashlight
    this.sky.time = 0.42;
    if (!this.player.flashlightOn) this.player.toggleFlashlight();

    this.infectionCountdown = 15.0;
    this.infectionStarted = false;
    this.modeTimer = 240.0;

    this.hud.showDiscovery('☣️ VIRUS INFECTION SURVIVAL! 15s until Alpha Super Mutant Outbreak!');
    this.multiplayer.addChatMessage('SYSTEM', '☣️ Outbreak in 15s! One player becomes the Alpha Super Mutant (1.5x Speed, Super-Leap, Night Vision & Lethal Claws)!', '#63e87c');
    this.updateModeHud();
  }

  transformIntoAlphaMutant() {
    this.player.isMutant = true;
    this.player.maxHealth = 220;
    this.player.health = 220;
    this.hud.renderHealth(this.player.health, this.player.maxHealth);
    if (this.mutantOverlayEl) this.mutantOverlayEl.classList.remove('hidden');
    this.sound.playHeartbeat();
    this.hud.showDiscovery('☣️ YOU ARE THE ALPHA SUPER MUTANT! 1.5x Speed • High Leap • [L-Click] Claw Swipe!');
    this.updateModeHud();
  }

  /* ==========================================================================
     MODE 6: 🌌 SHADOW DIMENSION & MYTHIC WEAPONS
     ========================================================================== */
  spawnMainWorldRiftPortal() {
    if (this.mainRiftMesh) {
      this.scene.remove(this.mainRiftMesh);
      this._disposeGroup(this.mainRiftMesh);
    }
    const city = this.world.cityOrigin || { x: 135, y: 18, z: 135 };
    const rx = city.x - 15, rz = city.z - 15;
    const ry = this.world.noise
      ? Math.max(WATER_LEVEL + 1, this.world.getTerrainHeight(rx, rz) + 1)
      : (city.y || 18) + 1;
    const mesh = this.buildRiftPortalMesh(0xa855f7, 0xff0077);
    mesh.position.set(rx + 0.5, ry, rz + 0.5);
    this.scene.add(mesh);
    this.mainRiftPos = new THREE.Vector3(rx + 0.5, ry, rz + 0.5);
    this.mainRiftMesh = mesh;
  }

  buildRiftPortalMesh(outerCol = 0xa855f7, coreCol = 0xff0077) {
    const g = new THREE.Group();
    const box = (w, h, l, col, x, y, z, em = 0x000000) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, l),
        new THREE.MeshLambertMaterial({ color: col, emissive: em })
      );
      m.position.set(x, y, z);
      g.add(m);
    };
    // Obsidian Pillars & Archway
    box(0.8, 5.6, 0.8, 0x1a1426, -1.9, 2.8, 0);
    box(0.8, 5.6, 0.8, 0x1a1426, 1.9, 2.8, 0);
    box(4.8, 0.8, 0.9, 0x1a1426, 0, 5.6, 0);
    // Swirling Neon Vortex Core
    const vortex = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 4.8),
      new THREE.MeshBasicMaterial({ color: outerCol, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    vortex.position.y = 2.7;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.35, 20),
      new THREE.MeshBasicMaterial({ color: coreCol, side: THREE.DoubleSide })
    );
    innerRing.position.set(0, 2.7, 0.05);
    g.add(vortex, innerRing);
    g.userData.innerRing = innerRing;
    return g;
  }

  enterShadowDimension() {
    this.inShadowDimension = true;
    this.activeMode = 'shadow';
    this.player.gravityScale = 0.40; // 0.4x Low-Gravity Super-Leap!
    this.sky.time = 0.48;
    this.scene.fog.color.setHex(0x1b0730);

    const p = this.player.position;
    // Spawn Floating Glowing Obsidian & Crystal Monolith Shards in the sky
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const r = 14 + (i % 3) * 10;
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.2 + (i % 2) * 0.7, 0),
        new THREE.MeshLambertMaterial({ color: 0x26103d, emissive: i % 2 === 0 ? 0x9333ea : 0xff0077 })
      );
      shard.position.set(p.x + Math.cos(ang) * r, p.y + 10 + (i % 4) * 5, p.z + Math.sin(ang) * r);
      this.scene.add(shard);
      this.shadowShards.push(shard);
    }

    // Spawn Return Rift Portal & Glowing Mythic Rift Altar right nearby
    const altar = new THREE.Group();
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.2, 1.6),
      new THREE.MeshLambertMaterial({ color: 0x1e142e, emissive: 0x3b0764 })
    );
    ped.position.y = 0.6;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    crystal.position.y = 1.75;
    altar.add(ped, crystal);
    altar.position.set(p.x, p.y, p.z - 5.5);
    this.scene.add(altar);
    this.riftAltarMesh = altar;

    // Spawn Shadow Stalkers & the Giant Shadow Wraith Boss!
    const rng = mulberry32((this.world.seed ^ 0x8811ee) >>> 0);
    for (let i = 0; i < 4; i++) {
      const st = new Mob(this.world, 'shadow_stalker', rng);
      st.position.set(p.x - 10 + i * 7, p.y + 1, p.z - 14);
      st.mesh.position.copy(st.position);
      this.scene.add(st.mesh);
      this.mobs.mobs.push(st);
    }
    const boss = new Mob(this.world, 'shadow_boss', rng);
    boss.position.set(p.x, p.y + 1, p.z - 18);
    boss.mesh.position.copy(boss.position);
    this.scene.add(boss.mesh);
    this.mobs.mobs.push(boss);

    // Unlock Mythic Plasma Railgun & Energy Katana immediately upon entering or touching the Rift Altar!
    const unlockedLabel = this.weapons.unlockMythicWeapons();
    this.hud.showDiscovery(`🌌 ENTERED SHADOW DIMENSION (0.4× Gravity)! Unlocked: ${unlockedLabel}`);
    this.multiplayer.addChatMessage('SYSTEM', '🌌 Warped into the Shadow Dimension! Low Gravity (0.4x) active + Mythic Plasma Railgun [5] & Energy Katana [6] unlocked!', '#d946ef');
    this.updateModeHud();
  }

  exitShadowDimension(silent = false) {
    if (!this.inShadowDimension) return;
    this.inShadowDimension = false;
    this.player.gravityScale = 1.0;
    for (const sh of this.shadowShards) {
      this.scene.remove(sh);
      this._disposeGroup(sh);
    }
    this.shadowShards = [];
    if (this.riftAltarMesh) {
      this.scene.remove(this.riftAltarMesh);
      this._disposeGroup(this.riftAltarMesh);
      this.riftAltarMesh = null;
    }
    if (!silent) {
      this.sky.time = 0.10;
      this.hud.showDiscovery('🌍 Returned to Normal World (Mythic Railgun & Katana Kept!)');
    }
  }

  /* ------------------------------------ Unified Key & Interact Handlers */

  handleKeyE() {
    if (this.activeMode === 'prophunt') {
      this.morphIntoNearbyProp();
      return true;
    }
    if (this.activeMode === 'heist') {
      if (this.handleHeistInteract()) return true;
    }
    if (this.activeMode === 'shadow' && this.riftAltarMesh) {
      if (this.riftAltarMesh.position.distanceTo(this.player.position) <= 5.5) {
        const msg = this.weapons.unlockMythicWeapons();
        this.sound.playLootCrate();
        this.hud.toast(`⚡ Claimed Rift Altar: ${msg}!`);
        return true;
      }
    }
    return false;
  }

  updateModeHud() {
    const el = document.getElementById('mission-hud');
    if (!el) return;
    if (this.activeMode === 'freeroam' || this.activeMode === 'tactical') return;
    el.classList.remove('hidden');

    if (this.activeMode === 'peaceful') {
      el.innerHTML = `
        <div class="mh-title">🌿 MODE: PEACEFUL BUILDER (NO GUNS)</div>
        <div class="mh-step">🧱 90+ Minecraft Blocks: <strong>Press [I] to Open Catalog</strong></div>
        <div class="mh-step">💧 Water Physics: <strong>Place Water for Levels 8→1 &amp; Waterfalls!</strong></div>
        <div class="mh-step">🕊️ Combat &amp; Monsters: <strong>Disabled (Friendly Animals Only)</strong></div>
      `;
    } else if (this.activeMode === 'prophunt') {
      const propLabel = this.playerDisguiseType ? `${PROP_CATALOG[this.playerDisguiseType].icon} ${PROP_CATALOG[this.playerDisguiseType].name}` : 'None (Press [E] near any Prop)';
      el.innerHTML = `
        <div class="mh-title">🎭 MODE 1: PROP HUNT (${Math.ceil(this.modeTimer)}s)</div>
        <div class="mh-step">🪑 Current Disguise: <strong>${propLabel}</strong></div>
        <div class="mh-step">🔒 Rotation Lock [Q]: <strong>${this.propRotationLocked ? 'LOCKED' : 'Unlocked'}</strong></div>
        <div class="mh-step">⚠️ Hunter Penalty: -15 HP on wrong-prop shots!</div>
      `;
    } else if (this.activeMode === 'portal') {
      const bStatus = this.portals.blue ? '🟢 Active' : '⚪ None';
      const oStatus = this.portals.orange ? '🟠 Active' : '⚪ None';
      const rwStatus = this.rewindCooldown > 0 ? `Recharging (${Math.ceil(this.rewindCooldown)}s)` : '⚡ READY [Press X]';
      el.innerHTML = `
        <div class="mh-title">🌀 MODE 2: PORTAL &amp; TIME-REWIND</div>
        <div class="mh-step">🔵 Blue Portal [L-Click]: <strong>${bStatus}</strong></div>
        <div class="mh-step">🟠 Orange Portal [R-Click]: <strong>${oStatus}</strong></div>
        <div class="mh-step">⏪ 5s Time-Rewind [X]: <strong>${rwStatus}</strong></div>
      `;
    } else if (this.activeMode === 'mech') {
      const mStatus = this.pilotingMech
        ? `Piloting (${Math.round(this.titanMech.health)}/500 Armor HP)`
        : this.titanMech ? 'Dropped — Press [F] to Pilot' : 'READY — Press [G] to Call Titan Drop!';
      el.innerHTML = `
        <div class="mh-title">🤖 MODE 3: TITAN MECH DROP ARENA</div>
        <div class="mh-step">☄️ Titan Status: <strong>${mStatus}</strong></div>
        <div class="mh-step">🔫 Controls: [L-Click] Twin Gatling • [R-Click] 6-Rocket Salvo • [Space] Dash</div>
        <div class="mh-step">👥 Friends can press [F] near your Mech to Ride on its Shoulders!</div>
      `;
    } else if (this.activeMode === 'heist') {
      const s = this.heistStage;
      el.innerHTML = `
        <div class="mh-title">💰 MODE 4: BANK / MILITARY VAULT HEIST</div>
        <div class="mh-step ${s > 1 ? 'done' : ''}">${s > 1 ? '✅' : '⬜'} 1. Disable Power Generator [Press E] (Turns off Red Lasers)</div>
        <div class="mh-step ${s > 2 ? 'done' : ''}">${s > 2 ? '✅' : '⬜'} 2. Breach Steel Vault Door with Thermal Drill [Press E]</div>
        <div class="mh-step ${s > 3 ? 'done' : ''}">${s > 3 ? '✅' : '⬜'} 3. Grab 3 Gold Bullion &amp; Cash Bags (${this.heistBagsCollected}/3) [Press E]</div>
        <div class="mh-step ${s > 4 ? 'done' : ''}">${s > 4 ? '✅' : '⬜'} 4. Escape at Courtyard Helipad [Press E]</div>
      `;
    } else if (this.activeMode === 'infection') {
      const role = this.player.isMutant ? '☣️ ALPHA SUPER MUTANT' : '🔦 HUMAN SURVIVOR';
      el.innerHTML = `
        <div class="mh-title">☣️ MODE 5: VIRUS INFECTION (${Math.ceil(this.modeTimer)}s)</div>
        <div class="mh-step">🧬 Your Role: <strong>${role}</strong></div>
        <div class="mh-step">${this.infectionStarted ? '🔥 Outbreak Active! Mutants have 1.5x Speed &amp; Leap!' : `⏳ Outbreak in ${Math.ceil(this.infectionCountdown)}s...`}</div>
      `;
    } else if (this.activeMode === 'shadow') {
      const bossAlive = this.mobs.mobs.some((m) => !m.dead && m.type === 'shadow_boss');
      el.innerHTML = `
        <div class="mh-title">🌌 MODE 6: SHADOW DIMENSION (0.4× GRAVITY)</div>
        <div class="mh-step">⚡ Slot 5: <strong>Mythic Plasma Railgun</strong> (Pierces Walls &amp; Enemies!)</div>
        <div class="mh-step">🗡️ Slot 6: <strong>Mythic Energy Katana</strong> ([L-Click] Slash • [R-Click] Dash-Strike!)</div>
        <div class="mh-step">👾 Shadow Wraith Boss: <strong>${bossAlive ? 'ACTIVE' : 'DEFEATED!'}</strong></div>
      `;
    }
  }

  /* ------------------------------------------------ Per-Frame Mode Loop */

  update(dt) {
    // 1. Always record 5-second Time-Rewind history (30 snapshots/sec, max 150)
    if (!this.rewinding && dt > 0) {
      this.rewindCooldown = Math.max(0, this.rewindCooldown - dt);
      this.rewindSampleTimer += dt;
      if (this.rewindSampleTimer >= 0.033) {
        this.rewindSampleTimer = 0;
        this.rewindHistory.push({
          x: this.player.position.x,
          y: this.player.position.y,
          z: this.player.position.z,
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          health: this.player.health,
        });
        if (this.rewindHistory.length > 150) this.rewindHistory.shift();
      }
    } else if (this.rewinding) {
      // Zip backward 6 snapshots per frame for a smooth 0.45s reverse-time scrub!
      for (let k = 0; k < 6 && this.rewindHistory.length > 0; k++) {
        const snap = this.rewindHistory.pop();
        this.player.position.set(snap.x, snap.y, snap.z);
        this.player.yaw = snap.yaw;
        this.player.pitch = snap.pitch;
        if (snap.health > this.player.health) {
          this.player.health = snap.health;
          this.hud.renderHealth(this.player.health, this.player.maxHealth);
        }
      }
      this.player.velocity.set(0, 0, 0);
      this.player.updateCamera();
      if (this.rewindHistory.length === 0) {
        this.rewinding = false;
        if (this.rewindOverlayEl) this.rewindOverlayEl.classList.add('hidden');
        this.hud.toast('⏪ Time-Rewind Complete! Restored position & HP from 5s ago.');
        this.updateModeHud();
      }
    }

    // 2. Rotate main world Rift Portal & check walk-through warp into Shadow Dimension
    if (this.mainRiftMesh) {
      if (this.mainRiftMesh.userData.innerRing) {
        this.mainRiftMesh.userData.innerRing.rotation.z += dt * 2.5;
      }
      if (!this.inShadowDimension && this.mainRiftPos && this.player.position.distanceTo(this.mainRiftPos) < 2.1) {
        this.enterShadowDimension();
      }
    }

    // 3. Mode 0: Peaceful Builder locks player into Build Mode without guns; Mode 1: Prop Hunt disguise mesh follow
    if (this.activeMode === 'peaceful') {
      if (this.weapons.activeWeapon !== null) {
        this.weapons.equip(null);
      }
      if (!this.hud.buildMode && window.__voxelcraft && window.__voxelcraft.setBuildMode) {
        window.__voxelcraft.setBuildMode(true, false);
      }
    } else if (this.activeMode === 'prophunt') {
      this.modeTimer = Math.max(0, this.modeTimer - dt);
      if (this.playerDisguiseMesh) {
        this.playerDisguiseMesh.position.copy(this.player.position);
        this.playerDisguiseMesh.rotation.y = this.propRotationLocked ? this.lockedPropYaw : this.player.yaw;
      }
    }

    const cullDist = ((this.world && this.world.renderDistance ? this.world.renderDistance : 4) + 1) * CHUNK_SIZE;
    if (this.activeMode === 'prophunt') {
      for (const p of this.propHuntProps) {
        if (!p.mesh) continue;
        const d = Math.hypot(p.pos.x - this.player.position.x, p.pos.z - this.player.position.z);
        p.mesh.visible = d <= cullDist;
      }
    }

    // 4. Mode 2: Portal Teleportation (Player & Projectiles!)
    this.portalTeleportCooldown = Math.max(0, this.portalTeleportCooldown - dt);
    if (this.portals.blue && this.portals.orange && this.portalTeleportCooldown <= 0) {
      const pCenter = this._tmpV1.copy(this.player.position);
      pCenter.y += 0.9;
      const pairs = [
        [this.portals.blue, this.portals.orange],
        [this.portals.orange, this.portals.blue],
      ];
      for (const [entry, exit] of pairs) {
        if (pCenter.distanceTo(entry.pos) < 1.35) {
          this.portalTeleportCooldown = 0.45;
          const speed = Math.max(8.5, this.player.velocity.length());
          this.player.position.copy(exit.pos).addScaledVector(exit.normal, 1.35);
          this.player.position.y -= 0.8;
          this.player.velocity.copy(exit.normal).multiplyScalar(speed);
          if (exit.normal.y > 0.3) this.player.velocity.y = Math.max(10, speed);
          this.player.updateCamera();
          this.sound.playPortalWarp(true);
          this.weapons.spawnDebris(exit.pos, 0x00ffff, 10);
          break;
        }
      }
    }

    // 5. Mode 3: Titan Mech Drop & Piloting Physics
    if (this.titanMech) {
      const m = this.titanMech;
      m.gatlingCooldown = Math.max(0, m.gatlingCooldown - dt);
      m.salvoCooldown = Math.max(0, m.salvoCooldown - dt);
      m.dashCooldown = Math.max(0, m.dashCooldown - dt);

      if (!m.landed) {
        m.position.y += m.velocity.y * dt;
        this._tmpV1.copy(m.position);
        this._tmpV1.y += 2;
        this.weapons.spawnBarrelSmoke(this._tmpV1, this._upVec, 0xff7722, 0.35);
        if (m.position.y <= m.groundY) {
          m.position.y = m.groundY;
          m.landed = true;
          this.sound.playMechStomp(true);
          this.player.addShake(0.45, 0.55);
          this.weapons.createExplosion(m.position, 2.4, 140, this.player, false);
        }
        m.mesh.position.copy(m.position);
      } else if (this.pilotingMech) {
        const k = this.player.keys;
        const fwd = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
        const str = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
        m.yaw = this.player.yaw;

        const sin = Math.sin(m.yaw), cos = Math.cos(m.yaw);
        const mx = -sin * fwd + cos * str;
        const mz = -cos * fwd - sin * str;
        const dashMult = (k.has('Space') && m.dashCooldown <= 0) ? 2.6 : 1.0;
        if (dashMult > 1) {
          m.dashCooldown = 1.4;
          this.sound.playJetpackPulse();
        }
        const spd = 7.2 * dashMult;
        if (fwd !== 0 || str !== 0) {
          m.position.x += mx * spd * dt;
          m.position.z += mz * spd * dt;
          m.position.y = Math.max(WATER_LEVEL + 1, this.world.getSurfaceHeight(Math.floor(m.position.x), Math.floor(m.position.z)) + 1);
          m.walkPhase += dt * 7;
          m.leftLeg.rotation.x = Math.sin(m.walkPhase) * 0.55;
          m.rightLeg.rotation.x = -Math.sin(m.walkPhase) * 0.55;

          // Heavy Stomp: smash wooden/brick/glass cover blocks in path!
          const frontX = Math.floor(m.position.x - sin * 1.6);
          const frontZ = Math.floor(m.position.z - cos * 1.6);
          for (let by = Math.floor(m.position.y); by <= Math.floor(m.position.y) + 2; by++) {
            const bid = this.world.getBlock(frontX, by, frontZ);
            if (bid === BLOCK.PLANKS || bid === BLOCK.WOOD || bid === BLOCK.BRICK || bid === BLOCK.GLASS || bid === BLOCK.LEAVES) {
              this.world.setBlock(frontX, by, frontZ, BLOCK.AIR);
              this.weapons.spawnDebris({ x: frontX + 0.5, y: by + 0.5, z: frontZ + 0.5 }, 0xa87a40, 5);
            }
          }

          m.stompTimer -= dt;
          if (m.stompTimer <= 0) {
            m.stompTimer = 0.45;
            this.sound.playMechStomp(false);
          }
        }
        m.mesh.position.copy(m.position);
        m.mesh.rotation.y = m.yaw;
        m.leftArm.rotation.x = this.player.pitch;
        m.rightArm.rotation.x = this.player.pitch;

        // Elevated Mech Cockpit Camera
        this.player.position.set(m.position.x, m.position.y + 1.8, m.position.z);
        this.camera.position.set(m.position.x + sin * 4.5, m.position.y + 4.4, m.position.z + cos * 4.5);
        this.camera.rotation.set(this.player.pitch, m.yaw, 0, 'YXZ');

        if (this.weapons.triggerHeld) {
          this.fireMechGatling();
        }
      }
    }

    // 6. Mode 4: Bank Heist Red Laser Tripwire Check
    if (this.activeMode === 'heist' && this.heistStage === 1 && this.heistLaserGroup) {
      const bank = this.world.bankOrigin;
      if (bank && Math.abs(this.player.position.x - bank.x) < 4.5 && Math.abs(this.player.position.z - (bank.z + 1.0)) < 0.8) {
        this._tmpV2.set(bank.x, bank.y, bank.z - 2);
        this.player.takeDamage(18, this._tmpV2);
        this.sound.playAlarmSiren();
        this.hud.toast('🚨 LASER TRIPWIRE TRIGGERED! Hack the Power Generator in the East room first [E]!');
      }
    }

    // 7. Mode 5: Virus Infection Countdown & Mutant Heartbeat
    if (this.activeMode === 'infection') {
      this.modeTimer = Math.max(0, this.modeTimer - dt);
      if (!this.infectionStarted) {
        this.infectionCountdown -= dt;
        if (this.infectionCountdown <= 0) {
          this.infectionStarted = true;
          this.transformIntoAlphaMutant();
        }
        this.updateModeHud();
      } else {
        this.heartbeatTimer -= dt;
        if (this.heartbeatTimer <= 0) {
          this.heartbeatTimer = 1.3;
          this.sound.playHeartbeat();
        }
      }
    }

    // 8. Mode 6: Shadow Dimension floating shards & Shadow Wraith Boss dark energy orbs
    if (this.inShadowDimension) {
      const t = performance.now() * 0.0015;
      for (let idx = 0; idx < this.shadowShards.length; idx++) {
        const sh = this.shadowShards[idx];
        const d = Math.hypot(sh.position.x - this.player.position.x, sh.position.z - this.player.position.z);
        sh.visible = d <= cullDist;
        if (!sh.visible) continue;
        sh.rotation.y += dt * 1.2;
        sh.position.y += Math.sin(t + idx) * dt * 1.2;
      }
      if (this.riftAltarMesh) {
        this.riftAltarMesh.children[1].rotation.y += dt * 3;
      }
    }
  }
}
