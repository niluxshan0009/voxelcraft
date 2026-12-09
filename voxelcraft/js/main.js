/* ==========================================================================
   main.js – bootstraps the TRUE INFINITE chunk-streamed open world, 6
             weapons + Frag Grenades, Sniper Scope ADS, mysterious landmarks
             (UFO Crash, Ancient Pyramid, Floating Sky Island, Military
             Bunker), Top Compass Bar, clickable 3D Sky Waypoint beam,
             biome/landmark discovery alerts, and Nilukshan Credits modal
   ========================================================================== */
'use strict';

(function main() {
  if (typeof THREE === 'undefined') {
    document.getElementById('overlay').innerHTML =
      '<div class="panel"><h1>Oops!</h1><p>Three.js could not be loaded from the CDN.<br>' +
      'Please check your internet connection and reload the page.</p></div>';
    return;
  }

  const WORLD_HEIGHT = 80;
  const REACH = 6;
  const MOB_COUNT = 44;
  const GFX_PREFS_KEY = 'voxelcraft-gfx-prefs-v1';
  const RES_SCALES = [1.0, 0.75, 0.5];
  const randomSeed = () => Math.floor(Math.random() * 1e9);

  function loadGfxPrefs() {
    const defaults = { quality: 'fast', resScale: 1.0, renderDist: 4, showFps: true };
    try {
      const raw = localStorage.getItem(GFX_PREFS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      let quality = parsed.quality || 'fast';
      if (quality === 'low') quality = 'fast';
      if (quality === 'ultra') quality = 'high';
      if (!QUALITY_TIERS[quality]) quality = 'fast';
      const resScale = RES_SCALES.includes(parsed.resScale) ? parsed.resScale : 1.0;
      const rdNum = Number(parsed.renderDist);
      const renderDist = Number.isFinite(rdNum) ? Math.max(3, Math.min(8, Math.round(rdNum))) : 4;
      const showFps = typeof parsed.showFps === 'boolean' ? parsed.showFps : true;
      return { quality, resScale, renderDist, showFps };
    } catch (_) {
      return defaults;
    }
  }

  const gfxPrefs = loadGfxPrefs();
  function saveGfxPrefs() {
    try {
      localStorage.setItem(GFX_PREFS_KEY, JSON.stringify(gfxPrefs));
    } catch (_) { /* ignore quota / private mode */ }
  }

  /* ------------------------------------------------------------ renderer */
  const renderer = new THREE.WebGLRenderer({
    antialias: gfxPrefs.quality === 'high',
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfxPrefs.quality === 'high' ? 1.5 : 1.0) * gfxPrefs.resScale);
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById('game').appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x87ceeb, 36, 86);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 600);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  /* ------------------------------------------------------------- systems */
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const atlasCanvas = TextureFactory.createAtlasCanvas();
  const materials = createBlockMaterials(TextureFactory.createAtlasTexture(atlasCanvas, maxAniso));
  const world = new World(scene, materials, { height: WORLD_HEIGHT });
  const sky = new Sky(scene, 1234, 0);
  const sound = new SoundManager();
  const inventory = new Inventory();
  const hud = new HUD(atlasCanvas);
  const player = new Player(camera, world, scene);
  const mobs = new MobManager(scene, world, sound);
  const weapons = new WeaponSystem(scene, camera, world, mobs, sound);
  const vehicles = new VehicleManager(scene, world, player, camera, sound);
  const minimap = new Minimap(
    document.getElementById('minimap'),
    document.getElementById('fullmap-canvas'),
    world
  );
  const highlight = createHighlight();
  scene.add(highlight);

  let currentBiome = '';
  let lastCombatWeapon = 'rifle';
  let activeWorldId = 'world_nilukshan_main';
  let activeWorldName = 'Nilukshan World';
  let dirtySinceLastSave = false;
  let autoSaveTimer = 0;

  const refreshHUD = () => {
    hud.renderHotbar(inventory, weapons, player);
    if (inventory.selectedBlock !== null) weapons.setHeldBlockColor(inventory.selectedBlock);
  };

  function setBuildMode(enabled, announce = false) {
    if (!enabled && typeof gameModes !== 'undefined' && gameModes && gameModes.activeMode === 'peaceful') {
      enabled = true;
      if (announce) hud.toast('🌿 Peaceful Builder Mode is active (Guns Disabled) — Switch modes in [O] Game Modes Hub to use weapons!');
    }
    hud.buildMode = !!enabled;
    if (hud.buildMode) {
      if (weapons.activeWeapon) lastCombatWeapon = weapons.activeWeapon;
      weapons.setAdsHeld(false);
      weapons.equip(null);
      const id = inventory.selectedBlock;
      if (id !== null) weapons.setHeldBlockColor(id);
      if (announce) {
        const bName = id !== null && BLOCK_DEFS[id] ? BLOCK_DEFS[id].name : 'Block';
        hud.toast(`🧱 BUILD MODE ON [K] — Equipped: ${bName} • [1–9] Slots • [R-Click] Place • [L-Click] Break • [I] 90+ Blocks`);
      }
    } else {
      const gunToEquip = lastCombatWeapon || 'rifle';
      weapons.equip(gunToEquip);
      if (announce) {
        hud.toast(`🔫 COMBAT MODE ON [K] — Equipped: ${weapons.currentDef ? weapons.currentDef.name : 'Weapon'}`);
      }
    }
    refreshHUD();
  }

  function toggleBuildMode() {
    setBuildMode(!hud.buildMode, true);
  }

  function newWorld(seed, initialEdits = null) {
    world.generate(seed);
    if (Array.isArray(initialEdits) && initialEdits.length > 0) {
      world.applySerializedEdits(initialEdits);
    }
    world.buildAllChunks(0, 0);
    player.health = player.maxHealth;
    player.hunger = player.maxHunger;
    player.spawn();
    world.updateStreaming(player.position.x, player.position.z, true);
    vehicles.spawnVehicles();
    vehicles.setWaypoint(null);
    mobs.spawn(seed, MOB_COUNT, player.position);
    minimap.rebuild();
    currentBiome = world.getBiomeName(player.position.x, player.position.z);
    hud.renderHealth(player.health, player.maxHealth);
    hud.renderHunger(player.hunger, player.maxHunger);
  }

  const multiplayer = new MultiplayerManager({
    scene,
    world,
    player,
    weapons,
    vehicles,
    sky,
    mobs,
    sound,
    hud,
    onJoinWorldSeed: (seed, edits) => newWorld(seed, edits),
  });
  weapons.multiplayer = multiplayer;

  const voice = new VoiceChatManager(sound, hud);
  multiplayer.voice = voice;
  voice.multiplayer = multiplayer;

  const gameModes = new GameModeManager({
    scene,
    camera,
    world,
    sky,
    player,
    mobs,
    weapons,
    vehicles,
    multiplayer,
    sound,
    hud,
  });
  multiplayer.modes = gameModes;
  window.__voxelcraft = { scene, camera, renderer, world, sky, sound, inventory, player, mobs, weapons, vehicles, multiplayer, voice, gameModes, hud };

  world.onBlockChanged = (x, y, z, id) => {
    dirtySinceLastSave = true;
    minimap.updateColumn(x, z);
    multiplayer.broadcastBlockEdit(x, y, z, id);
  };
  inventory.onChange = refreshHUD;
  weapons.onChange = refreshHUD;
  sky.onThunder = () => {
    sound.playThunder();
    player.addShake(0.14, 0.35);
  };

  // Clicking on the Full-Screen Map places a 3D Glowing Sky Waypoint Light-Beam
  minimap.onSelectWaypoint = (wp) => {
    vehicles.setWaypoint(wp);
    sound.playLootCrate();
    hud.toast(`🎯 3D Sky Waypoint set to ${wp.name} (${wp.x}, ${wp.z})`);
    minimap.drawFullMap(player, mobs.mobs, vehicles.vehicles, vehicles.waypoint);
  };

  weapons.onHit = ({ killed, headshot, mob }) => {
    hud.flashHitMarker(killed, headshot);
    if (killed && mob) {
      const hs = headshot ? ' (🎯 HEADSHOT!)' : '';
      hud.toast(`🎯 Defeated ${mob.def.name}${hs}! Walk over the drop to collect loot.`);
    } else if (headshot) {
      hud.toast('🎯 CRITICAL HEADSHOT! (1.6× Damage)');
    }
  };

  // PUBG-Style Supply Air Drop hooks
  vehicles.onAirDropSpawned = (drop) => {
    sound.playPing();
    hud.showDiscovery('📦 SUPPLY AIR DROP INCOMING! Follow the Red Flare Smoke!');
    multiplayer.addChatMessage('SYSTEM', `📦 Supply Air Drop incoming at (${Math.round(drop.x)}, ${Math.round(drop.z)})!`, '#ff6b5b');
    multiplayer.broadcastAirDropSpawn(drop);
  };

  vehicles.onAirDropClaimed = (drop) => {
    sound.playLootCrate();
    player.heal(100);
    weapons.addAmmo(60);
    const rewardLabel = weapons.unlockAirDropGear(drop.reward, player);
    refreshHUD();
    hud.showDiscovery(`📦 AIR DROP LOOTED: ${rewardLabel}`);
    multiplayer.addChatMessage('SYSTEM', `📦 ${multiplayer.playerName} claimed Supply Air Drop: ${rewardLabel}!`, '#ffd700');
    multiplayer.broadcastAirDropClaim(drop, rewardLabel);
  };

  mobs.onLootCollected = (payload) => {
    sound.playLootCrate();
    const parts = [];
    if (payload.meat) {
      player.rawMeat += payload.meat;
      parts.push(`+${payload.meat} Raw Meat 🥩`);
    }
    if (payload.feathers) {
      player.feathers += payload.feathers;
      parts.push(`+${payload.feathers} Feather 🪶`);
    }
    if (payload.leather) {
      player.leather += payload.leather;
      parts.push(`+${payload.leather} Leather`);
    }
    if (payload.ammo) {
      weapons.addAmmo(payload.ammo);
      parts.push(`+${payload.ammo} Ammo`);
    }
    if (payload.grenade) {
      weapons.grenades = Math.min(12, weapons.grenades + payload.grenade);
      parts.push(`+${payload.grenade} Frag Grenade 💣`);
    }
    refreshHUD();
    if (parts.length > 0) hud.toast(`🎒 Collected: ${parts.join(', ')}`);
  };

  hud.onSelectBlockSlot = (index) => {
    inventory.select(index);
    setBuildMode(true, false);
    const id = inventory.selectedBlock;
    hud.flashName(id !== null && BLOCK_DEFS[id] ? BLOCK_DEFS[id].name : 'Empty');
  };

  hud.onSelectWeapon = (wid) => {
    lastCombatWeapon = wid;
    setBuildMode(false, false);
    weapons.equip(wid);
    hud.flashName(weapons.currentDef.name);
  };

  hud.onToggleBuildMode = () => {
    toggleBuildMode();
  };

  hud.onEquipCatalogBlock = (blockId, slotIndex, closeAndBuild = false) => {
    inventory.setSlotBlock(slotIndex, blockId);
    setBuildMode(true, false);
    const bName = BLOCK_DEFS[blockId] ? BLOCK_DEFS[blockId].name : 'Block';
    hud.flashName(`🧱 Slot ${slotIndex + 1}: ${bName}`);
    if (closeAndBuild) {
      hud.toast(`🧱 Equipped ${bName} in Slot ${slotIndex + 1} — Ready to Build!`);
    }
  };

  hud.onRequestPointerLock = () => {
    requestLock();
  };

  function setMode(mode) {
    inventory.setMode(mode);
    player.setCanFly(inventory.isCreative);
    hud.setModeLabel(inventory.mode);
  }

  const initialQuality = sky.applyQuality(gfxPrefs.quality, renderer, materials, world, player, gfxPrefs.resScale);
  world.renderDistance = gfxPrefs.renderDist;
  hud.setQualityLabel(initialQuality.label);
  hud.setResolutionScaleLabel(gfxPrefs.resScale);
  hud.setRenderDistance(world.renderDistance);
  hud.setFpsVisible(gfxPrefs.showFps);
  hud.setWeatherLabel(sky.weather);
  newWorld(randomSeed());
  gameModes.spawnMainWorldRiftPortal();
  setMode('creative');
  weapons.equip('rifle');
  refreshHUD();
  hud.setSaveInfo(SaveSystem.lastSavedAt());

  const _bubblePos = new THREE.Vector3();
  const _bubbleUp = new THREE.Vector3(0, 1, 0);
  window.__voxelcraft.gfxPrefs = gfxPrefs;
  window.__voxelcraft.saveGfxPrefs = saveGfxPrefs;

  function createHighlight() {
    const geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    const material = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.7 });
    const box = new THREE.LineSegments(geometry, material);
    box.visible = false;
    return box;
  }

  /* -------------------------------------------- biome & landmark discovery */
  function checkDiscoveries() {
    const px = player.position.x, pz = player.position.z;
    const biome = world.getBiomeName(px, pz);
    if (biome !== currentBiome) {
      currentBiome = biome;
      hud.showDiscovery(`🌍 Entered Biome: ${biome}`);
    }

    if (world.landmarks) {
      for (const lm of world.landmarks) {
        if (!lm.discovered) {
          const d = Math.hypot(lm.x - px, lm.z - pz);
          if (d <= Math.max(36, lm.radius + 18)) {
            lm.discovered = true;
            sound.playLootCrate();
            hud.showDiscovery(`🧭 Discovered: ${lm.icon} ${lm.name}`);
          }
        }
      }
    }

    if (vehicles.waypoint) {
      const d = Math.hypot(vehicles.waypoint.x - px, vehicles.waypoint.z - pz);
      if (d < 12) {
        hud.toast(`🎯 Reached Waypoint: ${vehicles.waypoint.name}`);
        vehicles.setWaypoint(null);
      }
    }
  }

  /* ---------------------------------------------------------- player events */
  player.onEvent = (type, data) => {
    switch (type) {
      case 'step': sound.playStep(data); break;
      case 'jump': sound.playJump(); break;
      case 'land': sound.playLand(data); break;
      case 'splash': sound.playSplash(true); break;
      case 'swim': sound.playSplash(false); break;
      case 'jetpack':
        sound.playJetpackPulse();
        weapons.spawnDebris(
          { x: player.position.x, y: player.position.y + 0.35, z: player.position.z },
          0xff7722,
          2,
          [0, -1, 0]
        );
        refreshHUD();
        break;
      case 'fly': hud.toast(data ? '🕊️ Flying (Space up, Shift down)' : 'Stopped flying'); break;
      case 'hurt':
        sound.playPlayerHurt();
        hud.flashDamage();
        hud.renderHealth(player.health, player.maxHealth);
        break;
      case 'heal':
        hud.renderHealth(player.health, player.maxHealth);
        refreshHUD();
        break;
      case 'hunger':
        hud.renderHunger(player.hunger, player.maxHunger);
        refreshHUD();
        break;
      case 'oxygen':
        hud.renderOxygen(player.oxygen, player.maxOxygen, player.headInWater);
        break;
      case 'bubble':
        if (data) {
          _bubblePos.set(data.x, data.y, data.z);
          weapons.spawnBarrelSmoke(_bubblePos, _bubbleUp, 0xb8f4ff, 0.08);
        }
        break;
      case 'die':
        vehicles.active = null;
        vehicles.closeParachute();
        hud.renderHealth(player.health, player.maxHealth);
        hud.renderHunger(player.hunger, player.maxHunger);
        hud.toast('💀 You were overwhelmed! Respawned at Player Home.');
        break;
    }
  };

  /* -------------------------------------------------------- interaction */
  let target = null;
  const rayDir = new THREE.Vector3();

  function openLootCrate(x, y, z) {
    world.setBlock(x, y, z, BLOCK.AIR);
    sound.playLootCrate();
    player.heal(35);
    weapons.addAmmo(45);
    weapons.grenades = Math.min(12, weapons.grenades + 2);
    if (!inventory.isCreative) {
      for (let i = 0; i < 6; i++) inventory.add(BLOCK.BRICK);
      for (let i = 0; i < 4; i++) inventory.add(BLOCK.LANTERN);
    }
    refreshHUD();
    hud.toast('🎁 Supply Crate Looted! +45 Ammo, +2 Frag Grenades & +35 HP');
  }

  function handleInteractKey() {
    if (gameModes.togglePilotOrRideMech()) return;
    if (gameModes.handleKeyE()) return;

    const missionProp = multiplayer.getNearbyMissionProp(2.8);
    if (missionProp) {
      multiplayer.collectMissionProp(missionProp, true);
      return;
    }

    const nearDrop = vehicles.getNearbyAirDrop();
    if (nearDrop) {
      vehicles.claimAirDrop(nearDrop, false);
      return;
    }

    if (
      vehicles.active ||
      vehicles.passengerOf ||
      vehicles.getNearbyVehicle() ||
      vehicles.getNearbyRemoteAircraft(multiplayer.remotePlayers)
    ) {
      const res = vehicles.toggleEnterExit(multiplayer.remotePlayers);
      if (res) {
        // Passengers keep their 3D guns out so they can shoot freely from the sky!
        weapons.root.visible = !vehicles.active;
        if (res.action === 'enter') {
          weapons.setAdsHeld(false);
          hud.toast(`✈️ Boarded ${res.vehicle.name} as Pilot! [W/S] Throttle, [A/D] Steer, [Space/Shift] Altitude, [C] Camera, [F] Exit`);
        } else if (res.action === 'enter_passenger') {
          hud.toast(`🚁 Riding as Passenger with ${res.pilot.name}! Aim & shoot your guns freely from the sky! [F] Exit`);
        } else if (res.action === 'exit_passenger') {
          hud.toast(`Exited ${res.pilot.name}'s aircraft — Press [Space] for Parachute / Jetpack!`);
        } else {
          hud.toast(`Exited ${res.vehicle.name}${vehicles.isAirborneHigh() ? ' — Press [Space] for Parachute!' : ''}`);
        }
        return;
      }
    }

    if (target && target.kind === 'block' && target.id === BLOCK.CRATE) {
      openLootCrate(target.x, target.y, target.z);
      return;
    }

    const prop = world.getNearbyHomeProp(player.position);
    if (prop) {
      if (prop.kind === 'bed') {
        sky.time = 0.03;
        player.heal(player.maxHealth);
        player.feed(player.maxHunger);
        sound.playLootCrate();
        hud.toast('🛏️ You slept through the night! Morning has arrived & HP/Hunger restored.');
      } else if (prop.kind === 'stove') {
        const res = player.cookAllMeat();
        sound.playSizzle();
        refreshHUD();
        hud.toast(res.msg);
      } else if (prop.kind === 'rack') {
        weapons.addAmmo(90);
        weapons.grenades = Math.min(12, weapons.grenades + 4);
        sound.playReload();
        refreshHUD();
        hud.toast('🔫 Ammo & Frag Grenades refilled from Weapon Display Rack!');
      } else if (prop.kind === 'chest') {
        for (const id of [BLOCK.PLANKS, BLOCK.COBBLESTONE, BLOCK.BRICK, BLOCK.GLASS, BLOCK.LANTERN]) {
          for (let i = 0; i < 8; i++) inventory.add(id);
        }
        sound.playLootCrate();
        hud.toast('📦 Collected building materials from Storage Chest!');
      } else if (prop.kind === 'plaque') {
        hud.toast('🏆 VoxelCraft — Built & Created by Nilukshan (2026)');
      } else {
        hud.toast(`✨ Inspecting ${prop.name}`);
      }
    }
  }

  function updatePrompt() {
    if (gameModes.pilotingMech) {
      hud.setPrompt('🤖 TITAN MECH — [WASD] Stomp & Smash • [L-Click] Twin Gatling • [R-Click] 6-Rocket Salvo • [Space] Dash • [F] Exit');
      return;
    }
    if (gameModes.titanMech && gameModes.titanMech.position.distanceTo(player.position) <= 6.5) {
      hud.setPrompt('🤖 Press [F] to Pilot Giant Titan Combat Mech');
      return;
    }
    if (gameModes.activeMode === 'prophunt') {
      hud.setPrompt('🎭 Prop Hunt — Press [E] near any Chair, Crate, Barrel, Bush, TV, Tree or Chicken to Morph • [Q] Lock Rotation');
      return;
    }
    if (gameModes.activeMode === 'heist') {
      const s = gameModes.heistStage;
      if (s === 1) { hud.setPrompt('⚡ Stage 1: Press [E] near East Room Power Generator to disable Red Laser Traps'); return; }
      if (s === 2) { hud.setPrompt('🧨 Stage 2: Press [E] at Steel Vault Door to plant Thermal Drill & Breach!'); return; }
      if (s === 3) { hud.setPrompt(`💰 Stage 3: Press [E] inside Vault to grab Gold Bullion Bags (${gameModes.heistBagsCollected}/3)`); return; }
      if (s === 4) { hud.setPrompt('🚁 Stage 4: Press [E] at Courtyard Escape Helipad to Deposit Gold & Escape!'); return; }
    }
    if (vehicles.passengerOf) {
      hud.setPrompt(`🚁 Passenger in ${vehicles.passengerOf.name}'s Aircraft — Aim & Shoot Freely! • [F] Jump Out`);
      return;
    }
    if (vehicles.active) {
      const v = vehicles.active;
      const camLabel = vehicles.thirdPerson ? '3rd-Person' : 'Cockpit';
      hud.setPrompt(`✈️ ${v.name} (${camLabel}) — [W/S] Pitch/Throttle • [A/D] Turn • [Space/Shift] Up/Down • [C] View • [F] Exit`);
      return;
    }
    if (vehicles.parachuteOpen) {
      hud.setPrompt('🪂 Parachute Deployed — Glide with [W/A/S/D]');
      return;
    }
    const missionProp = multiplayer.getNearbyMissionProp(2.8);
    if (missionProp) {
      const label = missionProp.kind === 'intel'
        ? `💼 Press [F] to Steal Secret Intel Briefcase (${missionProp.label})`
        : `📡 Press [F] to Activate Hider Decoy Beacon (${missionProp.label})`;
      hud.setPrompt(label);
      return;
    }
    const nearDrop = vehicles.getNearbyAirDrop();
    if (nearDrop) {
      hud.setPrompt('📦 Press [F] to Claim Supply Air Drop (Rare OP Minigun / Golden Sniper / Jetpack!)');
      return;
    }
    const friendPilot = vehicles.getNearbyRemoteAircraft(multiplayer.remotePlayers);
    if (friendPilot) {
      hud.setPrompt(`🚁 Press [F] to Hop In as Passenger with ${friendPilot.name} (Shoot from the Sky!)`);
      return;
    }
    if (vehicles.isAirborneHigh()) {
      hud.setPrompt(player.hasJetpack ? '🚀 Hold [Space] for Jetpack Boost (or Tap for Parachute)' : '🪂 Falling! Press [Space] to Deploy Parachute');
      return;
    }
    const nearVehicle = vehicles.getNearbyVehicle();
    if (nearVehicle) {
      const icon = nearVehicle.type === 'helicopter' ? '🚁' : '✈️';
      hud.setPrompt(`${icon} Press [F] to Pilot ${nearVehicle.name}`);
      return;
    }
    if (target && target.kind === 'block' && target.id === BLOCK.CRATE) {
      hud.setPrompt('🎁 Press [F] or Shoot to Open Supply Crate (+45 Ammo, +2 Grenades, +35 HP)');
      return;
    }
    const prop = world.getNearbyHomeProp(player.position);
    if (prop) {
      hud.setPrompt(`🏠 Press [F] to Use ${prop.name}`);
      return;
    }
    hud.setPrompt('');
  }

  function updateTarget() {
    camera.getWorldDirection(rayDir);
    const block = world.raycast(camera.position, rayDir, REACH);
    const mobHit = mobs.raycast(camera.position, rayDir, weapons.activeWeapon ? weapons.currentDef.range : REACH);
    if (mobHit && (!block || mobHit.t < block.t)) target = { kind: 'mob', mob: mobHit.mob, t: mobHit.t };
    else target = block ? { kind: 'block', ...block } : null;

    highlight.visible = !vehicles.active && !weapons.isSniperScoped && !!target && target.kind === 'block';
    if (highlight.visible) highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  }

  const blockCentre = (x, y, z) => ({ x: x + 0.5, y: y + 0.5, z: z + 0.5 });

  function breakBlock() {
    weapons.swingHand();
    if (!target) return;
    if (target.kind === 'mob') {
      if (target.t <= REACH) {
        const res = target.mob.takeDamage(16, player.position, sound);
        if (res.killed) mobs.spawnLootDrop(res.mob);
        weapons.onHit(res);
      }
      return;
    }
    if (target.id === BLOCK.CRATE) {
      openLootCrate(target.x, target.y, target.z);
      return;
    }
    if (target.id === BLOCK.TNT) {
      weapons.igniteTNT(target.x, target.y, target.z, player, 3.0, false);
      hud.toast('🧨 TNT IGNITED! 3-second fuse — stand back!');
      return;
    }
    if (BLOCK_DEFS[target.id].unbreakable) return;
    const rgb = BLOCK_DEFS[target.id].mapColor || [160, 160, 160];
    const col = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
    weapons.spawnDebris(blockCentre(target.x, target.y, target.z), col, 8);
    world.setBlock(target.x, target.y, target.z, BLOCK.AIR);
    sound.playBreak(target.id, blockCentre(target.x, target.y, target.z));
    if (!inventory.isCreative && !inventory.add(target.id)) hud.toast('Hotbar full!');
  }

  function placeBlock() {
    if (vehicles.active) return;
    const rayBlock = world.raycast(camera.position, rayDir, REACH);
    if (!rayBlock) return;
    const id = inventory.selectedBlock;
    if (id === null) {
      hud.toast('Empty slot – break blocks to collect them');
      return;
    }
    const x = rayBlock.x + rayBlock.normal[0];
    const y = rayBlock.y + rayBlock.normal[1];
    const z = rayBlock.z + rayBlock.normal[2];
    const existing = world.getBlock(x, y, z);
    if (!world.inBounds(x, y, z) || (existing !== BLOCK.AIR && existing !== BLOCK.WATER)) return;
    if (BLOCK_PROPS.solid[id] && (player.intersectsBlock(x, y, z) || mobs.anyIntersects(x, y, z))) return;

    if (world.setBlock(x, y, z, id)) {
      weapons.swingHand();
      inventory.consumeSelected();
      sound.playPlace(id, blockCentre(x, y, z));
    }
  }

  function pickBlock() {
    const rayBlock = world.raycast(camera.position, rayDir, REACH);
    if (!rayBlock || BLOCK_DEFS[rayBlock.id].unbreakable) return;
    if (inventory.pick(rayBlock.id)) {
      setBuildMode(true, false);
      hud.flashName(`🧱 Picked: ${BLOCK_DEFS[rayBlock.id].name}`);
    }
  }

  function cycleWeaponsAndBlocks(delta) {
    if (hud.buildMode) {
      inventory.cycle(delta);
      weapons.equip(null);
      const id = inventory.selectedBlock;
      hud.flashName(id !== null && BLOCK_DEFS[id] ? BLOCK_DEFS[id].name : 'Empty');
      return;
    }
    const total = WEAPON_ORDER.length + 1;
    const current = weapons.activeWeapon
      ? Math.max(0, WEAPON_ORDER.indexOf(weapons.activeWeapon))
      : WEAPON_ORDER.length;
    const next = ((current + delta) % total + total) % total;
    if (next < WEAPON_ORDER.length) {
      const wid = WEAPON_ORDER[next];
      lastCombatWeapon = wid;
      weapons.equip(wid);
      hud.flashName(weapons.currentDef.name);
    } else {
      setBuildMode(true, false);
      const id = inventory.selectedBlock;
      hud.flashName(id !== null && BLOCK_DEFS[id] ? BLOCK_DEFS[id].name : 'Empty');
    }
  }

  /* --------------------------------------------------- full-screen GPS map */
  function toggleFullMap(force) {
    minimap.fullMapOpen = typeof force === 'boolean' ? force : !minimap.fullMapOpen;
    if (minimap.fullMapOpen && document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
    const p = player.position;
    const biome = world.getBiomeName(p.x, p.z);
    hud.setFullMapVisible(
      minimap.fullMapOpen,
      `GPS: X ${p.x.toFixed(0)}, Y ${p.y.toFixed(0)}, Z ${p.z.toFixed(0)}  |  Biome: ${biome}  |  Click any landmark to set 3D Sky Waypoint`
    );
    if (minimap.fullMapOpen) {
      minimap.drawFullMap(player, mobs.mobs, vehicles.vehicles, vehicles.waypoint, multiplayer.remotePlayers);
    }
  }

  /* ------------------------------------- IndexedDB Delta World Save / Load */
  function buildWorldSavePayload(customId = null, customName = null) {
    const edits = world.serializeEdits();
    const id = customId || activeWorldId || 'world_nilukshan_main';
    const name = (customName || (hud.worldNameInput && hud.worldNameInput.value.trim()) || activeWorldName || 'Nilukshan World').slice(0, 32);
    const now = Date.now();
    return {
      version: 6,
      id,
      name,
      updatedAt: now,
      savedAt: now,
      blockCount: edits.length,
      worldSeed: world.seed,
      seed: world.seed,
      blockEdits: edits,
      edits,
      playerState: {
        ...player.serialize(),
        hotbar: inventory.creative.map((s) => s.id),
        selectedSlot: inventory.selected,
        buildMode: !!hud.buildMode,
        inventory: inventory.serialize(),
        activeWeapon: weapons.activeWeapon,
        grenades: weapons.grenades,
      },
      player: player.serialize(),
      environment: {
        timeOfDay: sky.time,
        weather: sky.weather,
      },
      time: sky.time,
      weather: sky.weather,
      inventory: inventory.serialize(),
      activeWeapon: weapons.activeWeapon,
      grenades: weapons.grenades,
      waypoint: vehicles.waypoint,
      mobs: mobs.serialize(),
    };
  }

  async function saveGame(silent = false, customId = null, customName = null) {
    const payload = buildWorldSavePayload(customId, customName);
    activeWorldId = payload.id;
    activeWorldName = payload.name;
    if (hud.worldNameInput) hud.worldNameInput.value = activeWorldName;

    const result = SaveSystem.save(payload);
    await SaveSystem.saveWorldSlot(payload);
    dirtySinceLastSave = false;

    hud.setSaveInfo(payload.updatedAt, payload);
    if (hud.worldsModalOpen) {
      hud.refreshWorldsList(activeWorldId);
    }
    if (!silent) {
      hud.toast(
        result.ok
          ? `💾 World Saved: "${payload.name}" (${payload.blockCount.toLocaleString()} custom blocks)`
          : `Save failed: ${result.error}`
      );
    }
    return payload;
  }

  async function applyLoadedWorldRecord(state) {
    if (!state) {
      hud.toast('No saved world found');
      return false;
    }
    try {
      activeWorldId = state.id || activeWorldId;
      activeWorldName = state.name || activeWorldName;
      if (hud.worldNameInput) hud.worldNameInput.value = activeWorldName;

      const targetSeed = typeof state.worldSeed === 'number'
        ? state.worldSeed
        : typeof state.seed === 'number'
          ? state.seed
          : randomSeed();
      const edits = Array.isArray(state.blockEdits)
        ? state.blockEdits
        : Array.isArray(state.edits)
          ? state.edits
          : [];

      world.generate(targetSeed);
      if (edits.length > 0) {
        world.applySerializedEdits(edits, false);
      }

      const invData = state.inventory || (state.playerState && state.playerState.inventory);
      if (invData) {
        inventory.deserialize(invData);
      }
      if (state.playerState && Array.isArray(state.playerState.hotbar)) {
        state.playerState.hotbar.forEach((bid, idx) => {
          if (idx < HOTBAR_SIZE && BLOCK_DEFS[bid]) {
            inventory.creative[idx] = { id: bid, count: Infinity };
          }
        });
      }
      if (state.playerState && Number.isInteger(state.playerState.selectedSlot)) {
        inventory.select(state.playerState.selectedSlot);
      }
      setMode(inventory.mode);

      const pState = state.playerState || state.player;
      if (pState) {
        player.deserialize(pState);
      } else {
        player.spawn();
      }

      world.buildAllChunks(player.position.x, player.position.z);

      // Ensure player stands safely on or above solid ground without falling through the map
      const bx = Math.floor(player.position.x);
      const bz = Math.floor(player.position.z);
      const surfaceY = world.getSurfaceHeight(bx, bz);
      if (player.position.y < 2 || world.isSolid(bx, Math.floor(player.position.y), bz)) {
        player.position.y = Math.max(player.position.y, surfaceY + 1.05);
      }
      player.velocity.set(0, 0, 0);
      player.updateCamera();

      hud.renderHealth(player.health, player.maxHealth);
      hud.renderHunger(player.hunger, player.maxHunger);

      const env = state.environment || {};
      const timeVal = typeof env.timeOfDay === 'number' ? env.timeOfDay : state.time;
      if (typeof timeVal === 'number') sky.time = timeVal;
      const weatherVal = env.weather || state.weather;
      if (weatherVal) {
        sky.setWeather(weatherVal);
        hud.setWeatherLabel(sky.weather);
      }

      const grenVal = state.playerState && typeof state.playerState.grenades === 'number'
        ? state.playerState.grenades
        : state.grenades;
      if (typeof grenVal === 'number') weapons.grenades = grenVal;

      const wantBuildMode = !!(state.playerState && state.playerState.buildMode);
      const savedWep = state.playerState && state.playerState.activeWeapon !== undefined
        ? state.playerState.activeWeapon
        : state.activeWeapon;
      if (savedWep) lastCombatWeapon = savedWep;
      setBuildMode(wantBuildMode, false);
      if (!wantBuildMode) {
        weapons.equip(savedWep !== undefined ? savedWep : 'rifle');
      }

      vehicles.spawnVehicles();
      vehicles.setWaypoint(state.waypoint || null);
      gameModes.spawnMainWorldRiftPortal();
      if (Array.isArray(state.mobs)) mobs.deserialize(state.mobs, targetSeed);
      else mobs.spawn(targetSeed + 1, MOB_COUNT, player.position);

      minimap.rebuild();
      refreshHUD();
      dirtySinceLastSave = false;
      hud.setSaveInfo(state.updatedAt || state.savedAt || Date.now(), state);

      // If hosting a PeerJS Multiplayer Room, stream the loaded world seed & 500-block batches to all friends!
      if (multiplayer.connected && multiplayer.isHost) {
        multiplayer.streamWorldEditsToPeers(world.seed, edits);
      }

      hud.toast(`📂 Loaded World "${activeWorldName}" (${edits.length.toLocaleString()} custom blocks restored)!`);
      return true;
    } catch (e) {
      hud.toast(`Could not load save: ${e.message}`);
      return false;
    }
  }

  async function loadGame(slotId = null) {
    const state = slotId
      ? await SaveSystem.loadWorldSlot(slotId)
      : (await SaveSystem.getLastWorld()) || SaveSystem.load();
    return applyLoadedWorldRecord(state);
  }

  window.__voxelcraft.saveGame = saveGame;
  window.__voxelcraft.loadGame = loadGame;
  window.__voxelcraft.setBuildMode = setBuildMode;
  window.__voxelcraft.toggleBuildMode = toggleBuildMode;
  window.__voxelcraft.SaveSystem = SaveSystem;

  /* --------------------------------------------------- pointer lock & menu */
  let hasStarted = false;
  const isLocked = () => document.pointerLockElement === canvas;

  function requestLock() {
    sound.init();
    toggleFullMap(false);
    hud.setCreditsVisible(false);
    hud.setBlockInventoryVisible(false, false);
    hud.setWorldsModalVisible(false);
    hud.setControlsModalVisible(false, false);
    try {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => { });
    } catch (_) { /* ignore */ }
  }

  const overlay = document.getElementById('overlay');
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.id === 'play-btn') requestLock();
  });
  document.getElementById('close-map-btn').addEventListener('click', () => {
    toggleFullMap(false);
    requestLock();
  });
  const clearWpBtn = document.getElementById('clear-waypoint-btn');
  if (clearWpBtn) {
    clearWpBtn.addEventListener('click', () => {
      vehicles.setWaypoint(null);
      minimap.drawFullMap(player, mobs.mobs, vehicles.vehicles, null);
      hud.toast('Cleared Sky Waypoint');
    });
  }
  const creditsBtn = document.getElementById('credits-btn');
  if (creditsBtn) {
    creditsBtn.addEventListener('click', () => hud.setCreditsVisible(true));
  }
  const closeCreditsBtn = document.getElementById('close-credits-btn');
  if (closeCreditsBtn) {
    closeCreditsBtn.addEventListener('click', () => hud.setCreditsVisible(false));
  }
  document.getElementById('mode-btn').addEventListener('click', () => {
    setMode(inventory.isCreative ? 'survival' : 'creative');
    hud.toast(inventory.isCreative
      ? 'Creative: unlimited blocks, double-tap Space to fly'
      : 'Survival: hunt wildlife, cook meat & loot crates');
  });
  document.getElementById('quality-btn').addEventListener('click', () => {
    const q = sky.cycleQuality(renderer, materials, world, player);
    gfxPrefs.quality = sky.quality;
    gfxPrefs.renderDist = Math.max(3, Math.min(8, q.defaultChunks || 4));
    world.renderDistance = gfxPrefs.renderDist;
    saveGfxPrefs();
    hud.setQualityLabel(q.label);
    hud.setRenderDistance(world.renderDistance);
    const shNote = q.shadows ? `${q.shadowMapSize}px Shadows` : 'Zero-Lag 360° Lighting';
    hud.toast(`✨ Graphics: ${q.label} (Render: ${world.renderDistance} chunks, ${shNote})`);
  });
  const resScaleBtn = document.getElementById('res-scale-btn');
  if (resScaleBtn) {
    resScaleBtn.addEventListener('click', () => {
      const idx = (RES_SCALES.indexOf(gfxPrefs.resScale) + 1) % RES_SCALES.length;
      gfxPrefs.resScale = RES_SCALES[idx];
      sky.applyResolutionScale(gfxPrefs.resScale, renderer);
      hud.setResolutionScaleLabel(gfxPrefs.resScale);
      hud.setFpsBadge(fps, sky.quality, gfxPrefs.resScale);
      saveGfxPrefs();
      hud.toast(`🖥️ Resolution Scale: ${Math.round(gfxPrefs.resScale * 100)}%`);
    });
  }
  const fpsToggleBtn = document.getElementById('fps-toggle-btn');
  if (fpsToggleBtn) {
    fpsToggleBtn.addEventListener('click', () => {
      gfxPrefs.showFps = !gfxPrefs.showFps;
      hud.setFpsVisible(gfxPrefs.showFps);
      saveGfxPrefs();
      hud.toast(`📊 Live FPS Counter: ${gfxPrefs.showFps ? 'ON' : 'OFF'}`);
    });
  }
  document.getElementById('weather-btn').addEventListener('click', () => {
    const w = sky.cycleWeather();
    hud.setWeatherLabel(w);
    if (w === 'storm') sky.triggerLightning();
    hud.toast(`🌦️ Weather set to ${w.toUpperCase()}`);
  });
  const distSlider = document.getElementById('render-dist-slider');
  if (distSlider) {
    distSlider.addEventListener('input', (e) => {
      const val = Math.max(3, Math.min(8, Number(e.target.value) || 4));
      world.renderDistance = val;
      gfxPrefs.renderDist = val;
      hud.setRenderDistance(val);
      saveGfxPrefs();
    });
  }
  document.getElementById('save-btn').addEventListener('click', () => saveGame(false));
  document.getElementById('load-btn').addEventListener('click', () => {
    hud.setWorldsModalVisible(true);
  });
  const openWorldsBtn = document.getElementById('open-worlds-btn');
  if (openWorldsBtn) {
    openWorldsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hud.setWorldsModalVisible(true);
    });
  }
  const closeWorldsBtn = document.getElementById('close-worlds-btn');
  if (closeWorldsBtn) {
    closeWorldsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hud.setWorldsModalVisible(false);
    });
  }
  const quickSaveModalBtn = document.getElementById('quick-save-modal-btn');
  if (quickSaveModalBtn) {
    quickSaveModalBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      saveGame(false);
    });
  }
  const createWorldSaveBtn = document.getElementById('create-world-save-btn');
  if (createWorldSaveBtn) {
    createWorldSaveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const newName = (hud.worldNameInput && hud.worldNameInput.value.trim()) || `World ${new Date().toLocaleTimeString()}`;
      const newId = `world_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      saveGame(false, newId, newName);
    });
  }
  const exportWorldBtn = document.getElementById('export-world-btn');
  if (exportWorldBtn) {
    exportWorldBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const rec = SaveSystem.exportWorldFile(buildWorldSavePayload());
      hud.toast(`⬇️ Exported "${rec.name}.voxelworld.json" (${rec.blockCount.toLocaleString()} blocks)`);
    });
  }
  const importWorldBtn = document.getElementById('import-world-btn');
  const importWorldFile = document.getElementById('import-world-file');
  if (importWorldBtn && importWorldFile) {
    importWorldBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      importWorldFile.click();
    });
    importWorldFile.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const rec = await SaveSystem.importWorldJson(text);
        await applyLoadedWorldRecord(rec);
        hud.refreshWorldsList(activeWorldId);
        hud.setWorldsModalVisible(false);
      } catch (err) {
        hud.toast(`Import failed: ${err.message}`);
      }
      importWorldFile.value = '';
    });
  }
  const continueWorldBtn = document.getElementById('continue-world-btn');
  if (continueWorldBtn) {
    continueWorldBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const ok = await loadGame();
      if (ok) requestLock();
    });
  }
  const openBlocksMenuBtn = document.getElementById('open-blocks-btn');
  if (openBlocksMenuBtn) {
    openBlocksMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hud.setBlockInventoryVisible(true, false);
    });
  }
  const closeBlocksMenuBtn = document.getElementById('close-blocks-btn');
  if (closeBlocksMenuBtn) {
    closeBlocksMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hud.setBlockInventoryVisible(false, true);
    });
  }
  const openControlsBtn = document.getElementById('open-controls-btn');
  if (openControlsBtn) {
    openControlsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hud.setControlsModalVisible(true, false);
    });
  }
  const closeControlsBtn = document.getElementById('close-controls-btn');
  if (closeControlsBtn) {
    closeControlsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hud.setControlsModalVisible(false, true);
    });
  }

  hud.onWorldSlotAction = async (action, id) => {
    if (action === 'load') {
      const ok = await loadGame(id);
      if (ok) hud.setWorldsModalVisible(false);
    } else if (action === 'overwrite') {
      const existing = await SaveSystem.loadWorldSlot(id);
      const name = existing ? existing.name : activeWorldName;
      await saveGame(false, id, name);
    } else if (action === 'export') {
      const rec = await SaveSystem.loadWorldSlot(id);
      if (rec) {
        SaveSystem.exportWorldFile(rec);
        hud.toast(`⬇️ Exported "${rec.name}.voxelworld.json"`);
      }
    } else if (action === 'delete') {
      await SaveSystem.deleteWorldSlot(id);
      hud.refreshWorldsList(activeWorldId);
      hud.setSaveInfo(SaveSystem.lastSavedAt());
      hud.toast('🗑️ Deleted saved world slot');
    }
  };

  window.addEventListener('beforeunload', () => {
    if (dirtySinceLastSave || world.edits.size > 0) {
      SaveSystem.save(buildWorldSavePayload());
    }
  });
  document.getElementById('new-btn').addEventListener('click', () => {
    if (!confirm('Generate a brand new Infinite World? Unsaved changes will be lost.')) return;
    newWorld(randomSeed());
    hud.toast('🌍 New Infinite Open World generated');
  });
  document.getElementById('respawn-btn').addEventListener('click', () => {
    vehicles.active = null;
    weapons.root.visible = true;
    player.health = player.maxHealth;
    player.hunger = player.maxHunger;
    player.spawn();
    world.updateStreaming(player.position.x, player.position.z, true);
    hud.renderHealth(player.health, player.maxHealth);
    hud.renderHunger(player.hunger, player.maxHunger);
    hud.toast('🔄 Respawned at Player Home (0, 0)');
  });

  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) {
      hasStarted = true;
      hud.hideOverlay();
      if (multiplayer.chatOpen) multiplayer.closeChat(false);
      if (multiplayer.emoteWheelOpen) multiplayer.toggleEmoteWheel(false, false);
    } else {
      player.releaseAllKeys();
      weapons.setTrigger(false);
      weapons.setAdsHeld(false);
      if (!minimap.fullMapOpen && !multiplayer.chatOpen && !multiplayer.emoteWheelOpen && !hud.blockModalOpen && !hud.worldsModalOpen && !hud.controlsModalOpen) {
        hud.showOverlay(hasStarted);
      }
    }
  });

  /* ---------------------------------------------------------------- input */
  document.addEventListener('keydown', (e) => {
    // Quick Save Shortcut: Ctrl + S (works anytime!)
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
      e.preventDefault();
      saveGame(false);
      return;
    }

    // Complete Controls & Keybindings Guide Modal (`F1` key)
    if (e.code === 'F1') {
      e.preventDefault();
      const willOpen = !hud.controlsModalOpen;
      if (willOpen && isLocked()) {
        try { document.exitPointerLock(); } catch (_) { }
      }
      hud.setControlsModalVisible(willOpen, !willOpen);
      return;
    }

    if (hud.controlsModalOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        hud.setControlsModalVisible(false, true);
      }
      return;
    }

    if (multiplayer.chatOpen) return;
    if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
      if (e.code === 'Escape' && hud.blockModalOpen) {
        hud.setBlockInventoryVisible(false, true);
      }
      return;
    }

    // Toggle Minecraft-Style 90+ Block Inventory & Selector Menu (`I` key)
    if (e.code === 'KeyI' && !e.repeat) {
      e.preventDefault();
      const willOpen = !hud.blockModalOpen;
      if (willOpen && isLocked()) {
        try { document.exitPointerLock(); } catch (_) { }
      }
      hud.setBlockInventoryVisible(willOpen, !willOpen);
      return;
    }

    if (hud.blockModalOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        hud.setBlockInventoryVisible(false, true);
      } else if (e.code.startsWith('Digit')) {
        const slotIdx = Number(e.code.slice(5)) - 1;
        if (slotIdx >= 0 && slotIdx < HOTBAR_SIZE && hud.pickedCatalogBlockId) {
          hud.onEquipCatalogBlock(hud.pickedCatalogBlockId, slotIdx, false);
          hud.renderBlockModalHotbar(inventory);
        }
      }
      return;
    }

    if (hud.worldsModalOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        hud.setWorldsModalVisible(false);
      }
      return;
    }

    if (e.code === 'Tab') {
      e.preventDefault();
      multiplayer.setScoreboardVisible(true);
      return;
    }

    // Emote Wheel (B key) quick number selection (1-5) or Escape/B to close
    if (multiplayer.emoteWheelOpen) {
      if (e.code === 'KeyB' || e.code === 'Escape') {
        e.preventDefault();
        multiplayer.toggleEmoteWheel(false, true);
      } else if (e.code.startsWith('Digit')) {
        const idx = Number(e.code.slice(5)) - 1;
        if (idx >= 0 && idx < EMOTE_ORDER.length) {
          multiplayer.performEmote(EMOTE_ORDER[idx]);
          multiplayer.toggleEmoteWheel(false, true);
        }
      }
      return;
    }

    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault();
      voice.setPttHeld(true);
    }

    if (e.code === 'KeyO' && !e.repeat) {
      const open = gameModes.modesModalEl && gameModes.modesModalEl.classList.contains('hidden');
      if (open && isLocked()) {
        try { document.exitPointerLock(); } catch (_) { }
      }
      gameModes.setModesModalVisible(open);
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      if (isLocked() || minimap.fullMapOpen) {
        toggleFullMap();
        return;
      }
    }
    if (e.code === 'KeyT' && !e.repeat && isLocked()) {
      e.preventDefault();
      multiplayer.openChat();
      return;
    }
    if (e.code === 'KeyB' && !e.repeat && isLocked()) {
      e.preventDefault();
      multiplayer.toggleEmoteWheel(true, false);
      return;
    }
    if (!isLocked()) return;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();

    if (e.code === 'Space' && !e.repeat && player.grapplePoint) {
      player.stopGrapple(true);
      hud.toast('🪝 Released Grappling Hook with momentum boost!');
      return;
    }

    if (e.code === 'Space' && !e.repeat && !vehicles.active && !vehicles.passengerOf && !gameModes.pilotingMech && !player.hasJetpack && vehicles.isAirborneHigh()) {
      if (vehicles.tryDeployParachute()) {
        hud.toast('🪂 Parachute deployed!');
      }
    }

    player.onKeyDown(e.code);
    if (e.repeat) return;

    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (hud.buildMode) {
        if (n >= 1 && n <= HOTBAR_SIZE) {
          inventory.select(n - 1);
          weapons.equip(null);
          const id = inventory.selectedBlock;
          hud.flashName(`🧱 Slot ${n}: ${id !== null && BLOCK_DEFS[id] ? BLOCK_DEFS[id].name : 'Empty'}`);
        }
        return;
      }
      if (n >= 1 && n <= WEAPON_ORDER.length) {
        let wid = WEAPON_ORDER[n - 1];
        if (n === 5) {
          if (weapons.activeWeapon === 'sniper' && weapons.unlockedGoldenSniper) wid = 'goldsniper';
          else if ((weapons.activeWeapon === 'sniper' || weapons.activeWeapon === 'goldsniper') && weapons.unlockedRailgun) wid = 'railgun';
          else if (weapons.activeWeapon === 'railgun') wid = 'sniper';
          else if (weapons.unlockedRailgun) wid = 'railgun';
          else if (weapons.unlockedGoldenSniper) wid = 'goldsniper';
        } else if (n === 6) {
          if (weapons.activeWeapon === 'rpg' && weapons.unlockedMinigun) wid = 'minigun';
          else if ((weapons.activeWeapon === 'rpg' || weapons.activeWeapon === 'minigun') && weapons.unlockedKatana) wid = 'katana';
          else if (weapons.activeWeapon === 'katana') wid = 'rpg';
          else if (weapons.unlockedKatana) wid = 'katana';
          else if (weapons.unlockedMinigun) wid = 'minigun';
        }
        lastCombatWeapon = wid;
        weapons.equip(wid);
        hud.flashName(weapons.currentDef.name);
      } else if (n === 7) {
        setBuildMode(true, true);
      } else if (n === 8) {
        const nextG = weapons.activeWeapon === 'c4' ? 'portalgun' : 'c4';
        lastCombatWeapon = nextG;
        weapons.equip(nextG);
        hud.flashName(nextG === 'portalgun'
          ? '🌀 Portal Gun ([L-Click] Blue Portal • [R-Click] Orange Portal)'
          : '🧨 Remote Sticky C4 ([L-Click] Throw • [R-Click] Detonate)');
      } else if (n === 9) {
        lastCombatWeapon = 'grapple';
        weapons.equip('grapple');
        hud.flashName('🪝 Grappling Hook (L-Click Grapple & Zip)');
      }
    } else if (e.code === 'KeyK') {
      if (e.shiftKey) {
        const w = sky.cycleWeather();
        hud.setWeatherLabel(w);
        if (w === 'storm') sky.triggerLightning();
        hud.toast(`🌦️ Weather: ${w.toUpperCase()}`);
      } else {
        toggleBuildMode();
      }
    } else if (e.code === 'KeyE') {
      if (!gameModes.handleKeyE()) handleInteractKey();
    } else if (e.code === 'KeyX') {
      gameModes.triggerTimeRewind();
    } else if (e.code === 'KeyG') {
      if (gameModes.activeMode === 'mech' || !gameModes.titanMech) {
        if (gameModes.activeMode === 'mech') {
          gameModes.callTitanMechDrop();
          return;
        }
      }
      const def = weapons.cycleGun();
      hud.flashName(def.name);
    } else if (e.code === 'KeyZ') {
      multiplayer.sendTacticalPing();
    } else if (e.code === 'KeyV') {
      if (weapons.activeWeapon) {
        weapons.toggleAds();
      }
    } else if (e.code === 'KeyQ') {
      if (gameModes.activeMode === 'prophunt') {
        gameModes.togglePropRotationLock();
      } else if (!vehicles.active && !gameModes.pilotingMech) {
        if (weapons.throwGrenade(player)) {
          hud.toast(`💣 Frag Grenade Out! (${weapons.grenades} left)`);
        } else {
          hud.toast('No Frag Grenades left! Refill at Home Weapon Rack or Loot Crates.');
        }
      }
    } else if (e.code === 'KeyH') {
      const res = player.eatMeat();
      if (res.ok) sound.playLootCrate();
      refreshHUD();
      hud.toast(res.msg);
    } else if (e.code === 'KeyL') {
      const on = player.toggleFlashlight();
      sound.playDryFire();
      refreshHUD();
      hud.toast(on ? '🔦 Tactical Flashlight ON' : '🔦 Tactical Flashlight OFF');
    } else if (e.code === 'KeyF') {
      handleInteractKey();
    } else if (e.code === 'KeyC') {
      if (vehicles.active) {
        const third = vehicles.toggleCameraView();
        hud.toast(third ? '🎥 Third-Person Chase Camera' : '🎥 First-Person Cockpit Camera');
      } else {
        player.crouchToggled = !player.crouchToggled;
        hud.toast(player.crouchToggled
          ? '🕵️ Stealth Crouch ON — Slip into 1-block secret vents, under stairs & hollow bushes!'
          : '🏃 Standing Up');
      }
    } else if (e.code === 'KeyR') {
      if (weapons.activeWeapon) {
        if (weapons.reload()) hud.toast(`🔄 Reloading ${weapons.currentDef.name}...`);
      } else {
        player.spawn();
        world.updateStreaming(player.position.x, player.position.z, true);
        hud.toast('🔄 Respawned at Player Home (0, 0)');
      }
    } else if (e.code === 'KeyN') {
      voice.toggleMicMute();
    } else if (e.code === 'KeyP') {
      voice.toggleRadioMode();
    } else if (e.code === 'KeyY') {
      sky.skipHours(1);
      hud.toast(`⏩ Time: ${sky.timeString}`);
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code === 'Tab') {
      e.preventDefault();
      multiplayer.setScoreboardVisible(false);
    }
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      voice.setPttHeld(false);
    }
    player.onKeyUp(e.code);
  });
  window.addEventListener('blur', () => {
    player.releaseAllKeys();
    weapons.setTrigger(false);
    weapons.setAdsHeld(false);
    voice.setPttHeld(false);
  });

  document.addEventListener('mousemove', (e) => {
    if (!isLocked()) return;
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
    const sensScale = weapons.isSniperScoped ? 0.28 : weapons.isAiming ? 0.62 : 1.0;
    player.onMouseMove(e.movementX, e.movementY, sensScale);
    weapons.onMouseMove(e.movementX, e.movementY);
  });

  document.addEventListener('mousedown', (e) => {
    if (!isLocked()) return;
    if (vehicles.active) return;
    if (gameModes.pilotingMech) {
      if (e.button === 0) {
        gameModes.fireMechGatling();
        weapons.triggerHeld = true;
      } else if (e.button === 2) {
        gameModes.fireMechRocketSalvo();
      }
      return;
    }
    if (e.button === 0) {
      if (target && target.kind === 'block' && target.id === BLOCK.CRATE && target.t <= REACH) {
        openLootCrate(target.x, target.y, target.z);
      } else if (weapons.activeWeapon || player.isMutant) {
        weapons.tryFire(player);
        weapons.triggerHeld = true;
      } else {
        breakBlock();
      }
    } else if (e.button === 2) {
      if (weapons.activeWeapon === 'c4') {
        const count = weapons.detonateAllC4(player);
        if (count > 0) hud.toast(`💥 BOOM! Detonated ${count} Sticky C4 charge${count > 1 ? 's' : ''}!`);
        else hud.toast('Left-Click first to throw Sticky C4, then Right-Click to detonate!');
      } else if (weapons.activeWeapon === 'portalgun' || weapons.activeWeapon === 'katana') {
        weapons.tryAltFire(player);
      } else if (weapons.activeWeapon) {
        weapons.setAdsHeld(true);
      } else {
        placeBlock();
      }
    } else if (e.button === 1) {
      e.preventDefault();
      pickBlock();
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) weapons.setTrigger(false);
    else if (e.button === 2) weapons.setAdsHeld(false);
  });

  document.addEventListener('wheel', (e) => {
    if (!isLocked()) return;
    cycleWeaponsAndBlocks(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    sky.applyResolutionScale(gfxPrefs.resScale, renderer);
  });

  /* ------------------------------------------------------------ game loop */
  let lastTime = performance.now();
  let fpsFrames = 0, fpsTimer = 0, fps = 0;

  function applyUnderwater() {
    const under = !vehicles.active && player.headInWater;
    hud.setUnderwater(under);
    if (under) {
      scene.fog.color.setRGB(0.08, 0.22, 0.45).multiplyScalar(0.4 + 0.6 * sky.daylight);
      scene.fog.near = 0.5;
      scene.fog.far = 18;
    } else {
      scene.fog.near = sky.fogNear;
      scene.fog.far = sky.fogFar;
    }
  }

  function updateDebug() {
    const p = player.position;
    const biome = world.getBiomeName(p.x, p.z);
    let looking = '—';
    if (vehicles.active) {
      looking = `Piloting ${vehicles.active.name}`;
    } else if (target) {
      looking = target.kind === 'mob'
        ? `${target.mob.def.name} (${target.mob.health}/${target.mob.maxHealth} HP)`
        : BLOCK_DEFS[target.id].name;
    }
    hud.setFpsBadge(fps, sky.quality, gfxPrefs.resScale);
    hud.setDebug(
      `FPS: ${fps}   Time: ${sky.timeString}   [${sky.quality.toUpperCase()} • ${sky.weather.toUpperCase()}]\n` +
      `XYZ: ${p.x.toFixed(1)} / ${p.y.toFixed(1)} / ${p.z.toFixed(1)}  (${biome})\n` +
      `Chunks: ${world.chunkMeshes.size} streamed (R=${world.renderDistance} • Infinite)\n` +
      `Target: ${looking}`
    );
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    const running = isLocked();

    if (running) {
      if (!vehicles.active && !vehicles.passengerOf && !gameModes.pilotingMech && !gameModes.rewinding) {
        player.update(dt, weapons.targetFov, vehicles.parachuteOpen);
      }
      vehicles.update(dt);
      mobs.update(dt, player, camera);
      weapons.update(dt, player);
      gameModes.update(dt);
      checkDiscoveries();
    } else {
      vehicles.update(0);
      weapons.update(0, player);
      gameModes.update(0);
    }

    sky.update(running ? dt : 0, camera, world);
    if (gameModes.inShadowDimension) {
      scene.fog.color.setHex(0x1b0730);
    }
    applyUnderwater();
    hud.renderOxygen(player.oxygen, player.maxOxygen, player.headInWater);
    world.update(player.position.x, player.position.z, dt, player.position.y);
    multiplayer.update(dt);
    voice.update(player, camera, multiplayer.remotePlayers);
    updateTarget();
    updatePrompt();
    hud.updateCrosshair(player, weapons);
    hud.drawCompass(player, world.landmarks, vehicles.waypoint, multiplayer.remotePlayers, vehicles.airDrops, multiplayer.pings);
    sound.setListener(player.position, player.yaw);
    minimap.draw(player, mobs.mobs, sky.daylight, vehicles.vehicles, vehicles.waypoint, multiplayer.remotePlayers, vehicles.airDrops, multiplayer.pings);

    // Silent 60-second automatic world delta save whenever new block edits exist
    autoSaveTimer += rawDt;
    if (autoSaveTimer >= 60) {
      autoSaveTimer = 0;
      if (dirtySinceLastSave) {
        saveGame(true);
      }
    }

    fpsFrames++;
    fpsTimer += rawDt;
    if (fpsTimer >= 0.5) {
      fps = Math.round(fpsFrames / fpsTimer);
      fpsFrames = 0;
      fpsTimer = 0;
      updateDebug();
    }

    renderer.render(scene, camera);
  }

  updateDebug();
  requestAnimationFrame(animate);
})();
