/* ==========================================================================
   ui.js – Skyrim/PUBG-style Top Compass Bar with live landmark distances,
           biome/landmark discovery banner, dynamic crosshair, sniper scope,
           health & hunger bars, weapon/block hotbar, GPS map & Credits modal
   ========================================================================== */
'use strict';

class HUD {
  constructor(atlasCanvas) {
    this.atlasCanvas = atlasCanvas;
    this.iconCache = new Map();

    const $ = (id) => document.getElementById(id);
    this.hotbarEl = $('hotbar');
    this.blockNameEl = $('block-name');
    this.promptEl = $('prompt-pill');
    this.toastEl = $('toast');
    this.discoveryEl = $('discovery-banner');
    this.compassCanvas = $('compass-canvas');
    this.compassCtx = this.compassCanvas ? this.compassCanvas.getContext('2d') : null;
    this.debugEl = $('debug');
    this.fpsBadgeEl = $('fps-badge');
    this.underwaterEl = $('underwater');
    this.damageFlashEl = $('damage-flash');
    this.crosshairEl = $('crosshair');
    this.sniperScopeEl = $('sniper-scope');
    this.hitMarkerEl = $('hit-marker');
    this.hpFillEl = $('hp-fill');
    this.hpTextEl = $('hp-text');
    this.hungerFillEl = $('hunger-fill');
    this.hungerTextEl = $('hunger-text');
    this.oxygenBarEl = $('oxygen-bar');
    this.oxygenFillEl = $('oxygen-fill');
    this.oxygenTextEl = $('oxygen-text');
    this.itemsTextEl = $('items-text');
    this.ammoTextEl = $('ammo-text');
    this.fullMapModalEl = $('fullmap-modal');
    this.gpsCoordsEl = $('gps-coords');
    this.creditsModalEl = $('credits-modal');
    this.overlayEl = $('overlay');
    this.overlayTitleEl = $('overlay-title');
    this.overlaySubtitleEl = $('overlay-subtitle');
    this.playBtn = $('play-btn');
    this.modeBtn = $('mode-btn');
    this.qualityBtn = $('quality-btn');
    this.resScaleBtn = $('res-scale-btn');
    this.fpsToggleBtn = $('fps-toggle-btn');
    this.weatherBtn = $('weather-btn');
    this.renderDistSlider = $('render-dist-slider');
    this.renderDistValEl = $('render-dist-val');
    this.loadBtn = $('load-btn');
    this.saveInfoEl = $('save-info');
    this.buildModePillEl = $('build-mode-pill');
    this.continueWorldBtn = $('continue-world-btn');

    // Minecraft-style Block Inventory Modal (`I` key) elements
    this.blockModalEl = $('block-inventory-modal');
    this.blockCategoryTabsEl = $('block-category-tabs');
    this.blockSearchInput = $('block-search-input');
    this.blockCatalogGridEl = $('block-catalog-grid');
    this.blockModalHotbarEl = $('block-modal-hotbar');
    this.blockCountBadgeEl = $('block-count-badge');

    // Worlds Save / Load Modal elements
    this.worldsModalEl = $('worlds-modal');
    this.worldsListEl = $('worlds-list-container');
    this.worldNameInput = $('world-name-input');

    // In-Game Complete Controls Guide Modal (`F1` key)
    this.controlsModalEl = $('controls-modal');
    this.controlsSearchInput = $('controls-search-input');
    this.controlsModalOpen = false;

    this.nameTimer = null;
    this.toastTimer = null;
    this.discoveryTimer = null;
    this.hitTimer = null;
    this.damageTimer = null;
    this.underwater = false;
    this.lastPrompt = '';

    // Dedicated Build Mode (true) vs Combat Mode (false) toggled with K
    this.buildMode = false;
    this.blockModalOpen = false;
    this.worldsModalOpen = false;
    this.activeCategory = 'All';
    this.searchQuery = '';
    this.pickedCatalogBlockId = BLOCK.GRASS;

    this.onSelectBlockSlot = null;
    this.onSelectWeapon = null;
    this.onToggleBuildMode = null;
    this.onEquipCatalogBlock = null;
    this.onWorldSlotAction = null;

    // 1. Six 3D Weapon slots (keys 1–6)
    this.weaponEls = {};
    WEAPON_ORDER.forEach((wid, idx) => {
      const def = WEAPON_DEFS[wid];
      const slot = document.createElement('div');
      slot.className = 'slot weapon-slot';
      slot.title = `${def.name} (Key ${idx + 1})`;
      slot.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (this.onSelectWeapon) this.onSelectWeapon(wid);
      });
      const icon = new Image();
      icon.src = TextureFactory.createWeaponIcon(wid, 64);
      icon.draggable = false;
      const key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(idx + 1);
      const count = document.createElement('span');
      count.className = 'count';
      slot.append(icon, key, count);
      this.hotbarEl.appendChild(slot);
      this.weaponEls[wid] = { slot, icon, count };
    });

    const divider = document.createElement('div');
    divider.className = 'hotbar-divider';
    this.hotbarEl.appendChild(divider);
    this.hotbarDividerEl = divider;

    // 2. 9-Slot Custom Building Block Hotbar (keys 1–9 in Build Mode, or key 7 preview in Combat Mode)
    this.slotEls = [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot build-slot';
      slot.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (this.onSelectBlockSlot) this.onSelectBlockSlot(i);
      });
      const icon = new Image();
      icon.draggable = false;
      const key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(i + 1);
      const count = document.createElement('span');
      count.className = 'count';
      slot.append(icon, key, count);
      this.hotbarEl.appendChild(slot);
      this.slotEls.push({ slot, icon, count, key });
    }

    // 3. Fun Gadget slots: Remote Sticky C4 (Key 8) & Grappling Hook (Key 9)
    for (const [gid, keyNum] of [['c4', '8'], ['grapple', '9']]) {
      const def = WEAPON_DEFS[gid];
      const slot = document.createElement('div');
      slot.className = 'slot weapon-slot gadget-slot';
      slot.title = `${def.name} (Key ${keyNum})`;
      slot.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (this.onSelectWeapon) this.onSelectWeapon(gid);
      });
      const icon = new Image();
      icon.src = TextureFactory.createWeaponIcon(gid, 64);
      icon.draggable = false;
      const key = document.createElement('span');
      key.className = 'key';
      key.textContent = keyNum;
      const count = document.createElement('span');
      count.className = 'count';
      slot.append(icon, key, count);
      this.hotbarEl.appendChild(slot);
      this.weaponEls[gid] = { slot, icon, count };
    }

    this.initBlockInventoryUI();
  }

  icon(id) {
    if (!this.iconCache.has(id)) this.iconCache.set(id, TextureFactory.createBlockIcon(this.atlasCanvas, id, 64));
    return this.iconCache.get(id);
  }

  /* ---------------------------- Skyrim / PUBG Top Compass & Landmark Bar */

  drawCompass(player, landmarks, waypoint = null, remotePlayers = null, airDrops = [], pings = []) {
    const ctx = this.compassCtx;
    if (!ctx) return;
    const w = this.compassCanvas.width;
    const h = this.compassCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Compass heading in degrees: 0 = North (-Z), 90 = East (+X), 180 = South (+Z), 270 = West (-X)
    const heading = ((-player.yaw * 180) / Math.PI % 360 + 360) % 360;
    const fovDeg = 110; // degrees visible across the compass bar
    const pxPerDeg = w / fovDeg;

    const angleDiff = (deg) => {
      let d = ((deg - heading + 540) % 360) - 180;
      return d;
    };

    // Cardinal & intercardinal ticks
    const dirs = [
      [0, 'N', '#ff5555'], [45, 'NE', '#cfd8e6'], [90, 'E', '#ffffff'], [135, 'SE', '#cfd8e6'],
      [180, 'S', '#ffffff'], [225, 'SW', '#cfd8e6'], [270, 'W', '#ffffff'], [315, 'NW', '#cfd8e6'],
    ];

    ctx.textAlign = 'center';
    for (let deg = 0; deg < 360; deg += 15) {
      const diff = angleDiff(deg);
      if (Math.abs(diff) > fovDeg / 2) continue;
      const sx = w / 2 + diff * pxPerDeg;
      const major = deg % 45 === 0;
      ctx.strokeStyle = major ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, major ? 8 : 5);
      ctx.stroke();
    }

    ctx.font = 'bold 12px "Segoe UI", Consolas, sans-serif';
    for (const [deg, label, color] of dirs) {
      const diff = angleDiff(deg);
      if (Math.abs(diff) > fovDeg / 2) continue;
      const sx = w / 2 + diff * pxPerDeg;
      ctx.fillStyle = color;
      ctx.fillText(label, sx, 20);
    }

    // Nearby landmark markers + active 3D Sky Waypoint + Multiplayer friends on the compass ribbon
    const items = [];
    if (landmarks) {
      for (const lm of landmarks) {
        const dx = lm.x - player.position.x;
        const dz = lm.z - player.position.z;
        const dist = Math.round(Math.hypot(dx, dz));
        if (dist > 450) continue;
        const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
        items.push({ icon: lm.icon, name: lm.name, dist, diff: angleDiff(bearing), color: lm.color });
      }
    }
    if (remotePlayers) {
      for (const [, rp] of remotePlayers) {
        const dx = rp.position.x - player.position.x;
        const dz = rp.position.z - player.position.z;
        const dist = Math.round(Math.hypot(dx, dz));
        const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
        items.push({
          icon: rp.vehicleType ? '🚁' : '👤',
          name: rp.name,
          dist,
          diff: angleDiff(bearing),
          color: '#5ce080',
          priority: true,
        });
      }
    }
    if (waypoint) {
      const dx = waypoint.x - player.position.x;
      const dz = waypoint.z - player.position.z;
      const dist = Math.round(Math.hypot(dx, dz));
      const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
      items.push({ icon: '🎯', name: waypoint.name, dist, diff: angleDiff(bearing), color: '#00ffff', priority: true });
    }
    if (airDrops) {
      for (const ad of airDrops) {
        const dx = ad.x - player.position.x;
        const dz = ad.z - player.position.z;
        const dist = Math.round(Math.hypot(dx, dz));
        const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
        items.push({ icon: '📦', name: 'Air Drop', dist, diff: angleDiff(bearing), color: '#ff4444', priority: true });
      }
    }
    if (pings) {
      for (const pg of pings) {
        const dx = pg.x - player.position.x;
        const dz = pg.z - player.position.z;
        const dist = Math.round(Math.hypot(dx, dz));
        const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
        items.push({ icon: '📍', name: pg.name, dist, diff: angleDiff(bearing), color: '#00ffcc', priority: true });
      }
    }

    items.sort((a, b) => (b.priority ? 1 : 0) - (a.priority ? 1 : 0) || a.dist - b.dist);

    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    let drawn = 0;
    const occupiedX = [];
    for (const it of items) {
      if (Math.abs(it.diff) > fovDeg / 2 + 8) continue;
      const sx = Math.max(38, Math.min(w - 38, w / 2 + it.diff * pxPerDeg));
      if (!it.priority && occupiedX.some((ox) => Math.abs(ox - sx) < 62)) continue;
      occupiedX.push(sx);

      const shortName = it.name.split(' (')[0].replace('Floating ', '').replace('Ancient ', '');
      const badge = `${it.icon} ${shortName} ${it.dist}m`;
      ctx.fillStyle = it.color || '#ffe066';
      ctx.fillText(badge, sx, 35);
      if (++drawn >= 4) break;
    }

    // Center heading caret
    ctx.fillStyle = '#8fd16a';
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.lineTo(w / 2 - 4, 0);
    ctx.lineTo(w / 2 + 4, 0);
    ctx.closePath();
    ctx.fill();
  }

  showDiscovery(title) {
    if (!this.discoveryEl) return;
    this.discoveryEl.textContent = title;
    this.discoveryEl.classList.add('visible');
    clearTimeout(this.discoveryTimer);
    this.discoveryTimer = setTimeout(() => this.discoveryEl.classList.remove('visible'), 3400);
  }

  /* ------------------------------------------------ hotbar & vitals HUD */

  renderHotbar(inventory, weapons, player) {
    this._lastInventory = inventory;
    this._lastWeapons = weapons;
    this._lastPlayer = player;
    this._lastBlockId = inventory.selectedBlock || BLOCK.GRASS;
    const slots = inventory.slots;
    const inBuild = !!this.buildMode;
    const gunActive = !inBuild && !!(weapons && weapons.activeWeapon);

    if (this.buildModePillEl) {
      this.buildModePillEl.textContent = inBuild
        ? '🧱 BUILD MODE [K] • Block Menu [I]'
        : '🔫 COMBAT MODE [K] • Block Menu [I]';
      this.buildModePillEl.classList.toggle('build-active', inBuild);
    }

    if (this.hotbarDividerEl) {
      this.hotbarDividerEl.style.display = inBuild ? 'none' : 'block';
    }

    this.slotEls.forEach(({ slot, icon, count, key }, i) => {
      const s = slots[i];
      const visibleSlot = inBuild ? true : (i === inventory.selected);
      slot.style.display = visibleSlot ? 'flex' : 'none';
      if (key) key.textContent = inBuild ? String(i + 1) : '7';
      slot.classList.toggle('selected', (inBuild || !gunActive) && i === inventory.selected);
      slot.classList.toggle('secondary-selected', !inBuild && gunActive && i === inventory.selected);
      if (s && BLOCK_DEFS[s.id]) {
        if (icon.dataset.id !== String(s.id)) {
          icon.src = this.icon(s.id);
          icon.dataset.id = String(s.id);
        }
        icon.style.visibility = 'visible';
        count.textContent = inventory.isCreative ? '' : String(s.count);
        slot.title = inBuild
          ? `${BLOCK_DEFS[s.id].name} (Slot ${i + 1})`
          : `${BLOCK_DEFS[s.id].name} (Press K for Build Mode or I for Block Menu)`;
      } else {
        icon.style.visibility = 'hidden';
        count.textContent = '';
        slot.title = 'Empty';
      }
    });

    if (weapons) {
      for (const wid of WEAPON_ORDER) {
        const el = this.weaponEls[wid];
        el.slot.style.display = inBuild ? 'none' : 'flex';
        let actualId = wid;
        if (wid === 'sniper') {
          if (weapons.activeWeapon === 'railgun' || (weapons.unlockedRailgun && weapons.activeWeapon !== 'sniper' && weapons.activeWeapon !== 'goldsniper')) {
            actualId = 'railgun';
          } else if (weapons.activeWeapon === 'goldsniper' || (weapons.unlockedGoldenSniper && weapons.activeWeapon !== 'sniper')) {
            actualId = 'goldsniper';
          }
        } else if (wid === 'rpg') {
          if (weapons.activeWeapon === 'katana' || (weapons.unlockedKatana && weapons.activeWeapon !== 'rpg' && weapons.activeWeapon !== 'minigun')) {
            actualId = 'katana';
          } else if (weapons.activeWeapon === 'minigun' || (weapons.unlockedMinigun && weapons.activeWeapon !== 'rpg')) {
            actualId = 'minigun';
          }
        }
        if (el.icon && el.icon.dataset.wid !== actualId) {
          el.icon.src = TextureFactory.createWeaponIcon(actualId, 64);
          el.icon.dataset.wid = actualId;
        }
        const st = weapons.state[actualId];
        el.slot.classList.toggle('selected', !inBuild && (weapons.activeWeapon === wid || weapons.activeWeapon === actualId));
        el.count.textContent = WEAPON_DEFS[actualId].gadget === 'katana' ? '∞' : `${st.mag}`;
      }
      if (this.weaponEls.c4) {
        this.weaponEls.c4.slot.style.display = inBuild ? 'none' : 'flex';
        const g8Id = weapons.activeWeapon === 'portalgun' ? 'portalgun' : 'c4';
        if (this.weaponEls.c4.icon.dataset.wid !== g8Id) {
          this.weaponEls.c4.icon.src = TextureFactory.createWeaponIcon(g8Id, 64);
          this.weaponEls.c4.icon.dataset.wid = g8Id;
        }
        this.weaponEls.c4.slot.classList.toggle('selected', !inBuild && (weapons.activeWeapon === 'c4' || weapons.activeWeapon === 'portalgun'));
        this.weaponEls.c4.count.textContent = g8Id === 'portalgun' ? '🌀' : `${weapons.state.c4.mag}`;
      }
      if (this.weaponEls.grapple) {
        this.weaponEls.grapple.slot.style.display = inBuild ? 'none' : 'flex';
        this.weaponEls.grapple.slot.classList.toggle('selected', !inBuild && weapons.activeWeapon === 'grapple');
        this.weaponEls.grapple.count.textContent = '∞';
      }
      this.renderAmmo(inventory, weapons, player);
    }

    if (this.blockModalOpen) {
      this.renderBlockModalHotbar(inventory);
    }
  }

  renderHealth(health, maxHealth) {
    const pct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
    this.hpFillEl.style.width = `${pct}%`;
    this.hpFillEl.style.background = pct > 50
      ? 'linear-gradient(90deg, #38c958, #63e87c)'
      : pct > 25
        ? 'linear-gradient(90deg, #e09b24, #f5c342)'
        : 'linear-gradient(90deg, #d92b2b, #ff5544)';
    this.hpTextEl.textContent = `❤️ ${Math.round(health)} / ${maxHealth}`;
  }

  renderHunger(hunger, maxHunger) {
    if (!this.hungerFillEl) return;
    const pct = Math.max(0, Math.min(100, (hunger / maxHunger) * 100));
    this.hungerFillEl.style.width = `${pct}%`;
    this.hungerTextEl.textContent = `🍖 ${Math.round(hunger)} / ${maxHunger}`;
  }

  renderOxygen(oxygen, maxOxygen = 100, headInWater = false) {
    if (!this.oxygenBarEl || !this.oxygenFillEl || !this.oxygenTextEl) return;
    const pct = Math.max(0, Math.min(100, (oxygen / maxOxygen) * 100));
    const show = headInWater || pct < 99.5;
    this.oxygenBarEl.classList.toggle('hidden', !show);
    this.oxygenFillEl.style.width = `${pct}%`;
    this.oxygenTextEl.textContent = `🫧 ${Math.round(pct)}%`;
  }

  renderAmmo(inventory, weapons, player) {
    if (player && this.itemsTextEl) {
      const fl = player.flashlightOn ? ' • 🔦ON' : '';
      const jp = player.hasJetpack ? ` • 🚀${Math.round(player.jetpackFuel)}%` : '';
      this.itemsTextEl.textContent = `🍖${player.cookedMeat} 🥩${player.rawMeat} [H] • 💣${weapons.grenades} [Q]${jp}${fl}`;
    }
    if (player && player.isMutant) {
      this.ammoTextEl.textContent = '☣️ ALPHA SUPER MUTANT: [L-Click] Radioactive Claw Swipe • 1.5× Speed • Super-Leap!';
    } else if (weapons && weapons.activeWeapon) {
      const def = weapons.currentDef;
      const st = weapons.currentAmmo;
      if (def.gadget === 'c4') {
        this.ammoTextEl.textContent = `🧨 Remote C4 (${st.mag}/${st.reserve}): [L-Click] Throw • [R-Click] Detonate!`;
      } else if (def.gadget === 'grapple') {
        this.ammoTextEl.textContent = `🪝 Grappling Hook: [L-Click] Grapple & Zip • [Space] Release!`;
      } else if (def.gadget === 'portalgun') {
        this.ammoTextEl.textContent = `🌀 Portal Gun: [L-Click] Blue Portal • [R-Click] Orange Portal • [X] Time-Rewind 5s!`;
      } else if (def.gadget === 'katana') {
        this.ammoTextEl.textContent = `🗡️ ${def.name}: [L-Click] Plasma Slash & Deflect • [R-Click] Cyber Dash-Strike!`;
      } else if (weapons.reloading) {
        this.ammoTextEl.textContent = `🔄 ${def.name}: RELOADING...`;
      } else {
        this.ammoTextEl.textContent = `🔫 ${def.name}: ${st.mag} / ${st.reserve} [R]`;
      }
    } else {
      const id = inventory.selectedBlock;
      const name = id !== null && BLOCK_DEFS[id] ? BLOCK_DEFS[id].name : 'Empty';
      this.ammoTextEl.textContent = `🧱 Build Mode [Slot ${inventory.selected + 1}/9]: ${name} • [R-Click] Place • [L-Click] Break • [I] 90+ Blocks`;
    }
  }

  updateCrosshair(player, weapons) {
    const scoped = weapons && weapons.isSniperScoped;
    if (this.sniperScopeEl) {
      this.sniperScopeEl.classList.toggle('visible', !!scoped);
    }
    if (this.crosshairEl) {
      this.crosshairEl.style.opacity = scoped ? '0' : '1';
      const moveSpread = player ? player.spreadFactor * 10 : 0;
      const fireSpread = weapons ? weapons.fireBloom * 14 : 0;
      const adsTighten = weapons ? weapons.adsAmount * 0.65 : 0;
      const gap = Math.max(3, Math.min(28, (6 + moveSpread + fireSpread) * (1 - adsTighten)));
      this.crosshairEl.style.setProperty('--spread', `${gap.toFixed(1)}px`);
    }
  }

  setPrompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    if (text) {
      this.promptEl.textContent = text;
      this.promptEl.classList.add('visible');
    } else {
      this.promptEl.classList.remove('visible');
    }
  }

  setFullMapVisible(visible, gpsText = '') {
    this.fullMapModalEl.classList.toggle('hidden', !visible);
    if (visible && gpsText && this.gpsCoordsEl) {
      this.gpsCoordsEl.textContent = gpsText;
    }
  }

  setCreditsVisible(visible) {
    if (this.creditsModalEl) {
      this.creditsModalEl.classList.toggle('hidden', !visible);
    }
  }

  flashHitMarker(killed = false, headshot = false) {
    this.hitMarkerEl.classList.toggle('kill', killed || headshot);
    this.hitMarkerEl.classList.add('visible');
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => this.hitMarkerEl.classList.remove('visible', 'kill'), 190);
  }

  flashDamage() {
    this.damageFlashEl.classList.add('visible');
    clearTimeout(this.damageTimer);
    this.damageTimer = setTimeout(() => this.damageFlashEl.classList.remove('visible'), 320);
  }

  flashName(text) {
    this.blockNameEl.textContent = text;
    this.blockNameEl.classList.add('visible');
    clearTimeout(this.nameTimer);
    this.nameTimer = setTimeout(() => this.blockNameEl.classList.remove('visible'), 1200);
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('visible'), 2300);
  }

  setDebug(text) {
    this.debugEl.textContent = text;
  }

  setFpsBadge(fps, qualityKey = 'fast', resScale = 1.0) {
    if (!this.fpsBadgeEl) return;
    const qLabel = String(qualityKey || 'fast').toUpperCase();
    const numFps = typeof fps === 'number' && fps > 0 ? fps : null;
    this.fpsBadgeEl.textContent = `⚡ ${numFps !== null ? numFps : '--'} FPS • ${qLabel} • ${Math.round(resScale * 100)}%`;
    this.fpsBadgeEl.classList.toggle('fps-med', numFps !== null && numFps < 50 && numFps >= 30);
    this.fpsBadgeEl.classList.toggle('fps-low', numFps !== null && numFps < 30);
  }

  setFpsVisible(show) {
    if (this.fpsBadgeEl) this.fpsBadgeEl.classList.toggle('hidden', !show);
    if (this.fpsToggleBtn) {
      this.fpsToggleBtn.textContent = show ? '📊 FPS Counter: ON' : '📊 FPS Counter: OFF';
    }
  }

  setResolutionScaleLabel(scale) {
    if (this.resScaleBtn) {
      this.resScaleBtn.textContent = `🖥️ Res Scale: ${Math.round((scale || 1) * 100)}%`;
    }
  }

  setUnderwater(on) {
    if (on === this.underwater) return;
    this.underwater = on;
    this.underwaterEl.classList.toggle('visible', on);
  }

  setModeLabel(mode) {
    this.modeBtn.textContent = mode === 'creative' ? '🎨 Mode: Creative' : '⛏️ Mode: Survival';
  }

  setQualityLabel(label) {
    this.qualityBtn.textContent = `✨ Graphics: ${label}`;
  }

  setWeatherLabel(weather) {
    if (!this.weatherBtn) return;
    const labels = { sunny: '☀️ Weather: Sunny', rain: '🌧️ Weather: Rain', storm: '⛈️ Weather: Storm' };
    this.weatherBtn.textContent = labels[weather] || '☀️ Weather: Sunny';
  }

  setRenderDistance(chunks) {
    if (this.renderDistSlider) this.renderDistSlider.value = String(chunks);
    if (this.renderDistValEl) this.renderDistValEl.textContent = `${chunks} chunks (${chunks * 16}m)`;
  }

  setSaveInfo(savedAt, meta = null) {
    if (this.loadBtn) this.loadBtn.disabled = !savedAt;
    if (this.continueWorldBtn) {
      this.continueWorldBtn.classList.toggle('hidden', !savedAt);
      if (savedAt && meta && meta.name) {
        this.continueWorldBtn.textContent = `▶️ Continue Last World (${meta.name} • ${(meta.blockCount || 0).toLocaleString()} blocks)`;
      }
    }
    if (this.saveInfoEl) {
      const m = meta || (typeof SaveSystem !== 'undefined' && SaveSystem.lastSavedMeta ? SaveSystem.lastSavedMeta() : null);
      const label = m && m.name ? `${m.name} (${(m.blockCount || 0).toLocaleString()} blocks) — ` : '';
      this.saveInfoEl.textContent = savedAt
        ? `💾 Last saved: ${label}${new Date(savedAt).toLocaleString()}`
        : 'No saved world yet. Press Ctrl+S or open 💾 Worlds to save!';
    }
  }

  /* ------------ Minecraft-Style 90+ Block Inventory (`I` Key) & Worlds Menu */

  initBlockInventoryUI() {
    if (this.buildModePillEl) {
      this.buildModePillEl.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (this.onToggleBuildMode) this.onToggleBuildMode();
      });
    }

    if (this.blockCategoryTabsEl && typeof BLOCK_CATEGORIES !== 'undefined') {
      this.blockCategoryTabsEl.innerHTML = '';
      for (const cat of BLOCK_CATEGORIES) {
        const btn = document.createElement('button');
        btn.className = 'blk-tab-btn' + (cat === this.activeCategory ? ' active' : '');
        btn.textContent = cat;
        btn.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          this.activeCategory = cat;
          this.blockCategoryTabsEl.querySelectorAll('.blk-tab-btn').forEach((b) => {
            b.classList.toggle('active', b.textContent === cat);
          });
          this.renderBlockCatalogGrid();
        });
        this.blockCategoryTabsEl.appendChild(btn);
      }
    }

    if (this.blockSearchInput) {
      this.blockSearchInput.addEventListener('input', () => {
        this.searchQuery = this.blockSearchInput.value.trim().toLowerCase();
        this.renderBlockCatalogGrid();
      });
      this.blockSearchInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          this.setBlockInventoryVisible(false, true);
        }
      });
    }

    if (this.controlsSearchInput && this.controlsModalEl) {
      this.controlsSearchInput.addEventListener('input', () => {
        const q = this.controlsSearchInput.value.trim().toLowerCase();
        this.controlsModalEl.querySelectorAll('.ctrl-table tbody tr').forEach((tr) => {
          const text = tr.textContent.toLowerCase();
          tr.style.display = (!q || text.includes(q)) ? '' : 'none';
        });
        this.controlsModalEl.querySelectorAll('.ctrl-cat-box').forEach((box) => {
          const anyVisible = Array.from(box.querySelectorAll('tbody tr')).some((tr) => tr.style.display !== 'none');
          box.style.display = anyVisible ? '' : 'none';
        });
      });
      this.controlsSearchInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || e.code === 'F1') {
          e.preventDefault();
          this.setControlsModalVisible(false, true);
        }
      });
    }

    this.renderBlockCatalogGrid();
  }

  setControlsModalVisible(visible, relock = false) {
    if (!this.controlsModalEl) return;
    this.controlsModalOpen = !!visible;
    this.controlsModalEl.classList.toggle('hidden', !this.controlsModalOpen);
    if (this.controlsModalOpen && this.controlsSearchInput) {
      this.controlsSearchInput.value = '';
      this.controlsModalEl.querySelectorAll('.ctrl-table tbody tr, .ctrl-cat-box').forEach((el) => {
        el.style.display = '';
      });
    } else if (!this.controlsModalOpen && relock && this.onRequestPointerLock) {
      this.onRequestPointerLock();
    }
  }

  setBlockInventoryVisible(visible, relock = false) {
    if (!this.blockModalEl) return;
    this.blockModalOpen = !!visible;
    this.blockModalEl.classList.toggle('hidden', !this.blockModalOpen);
    if (this.blockModalOpen) {
      if (this._lastInventory) {
        this.pickedCatalogBlockId = this._lastInventory.selectedBlock || BLOCK.GRASS;
        this.renderBlockModalHotbar(this._lastInventory);
      }
      this.renderBlockCatalogGrid();
    } else if (relock && this.onRequestPointerLock) {
      this.onRequestPointerLock();
    }
  }

  renderBlockCatalogGrid() {
    if (!this.blockCatalogGridEl || typeof PLACEABLE_BLOCKS === 'undefined') return;
    this.blockCatalogGridEl.innerHTML = '';

    const filtered = PLACEABLE_BLOCKS.filter((id) => {
      const def = BLOCK_DEFS[id];
      if (!def) return false;
      if (this.activeCategory !== 'All' && def.category !== this.activeCategory) return false;
      if (this.searchQuery) {
        const hay = `${def.name} ${def.category || ''}`.toLowerCase();
        if (!hay.includes(this.searchQuery)) return false;
      }
      return true;
    });

    if (this.blockCountBadgeEl) {
      this.blockCountBadgeEl.textContent = `${filtered.length} / ${PLACEABLE_BLOCKS.length} Blocks`;
    }

    for (const id of filtered) {
      const def = BLOCK_DEFS[id];
      const card = document.createElement('div');
      card.className = 'blk-card' + (this.pickedCatalogBlockId === id ? ' picked' : '');
      card.title = `${def.name} • [${def.category}]\nClick: Assign to active slot • Drag to any slot 1–9 • Double-Click: Equip & Build`;
      card.draggable = true;

      const img = new Image();
      img.src = this.icon(id);
      img.draggable = false;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'blk-card-name';
      nameSpan.textContent = def.name;

      card.append(img, nameSpan);

      card.addEventListener('dragstart', (e) => {
        this.pickedCatalogBlockId = id;
        if (e.dataTransfer) e.dataTransfer.setData('text/plain', String(id));
      });

      card.addEventListener('click', (e) => {
        e.stopPropagation();
        this.pickedCatalogBlockId = id;
        if (this.onEquipCatalogBlock && this._lastInventory) {
          this.onEquipCatalogBlock(id, this._lastInventory.selected, false);
        }
        this.renderBlockCatalogGrid();
      });

      card.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        this.pickedCatalogBlockId = id;
        if (this.onEquipCatalogBlock && this._lastInventory) {
          this.onEquipCatalogBlock(id, this._lastInventory.selected, true);
        }
        this.setBlockInventoryVisible(false, true);
      });

      this.blockCatalogGridEl.appendChild(card);
    }
  }

  renderBlockModalHotbar(inventory) {
    if (!this.blockModalHotbarEl || !inventory) return;
    this.blockModalHotbarEl.innerHTML = '';

    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const s = inventory.slots[i];
      const slot = document.createElement('div');
      slot.className = 'slot modal-hotbar-slot' + (i === inventory.selected ? ' selected' : '');
      const bName = s && BLOCK_DEFS[s.id] ? BLOCK_DEFS[s.id].name : 'Empty';
      slot.title = `Slot ${i + 1}: ${bName} (Click or Drop block here to assign)`;

      const img = new Image();
      if (s && BLOCK_DEFS[s.id]) {
        img.src = this.icon(s.id);
      }
      img.draggable = false;

      const key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(i + 1);

      const label = document.createElement('span');
      label.className = 'modal-slot-name';
      label.textContent = bName;

      slot.append(img, key, label);

      slot.addEventListener('dragover', (e) => {
        e.preventDefault();
        slot.classList.add('drag-over');
      });
      slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
      slot.addEventListener('drop', (e) => {
        e.preventDefault();
        slot.classList.remove('drag-over');
        const droppedId = Number(e.dataTransfer ? e.dataTransfer.getData('text/plain') : this.pickedCatalogBlockId);
        if (BLOCK_DEFS[droppedId] && this.onEquipCatalogBlock) {
          this.onEquipCatalogBlock(droppedId, i, false);
        }
      });

      slot.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.pickedCatalogBlockId && this.onEquipCatalogBlock) {
          this.onEquipCatalogBlock(this.pickedCatalogBlockId, i, false);
        }
      });

      this.blockModalHotbarEl.appendChild(slot);
    }
  }

  setWorldsModalVisible(visible) {
    if (!this.worldsModalEl) return;
    this.worldsModalOpen = !!visible;
    this.worldsModalEl.classList.toggle('hidden', !this.worldsModalOpen);
    if (this.worldsModalOpen) {
      this.refreshWorldsList();
    }
  }

  async refreshWorldsList(activeWorldId = null) {
    if (!this.worldsListEl || typeof SaveSystem === 'undefined') return;
    const list = await SaveSystem.listWorlds();
    if (list.length === 0) {
      this.worldsListEl.innerHTML = '<div class="worlds-empty">No saved worlds yet. Click <strong>💾 Quick Save Now</strong> or create a named world above!</div>';
      return;
    }

    this.worldsListEl.innerHTML = list.map((w) => {
      const dateStr = new Date(w.updatedAt).toLocaleString();
      const isCurrent = activeWorldId && w.id === activeWorldId;
      return `
        <div class="world-slot-card ${isCurrent ? 'active-world' : ''}">
          <div class="world-slot-info">
            <div class="world-slot-title">🌍 <strong>${w.name}</strong> ${isCurrent ? '<span class="world-active-tag">ACTIVE</span>' : ''}</div>
            <div class="world-slot-meta">🧱 <strong>${(w.blockCount || 0).toLocaleString()}</strong> custom blocks • 🌱 Seed: <code>${w.worldSeed}</code> • 🕒 ${dateStr}</div>
          </div>
          <div class="world-slot-actions">
            <button data-world-action="load" data-world-id="${w.id}" class="ws-load-btn">📂 Load</button>
            <button data-world-action="overwrite" data-world-id="${w.id}" class="ws-save-btn">💾 Overwrite</button>
            <button data-world-action="export" data-world-id="${w.id}">⬇️ Export</button>
            <button data-world-action="delete" data-world-id="${w.id}" class="ws-del-btn">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    this.worldsListEl.querySelectorAll('[data-world-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.getAttribute('data-world-action');
        const id = btn.getAttribute('data-world-id');
        if (this.onWorldSlotAction) this.onWorldSlotAction(action, id);
      });
    });
  }

  showOverlay(paused) {
    this.overlayTitleEl.textContent = paused ? 'Paused' : 'VoxelCraft';
    this.overlaySubtitleEl.textContent = paused
      ? 'Take a breather.'
      : 'Infinite Open World • Mysterious Landmarks • 6 Guns & RPG • Aircraft';
    this.playBtn.textContent = paused ? 'Resume' : 'Click to Play';
    this.overlayEl.classList.remove('hidden');
  }

  hideOverlay() {
    this.overlayEl.classList.add('hidden');
  }
}
