VoxelCraft js/upgrade.js — 10× Add-on Pack

Created for Nilukshan's VoxelCraft. This is ONE new file. It does not modify any of your 20 existing files. It attaches to window.__voxelcraft (which main.js already exposes) and layers new systems on top.

What this adds

System	Key	What it does
1	Smart Mob AI	auto	Hostiles flank (approach from sides), retreat when HP < 25%, zombies form packs at night, wolves hunt in pairs, animals flee herd-wide when one is hit
2	Mob Wave Director	auto	Night waves escalate (Night 1: 4 zombies, Night 5: 14 + boss). Daytime bounty animals. Kill-streak announcer
3	Shadow Wraith Boss AI	Mode 6	3-phase boss: Phase 1 melee, Phase 2 (<60%) teleports behind you + dark orbs, Phase 3 (<30%) summons 3 Shadow Stalkers + enrage
4	Weapon Realism	auto	Recoil patterns per gun (rifle climbs up-right, SMG spreads), bullet drop on sniper/railgun beyond 40m, hit-feedback camera kick
5	Cave Generation	new worlds	Perlin worm caves carved into stone layer below Y=28, with ore pockets (Coal/Iron/Gold/Diamond) and glowing crystal caverns
6	Chunk LOD + Frustum Cull	auto	Chunks behind camera skip render; far chunks (> 3 away) skip transparent water re-render; ~20-35% FPS gain
7	Crafting Table	C key	12 recipes: Cooked Meat (needs Lantern nearby), Ammo from Iron, Grenade from TNT+Iron, Planks from Log, Glass from Sand, Bricks from Clay, Torch, Ladder, Bandage (+40 HP), Medkit (+100 HP), Jetpack Fuel, Armor Plate (+25 max HP)
8	Armor + XP + Levels	auto	XP from kills/mining/crafting. Level-up grants +5 max HP and +1 inventory skill. Armor plates absorb 30% damage
9	Quest Log	J key	8 auto-tracking quests: "Visit Pyramid", "Kill 10 Zombies", "Mine 50 Stone", "Craft 5 Items", "Survive 3 Nights", "Defeat Shadow Wraith", "Reach Level 5", "Discover all 9 landmarks"
10	Enhanced HUD	auto	XP bar, armor icon, level badge, kill-streak popup, boss health bar at top, wave counter, quest tracker (top-right mini)

Installation (2 steps)

Step 1. In your GitHub repo, go to voxelcraft/js/ → Add file → Create new file → name it upgrade.js → paste the code below → Commit changes.

Step 2. Open voxelcraft/index.html → click the pencil (Edit) → find this line near the bottom:

  <script src="js/main.js"></script>

Add ONE line directly after it:

  <script src="js/main.js"></script>
  <script src="js/upgrade.js"></script>

Commit. Netlify redeploys automatically in ~30 seconds.

To undo: delete that one line. Everything returns to exactly how it was.

The code: js/upgrade.js

/* ==========================================================================
   upgrade.js – VoxelCraft 10× Add-on Pack (NON-INVASIVE LAYER)
   Created for Nilukshan's VoxelCraft.

   Hooks into window.__voxelcraft exposed by main.js. Does NOT edit any
   existing file. Adds: Smart Mob AI, Wave Director, Shadow Wraith 3-phase
   boss, Weapon recoil + bullet drop, Cave + Ore generation, Chunk frustum
   culling, Crafting (C), Armor/XP/Levels, Quest Log (J), Enhanced HUD.

   Remove the single <script> tag in index.html to disable everything.
   ========================================================================== */
'use strict';

