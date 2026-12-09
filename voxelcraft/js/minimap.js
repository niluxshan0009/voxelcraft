/* ==========================================================================
   minimap.js – Infinite-world circular radar + Fog-of-War Full-Screen GPS
                Explorer Map (M key) with clickable 3D Sky Waypoint placement
   ========================================================================== */
'use strict';

class Minimap {
  constructor(canvas, fullCanvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.fullCanvas = fullCanvas;
    this.fullCtx = fullCanvas ? fullCanvas.getContext('2d') : null;
    this.world = world;
    this.scale = 1.65;
    this.fullMapOpen = false;
    this.fullMapSpan = 480; // blocks shown across the full-screen map

    // Per-chunk 16x16 cached map tiles ("cx,cz" -> HTMLCanvasElement)
    // Automatically reveals terrain as chunks are explored!
    this.chunkTiles = new Map();
    this.onSelectWaypoint = null;

    if (this.fullCanvas) {
      this.fullCanvas.addEventListener('mousedown', (e) => this.handleFullMapClick(e));
    }
  }

  rebuild() {
    this.chunkTiles.clear();
    for (const [, ch] of this.world.chunks) {
      this.buildChunkTile(ch.cx, ch.cz);
    }
  }

  buildChunkTile(cx, cz) {
    const key = `${cx},${cz}`;
    const chunk = this.world.chunks.get(key);
    if (!chunk) return null;

    let tile = this.chunkTiles.get(key);
    if (!tile) {
      tile = document.createElement('canvas');
      tile.width = CHUNK_SIZE;
      tile.height = CHUNK_SIZE;
      this.chunkTiles.set(key, tile);
    }
    const tCtx = tile.getContext('2d');
    const img = tCtx.createImageData(CHUNK_SIZE, CHUNK_SIZE);
    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;

    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = x0 + lx, z = z0 + lz;
        const y = this.world.getSurfaceHeight(x, z);
        const id = y >= 0 ? this.world.getBlock(x, y, z) : BLOCK.AIR;
        const rgb = id && BLOCK_DEFS[id] ? BLOCK_DEFS[id].mapColor : [40, 50, 65];

        let f = 1.0;
        if (id === BLOCK.WATER) {
          f = 0.92;
        } else {
          f = Math.max(0.55, Math.min(1.35, 0.78 + (y - WATER_LEVEL) * 0.024));
        }

        const i = (lz * CHUNK_SIZE + lx) * 4;
        img.data[i]     = Math.min(255, rgb[0] * f);
        img.data[i + 1] = Math.min(255, rgb[1] * f);
        img.data[i + 2] = Math.min(255, rgb[2] * f);
        img.data[i + 3] = 255;
      }
    }
    tCtx.putImageData(img, 0, 0);
    return tile;
  }

  updateColumn(x, z) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    this.buildChunkTile(cx, cz);
  }

  /** Ensure all currently loaded chunks have map tiles cached (reveals fog-of-war). */
  syncExploredChunks() {
    for (const [key, ch] of this.world.chunks) {
      if (!this.chunkTiles.has(key)) {
        this.buildChunkTile(ch.cx, ch.cz);
      }
    }
  }

  handleFullMapClick(e) {
    if (!this.fullCanvas || !this.onSelectWaypoint) return;
    const rect = this.fullCanvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const span = this.fullMapSpan;
    const centerX = this.lastCenter ? this.lastCenter.x : 0;
    const centerZ = this.lastCenter ? this.lastCenter.z : 0;
    const wx = Math.round(centerX + (nx - 0.5) * span);
    const wz = Math.round(centerZ + (nz - 0.5) * span);

    // Snap to a landmark if clicked within 16 blocks of its pin
    let picked = { name: `Waypoint (${wx}, ${wz})`, x: wx, z: wz };
    if (this.world.landmarks) {
      for (const lm of this.world.landmarks) {
        if (Math.hypot(lm.x - wx, lm.z - wz) <= 18) {
          picked = { name: lm.name, x: lm.x, z: lm.z };
          break;
        }
      }
    }
    this.onSelectWaypoint(picked);
  }

  draw(player, mobs, daylight, vehicles = [], waypoint = null, remotePlayers = null, airDrops = [], pings = []) {
    this.syncExploredChunks();
    this.drawCornerRadar(player, mobs, daylight, vehicles, waypoint, remotePlayers, airDrops, pings);
    if (this.fullMapOpen && this.fullCtx) {
      this.drawFullMap(player, mobs, vehicles, waypoint, remotePlayers, airDrops, pings);
    }
  }

  drawCornerRadar(player, mobs, daylight, vehicles, waypoint, remotePlayers = null, airDrops = [], pings = []) {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const r = size / 2;
    const p = player.position;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#121923';
    ctx.fillRect(0, 0, size, size);

    ctx.imageSmoothingEnabled = false;
    ctx.translate(r, r);
    ctx.scale(this.scale, this.scale);
    ctx.translate(-p.x, -p.z);

    // Draw nearby explored chunk tiles
    const pcx = Math.floor(p.x / CHUNK_SIZE);
    const pcz = Math.floor(p.z / CHUNK_SIZE);
    const chunkRad = 5;
    for (let dz = -chunkRad; dz <= chunkRad; dz++) {
      for (let dx = -chunkRad; dx <= chunkRad; dx++) {
        const tile = this.chunkTiles.get(`${pcx + dx},${pcz + dz}`);
        if (tile) {
          ctx.drawImage(tile, (pcx + dx) * CHUNK_SIZE, (pcz + dz) * CHUNK_SIZE);
        }
      }
    }

    // Animal & zombie blips
    for (const mob of mobs) {
      if (mob.dead) continue;
      ctx.fillStyle = MOB_TYPES[mob.type].mapColor;
      const s = MOB_TYPES[mob.type].hostile ? 2.4 : 1.7;
      ctx.fillRect(mob.position.x - s / 2, mob.position.z - s / 2, s, s);
    }

    // Aircraft blips
    for (const v of vehicles) {
      ctx.fillStyle = '#33eeff';
      ctx.fillRect(v.position.x - 2, v.position.z - 2, 4, 4);
    }

    // Connected Multiplayer Friends blips
    if (remotePlayers) {
      for (const [, rp] of remotePlayers) {
        ctx.fillStyle = '#5ce080';
        ctx.fillRect(rp.position.x - 2.5, rp.position.z - 2.5, 5, 5);
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (daylight < 1) {
      ctx.fillStyle = `rgba(0, 0, 25, ${(1 - daylight) * 0.42})`;
      ctx.fillRect(0, 0, size, size);
    }

    // Radar rim pins for landmarks, active Waypoint, Supply Air Drops & 3D Pings
    const pins = [...(this.world.landmarks || [])];
    if (waypoint) pins.push({ name: waypoint.name, color: '#00ffff', x: waypoint.x, z: waypoint.z, isWaypoint: true });
    if (airDrops) {
      for (const ad of airDrops) pins.push({ name: 'Air Drop', color: '#ff3333', x: ad.x, z: ad.z, isWaypoint: true });
    }
    if (pings) {
      for (const pg of pings) pins.push({ name: pg.name, color: '#00ffcc', x: pg.x, z: pg.z, isWaypoint: true });
    }

    for (const lm of pins) {
      const dx = (lm.x - p.x) * this.scale;
      const dz = (lm.z - p.z) * this.scale;
      const dist = Math.hypot(dx, dz);
      const maxR = r - 11;
      const clamped = dist > maxR ? maxR / dist : 1;
      const sx = r + dx * clamped;
      const sz = r + dz * clamped;

      ctx.beginPath();
      ctx.arc(sx, sz, lm.isWaypoint ? 6 : dist > maxR ? 4.2 : 5.2, 0, Math.PI * 2);
      ctx.fillStyle = lm.color || '#ffd54a';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
    }

    // Player heading arrow
    ctx.translate(r, r);
    ctx.rotate(-player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5555';
    ctx.fillText('N', r, 13);
  }

  /** Renders the full-screen Explorer GPS Map with Fog-of-War & clickable Waypoints. */
  drawFullMap(player, mobs, vehicles, waypoint = null, remotePlayers = null, airDrops = [], pings = []) {
    const ctx = this.fullCtx;
    const cw = this.fullCanvas.width;
    const ch = this.fullCanvas.height;
    const span = this.fullMapSpan;
    const centerX = Math.round(player.position.x / 32) * 32;
    const centerZ = Math.round(player.position.z / 32) * 32;
    this.lastCenter = { x: centerX, y: 0, z: centerZ };

    const toScreenX = (wx) => ((wx - centerX) / span + 0.5) * cw;
    const toScreenZ = (wz) => ((wz - centerZ) / span + 0.5) * ch;
    const tileScreenW = (CHUNK_SIZE / span) * cw;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e151f';
    ctx.fillRect(0, 0, cw, ch);

    // Draw all explored chunk tiles (Fog-of-War reveal!)
    ctx.imageSmoothingEnabled = false;
    for (const [key, tile] of this.chunkTiles) {
      const [cxStr, czStr] = key.split(',');
      const wx = Number(cxStr) * CHUNK_SIZE;
      const wz = Number(czStr) * CHUNK_SIZE;
      const sx = toScreenX(wx);
      const sz = toScreenZ(wz);
      if (sx + tileScreenW < 0 || sz + tileScreenW < 0 || sx > cw || sz > ch) continue;
      ctx.drawImage(tile, sx, sz, Math.ceil(tileScreenW), Math.ceil(tileScreenW));
    }

    // Tactical coordinate grid lines every 64m
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    const startGridX = Math.floor((centerX - span / 2) / 64) * 64;
    const startGridZ = Math.floor((centerZ - span / 2) / 64) * 64;
    for (let gx = startGridX; gx <= centerX + span / 2; gx += 64) {
      const sx = toScreenX(gx);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, ch); ctx.stroke();
    }
    for (let gz = startGridZ; gz <= centerZ + span / 2; gz += 64) {
      const sz = toScreenZ(gz);
      ctx.beginPath(); ctx.moveTo(0, sz); ctx.lineTo(cw, sz); ctx.stroke();
    }

    // Animal & zombie dots
    for (const mob of mobs) {
      if (mob.dead) continue;
      ctx.fillStyle = MOB_TYPES[mob.type].mapColor;
      ctx.fillRect(toScreenX(mob.position.x) - 2, toScreenZ(mob.position.z) - 2, 4, 4);
    }

    // Aircraft markers
    for (const v of vehicles) {
      const vx = toScreenX(v.position.x), vz = toScreenZ(v.position.z);
      ctx.fillStyle = '#33eeff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(vx, vz, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Labeled landmark pins
    ctx.font = 'bold 11.5px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    if (this.world.landmarks) {
      for (const lm of this.world.landmarks) {
        const lx = toScreenX(lm.x), lz = toScreenZ(lm.z);
        if (lx < -40 || lz < -40 || lx > cw + 40 || lz > ch + 40) continue;

        ctx.beginPath();
        ctx.arc(lx, lz, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = lm.color || '#ffd54a';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();

        const label = `${lm.icon || ''} ${lm.name}`;
        const tw = ctx.measureText(label).width + 10;
        const below = lm.name === 'Helipad/Runway' || lm.name === 'Village & Windmill';
        const boxY = below ? lz + 8 : lz - 24;
        const textY = below ? lz + 20 : lz - 12;
        ctx.fillStyle = 'rgba(12, 16, 22, 0.86)';
        ctx.fillRect(lx - tw / 2, boxY, tw, 15);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, lx, textY);
      }
    }

    // Active 3D Sky Waypoint Target marker
    if (waypoint) {
      const wx = toScreenX(waypoint.x), wz = toScreenZ(waypoint.z);
      ctx.beginPath();
      ctx.arc(wx, wz, 11, 0, Math.PI * 2);
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#00ffff';
      ctx.fillText(`🎯 ${waypoint.name}`, wx, wz + 23);
    }

    // Connected Multiplayer Friends on Full-Screen GPS Map
    if (remotePlayers) {
      for (const [, rp] of remotePlayers) {
        const rx = toScreenX(rp.position.x), rz = toScreenZ(rp.position.z);
        ctx.beginPath();
        ctx.arc(rx, rz, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#5ce080';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5ce080';
        ctx.fillText(`👤 ${rp.name}`, rx, rz - 12);
      }
    }

    // Supply Air Drops & 3D Pings on Full-Screen GPS Map
    if (airDrops) {
      for (const ad of airDrops) {
        const ax = toScreenX(ad.x), az = toScreenZ(ad.z);
        ctx.fillStyle = '#ff4444';
        ctx.fillText('📦 Air Drop', ax, az - 10);
      }
    }
    if (pings) {
      for (const pg of pings) {
        const px2 = toScreenX(pg.x), pz2 = toScreenZ(pg.z);
        ctx.fillStyle = '#00ffcc';
        ctx.fillText(`📍 ${pg.name}`, px2, pz2 - 10);
      }
    }

    // Player heading arrow
    const px = toScreenX(player.position.x), pz = toScreenZ(player.position.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.rotate(-player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = '#ff3b30';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