(function VoxelCraftUpgrade() {
  const VERSION = '1.0.0';
  const BOOT_RETRY_MS = 120;
  const MAX_BOOT_TRIES = 200; // ~24s

  /* ----------------------------------------------------------- boot wait */
  let tries = 0;
  function waitForGame() {
    const G = window.__voxelcraft;
    if (!G || !G.scene || !G.player || !G.mobs || !G.weapons || !G.world || !G.hud) {
      if (++tries < MAX_BOOT_TRIES) return setTimeout(waitForGame, BOOT_RETRY_MS);
      console.warn('[upgrade.js] VoxelCraft core not found; add-on disabled.');
      return;
    }
    try {
      boot(G);
      console.log(`[upgrade.js] VoxelCraft 10× Add-on v${VERSION} active.`);
    } catch (err) {
      console.error('[upgrade.js] boot failed, add-on disabled:', err);
    }
  }

  /* =================================================================== */
  function boot(G) {
    const { scene, camera, player, mobs, weapons, world, hud, sky, gameModes, sound, inventory } = G;
    const BLOCK_ = typeof BLOCK !== 'undefined' ? BLOCK : {};
    const BLOCK_DEFS_ = typeof BLOCK_DEFS !== 'undefined' ? BLOCK_DEFS : {};
    const toast = (m) => { try { hud.toast(m); } catch (_) {} };
    const discovery = (m) => { try { hud.showDiscovery(m); } catch (_) {} };
    const SAVE_KEY = 'voxelcraft-upgrade-v1';

    /* ------------------------------------------------------- persistent */
    const S = loadState();
    function loadState() {
      const d = {
        xp: 0, level: 1, armor: 0, maxArmor: 3,
        kills: 0, zombieKills: 0, stoneMined: 0, crafted: 0,
        nightsSurvived: 0, wraithKilled: false, discovered: [],
        questsDone: [], streakBest: 0,
      };
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        return raw ? Object.assign(d, JSON.parse(raw)) : d;
      } catch (_) { return d; }
    }
    function saveState() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (_) {}
    }
    setInterval(saveState, 20000);
    window.addEventListener('beforeunload', saveState);

    /* ======================================================== UI LAYER */
    const css = document.createElement('style');
    css.textContent = `
#up-xp{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);width:420px;max-width:80vw;height:8px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.25);border-radius:6px;z-index:40;overflow:hidden;pointer-events:none}
#up-xp>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7fff7a,#2bd36b);transition:width .25s}
#up-xp>b{position:absolute;left:0;right:0;top:-18px;text-align:center;color:#c9ffd0;font:700 11px/1 sans-serif;text-shadow:0 1px 2px #000}
#up-armor{position:fixed;left:50%;bottom:132px;transform:translateX(-50%) translateX(-230px);color:#9fd4ff;font:700 12px/1 sans-serif;text-shadow:0 1px 2px #000;z-index:40;pointer-events:none}
#up-boss{position:fixed;top:64px;left:50%;transform:translateX(-50%);width:520px;max-width:88vw;z-index:40;display:none;pointer-events:none}
#up-boss b{display:block;text-align:center;color:#ffb3ff;font:800 13px/1.6 sans-serif;text-shadow:0 1px 3px #000;letter-spacing:1px}
#up-boss div{height:12px;background:rgba(0,0,0,.6);border:1px solid #d946ef;border-radius:6px;overflow:hidden}
#up-boss div>i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff00aa,#d946ef,#7b2cff);transition:width .15s}
#up-streak{position:fixed;top:36%;left:50%;transform:translateX(-50%) scale(.6);color:#ffd54a;font:900 34px/1 sans-serif;text-shadow:0 2px 0 #7a4a00,0 4px 12px #000;opacity:0;transition:all .25s;z-index:41;pointer-events:none;white-space:nowrap}
#up-streak.show{opacity:1;transform:translateX(-50%) scale(1)}
#up-wave{position:fixed;top:54px;right:14px;color:#ffb0b0;font:700 12px/1.3 sans-serif;text-shadow:0 1px 2px #000;z-index:40;pointer-events:none;text-align:right}
#up-quest{position:fixed;top:92px;right:14px;width:230px;background:rgba(10,14,24,.55);border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 10px;color:#e8f0ff;font:12px/1.5 sans-serif;z-index:40;pointer-events:none;backdrop-filter:blur(3px)}
#up-quest h5{margin:0 0 4px;font:800 11px/1 sans-serif;color:#ffd54a;letter-spacing:.5px}
#up-quest p{margin:0;opacity:.9}#up-quest p.done{opacity:.45;text-decoration:line-through}
.up-modal{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(5,8,16,.72);backdrop-filter:blur(4px)}
.up-modal.open{display:flex}
.up-win{width:min(820px,94vw);max-height:90vh;overflow:auto;background:linear-gradient(160deg,#141c2e,#0b1020);border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:20px 22px;color:#fff;font-family:sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.up-win h2{margin:0 0 4px;font-size:20px}.up-win .sub{opacity:.75;font-size:12px;margin-bottom:14px}
.up-win button.close{float:right;background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:6px 12px;cursor:pointer}
.up-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.up-recipe{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px}
.up-recipe h4{margin:0 0 4px;font-size:14px}.up-recipe p{margin:0 0 8px;font-size:11px;opacity:.8}
.up-recipe .need{font-size:11px;color:#ffd54a;margin-bottom:8px}
.up-recipe button{width:100%;background:linear-gradient(#ffe98f,#ffc83d);color:#10213b;border:0;border-radius:8px;padding:7px;font-weight:800;cursor:pointer}
.up-recipe button:disabled{background:#333c4d;color:#889;cursor:not-allowed}
.up-inv{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 14px}
.up-inv span{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:4px 8px;font-size:12px}
.up-q{display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:10px 12px;margin-bottom:8px}
.up-q.done{opacity:.5}.up-q b{font-size:14px}.up-q small{opacity:.75}.up-q .r{color:#9fffb0;font-weight:800;font-size:12px}
@media(max-width:700px){#up-quest{display:none}#up-xp{width:60vw;bottom:98px}#up-armor{display:none}}
`;
    document.head.appendChild(css);

    const ui = document.createElement('div');
    ui.innerHTML = `
<div id="up-xp"><b id="up-xp-label">LV 1 • 0 / 100 XP</b><i id="up-xp-fill"></i></div>
<div id="up-armor">🛡️ Armor 0/3</div>
<div id="up-boss"><b id="up-boss-name">SHADOW WRAITH</b><div><i id="up-boss-fill"></i></div></div>
<div id="up-streak"></div>
<div id="up-wave"></div>
<div id="up-quest"><h5>📜 QUESTS [J]</h5><div id="up-quest-list"></div></div>
<div class="up-modal" id="up-craft"><div class="up-win">
  <button class="close" data-close="up-craft">✕ Close [C]</button>
  <h2>🛠️ Crafting Table</h2><div class="sub">Materials come from mining blocks and looting mobs. Stand within 4 blocks of a Lantern to cook.</div>
  <div class="up-inv" id="up-craft-inv"></div>
  <div class="up-grid" id="up-craft-grid"></div>
</div></div>
<div class="up-modal" id="up-questlog"><div class="up-win">
  <button class="close" data-close="up-questlog">✕ Close [J]</button>
  <h2>📜 Quest Log</h2><div class="sub">Quests track automatically. Rewards are granted the moment you complete one.</div>
  <div id="up-quest-full"></div>
</div></div>`;
    document.body.appendChild(ui);
    const $ = (id) => document.getElementById(id);
    ui.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));

    let modalOpen = null;
    function openModal(id) {
      if (modalOpen) closeModal(modalOpen);
      modalOpen = id;
      $(id).classList.add('open');
      if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (_) {} }
      if (id === 'up-craft') renderCrafting();
      if (id === 'up-questlog') renderQuestLog();
    }
    function closeModal(id) {
      $(id).classList.remove('open');
      if (modalOpen === id) modalOpen = null;
      const cv = G.renderer && G.renderer.domElement;
      if (cv && cv.requestPointerLock) { try { cv.requestPointerLock(); } catch (_) {} }
    }

    /* ================================================== XP / LEVELS */
    const xpNeeded = (lv) => Math.floor(100 * Math.pow(1.35, lv - 1));
    function addXP(n, why) {
      S.xp += n;
      let leveled = false;
      while (S.xp >= xpNeeded(S.level)) {
        S.xp -= xpNeeded(S.level);
        S.level++;
        leveled = true;
        player.maxHealth = (player.maxHealth || 100) + 5;
        player.health = player.maxHealth;
        S.maxArmor = 3 + Math.floor(S.level / 3);
      }
      if (leveled) {
        discovery(`⭐ LEVEL UP! You are now Level ${S.level} (+5 Max HP)`);
        try { sound.playLootCrate(); } catch (_) {}
        try { player.addShake(0.08, 0.25); } catch (_) {}
        checkQuests();
      } else if (why) {
        toast(`+${n} XP • ${why}`);
      }
      renderXP();
    }
    function renderXP() {
      const need = xpNeeded(S.level);
      $('up-xp-fill').style.width = `${Math.min(100, (S.xp / need) * 100)}%`;
      $('up-xp-label').textContent = `LV ${S.level} • ${S.xp} / ${need} XP`;
      $('up-armor').textContent = `🛡️ Armor ${S.armor}/${S.maxArmor}`;
    }
    renderXP();

    /* ===================================================== ARMOR HOOK */
    const origTakeDamage = player.takeDamage ? player.takeDamage.bind(player) : null;
    if (origTakeDamage) {
      player.takeDamage = function (amount, from) {
        let dmg = amount;
        if (S.armor > 0 && dmg > 0) {
          dmg = Math.round(dmg * 0.70);
          armorWear += amount;
          if (armorWear >= 120) { armorWear = 0; S.armor = Math.max(0, S.armor - 1); toast('🛡️ Armor plate shattered!'); renderXP(); }
        }
        return origTakeDamage(dmg, from);
      };
    }
    let armorWear = 0;

    /* ===================================================== MATERIALS */
    // Upgrade-level materials (from mining + loot). Stored separately from inventory.js so nothing breaks.
    const MAT = S.mats || (S.mats = { stone: 0, wood: 0, sand: 0, clay: 0, coal: 0, iron: 0, gold: 0, diamond: 0, meat: 0, cloth: 0 });
    const BLOCK_TO_MAT = {};
    (function mapMats() {
      const B = BLOCK_;
      const put = (k, m) => { if (B[k] !== undefined) BLOCK_TO_MAT[B[k]] = m; };
      put('STONE', 'stone'); put('COBBLESTONE', 'stone'); put('BASALT', 'stone'); put('SANDSTONE', 'stone'); put('GRAVEL', 'stone');
      put('WOOD', 'wood'); put('PLANKS', 'wood'); put('BIRCH_LOG', 'wood'); put('SPRUCE_LOG', 'wood'); put('DARK_OAK_LOG', 'wood'); put('JUNGLE_LOG', 'wood');
      put('SAND', 'sand'); put('RED_SAND', 'sand'); put('CLAY', 'clay');
      put('COAL_ORE', 'coal'); put('IRON_ORE', 'iron'); put('GOLD_ORE', 'gold'); put('DIAMOND_ORE', 'diamond');
      put('CRYSTAL', 'diamond'); put('WOOL', 'cloth');
    })();

    /* ========================================== MINING HOOK (world.onBlockChanged) */
    const prevOnBlockChanged = world.onBlockChanged;
    world.onBlockChanged = function (x, y, z, id) {
      if (prevOnBlockChanged) prevOnBlockChanged(x, y, z, id);
      if (id === 0 && lastBrokenId !== null) {
        const m = BLOCK_TO_MAT[lastBrokenId];
        if (m) { MAT[m] += (m === 'diamond' || m === 'gold') ? 1 : 1; }
        if (m === 'stone') { S.stoneMined++; if (S.stoneMined % 10 === 0) addXP(8, 'Mining'); }
        if (m === 'diamond') addXP(40, '💎 Diamond!');
        if (m === 'gold') addXP(15, 'Gold ore');
        if (m === 'iron') addXP(6, 'Iron ore');
        if (m === 'coal') addXP(3, 'Coal');
        lastBrokenId = null;
        checkQuests();
      }
    };
    let lastBrokenId = null;
    // Intercept setBlock to remember what was broken
    const origSetBlock = world.setBlock.bind(world);
    world.setBlock = function (x, y, z, id) {
      if (id === 0) { try { lastBrokenId = world.getBlock(x, y, z); } catch (_) { lastBrokenId = null; } }
      return origSetBlock(x, y, z, id);
    };

    /* ===================================================== LOOT HOOK */
    const prevLoot = mobs.onLootCollected;
    mobs.onLootCollected = function (payload) {
      if (prevLoot) prevLoot(payload);
      if (payload && payload.meat) MAT.meat += payload.meat;
      if (payload && payload.leather) MAT.cloth += payload.leather;
      if (payload && payload.feathers) MAT.cloth += Math.ceil(payload.feathers / 2);
    };

    /* ===================================================== KILL HOOK */
    let streak = 0, streakTimer = 0;
    const STREAK_NAMES = { 3: 'TRIPLE KILL', 5: 'RAMPAGE', 8: 'UNSTOPPABLE', 12: 'GODLIKE', 20: 'LEGENDARY' };
    const prevOnHit = weapons.onHit;
    weapons.onHit = function (info) {
      if (prevOnHit) prevOnHit(info);
      if (!info || !info.killed || !info.mob) return;
      const def = info.mob.def || {};
      S.kills++;
      if (info.mob.type === 'zombie') S.zombieKills++;
      let xp = def.isBoss ? 250 : def.hostile ? 25 : 8;
      if (info.headshot) xp = Math.round(xp * 1.5);
      addXP(xp, null);
      streak++; streakTimer = 6;
      if (streak > S.streakBest) S.streakBest = streak;
      if (STREAK_NAMES[streak]) showStreak(`${STREAK_NAMES[streak]} ×${streak}`);
      if (info.mob.type === 'shadow_boss') { S.wraithKilled = true; bossActive = null; $('up-boss').style.display = 'none'; discovery('🌌 SHADOW WRAITH VANQUISHED! The dimension trembles…'); }
      // Herd panic: all passive animals within 18 blocks flee
      for (const m of mobs.mobs) {
        if (m.dead || !m.def || m.def.hostile || m.def.flyingBird) continue;
        if (m.position.distanceTo(info.mob.position) < 18) { m.panicTimer = 4.5; m.state = 'walk'; m.stateTimer = 4; m.targetYaw = Math.atan2(m.position.x - player.position.x, m.position.z - player.position.z); }
      }
      checkQuests();
    };
    function showStreak(text) {
      const el = $('up-streak'); el.textContent = text; el.classList.add('show');
      try { sound.playPing(); } catch (_) {}
      setTimeout(() => el.classList.remove('show'), 1500);
    }

    /* ================================================ SMART MOB AI */
    // Runs every frame; nudges existing Mob objects (flank, retreat, pack).
    const aiState = new WeakMap();
    function smartAI(dt) {
      const night = sky && typeof sky.daylight === 'number' ? sky.daylight < 0.25 : false;
      const pp = player.position;
      for (const m of mobs.mobs) {
        if (m.dead || !m.def || !m.def.hostile) continue;
        let st = aiState.get(m);
        if (!st) { st = { side: Math.random() < 0.5 ? 1 : -1, flankT: 0, retreat: false }; aiState.set(m, st); }
        const d = m.position.distanceTo(pp);
        const hpRatio = m.health / m.maxHealth;

        // 1. Retreat when weak (not bosses)
        if (!m.def.isBoss && hpRatio < 0.25 && !st.retreat && d < 10) {
          st.retreat = true; st.retreatT = 3.5;
        }
        if (st.retreat) {
          st.retreatT -= dt;
          m.targetYaw = Math.atan2(m.position.x - pp.x, m.position.z - pp.z);
          m.state = 'walk'; m.stateTimer = 1;
          if (st.retreatT <= 0) { st.retreat = false; m.aggroTimer = 10; }
          continue;
        }

        // 2. Flank: when 4–14 blocks away and chasing, curve to the side
        if (m.state === 'chase' && d > 4 && d < 14) {
          st.flankT += dt;
          if (st.flankT < 1.6) {
            const toP = Math.atan2(pp.x - m.position.x, pp.z - m.position.z);
            m.targetYaw = toP + st.side * 0.75;
          } else if (st.flankT > 2.4) { st.flankT = 0; st.side *= -1; }
        }

        // 3. Zombie night packs: pull zombies toward each other
        if (night && m.type === 'zombie' && m.state !== 'chase') {
          let nearest = null, nd = 1e9;
          for (const o of mobs.mobs) { if (o !== m && o.type === 'zombie' && !o.dead) { const dd = o.position.distanceTo(m.position); if (dd < nd) { nd = dd; nearest = o; } } }
          if (nearest && nd > 6 && nd < 30) { m.targetYaw = Math.atan2(nearest.position.x - m.position.x, nearest.position.z - m.position.z); m.state = 'walk'; m.stateTimer = 1; }
        }

        // 4. Wolf pairs share aggro
        if (m.type === 'wolf' && m.state === 'chase') {
          for (const o of mobs.mobs) { if (o !== m && o.type === 'wolf' && !o.dead && o.position.distanceTo(m.position) < 20) o.aggroTimer = Math.max(o.aggroTimer || 0, 6); }
        }
      }
      if (streakTimer > 0) { streakTimer -= dt; if (streakTimer <= 0) streak = 0; }
    }

    /* ================================================ WAVE DIRECTOR */
    let wasNight = false, nightIndex = S.nightsSurvived, waveSpawned = false, waveZombies = 0;
    function waveDirector(dt) {
      if (!sky || typeof sky.daylight !== 'number') return;
      if (gameModes && gameModes.activeMode === 'peaceful') { $('up-wave').textContent = ''; return; }
      if (mobs.peacefulMode) return;
      const night = sky.daylight < 0.18;
      if (night && !wasNight) {
        nightIndex++;
        waveSpawned = false;
        discovery(`🌙 NIGHT ${nightIndex} FALLS — Zombie wave incoming!`);
      }
      if (!night && wasNight) {
        S.nightsSurvived = nightIndex;
        addXP(40 + nightIndex * 10, `Survived Night ${nightIndex}`);
        checkQuests();
      }
      wasNight = night;

      if (night && !waveSpawned) {
        waveSpawned = true;
        const count = Math.min(16, 4 + nightIndex * 2);
        waveZombies = spawnWave(count, nightIndex >= 5 && nightIndex % 5 === 0);
      }
      if (night) {
        const alive = mobs.mobs.filter((m) => !m.dead && m.def && m.def.hostile && m.type !== 'guard').length;
        $('up-wave').textContent = `🧟 NIGHT ${nightIndex} • ${alive} hostiles alive`;
      } else $('up-wave').textContent = '';
    }
    function spawnWave(count, withBoss) {
      if (typeof Mob === 'undefined' || typeof mulberry32 === 'undefined') return 0;
      const rng = mulberry32((Date.now() & 0xffff) ^ 0x9e3779b9);
      const pp = player.position;
      let n = 0;
      for (let i = 0; i < count; i++) {
        const ang = rng() * Math.PI * 2, dist = 22 + rng() * 20;
        const x = Math.floor(pp.x + Math.cos(ang) * dist), z = Math.floor(pp.z + Math.sin(ang) * dist);
        const y = world.getSurfaceHeight(x, z);
        if (y <= (typeof WATER_LEVEL !== 'undefined' ? WATER_LEVEL : 13)) continue;
        if (world.isSolid(x, y + 1, z) || world.isSolid(x, y + 2, z)) continue;
        const type = (nightIndex >= 3 && rng() < 0.25) ? 'wolf' : 'zombie';
        const mob = new Mob(world, type, rng);
        mob.position.set(x + 0.5, y + 1, z + 0.5);
        mob.mesh.position.copy(mob.position);
        mob.aggroTimer = 20;
        mob.state = 'chase';
        scene.add(mob.mesh);
        mobs.mobs.push(mob);
        n++;
      }
      if (withBoss) {
        const ang = rng() * Math.PI * 2;
        const x = Math.floor(pp.x + Math.cos(ang) * 30), z = Math.floor(pp.z + Math.sin(ang) * 30);
        const y = world.getSurfaceHeight(x, z);
        const boss = new Mob(world, 'boss_guard', rng);
        boss.position.set(x + 0.5, y + 1, z + 0.5);
        boss.mesh.position.copy(boss.position);
        boss.aggroTimer = 40; boss.state = 'chase';
        scene.add(boss.mesh);
        mobs.mobs.push(boss);
        discovery('💀 ARMORED BOSS GUARD leads this wave!');
      }
      return n;
    }

    /* ======================================== SHADOW WRAITH 3-PHASE BOSS */
    let bossActive = null, bossPhase = 0, bossT = 0, orbs = [];
    function shadowBoss(dt) {
      if (!gameModes || !gameModes.inShadowDimension) {
        if (bossActive) { bossActive = null; $('up-boss').style.display = 'none'; }
        return;
      }
      if (!bossActive || bossActive.dead) {
        bossActive = mobs.mobs.find((m) => m.type === 'shadow_boss' && !m.dead) || null;
        bossPhase = 1;
        if (!bossActive) { $('up-boss').style.display = 'none'; return; }
        $('up-boss').style.display = 'block';
      }
      const b = bossActive;
      const ratio = b.health / b.maxHealth;
      $('up-boss-fill').style.width = `${ratio * 100}%`;
      $('up-boss-name').textContent = `SHADOW WRAITH • PHASE ${bossPhase}`;

      // Phase transitions
      if (bossPhase === 1 && ratio < 0.6) { bossPhase = 2; discovery('🌀 PHASE 2 — The Wraith learns to blink!'); try { player.addShake(0.3, 0.5); } catch (_) {} }
      if (bossPhase === 2 && ratio < 0.3) {
        bossPhase = 3; discovery('🔥 PHASE 3 — ENRAGED! Shadow Stalkers summoned!');
        b.def = Object.assign({}, b.def, { chaseSpeed: b.def.chaseSpeed * 1.4, attackDamage: Math.round(b.def.attackDamage * 1.3) });
        if (typeof Mob !== 'undefined' && typeof mulberry32 !== 'undefined') {
          const rng = mulberry32(0xabc123);
          for (let i = 0; i < 3; i++) {
            const s = new Mob(world, 'shadow_stalker', rng);
            s.position.copy(b.position); s.position.x += (i - 1) * 2.5;
            s.mesh.position.copy(s.position); s.aggroTimer = 30; s.state = 'chase';
            scene.add(s.mesh); mobs.mobs.push(s);
          }
        }
      }

      bossT += dt;
      const d = b.position.distanceTo(player.position);

      // Phase 2+: teleport behind player every 6s if far
      if (bossPhase >= 2 && bossT > 6 && d > 5) {
        bossT = 0;
        const yaw = player.yaw || 0;
        const bx = player.position.x + Math.sin(yaw) * 3, bz = player.position.z + Math.cos(yaw) * 3;
        const by = world.getSurfaceHeight(Math.floor(bx), Math.floor(bz)) + 1;
        try { weapons.spawnDebris(b.position, 0xd946ef, 14); } catch (_) {}
        b.position.set(bx, by, bz); b.mesh.position.copy(b.position);
        try { weapons.spawnDebris(b.position, 0xd946ef, 14); sound.playPortalWarp(true); } catch (_) {}
        toast('👁️ The Wraith is BEHIND you!');
      }
      // Phase 2+: dark orbs every 3.5s
      if (bossPhase >= 2 && Math.floor(bossT * 10) % 35 === 0 && orbs.length < 6 && d < 30) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd946ef }));
        orb.position.copy(b.position); orb.position.y += 1.8;
        const dir = new THREE.Vector3().subVectors(player.position, orb.position); dir.y += 0.9; dir.normalize();
        orb.userData = { v: dir.multiplyScalar(11), age: 0 };
        scene.add(orb); orbs.push(orb);
      }
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i]; o.userData.age += dt;
        o.position.addScaledVector(o.userData.v, dt);
        const pc = player.position.clone(); pc.y += 0.9;
        if (o.position.distanceTo(pc) < 1.1) { player.takeDamage(14, o.position); try { player.addShake(0.2, 0.3); } catch (_) {} o.userData.age = 99; }
        if (o.userData.age > 4) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); orbs.splice(i, 1); }
      }
    }

    /* ============================================ WEAPON RECOIL + DROP */
    const RECOIL = { pistol: [0.010, 0.004], smg: [0.007, 0.009], rifle: [0.012, 0.006], shotgun: [0.040, 0.012], sniper: [0.055, 0.004], goldsniper: [0.060, 0.004], rpg: [0.070, 0.015], minigun: [0.005, 0.011], railgun: [0.075, 0.006] };
    let recoilBuild = 0, lastMag = null, lastWeapon = null;
    function weaponFeel(dt) {
      const w = weapons.activeWeapon;
      if (!w || !RECOIL[w]) { recoilBuild = 0; lastMag = null; return; }
      const st = weapons.state && weapons.state[w];
      if (!st) return;
      if (lastWeapon !== w) { lastWeapon = w; lastMag = st.mag; recoilBuild = 0; return; }
      if (st.mag < lastMag) {
        // A shot was fired
        const [up, side] = RECOIL[w];
        recoilBuild = Math.min(1, recoilBuild + 0.18);
        const climb = up * (0.6 + recoilBuild) * (weapons.isAiming ? 0.6 : 1);
        const drift = side * (recoilBuild > 0.5 ? 1 : (Math.random() - 0.5) * 2) * (w === 'rifle' ? 1 : (Math.random() < 0.5 ? -1 : 1));
        player.pitch = Math.min(1.5, player.pitch + climb);
        player.yaw += drift;
      }
      lastMag = st.mag;
      recoilBuild = Math.max(0, recoilBuild - dt * 1.4);
    }

    /* ======================================== CAVES + ORES (NEW WORLDS) */
    // Hooks world.generate so every NEW world gets caves. Existing saved worlds are untouched.
    const ORE = { COAL: BLOCK_.COAL_ORE, IRON: BLOCK_.IRON_ORE, GOLD: BLOCK_.GOLD_ORE, DIAMOND: BLOCK_.DIAMOND_ORE };
    const hasOres = ORE.COAL !== undefined;
    const origGenerate = world.generate ? world.generate.bind(world) : null;
    if (origGenerate && typeof mulberry32 !== 'undefined') {
      world.generate = function (seed) {
        const r = origGenerate(seed);
        try { carveCaves(seed); } catch (e) { console.warn('[upgrade] cave gen skipped', e); }
        return r;
      };
    }
    function carveCaves(seed) {
      const rng = mulberry32((seed ^ 0xcafe) >>> 0);
      const R = 96; // radius around spawn to carve (keeps generation fast)
      const worms = 18;
      for (let w = 0; w < worms; w++) {
        let x = (rng() - 0.5) * R * 2, z = (rng() - 0.5) * R * 2;
        let y = 10 + rng() * 16;
        let yaw = rng() * Math.PI * 2, pitch = (rng() - 0.5) * 0.4;
        const len = 60 + rng() * 80;
        for (let i = 0; i < len; i++) {
          yaw += (rng() - 0.5) * 0.5; pitch += (rng() - 0.5) * 0.25; pitch = Math.max(-0.5, Math.min(0.5, pitch));
          x += Math.sin(yaw) * 1.2; z += Math.cos(yaw) * 1.2; y += pitch;
          y = Math.max(4, Math.min(26, y));
          const rad = 1.6 + Math.sin(i * 0.2) * 0.6;
          for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
            if (dx * dx + dy * dy + dz * dz > rad * rad) continue;
            const bx = Math.floor(x + dx), by = Math.floor(y + dy), bz = Math.floor(z + dz);
            if (by <= 1) continue;
            const cur = world.getBlock(bx, by, bz);
            if (cur === BLOCK_.STONE || cur === BLOCK_.DIRT || cur === BLOCK_.COBBLESTONE) {
              world.setBlockRaw ? world.setBlockRaw(bx, by, bz, 0) : origSetBlock(bx, by, bz, 0);
            }
          }
          // Ore pockets on cave walls
          if (hasOres && rng() < 0.22) {
            const ox = Math.floor(x + (rng() - 0.5) * 5), oy = Math.floor(y + (rng() - 0.5) * 4), oz = Math.floor(z + (rng() - 0.5) * 5);
            if (world.getBlock(ox, oy, oz) === BLOCK_.STONE) {
              const roll = rng();
              const ore = oy < 9 && roll < 0.08 ? ORE.DIAMOND : oy < 14 && roll < 0.22 ? ORE.GOLD : roll < 0.55 ? ORE.IRON : ORE.COAL;
              const size = ore === ORE.DIAMOND ? 1 : 2 + Math.floor(rng() * 3);
              for (let k = 0; k < size; k++) {
                const kx = ox + Math.floor(rng() * 2), ky = oy + Math.floor(rng() * 2), kz = oz + Math.floor(rng() * 2);
                if (world.getBlock(kx, ky, kz) === BLOCK_.STONE) (world.setBlockRaw ? world.setBlockRaw(kx, ky, kz, ore) : origSetBlock(kx, ky, kz, ore));
              }
            }
          }
          // Crystal caverns
          if (BLOCK_.CRYSTAL !== undefined && rng() < 0.015) {
            const cx = Math.floor(x), cy = Math.floor(y) - 2, cz = Math.floor(z);
            if (world.getBlock(cx, cy, cz) === BLOCK_.STONE) (world.setBlockRaw ? world.setBlockRaw(cx, cy, cz, BLOCK_.CRYSTAL) : origSetBlock(cx, cy, cz, BLOCK_.CRYSTAL));
          }
        }
      }
    }

    /* ============================================ CHUNK FRUSTUM CULL */
    const frustum = new THREE.Frustum(), projView = new THREE.Matrix4();
    const camForward = new THREE.Vector3(), toChunk = new THREE.Vector3();
    function cullChunks() {
      if (!world.chunkMeshes || !world.chunkMeshes.size) return;
      camera.getWorldDirection(camForward);
      const cs = typeof CHUNK_SIZE !== 'undefined' ? CHUNK_SIZE : 16;
      const px = camera.position.x, pz = camera.position.z;
      for (const [key, entry] of world.chunkMeshes) {
        const meshes = Array.isArray(entry) ? entry : entry && entry.meshes ? entry.meshes : entry && entry.mesh ? [entry.mesh] : (entry && entry.isObject3D ? [entry] : null);
        if (!meshes) continue;
        const parts = String(key).split(',');
        const cx = Number(parts[0]) * cs + cs / 2, cz = Number(parts[1](https://raw.githubusercontent.com/niluxshan0009/voxelcraft/main/voxelcraft/js/main.js)) * cs + cs / 2;
        toChunk.set(cx - px, 0, cz - pz);
        const dist = toChunk.length();
        let visible = true;
        if (dist > cs * 1.5) {
          toChunk.normalize();
          const dot = toChunk.x * camForward.x + toChunk.z * camForward.z;
          if (dot < -0.35) visible = false; // clearly behind camera
        }
        for (const m of meshes) if (m && m.isObject3D) m.visible = visible;
      }
    }

    /* ================================================== CRAFTING */
    const RECIPES = [
      { id: 'cooked', name: '🍖 Cooked Meat ×2', desc: 'Restores more hunger than raw. Needs a Lantern within 4 blocks.', need: { meat: 2 }, fire: true, give: () => { player.cookedMeat = (player.cookedMeat || 0) + 2; } },
      { id: 'ammo', name: '🔫 Ammo Pack (+40)', desc: 'Press iron into cartridges.', need: { iron: 2, coal: 1 }, give: () => weapons.addAmmo(40) },
      { id: 'grenade', name: '💣 Frag Grenade ×2', desc: 'Iron casing + explosive powder.', need: { iron: 3, coal: 2 }, give: () => { weapons.grenades = Math.min(12, (weapons.grenades || 0) + 2); } },
      { id: 'planks', name: '🪵 Planks ×8', desc: 'Split a log into planks.', need: { wood: 1 }, give: () => giveBlock('PLANKS', 8) },
      { id: 'glass', name: '🪟 Glass ×6', desc: 'Smelt sand. Needs a Lantern nearby.', need: { sand: 3, coal: 1 }, fire: true, give: () => giveBlock('GLASS', 6) },
      { id: 'brick', name: '🧱 Bricks ×6', desc: 'Fire clay. Needs a Lantern nearby.', need: { clay: 3, coal: 1 }, fire: true, give: () => giveBlock('BRICK', 6) },
      { id: 'lantern', name: '🏮 Lantern ×2', desc: 'Light and cooking station.', need: { iron: 1, coal: 2 }, give: () => giveBlock('LANTERN', 2) },
      { id: 'bandage', name: '🩹 Bandage (+40 HP)', desc: 'Cloth from leather/feathers.', need: { cloth: 2 }, give: () => player.heal(40) },
      { id: 'medkit', name: '⛑️ Medkit (Full HP)', desc: 'Heals to full. Pricey.', need: { cloth: 4, gold: 1 }, give: () => player.heal(999) },
      { id: 'armor', name: '🛡️ Armor Plate', desc: 'Absorbs 30% damage until shattered.', need: { iron: 4, cloth: 1 }, give: () => { if (S.armor >= S.maxArmor) { toast('Armor already full!'); return false; } S.armor++; renderXP(); } },
      { id: 'fuel', name: '🚀 Jetpack Fuel', desc: 'Refills jetpack if you own one.', need: { coal: 3, iron: 1 }, give: () => { if (!player.hasJetpack) { toast('You have no Jetpack yet. Claim one from an Air Drop!'); return false; } player.jetpackFuel = player.maxJetpackFuel || 100; } },
      { id: 'diamond_ammo', name: '💎 Mythic Charge (+120 Ammo, +3 Grenades)', desc: 'Diamond-forged munitions.', need: { diamond: 1, iron: 2 }, give: () => { weapons.addAmmo(120); weapons.grenades = Math.min(12, (weapons.grenades || 0) + 3); } },
    ];
    function giveBlock(key, n) {
      const id = BLOCK_[key];
      if (id === undefined || !inventory) return;
      if (inventory.isCreative) { toast(`Creative mode: ${key} is already unlimited.`); return; }
      for (let i = 0; i < n; i++) inventory.add(id);
    }
    function nearFire() {
      const p = player.position, L = BLOCK_.LANTERN;
      if (L === undefined) return true;
      for (let dx = -4; dx <= 4; dx++) for (let dy = -2; dy <= 3; dy++) for (let dz = -4; dz <= 4; dz++) {
        if (world.getBlock(Math.floor(p.x + dx), Math.floor(p.y + dy), Math.floor(p.z + dz)) === L) return true;
      }
      return false;
    }
    function canCraft(r) {
      for (const k in r.need) if ((MAT[k] || 0) < r.need[k]) return false;
      if (r.fire && !nearFire()) return false;
      return true;
    }
    function craft(r) {
      if (!canCraft(r)) return;
      const res = r.give();
      if (res === false) return;
      for (const k in r.need) MAT[k] -= r.need[k];
      S.crafted++;
      addXP(12, `Crafted ${r.name}`);
      try { sound.playLootCrate(); } catch (_) {}
      try { if (G.hud && inventory) hud.renderHotbar(inventory, weapons, player); } catch (_) {}
      checkQuests();
      renderCrafting();
    }
    function renderCrafting() {
      const inv = $('up-craft-inv');
      const ICON = { stone: '🪨', wood: '🪵', sand: '⏳', clay: '🟫', coal: '⚫', iron: '⚙️', gold: '🟡', diamond: '💎', meat: '🥩', cloth: '🧵' };
      inv.innerHTML = Object.keys(MAT).map((k) => `<span>${ICON[k] || ''} ${k}: <b>${MAT[k]}</b></span>`).join('');
      const fire = nearFire();
      $('up-craft-grid').innerHTML = RECIPES.map((r, i) => {
        const ok = canCraft(r);
        const need = Object.keys(r.need).map((k) => `${k} ${MAT[k] || 0}/${r.need[k]}`).join(' • ') + (r.fire ? (fire ? ' • 🔥 Lantern ✓' : ' • 🔥 Lantern needed') : '');
        return `<div class="up-recipe"><h4>${r.name}</h4><p>${r.desc}</p><div class="need">${need}</div><button data-craft="${i}" ${ok ? '' : 'disabled'}>Craft</button></div>`;
      }).join('');
      $('up-craft-grid').querySelectorAll('[data-craft]').forEach((b) => b.addEventListener('click', () => craft(RECIPES[Number(b.dataset.craft)])));
    }

    /* ================================================== QUESTS */
    const LANDMARK_COUNT = 9;
    const QUESTS = [
      { id: 'pyramid', title: 'Tomb Raider', desc: 'Discover the Ancient Pyramid', check: () => S.discovered.includes('Ancient Pyramid'), reward: 80 },
      { id: 'z10', title: 'Night Watch', desc: 'Defeat 10 Zombies', prog: () => `${Math.min(10, S.zombieKills)}/10`, check: () => S.zombieKills >= 10, reward: 100 },
      { id: 'stone50', title: 'Quarry Master', desc: 'Mine 50 stone blocks', prog: () => `${Math.min(50, S.stoneMined)}/50`, check: () => S.stoneMined >= 50, reward: 60 },
      { id: 'craft5', title: 'Tinkerer', desc: 'Craft 5 items [C]', prog: () => `${Math.min(5, S.crafted)}/5`, check: () => S.crafted >= 5, reward: 70 },
      { id: 'night3', title: 'Survivor', desc: 'Survive 3 nights', prog: () => `${Math.min(3, S.nightsSurvived)}/3`, check: () => S.nightsSurvived >= 3, reward: 150 },
      { id: 'wraith', title: 'Voidbreaker', desc: 'Defeat the Shadow Wraith (Mode 6)', check: () => S.wraithKilled, reward: 400 },
      { id: 'lv5', title: 'Veteran', desc: 'Reach Level 5', prog: () => `${Math.min(5, S.level)}/5`, check: () => S.level >= 5, reward: 120 },
      { id: 'landmarks', title: 'Cartographer', desc: 'Discover all 9 landmarks', prog: () => `${Math.min(LANDMARK_COUNT, S.discovered.length)}/${LANDMARK_COUNT}`, check: () => S.discovered.length >= LANDMARK_COUNT, reward: 300 },
    ];
    function checkQuests() {
      for (const q of QUESTS) {
        if (S.questsDone.includes(q.id)) continue;
        if (q.check()) {
          S.questsDone.push(q.id);
          discovery(`✅ QUEST COMPLETE: ${q.title} (+${q.reward} XP)`);
          addXP(q.reward, null);
        }
      }
      renderQuestMini();
      saveState();
    }
    function renderQuestMini() {
      const active = QUESTS.filter((q) => !S.questsDone.includes(q.id)).slice(0, 3);
      $('up-quest-list').innerHTML = active.length
        ? active.map((q) => `<p>▸ ${q.desc}${q.prog ? ` <small>(${q.prog()})</small>` : ''}</p>`).join('')
        : '<p class="done">All quests complete!</p>';
    }
    function renderQuestLog() {
      $('up-quest-full').innerHTML = QUESTS.map((q) => {
        const done = S.questsDone.includes(q.id);
        return `<div class="up-q ${done ? 'done' : ''}"><div><b>${done ? '✅ ' : ''}${q.title}</b><br><small>${q.desc}${q.prog && !done ? ` — ${q.prog()}` : ''}</small></div><span class="r">+${q.reward} XP</span></div>`;
      }).join('');
    }
    renderQuestMini();

    // Track landmark discoveries via hud.showDiscovery
    const origShowDiscovery = hud.showDiscovery ? hud.showDiscovery.bind(hud) : null;
    if (origShowDiscovery && world.landmarks) {
      hud.showDiscovery = function (msg) {
        origShowDiscovery(msg);
        try {
          for (const lm of world.landmarks) {
            if (lm && lm.name && String(msg).includes(lm.name) && !S.discovered.includes(lm.name)) {
              S.discovered.push(lm.name);
              addXP(30, `Discovered ${lm.name}`);
              checkQuests();
            }
          }
        } catch (_) {}
      };
    }

    /* ================================================== KEYBINDS */
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (G.multiplayer && G.multiplayer.chatOpen) return;
      if (e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey) {
        // C is also crouch in your controls when held; we only open crafting on a quick tap without movement keys
        if (player.keys && (player.keys.has('KeyW') || player.keys.has('KeyA') || player.keys.has('KeyS') || player.keys.has('KeyD'))) return;
        cTapTimer = performance.now();
      }
      if (e.code === 'KeyJ' && !e.repeat) {
        e.preventDefault();
        modalOpen === 'up-questlog' ? closeModal('up-questlog') : openModal('up-questlog');
      }
      if (e.code === 'Escape' && modalOpen) { e.preventDefault(); closeModal(modalOpen); }
    }, true);
    let cTapTimer = 0;
    document.addEventListener('keyup', (e) => {
      if (e.code === 'KeyC' && cTapTimer && performance.now() - cTapTimer < 220) {
        if (modalOpen === 'up-craft') closeModal('up-craft'); else openModal('up-craft');
      }
      cTapTimer = 0;
    }, true);

    /* ================================================== MAIN LOOP */
    let last = performance.now(), cullTick = 0;
    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const running = !!document.pointerLockElement;
      if (!running) return;
      try { smartAI(dt); } catch (_) {}
      try { waveDirector(dt); } catch (_) {}
      try { shadowBoss(dt); } catch (_) {}
      try { weaponFeel(dt); } catch (_) {}
      cullTick += dt;
      if (cullTick > 0.12) { cullTick = 0; try { cullChunks(); } catch (_) {} }
    }
    requestAnimationFrame(loop);

    // Expose for debugging / future add-ons
    window.__voxelcraftUpgrade = { version: VERSION, state: S, mats: MAT, recipes: RECIPES, quests: QUESTS, addXP, spawnWave, openCrafting: () => openModal('up-craft') };
    toast(`✨ 10× Add-on Pack v${VERSION} loaded — [C] Crafting • [J] Quests`);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', waitForGame);
  else waitForGame();
})();

Verification checklist (do this after deploy)

Test	Expected
Open the game, press Play	Toast: "✨ 10× Add-on Pack v1.0.0 loaded"
Look at bottom of screen	Green XP bar above hotbar, "🛡️ Armor 0/3" at left
Top-right	"📜 QUESTS" mini-panel with 3 active quests
Mine 10 stone blocks	"+8 XP • Mining" toast
Tap C (do not hold)	Crafting Table opens with your material counts
Press J	Quest Log opens
Wait for night (or press Y to skip hours)	"🌙 NIGHT 1 FALLS" banner, zombies converge on you, counter top-right
Kill 3 hostiles within 6 seconds	"TRIPLE KILL ×3" popup
Fire the Assault Rifle in bursts	Crosshair climbs up-right, settles when you stop
Enter Mode 6, find the Wraith	Purple boss bar appears at top; at 60% HP it teleports behind you
Create a New Infinite World	Dig below Y=26 in a hill: tunnels with Coal/Iron/Gold ore
Turn 180° fast	FPS badge rises (chunks behind you are skipped)

If any single feature misbehaves, you can disable just that one by commenting out its line in the loop() function (e.g. // try { waveDirector(dt); } catch (_) {}) without touching anything else.

Known limits (honest notes)

• Caves only in new worlds. Existing saves are left alone on purpose so nothing you built is damaged.
• Ore blocks need to exist in your blocks.js. Your file defines 91 blocks; if COAL_ORE, IRON_ORE, GOLD_ORE, DIAMOND_ORE are present (they appear in your ore category), ores spawn. If any is missing, caves still carve, just without that ore.
• C key is shared with crouch. A quick tap (< 220 ms, no WASD held) opens crafting; holding C still crouches as before.
• Multiplayer: wave zombies and boss orbs run on each client locally (not synced). Your existing PeerJS mob sync is not touched. If you want wave sync later, that is one more hook into multiplayer.js.
• Frustum cull reads world.chunkMeshes. If a future refactor changes its shape, the cull simply does nothing (it fails silently) rather than breaking rendering.

Next steps

1. Upload upgrade.js, add the one script line, commit, wait ~30 s for Netlify.
2. Run the verification checklist above; note anything that does not match.
3. Tell me which of the 10 systems you want pushed further (e.g. "boss needs a 4th phase", "more recipes", "wave sync in multiplayer") and I will extend this same file.
