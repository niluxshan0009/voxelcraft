/* ==========================================================================
   structures.js – Infinite-world structure & landmark builders:
     - Furnished Player Home at (0,0) with "Built by Nilukshan" wall plaque
     - Airfield (Helipad & Runway)
     - Expanded Abandoned Metropolis (Skyscrapers, Collapsed Overpass Bridge,
       Gas Station, Factory, Ruined Stadium/Mall, and "NILUKSHAN" Billboard)
     - Crashed Alien UFO & Glowing Crystal Crater
     - Ancient Desert Pyramid & Ruins with inner Treasure Chamber
     - Floating Sky Island with Waterfall & glowing Crystal Trees
     - Secret Underground Military Bunker with stairs & subterranean rooms
     - Giant Medieval Stone Fortress with roof banners
     - Rural Village & Windmill, Suspension Bridge, Coastal Lighthouse, and
       Ancient Obelisk / Stonehenge Rings (plus procedural infinite regions)
   ========================================================================== */
'use strict';

const StructureBuilder = (() => {
  function prepareSite(world, cx, floorY, cz, rx, rz, clearH, topBlock = BLOCK.GRASS) {
    for (let dx = -rx; dx <= rx; dx++) {
      for (let dz = -rz; dz <= rz; dz++) {
        const x = cx + dx, z = cz + dz;
        for (let y = floorY + 1; y <= floorY + clearH; y++) world.setBlockRaw(x, y, z, BLOCK.AIR);
        for (let y = floorY; y >= floorY - 5 && y > 1; y--) {
          world.setBlockRaw(x, y, z, y === floorY ? topBlock : BLOCK.DIRT);
        }
      }
    }
  }

  function fillBox(world, x0, y0, z0, x1, y1, z1, id) {
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) world.setBlockRaw(x, y, z, id);
      }
    }
  }

  /* ------------------------------------------------ 1. Furnished Player Home */

  function buildPlayerHome(world, cx, floorY, cz) {
    const RX = 8, RZ = 6, H = 5;
    prepareSite(world, cx, floorY, cz + 1, RX + 3, RZ + 4, H + 6, BLOCK.GRASS);

    fillBox(world, cx - RX - 1, floorY, cz - RZ - 1, cx + RX + 1, floorY, cz + RZ + 2, BLOCK.COBBLESTONE);
    fillBox(world, cx - RX, floorY, cz - RZ, cx + RX, floorY, cz + RZ, BLOCK.PLANKS);
    fillBox(world, cx - 1, floorY, cz + RZ + 1, cx + 1, floorY, cz + RZ + 4, BLOCK.COBBLESTONE);

    for (let dy = 1; dy <= H; dy++) {
      for (let dx = -RX; dx <= RX; dx++) {
        for (let dz = -RZ; dz <= RZ; dz++) {
          const ex = Math.abs(dx) === RX, ez = Math.abs(dz) === RZ;
          if (!ex && !ez) continue;
          const pillar = (ex && ez) || (ez && Math.abs(dx) === 3) || (ex && dz === 0);
          let id = pillar ? BLOCK.WOOD : dy === 1 ? BLOCK.COBBLESTONE : (dx > 2 && dz === -RZ) ? BLOCK.BRICK : BLOCK.CONCRETE;

          const frontWin = dz === RZ && Math.abs(dx) >= 4 && Math.abs(dx) <= 6 && dy >= 2 && dy <= 4;
          const backWin = dz === -RZ && dx >= -6 && dx <= 1 && Math.abs(dx) !== 3 && dy >= 2 && dy <= 4;
          const sideWin = ex && Math.abs(dz) >= 2 && Math.abs(dz) <= 4 && dy >= 2 && dy <= 4;
          if (frontWin || backWin || sideWin) id = BLOCK.GLASS;

          world.setBlockRaw(cx + dx, floorY + dy, cz + dz, id);
        }
      }
    }

    for (let dz = -RZ + 1; dz <= -1; dz++) {
      world.setBlockRaw(cx - 2, floorY + 1, cz + dz, BLOCK.PLANKS);
      if (dz < -2) {
        world.setBlockRaw(cx - 2, floorY + 2, cz + dz, BLOCK.GLASS);
        world.setBlockRaw(cx - 2, floorY + 3, cz + dz, BLOCK.PLANKS);
      }
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = 1; dy <= 3; dy++) world.setBlockRaw(cx + dx, floorY + dy, cz + RZ, BLOCK.AIR);
    }
    world.setBlockRaw(cx - 2, floorY + 3, cz + RZ, BLOCK.LANTERN);
    world.setBlockRaw(cx + 2, floorY + 3, cz + RZ, BLOCK.LANTERN);

    fillBox(world, cx - RX - 1, floorY + H + 1, cz - RZ - 1, cx + RX + 1, floorY + H + 1, cz + RZ + 1, BLOCK.WOOD);
    fillBox(world, cx - RX + 1, floorY + H + 2, cz - RZ + 1, cx + RX - 1, floorY + H + 2, cz + RZ - 1, BLOCK.PLANKS);
    fillBox(world, cx - 2, floorY + H + 1, cz - 1, cx + 2, floorY + H + 2, cz + 1, BLOCK.GLASS);

    for (const [lx, lz] of [[-5, -3], [-5, 3], [0, -3], [5, -3], [5, 3]]) {
      world.setBlockRaw(cx + lx, floorY + H, cz + lz, BLOCK.LANTERN);
    }
    world.setBlockRaw(cx - RX + 1, floorY + 1, cz + RZ - 1, BLOCK.LANTERN);
    world.setBlockRaw(cx + RX - 1, floorY + 1, cz + RZ - 1, BLOCK.LANTERN);

    world.homeOrigin = { x: cx, y: floorY, z: cz };
    world.homeInteractables = [
      { kind: 'bed', name: 'Bed (Sleep to Morning & Heal)', x: cx - 5.5, y: floorY + 1, z: cz - 3.8, radius: 3.0 },
      { kind: 'stove', name: 'Kitchen Stove (Cook Raw Meat)', x: cx + 5.2, y: floorY + 1, z: cz - 4.4, radius: 3.2 },
      { kind: 'rack', name: 'Weapon Display Rack (Refill Ammo & Grenades)', x: cx + 7.1, y: floorY + 2, z: cz - 0.5, radius: 3.0 },
      { kind: 'chest', name: 'Storage Chest (Restock Supplies)', x: cx + 6.8, y: floorY + 1, z: cz + 3.2, radius: 3.0 },
      { kind: 'plaque', name: '"Built by Nilukshan" Creator Plaque', x: cx - 1.5, y: floorY + 2, z: cz - 0.5, radius: 2.8 },
      { kind: 'pc', name: 'Nilukshan Dev PC Desk', x: cx - 6.8, y: floorY + 1.5, z: cz + 0.5, radius: 2.5 },
      { kind: 'tv', name: 'Widescreen Living Room TV', x: cx - 3.5, y: floorY + 1.8, z: cz + 4.8, radius: 2.8 },
    ];
  }

  /**
   * Creates 3D furniture inside the Player Home + the framed "Built by Nilukshan"
   * wall plaques AND the giant Abandoned City "NILUKSHAN" rooftop billboard.
   */
  function createHomeFurnitureMesh(homeOrigin, cityOrigin = null) {
    const group = new THREE.Group();
    if (!homeOrigin) return group;
    group.position.set(homeOrigin.x + 0.5, homeOrigin.y + 1, homeOrigin.z + 0.5);

    const matCache = new Map();
    const getMat = (color, emissive = 0x000000) => {
      const key = `${color}-${emissive}`;
      if (!matCache.has(key)) {
        matCache.set(key, new THREE.MeshLambertMaterial({ color, emissive }));
      }
      return matCache.get(key);
    };

    const box = (w, h, l, color, x, y, z, emissive = 0x000000) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), getMat(color, emissive));
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };

    // 1. Area Rugs
    box(4.6, 0.04, 3.6, 0x8f2929, -3.5, 0, 2.2);
    box(3.8, 0.05, 2.8, 0xd4a34a, -3.5, 0, 2.2);
    box(3.0, 0.06, 2.0, 0x751f1f, -3.5, 0, 2.2);
    box(3.4, 0.04, 2.6, 0x2c567a, -5.2, 0, -3.4);

    // 2. Bed
    box(2.4, 0.35, 3.0, 0x6e4726, -5.8, 0, -3.8);
    box(2.4, 1.15, 0.22, 0x57371c, -5.8, 0, -5.2);
    box(2.2, 0.25, 2.8, 0xf2efe9, -5.8, 0.35, -3.75);
    box(2.24, 0.27, 2.0, 0xc82828, -5.8, 0.36, -3.35);
    box(0.85, 0.16, 0.55, 0xffffff, -6.3, 0.6, -4.75);
    box(0.85, 0.16, 0.55, 0xffffff, -5.3, 0.6, -4.75);

    // 3. Bookshelves
    box(2.6, 3.6, 0.7, 0x6b4423, -0.3, 0, -5.4);
    const bookColors = [0xc93434, 0x2e6eb8, 0x389c4c, 0xd49b2a, 0x7b3fa8];
    for (let row = 0; row < 4; row++) {
      box(2.4, 0.08, 0.74, 0x4d3017, -0.3, 0.1 + row * 0.88, -5.38);
      for (let b = 0; b < 7; b++) {
        const col = bookColors[(row * 3 + b) % bookColors.length];
        box(0.26, 0.58, 0.55, col, -1.3 + b * 0.33, 0.18 + row * 0.88, -5.32);
      }
    }

    // 4. PC Desk & Gaming Chair
    box(1.1, 0.82, 2.6, 0x784e2a, -7.1, 0, 0.3);
    box(0.16, 0.8, 0.38, 0x1e2229, -7.2, 0.82, 0.3);
    box(0.12, 0.85, 1.45, 0x181c22, -7.12, 1.08, 0.3);
    box(0.08, 0.75, 1.35, 0x38d4ff, -7.08, 1.13, 0.3, 0x1a7a99);
    box(0.32, 0.04, 0.65, 0x2a2f37, -6.78, 0.82, 0.25);
    box(0.18, 0.04, 0.14, 0x2a2f37, -6.78, 0.82, 0.78);
    box(0.45, 0.62, 0.48, 0x1d2128, -7.1, 0.82, -0.68);
    box(0.05, 0.52, 0.06, 0x33ffaa, -6.86, 0.87, -0.68, 0x22aa77);
    box(0.65, 0.5, 0.65, 0x22262e, -5.9, 0, 0.3);
    box(0.65, 0.85, 0.14, 0xd93636, -5.62, 0.5, 0.3);

    // 5. Living Room Sectional Sofa & Widescreen TV
    box(3.4, 0.45, 1.15, 0x3a495c, -3.5, 0, 1.25);
    box(3.4, 0.65, 0.28, 0x2e3b4b, -3.5, 0.45, 0.82);
    box(0.28, 0.4, 1.15, 0x2e3b4b, -5.06, 0.45, 1.25);
    box(0.28, 0.4, 1.15, 0x2e3b4b, -1.94, 0.45, 1.25);
    box(1.8, 0.4, 0.9, 0x5c3c22, -3.5, 0, 2.75);
    box(3.2, 0.62, 0.75, 0x45311d, -3.5, 0, 5.15);
    box(0.4, 0.35, 0.25, 0x1e2228, -3.5, 0.62, 5.2);
    box(2.7, 1.45, 0.14, 0x14171c, -3.5, 0.92, 5.2);
    box(2.52, 1.28, 0.06, 0x44a8ff, -3.5, 1.0, 5.14, 0x1c5288);

    // 6. Kitchen with Fridge, Stove & Countertop
    box(1.2, 2.45, 1.15, 0xdce3eb, 6.7, 0, -4.9);
    box(1.24, 0.06, 1.18, 0x88929e, 6.7, 1.4, -4.9);
    box(0.08, 0.7, 0.08, 0x555d66, 6.18, 1.55, -4.28);
    box(0.08, 0.7, 0.08, 0x555d66, 6.18, 0.55, -4.28);

    box(1.3, 1.0, 1.1, 0x2e333b, 5.2, 0, -4.95);
    box(1.1, 0.55, 0.06, 0x15181c, 5.2, 0.2, -4.38);
    for (const [bx, bz] of [[4.9, -5.2], [5.5, -5.2], [4.9, -4.7], [5.5, -4.7]]) {
      box(0.32, 0.05, 0.32, 0xff5522, bx, 1.0, bz, 0xaa2200);
    }
    box(1.35, 0.3, 1.1, 0x9aa3ad, 5.2, 2.25, -4.95);

    box(2.4, 1.0, 1.1, 0x7c532e, 3.2, 0, -4.95);
    box(2.46, 0.1, 1.16, 0xe2e6eb, 3.2, 1.0, -4.95);
    box(0.85, 0.12, 0.65, 0x8a94a0, 3.2, 1.02, -4.95);

    // 7. Dining Table & 4 Chairs
    box(2.6, 0.12, 1.7, 0x855830, 3.8, 0.82, 0.2);
    for (const [lx, lz] of [[2.7, -0.5], [4.9, -0.5], [2.7, 0.9], [4.9, 0.9]]) {
      box(0.16, 0.82, 0.16, 0x5e3d20, lx, 0, lz);
    }
    box(0.32, 0.36, 0.32, 0xffdd77, 3.8, 0.94, 0.2, 0xaa7722);
    for (const [cx, cz, backZ] of [[3.1, -1.05, -1.3], [4.5, -1.05, -1.3], [3.1, 1.45, 1.7], [4.5, 1.45, 1.7]]) {
      box(0.55, 0.48, 0.55, 0x6e4725, cx, 0, cz);
      box(0.55, 0.55, 0.12, 0x6e4725, cx, 0.48, backZ);
    }

    // 8. Weapon Display Rack
    box(0.18, 1.8, 2.8, 0x4a311b, 7.35, 0.9, -0.8);
    box(0.14, 0.18, 1.35, 0x3b424c, 7.22, 2.15, -0.8);
    box(0.14, 0.16, 1.25, 0x8c582b, 7.22, 1.65, -0.8);
    box(0.14, 0.16, 0.55, 0xd4dce6, 7.22, 1.18, -0.8);

    // 9. Two Storage Chests
    for (const cz of [2.4, 3.8]) {
      box(0.85, 0.55, 1.05, 0x8c5828, 6.9, 0, cz);
      box(0.88, 0.26, 1.08, 0x9e6530, 6.9, 0.55, cz);
      box(0.12, 0.22, 0.2, 0xffcc33, 6.44, 0.46, cz);
    }

    // 10. Official "Built by Nilukshan" Framed Wall Plaques inside the Player Home
    const plaqueTex = TextureFactory.createSignTexture(
      ['BUILT BY NILUKSHAN', 'VOXELCRAFT CREATOR • 2026'],
      { width: 512, height: 192, bg: '#161d26', border: '#f0b840', color: '#ffe07d', subColor: '#8fd16a' }
    );
    const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });

    // Plaque above the interior entrance divider & above the PC desk
    box(2.5, 1.05, 0.12, 0x4d3118, 1.5, 2.2, -5.38);
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.86), plaqueMat);
    p1.position.set(1.5, 2.72, -5.30);
    group.add(p1);

    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.78), plaqueMat);
    p2.position.set(-7.35, 2.55, 0.3);
    p2.rotation.y = Math.PI / 2;
    group.add(p2);

    // Exterior front porch welcome sign ("NILUKSHAN RESIDENCE")
    const porchSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.85), plaqueMat);
    porchSign.position.set(0, 3.55, 6.08);
    group.add(porchSign);

    // 11. Abandoned City Giant Rooftop Billboard & Central Monument Plaque ("NILUKSHAN")
    if (cityOrigin) {
      const dx = cityOrigin.x - homeOrigin.x;
      const dy = cityOrigin.y - homeOrigin.y;
      const dz = cityOrigin.z - homeOrigin.z;

      const billTex = TextureFactory.createSignTexture(
        ['NILUKSHAN', 'CREATED BY NILUKSHAN • 2026'],
        { width: 640, height: 220, bg: '#141922', border: '#ff9922', color: '#ffffff', subColor: '#ffcc44', weathered: true }
      );
      const billMat = new THREE.MeshBasicMaterial({ map: billTex, side: THREE.DoubleSide });

      // Giant rooftop billboard atop the central skyscraper
      const billBoard = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 4.0), billMat);
      billBoard.position.set(dx + 12, dy + 26.5, dz - 7);
      group.add(billBoard);

      // Central plaza stone monument plaque in the Abandoned City
      const monPlaque = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.75), billMat);
      monPlaque.position.set(dx, dy + 2.3, dz + 2.58);
      group.add(monPlaque);
    }

    return group;
  }

  /* ------------------------------------------- 2. Helipad & Runway Airfield */

  function buildAirfield(world, cx, floorY, cz) {
    prepareSite(world, cx, floorY, cz, 14, 28, 14, BLOCK.GRASS);

    const hx = cx + 7, hz = cz - 14;
    fillBox(world, hx - 6, floorY, hz - 6, hx + 6, floorY, hz + 6, BLOCK.COBBLESTONE);
    fillBox(world, hx - 5, floorY, hz - 5, hx + 5, floorY, hz + 5, BLOCK.ASPHALT);
    for (let dz = -3; dz <= 3; dz++) {
      world.setBlockRaw(hx - 2, floorY, hz + dz, BLOCK.CONCRETE);
      world.setBlockRaw(hx + 2, floorY, hz + dz, BLOCK.CONCRETE);
    }
    for (let dx = -2; dx <= 2; dx++) world.setBlockRaw(hx + dx, floorY, hz, BLOCK.CONCRETE);
    for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
      world.setBlockRaw(hx + lx, floorY + 1, hz + lz, BLOCK.LANTERN);
    }

    fillBox(world, hx + 6, floorY, hz - 1, hx + 18, floorY, hz + 1, BLOCK.ASPHALT);

    const rx = cx - 5;
    fillBox(world, rx - 5, floorY, cz - 26, rx + 5, floorY, cz + 26, BLOCK.ASPHALT);
    for (let dz = -22; dz <= 22; dz++) {
      if (Math.abs(dz) % 4 < 2) world.setBlockRaw(rx, floorY, cz + dz, BLOCK.CONCRETE);
      if (Math.abs(dz) % 6 === 0) {
        world.setBlockRaw(rx - 5, floorY + 1, cz + dz, BLOCK.LANTERN);
        world.setBlockRaw(rx + 5, floorY + 1, cz + dz, BLOCK.LANTERN);
      }
    }
    for (let dx = -3; dx <= 3; dx += 2) {
      world.setBlockRaw(rx + dx, floorY, cz - 24, BLOCK.CONCRETE);
      world.setBlockRaw(rx + dx, floorY, cz + 24, BLOCK.CONCRETE);
    }

    world.helipadPos = { x: hx + 0.5, y: floorY + 1, z: hz + 0.5 };
    world.runwayPos = { x: rx + 0.5, y: floorY + 1, z: cz + 18.5 };
  }

  /* --------------------------- 3. Expanded Abandoned Metropolis & Buildings */

  function buildRustedCar(world, x, floorY, z, alongX = true) {
    const body = BLOCK.BRICK;
    if (alongX) {
      fillBox(world, x - 1, floorY + 1, z, x + 2, floorY + 1, z + 1, body);
      fillBox(world, x, floorY + 2, z, x + 1, floorY + 2, z + 1, BLOCK.GLASS);
      world.setBlockRaw(x, floorY + 2, z, BLOCK.CONCRETE);
    } else {
      fillBox(world, x, floorY + 1, z - 1, x + 1, floorY + 1, z + 2, body);
      fillBox(world, x, floorY + 2, z, x + 1, floorY + 2, z + 1, BLOCK.GLASS);
      world.setBlockRaw(x, floorY + 2, z + 1, BLOCK.CONCRETE);
    }
  }

  function buildRuinedSkyscraper(world, cx, floorY, cz, rx, rz, floors, rng) {
    const H = floors * 4;
    for (let dy = 1; dy <= H; dy++) {
      const floorLevel = dy % 4 === 0;
      const collapseR = H - dy < 4 ? 1 + Math.floor(rng() * 3) : 0;

      for (let dx = -rx; dx <= rx; dx++) {
        for (let dz = -rz; dz <= rz; dz++) {
          if (collapseR > 0 && dx > rx - collapseR && dz > rz - collapseR) continue;
          const ex = Math.abs(dx) === rx, ez = Math.abs(dz) === rz;

          if (ex || ez) {
            if (dy > H - 2 && rng() < 0.35) continue;
            const isPillar = (ex && ez) || (dx % 3 === 0 && dz % 3 === 0);
            const isWindow = !isPillar && (dy % 4 === 2 || dy % 4 === 3);
            if (isWindow) {
              if (rng() < 0.42) world.setBlockRaw(cx + dx, floorY + dy, cz + dz, BLOCK.GLASS);
            } else {
              const mat = rng() < 0.28 ? BLOCK.MOSSY_CONCRETE : isPillar ? BLOCK.COBBLESTONE : BLOCK.CONCRETE;
              world.setBlockRaw(cx + dx, floorY + dy, cz + dz, mat);
              if (rng() < 0.14 && ex) {
                const vx = cx + dx + (dx > 0 ? 1 : -1);
                world.setBlockRaw(vx, floorY + dy, cz + dz, BLOCK.LEAVES);
              }
            }
          } else if (floorLevel && dy < H) {
            const hole = Math.abs(dx) <= 1 && Math.abs(dz) <= 1;
            if (!hole && rng() > 0.12) {
              world.setBlockRaw(cx + dx, floorY + dy, cz + dz, rng() < 0.25 ? BLOCK.MOSSY_CONCRETE : BLOCK.PLANKS);
            }
          }
        }
      }
    }

    for (const [dx, dz] of [[0, rz], [0, -rz], [rx, 0], [-rx, 0]]) {
      world.setBlockRaw(cx + dx, floorY + 1, cz + dz, BLOCK.AIR);
      world.setBlockRaw(cx + dx, floorY + 2, cz + dz, BLOCK.AIR);
    }

    for (let s = 1; s <= 4; s++) {
      world.setBlockRaw(cx - rx + 1 + s, floorY + s, cz, BLOCK.COBBLESTONE);
    }
    world.setBlockRaw(cx, floorY + 1, cz, BLOCK.CRATE);
    if (floors >= 2) world.setBlockRaw(cx + rx - 2, floorY + 5, cz - rz + 2, BLOCK.CRATE);
  }

  /** Builds a ruined Gas Station with canopy, fuel pump islands & convenience shop. */
  function buildGasStation(world, cx, floorY, cz) {
    // Canopy & 4 pillars
    fillBox(world, cx - 5, floorY + 5, cz - 3, cx + 5, floorY + 5, cz + 3, BLOCK.BRICK);
    fillBox(world, cx - 4, floorY + 5, cz - 2, cx + 4, floorY + 5, cz + 2, BLOCK.CONCRETE);
    for (const [px, pz] of [[-4, -2], [4, -2], [-4, 2], [4, 2]]) {
      for (let dy = 1; dy <= 4; dy++) world.setBlockRaw(cx + px, floorY + dy, cz + pz, BLOCK.CONCRETE);
    }
    // Fuel pump islands
    for (const px of [-1, 1]) {
      world.setBlockRaw(cx + px, floorY + 1, cz, BLOCK.BRICK);
      world.setBlockRaw(cx + px, floorY + 2, cz, BLOCK.GLASS);
    }
    world.setBlockRaw(cx, floorY + 4, cz, BLOCK.LANTERN);
    // Small convenience store behind the pumps
    fillBox(world, cx - 4, floorY + 1, cz - 8, cx + 4, floorY + 4, cz - 5, BLOCK.CONCRETE);
    fillBox(world, cx - 3, floorY + 1, cz - 7, cx + 3, floorY + 3, cz - 6, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 1, cz - 5, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 2, cz - 5, BLOCK.AIR);
    world.setBlockRaw(cx - 2, floorY + 2, cz - 5, BLOCK.GLASS);
    world.setBlockRaw(cx + 2, floorY + 2, cz - 5, BLOCK.GLASS);
    world.setBlockRaw(cx, floorY + 1, cz - 7, BLOCK.CRATE);
  }

  /** Builds an Industrial Factory with brick hall and twin tall smokestacks. */
  function buildFactory(world, cx, floorY, cz) {
    const RX = 6, RZ = 5, H = 6;
    for (let dy = 1; dy <= H; dy++) {
      for (let dx = -RX; dx <= RX; dx++) {
        for (let dz = -RZ; dz <= RZ; dz++) {
          const ex = Math.abs(dx) === RX, ez = Math.abs(dz) === RZ;
          if (ex || ez) {
            const win = (dy === 3 || dy === 4) && (dx % 2 === 0 || dz % 2 === 0);
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, win ? BLOCK.GLASS : BLOCK.BRICK);
          } else if (dy === H) {
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, BLOCK.COBBLESTONE);
          }
        }
      }
    }
    // Twin tall factory smokestacks
    for (const sx of [-3, 3]) {
      for (let dy = H + 1; dy <= H + 9; dy++) {
        world.setBlockRaw(cx + sx, floorY + dy, cz - RZ + 1, dy === H + 9 ? BLOCK.BASALT : BLOCK.BRICK);
      }
    }
    world.setBlockRaw(cx, floorY + 1, cz + RZ, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 2, cz + RZ, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 1, cz, BLOCK.CRATE);
    world.setBlockRaw(cx - 3, floorY + 1, cz - 2, BLOCK.LANTERN);
  }

  /** Builds a Collapsed Overpass Highway Bridge across the city avenue. */
  function buildCollapsedOverpass(world, cx, floorY, cz) {
    for (let dx = -28; dx <= 28; dx++) {
      // Gap in the middle where the overpass collapsed
      const collapsed = dx >= -3 && dx <= 4;
      const h = collapsed ? 1 : 6;
      for (let dz = -2; dz <= 2; dz++) {
        if (!collapsed) {
          world.setBlockRaw(cx + dx, floorY + h, cz + dz, Math.abs(dz) === 2 ? BLOCK.CONCRETE : BLOCK.ASPHALT);
        } else if (Math.abs(dx) >= 2) {
          // Fallen sloped bridge deck slabs
          const dropY = Math.max(1, 6 - (4 - Math.abs(dx)) * 2);
          world.setBlockRaw(cx + dx, floorY + dropY, cz + dz, BLOCK.MOSSY_CONCRETE);
        }
      }
      if (!collapsed && Math.abs(dx) % 10 === 0) {
        for (let py = 1; py < 6; py++) {
          world.setBlockRaw(cx + dx, floorY + py, cz - 2, BLOCK.COBBLESTONE);
          world.setBlockRaw(cx + dx, floorY + py, cz + 2, BLOCK.COBBLESTONE);
        }
      }
    }
  }

  function buildAbandonedCity(world, cx, floorY, cz, seed) {
    const R = 46;
    const rng = mulberry32(seed ^ 0x7712345);
    prepareSite(world, cx, floorY, cz, R + 3, R + 3, 28, BLOCK.COBBLESTONE);

    for (let dx = -R; dx <= R; dx++) {
      for (let dz = -R; dz <= R; dz++) {
        const r = rng();
        const ground = r < 0.22 ? BLOCK.MOSSY_CONCRETE : r < 0.34 ? BLOCK.GRASS : BLOCK.COBBLESTONE;
        world.setBlockRaw(cx + dx, floorY, cz + dz, ground);
      }
    }

    const avenues = [-24, 0, 24];
    for (const a of avenues) {
      for (let i = -R; i <= R; i++) {
        for (let w = -3; w <= 3; w++) {
          const makeCrack = rng() < 0.09;
          const dash = w === 0 && Math.abs(i) % 5 < 2;
          const block = makeCrack ? BLOCK.MOSSY_CONCRETE : dash ? BLOCK.CONCRETE : BLOCK.ASPHALT;
          world.setBlockRaw(cx + i, floorY, cz + a + w, block);
          world.setBlockRaw(cx + a + w, floorY, cz + i, block);
        }
      }
    }

    // Central "NILUKSHAN" Stone Monument Pedestal in the main city intersection
    fillBox(world, cx - 2, floorY + 1, cz + 1, cx + 2, floorY + 3, cz + 2, BLOCK.BASALT);
    world.setBlockRaw(cx - 2, floorY + 4, cz + 2, BLOCK.LANTERN);
    world.setBlockRaw(cx + 2, floorY + 4, cz + 2, BLOCK.LANTERN);

    // Broken streetlights
    for (let i = -36; i <= 36; i += 16) {
      for (const side of [-4, 4]) {
        const lx = cx + i, lz = cz + side;
        const intact = rng() > 0.42;
        const h = intact ? 5 : 2 + Math.floor(rng() * 2);
        for (let dy = 1; dy <= h; dy++) world.setBlockRaw(lx, floorY + dy, lz, BLOCK.COBBLESTONE);
        if (intact) {
          world.setBlockRaw(lx, floorY + h, lz - Math.sign(side), BLOCK.COBBLESTONE);
          world.setBlockRaw(lx, floorY + h - 1, lz - Math.sign(side), BLOCK.LANTERN);
        }
      }
    }

    // Skyscrapers & Apartment Complexes
    const blocks = [
      [-12, -12, 5, 5, 5], [12, -12, 5, 5, 6],
      [-12, 12, 5, 5, 4], [12, 12, 5, 5, 5],
      [-34, -12, 4, 5, 4], [34, -12, 4, 5, 5],
      [-34, 12, 4, 5, 4],
    ];
    for (const [bx, bz, rx, rz, floors] of blocks) {
      buildRuinedSkyscraper(world, cx + bx, floorY, cz + bz, rx, rz, floors, rng);
    }

    // Rooftop billboard support struts on the tallest central skyscraper (cx + 12, cz - 12)
    world.setBlockRaw(cx + 8, floorY + 25, cz - 7, BLOCK.BASALT);
    world.setBlockRaw(cx + 16, floorY + 25, cz - 7, BLOCK.BASALT);
    world.setBlockRaw(cx + 12, floorY + 25, cz - 7, BLOCK.LANTERN);

    // Gas Station, Industrial Factory, and Collapsed Overpass Highway Bridge
    buildGasStation(world, cx + 34, floorY, cz + 14);
    buildFactory(world, cx + 12, floorY, cz - 35);
    buildCollapsedOverpass(world, cx, floorY, cz + 24);

    // Rusted cars
    buildRustedCar(world, cx - 16, floorY, cz - 2, true);
    buildRustedCar(world, cx + 8, floorY, cz + 1, true);
    buildRustedCar(world, cx + 22, floorY, cz - 1, true);
    buildRustedCar(world, cx - 2, floorY, cz - 17, false);
    buildRustedCar(world, cx + 1, floorY, cz + 14, false);
    buildRustedCar(world, cx - 25, floorY, cz + 6, false);

    world.cityOrigin = { x: cx, y: floorY, z: cz };
  }

  /* ---------------------- 4. Unique & Mysterious Explorer Landmarks */

  /** 4A. Crashed Alien UFO & Glowing Crystal Crater */
  function buildCrashedUFO(world, cx, floorY, cz) {
    const R = 11;
    prepareSite(world, cx, floorY, cz, R + 3, R + 3, 20, BLOCK.BASALT);

    // Scorched basalt crater rim & glowing lava/crystal fissures
    for (let dx = -R; dx <= R; dx++) {
      for (let dz = -R; dz <= R; dz++) {
        const d = Math.hypot(dx, dz);
        if (d <= R) {
          world.setBlockRaw(cx + dx, floorY, cz + dz, d < 4 ? BLOCK.LAVA : BLOCK.BASALT);
          if (Math.abs(d - R + 1) < 1.2) {
            world.setBlockRaw(cx + dx, floorY + 1, cz + dz, BLOCK.BASALT);
          }
        }
      }
    }

    // Glowing Alien Crystal Spires around the crater + anti-gravity floating blocks
    const spires = [[-9, -6, 5], [9, -5, 6], [-8, 7, 5], [8, 8, 6], [0, -10, 4], [-10, 1, 5]];
    for (const [sx, sz, sh] of spires) {
      for (let dy = 1; dy <= sh; dy++) {
        world.setBlockRaw(cx + sx, floorY + dy, cz + sz, dy === sh ? BLOCK.CRYSTAL : BLOCK.BASALT);
      }
      world.setBlockRaw(cx + sx, floorY + sh + 3, cz + sz, BLOCK.CRYSTAL); // floating crystal
    }

    // Saucer-shaped Metallic UFO Disc & Glowing Crystal Cockpit Dome
    const ufoY = floorY + 2;
    for (let dx = -6; dx <= 6; dx++) {
      for (let dz = -6; dz <= 6; dz++) {
        const d = Math.hypot(dx, dz);
        if (d <= 6.2) {
          world.setBlockRaw(cx + dx, ufoY, cz + dz, d > 5.0 ? BLOCK.CRYSTAL : BLOCK.CONCRETE);
          world.setBlockRaw(cx + dx, ufoY + 2, cz + dz, BLOCK.CONCRETE);
          if (d >= 4.2 && d <= 5.5) {
            world.setBlockRaw(cx + dx, ufoY + 1, cz + dz, BLOCK.COBBLESTONE);
          }
        }
        if (d <= 3.2) {
          world.setBlockRaw(cx + dx, ufoY + 3, cz + dz, BLOCK.GLASS);
        }
      }
    }
    // Boarding ramp on +Z + Central Alien Reactor Core & 2 Supply Crates inside
    for (let dx = -1; dx <= 1; dx++) {
      world.setBlockRaw(cx + dx, ufoY + 1, cz + 5, BLOCK.AIR);
      world.setBlockRaw(cx + dx, ufoY, cz + 6, BLOCK.CONCRETE);
    }
    world.setBlockRaw(cx, ufoY + 1, cz, BLOCK.CRYSTAL);
    world.setBlockRaw(cx - 2, ufoY + 1, cz, BLOCK.CRATE);
    world.setBlockRaw(cx + 2, ufoY + 1, cz, BLOCK.CRATE);
    world.setBlockRaw(cx, ufoY + 4, cz, BLOCK.CRYSTAL);
  }

  /** 4B. Ancient Desert Pyramid & Ruins with Secret Inner Treasure Chamber */
  function buildDesertPyramid(world, cx, floorY, cz) {
    const R = 13;
    prepareSite(world, cx, floorY, cz, R + 4, R + 4, 18, BLOCK.SAND);
    fillBox(world, cx - R - 2, floorY, cz - R - 2, cx + R + 2, floorY, cz + R + 2, BLOCK.SANDSTONE);

    // Stepped sandstone pyramid shells
    for (let step = 0; step <= R; step++) {
      const span = R - step;
      const y = floorY + 1 + step;
      for (let dx = -span; dx <= span; dx++) {
        for (let dz = -span; dz <= span; dz++) {
          const edge = Math.abs(dx) === span || Math.abs(dz) === span;
          if (edge || step >= R - 1) {
            world.setBlockRaw(cx + dx, y, cz + dz, step === R ? BLOCK.CRYSTAL : BLOCK.SANDSTONE);
          } else {
            world.setBlockRaw(cx + dx, y, cz + dz, BLOCK.AIR);
          }
        }
      }
    }

    // Secret front entrance tunnel (+Z) & glowing Pharaoh Treasure Chamber inside
    for (let dz = 4; dz <= R + 1; dz++) {
      world.setBlockRaw(cx, floorY + 1, cz + dz, BLOCK.AIR);
      world.setBlockRaw(cx, floorY + 2, cz + dz, BLOCK.AIR);
    }
    world.setBlockRaw(cx - 2, floorY + 3, cz + R, BLOCK.LANTERN);
    world.setBlockRaw(cx + 2, floorY + 3, cz + R, BLOCK.LANTERN);

    // Inner altar with glowing crystals & 3 Supply Crates
    fillBox(world, cx - 2, floorY + 1, cz - 2, cx + 2, floorY + 1, cz + 2, BLOCK.SANDSTONE);
    world.setBlockRaw(cx, floorY + 2, cz, BLOCK.CRYSTAL);
    world.setBlockRaw(cx - 2, floorY + 2, cz - 2, BLOCK.CRATE);
    world.setBlockRaw(cx + 2, floorY + 2, cz - 2, BLOCK.CRATE);
    world.setBlockRaw(cx, floorY + 2, cz - 3, BLOCK.CRATE);
    for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      for (let dy = 1; dy <= 5; dy++) world.setBlockRaw(cx + px, floorY + dy, cz + pz, BLOCK.SANDSTONE);
      world.setBlockRaw(cx + px, floorY + 3, cz + pz, BLOCK.LANTERN);
    }
  }

  /** 4C. Floating Sky Island with Waterfall & Glowing Crystal Trees */
  function buildFloatingSkyIsland(world, cx, groundY, cz) {
    const skyY = Math.min(world.height - 16, Math.max(46, groundY + 30));
    const R = 10;

    // Inverted rocky stalactite cone + grassy island top
    for (let dx = -R; dx <= R; dx++) {
      for (let dz = -R; dz <= R; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > R) continue;
        const depth = Math.max(1, Math.round((1 - d / R) * 8));
        for (let dy = -depth; dy <= 0; dy++) {
          const id = dy === 0 ? BLOCK.GRASS : dy === -1 ? BLOCK.DIRT : (dx * dz) % 7 === 0 ? BLOCK.CRYSTAL : BLOCK.STONE;
          world.setBlockRaw(cx + dx, skyY + dy, cz + dz, id);
        }
      }
    }

    // Spring pond on the Sky Island + Waterfall pouring all the way down to the ground!
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.hypot(dx, dz) <= 2.2) {
          world.setBlockRaw(cx + dx, skyY, cz + dz, BLOCK.WATER);
        }
      }
    }
    for (let y = groundY + 1; y <= skyY; y++) {
      world.setBlockRaw(cx, y, cz + 3, BLOCK.WATER);
      world.setBlockRaw(cx + 1, y, cz + 3, BLOCK.WATER);
    }

    // Glowing Crystal Shrine & 2 Rare Supply Crates on the Sky Island
    for (const [px, pz] of [[-5, -4], [5, -4], [0, -6]]) {
      for (let dy = 1; dy <= 4; dy++) world.setBlockRaw(cx + px, skyY + dy, cz + pz, BLOCK.WOOD);
      for (let lx = -1; lx <= 1; lx++) {
        for (let lz = -1; lz <= 1; lz++) {
          world.setBlockRaw(cx + px + lx, skyY + 5, cz + pz + lz, (lx === 0 && lz === 0) ? BLOCK.CRYSTAL : BLOCK.LEAVES);
        }
      }
    }
    world.setBlockRaw(cx - 2, skyY + 1, cz - 2, BLOCK.CRATE);
    world.setBlockRaw(cx + 2, skyY + 1, cz - 2, BLOCK.CRATE);
    world.setBlockRaw(cx, skyY + 2, cz - 2, BLOCK.CRYSTAL);
  }

  /** 4D. Secret Underground Military Bunker */
  function buildMilitaryBunker(world, cx, floorY, cz) {
    prepareSite(world, cx, floorY, cz, 8, 9, 8, BLOCK.GRASS);
    const subY = Math.max(4, floorY - 6);

    // Surface concrete bunker headhouse
    fillBox(world, cx - 3, floorY, cz + 1, cx + 3, floorY + 4, cz + 6, BLOCK.CONCRETE);
    fillBox(world, cx - 2, floorY + 1, cz + 2, cx + 2, floorY + 3, cz + 5, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 1, cz + 6, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 2, cz + 6, BLOCK.AIR);
    world.setBlockRaw(cx - 2, floorY + 3, cz + 6, BLOCK.LANTERN);
    world.setBlockRaw(cx + 2, floorY + 3, cz + 6, BLOCK.LANTERN);

    // Underground armored command room & armory
    fillBox(world, cx - 7, subY - 1, cz - 8, cx + 7, subY + 5, cz + 3, BLOCK.BASALT);
    fillBox(world, cx - 6, subY, cz - 7, cx + 6, subY, cz + 2, BLOCK.CONCRETE);
    fillBox(world, cx - 6, subY + 1, cz - 7, cx + 6, subY + 4, cz + 2, BLOCK.AIR);

    // Staircase shaft connecting the surface entrance down to the bunker
    for (let s = 0; s <= floorY - subY; s++) {
      const y = floorY - s;
      const z = cz + 4 - s;
      for (let dx = -1; dx <= 1; dx++) {
        world.setBlockRaw(cx + dx, y, z, BLOCK.COBBLESTONE);
        for (let cy = 1; cy <= 3; cy++) world.setBlockRaw(cx + dx, y + cy, z, BLOCK.AIR);
      }
    }

    // Glowing tactical war-table, ceiling lights & 3 Supply Crates underground
    fillBox(world, cx - 2, subY + 1, cz - 4, cx + 2, subY + 1, cz - 2, BLOCK.BASALT);
    world.setBlockRaw(cx, subY + 2, cz - 3, BLOCK.CRYSTAL);
    world.setBlockRaw(cx - 5, subY + 1, cz - 6, BLOCK.CRATE);
    world.setBlockRaw(cx + 5, subY + 1, cz - 6, BLOCK.CRATE);
    world.setBlockRaw(cx, subY + 1, cz - 6, BLOCK.CRATE);
    for (const [lx, lz] of [[-4, -5], [4, -5], [-4, 0], [4, 0]]) {
      world.setBlockRaw(cx + lx, subY + 4, cz + lz, BLOCK.LANTERN);
    }
  }

  /** 4E. Ancient Glowing Obelisk & Stonehenge Ring */
  function buildAncientObelisk(world, cx, floorY, cz) {
    const R = 8;
    prepareSite(world, cx, floorY, cz, R + 2, R + 2, 18, BLOCK.GRASS);

    // Central towering basalt & glowing crystal monolith
    fillBox(world, cx - 2, floorY, cz - 2, cx + 2, floorY + 1, cz + 2, BLOCK.COBBLESTONE);
    for (let dy = 2; dy <= 14; dy++) {
      const id = dy % 3 === 0 || dy >= 13 ? BLOCK.CRYSTAL : BLOCK.BASALT;
      fillBox(world, cx - 1, floorY + dy, cz - 1, cx + 1, floorY + dy, cz + 1, id);
    }
    world.setBlockRaw(cx, floorY + 15, cz, BLOCK.CRYSTAL);
    world.setBlockRaw(cx, floorY + 2, cz + 2, BLOCK.CRATE);

    // Outer Stonehenge ring of standing stone arches
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = cx + Math.round(Math.cos(a) * R);
      const pz = cz + Math.round(Math.sin(a) * R);
      for (let dy = 1; dy <= 4; dy++) {
        world.setBlockRaw(px, floorY + dy, pz, dy === 4 ? BLOCK.MOSSY_CONCRETE : BLOCK.STONE);
      }
      if (i % 2 === 0) world.setBlockRaw(px, floorY + 5, pz, BLOCK.LANTERN);
    }
  }

  /** 4F. Coastal Lighthouse */
  function buildLighthouse(world, cx, floorY, cz) {
    prepareSite(world, cx, floorY, cz, 5, 5, 22, BLOCK.COBBLESTONE);
    const H = 16;
    for (let dy = 1; dy <= H; dy++) {
      const r = dy > 12 ? 2 : 3;
      const stripeId = Math.floor((dy - 1) / 3) % 2 === 0 ? BLOCK.BRICK : BLOCK.CONCRETE;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          const d = Math.hypot(dx, dz);
          if (d <= r + 0.3 && d >= r - 0.9) {
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, stripeId);
          } else if (d < r - 0.9) {
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, dy === H ? BLOCK.COBBLESTONE : BLOCK.AIR);
          }
        }
      }
    }
    // Beacon lantern crown
    for (let dy = H + 1; dy <= H + 3; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const id = dy === H + 3 ? BLOCK.BRICK : (dx === 0 && dz === 0) ? BLOCK.LANTERN : BLOCK.GLASS;
          world.setBlockRaw(cx + dx, floorY + dy, cz + dz, id);
        }
      }
    }
    world.setBlockRaw(cx, floorY + 1, cz + 3, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 2, cz + 3, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 1, cz, BLOCK.CRATE);
  }

  /* ----------------------------- 5. Village & Windmill, Watchtower & Castle */

  function buildVillageHouse(world, cx, floorY, cz, doorSide = 'z+') {
    const R = 3;
    prepareSite(world, cx, floorY, cz, R + 1, R + 1, 9, BLOCK.GRASS);
    fillBox(world, cx - R, floorY, cz - R, cx + R, floorY, cz + R, BLOCK.COBBLESTONE);
    fillBox(world, cx - R + 1, floorY, cz - R + 1, cx + R - 1, floorY, cz + R - 1, BLOCK.PLANKS);

    for (let dy = 1; dy <= 4; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        for (let dz = -R; dz <= R; dz++) {
          const ex = Math.abs(dx) === R, ez = Math.abs(dz) === R;
          if (!ex && !ez) continue;
          let id = ex && ez ? BLOCK.WOOD : dy === 1 ? BLOCK.COBBLESTONE : BLOCK.PLANKS;
          const mid = (ex && dz === 0) || (ez && dx === 0);
          if (mid && (dy === 2 || dy === 3)) id = BLOCK.GLASS;
          world.setBlockRaw(cx + dx, floorY + dy, cz + dz, id);
        }
      }
    }

    for (let step = 0; step <= 2; step++) {
      const span = R + 1 - step;
      fillBox(world, cx - span, floorY + 5 + step, cz - span, cx + span, floorY + 5 + step, cz + span, step === 0 ? BLOCK.WOOD : BLOCK.PLANKS);
    }

    const [dx, dz] = doorSide === 'z+' ? [0, R] : doorSide === 'z-' ? [0, -R] : doorSide === 'x+' ? [R, 0] : [-R, 0];
    world.setBlockRaw(cx + dx, floorY + 1, cz + dz, BLOCK.AIR);
    world.setBlockRaw(cx + dx, floorY + 2, cz + dz, BLOCK.AIR);
    world.setBlockRaw(cx + dx, floorY + 3, cz + dz, BLOCK.PLANKS);
    world.setBlockRaw(cx, floorY + 4, cz, BLOCK.LANTERN);
    world.setBlockRaw(cx - 1, floorY + 1, cz - 1, BLOCK.PLANKS);
    world.setBlockRaw(cx - 1, floorY + 2, cz - 1, BLOCK.LANTERN);
  }

  function buildWindmill(world, cx, floorY, cz) {
    for (let dy = 1; dy <= 10; dy++) {
      const r = dy > 6 ? 1 : 2;
      fillBox(world, cx - r, floorY + dy, cz - r, cx + r, floorY + dy, cz + r, dy <= 3 ? BLOCK.COBBLESTONE : BLOCK.PLANKS);
    }
    // 4 Giant Windmill Sails on the +Z face
    const hubY = floorY + 8, hubZ = cz + 2;
    world.setBlockRaw(cx, hubY, hubZ, BLOCK.WOOD);
    for (let s = 1; s <= 5; s++) {
      world.setBlockRaw(cx + s, hubY, hubZ, BLOCK.WOOD);
      world.setBlockRaw(cx + s, hubY + 1, hubZ, BLOCK.SNOW);
      world.setBlockRaw(cx - s, hubY, hubZ, BLOCK.WOOD);
      world.setBlockRaw(cx - s, hubY - 1, hubZ, BLOCK.SNOW);
      world.setBlockRaw(cx, hubY + s, hubZ, BLOCK.WOOD);
      world.setBlockRaw(cx - 1, hubY + s, hubZ, BLOCK.SNOW);
      world.setBlockRaw(cx, hubY - s, hubZ, BLOCK.WOOD);
      world.setBlockRaw(cx + 1, hubY - s, hubZ, BLOCK.SNOW);
    }
  }

  function buildVillage(world, cx, floorY, cz) {
    prepareSite(world, cx, floorY, cz, 13, 13, 12, BLOCK.GRASS);
    fillBox(world, cx - 10, floorY, cz - 1, cx + 10, floorY, cz + 1, BLOCK.COBBLESTONE);
    fillBox(world, cx - 1, floorY, cz - 10, cx + 1, floorY, cz + 10, BLOCK.COBBLESTONE);

    fillBox(world, cx - 2, floorY, cz - 2, cx + 2, floorY, cz + 2, BLOCK.COBBLESTONE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const edge = Math.abs(dx) === 1 || Math.abs(dz) === 1;
        world.setBlockRaw(cx + dx, floorY + 1, cz + dz, edge ? BLOCK.COBBLESTONE : BLOCK.WATER);
        world.setBlockRaw(cx + dx, floorY, cz + dz, edge ? BLOCK.COBBLESTONE : BLOCK.WATER);
        world.setBlockRaw(cx + dx, floorY + 4, cz + dz, BLOCK.PLANKS);
      }
    }
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      world.setBlockRaw(cx + px, floorY + 2, cz + pz, BLOCK.WOOD);
      world.setBlockRaw(cx + px, floorY + 3, cz + pz, BLOCK.WOOD);
    }
    world.setBlockRaw(cx, floorY + 3, cz, BLOCK.LANTERN);

    buildVillageHouse(world, cx - 7, floorY, cz - 6, 'z+');
    buildVillageHouse(world, cx + 7, floorY, cz - 6, 'z+');
    buildVillageHouse(world, cx - 6, floorY, cz + 7, 'z-');
    buildWindmill(world, cx + 7, floorY, cz + 6);
  }

  function buildWatchtower(world, cx, floorY, cz) {
    const R = 3, H = 13;
    prepareSite(world, cx, floorY, cz, R + 2, R + 2, H + 4, BLOCK.GRASS);
    fillBox(world, cx - R - 1, floorY, cz - R - 1, cx + R + 1, floorY, cz + R + 1, BLOCK.COBBLESTONE);

    for (let dy = 1; dy <= H; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        for (let dz = -R; dz <= R; dz++) {
          const ex = Math.abs(dx) === R, ez = Math.abs(dz) === R;
          if (ex || ez) {
            const isCorner = ex && ez;
            const windowSlit = !isCorner && (dx === 0 || dz === 0) && (dy === 4 || dy === 8 || dy === 11);
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, windowSlit ? BLOCK.GLASS : isCorner ? BLOCK.STONE : BLOCK.COBBLESTONE);
          } else if (dy === 5 || dy === 9 || dy === H) {
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, BLOCK.PLANKS);
          }
        }
      }
    }

    const ring = [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1]];
    for (let dy = 1; dy < H; dy++) {
      const [sx, sz] = ring[dy % ring.length];
      world.setBlockRaw(cx + sx, floorY + dy, cz + sz, BLOCK.PLANKS);
      world.setBlockRaw(cx + sx, floorY + dy + 1, cz + sz, BLOCK.AIR);
      world.setBlockRaw(cx + sx, floorY + dy + 2, cz + sz, BLOCK.AIR);
      world.setBlockRaw(cx, floorY + dy, cz, BLOCK.WOOD);
    }
    for (const ly of [3, 7, 11]) world.setBlockRaw(cx, floorY + ly, cz + 1, BLOCK.LANTERN);

    for (let dx = -R - 1; dx <= R + 1; dx++) {
      for (let dz = -R - 1; dz <= R + 1; dz++) {
        const ex = Math.abs(dx) === R + 1, ez = Math.abs(dz) === R + 1;
        if (!ex && !ez) continue;
        world.setBlockRaw(cx + dx, floorY + H, cz + dz, BLOCK.STONE);
        if ((dx + dz) % 2 === 0) world.setBlockRaw(cx + dx, floorY + H + 1, cz + dz, BLOCK.COBBLESTONE);
      }
    }
    for (const [lx, lz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
      world.setBlockRaw(cx + lx, floorY + H + 1, cz + lz, BLOCK.LANTERN);
    }

    world.setBlockRaw(cx, floorY + 1, cz + R, BLOCK.AIR);
    world.setBlockRaw(cx, floorY + 2, cz + R, BLOCK.AIR);
    world.setBlockRaw(cx - 1, floorY + 3, cz + R, BLOCK.LANTERN);
    world.setBlockRaw(cx + 1, floorY + 3, cz + R, BLOCK.LANTERN);
  }

  function buildBarn(world, cx, floorY, cz) {
    const RX = 5, RZ = 4;
    prepareSite(world, cx, floorY, cz + 2, RX + 2, RZ + 5, 11, BLOCK.GRASS);
    fillBox(world, cx - RX, floorY, cz - RZ, cx + RX, floorY, cz + RZ, BLOCK.PLANKS);

    for (let dy = 1; dy <= 5; dy++) {
      for (let dx = -RX; dx <= RX; dx++) {
        for (let dz = -RZ; dz <= RZ; dz++) {
          const ex = Math.abs(dx) === RX, ez = Math.abs(dz) === RZ;
          if (!ex && !ez) continue;
          let id = (ex && ez) || dx === 0 || dy === 5 ? BLOCK.WOOD : BLOCK.BRICK;
          if (ex && Math.abs(dz) === 2 && (dy === 2 || dy === 3)) id = BLOCK.GLASS;
          world.setBlockRaw(cx + dx, floorY + dy, cz + dz, id);
        }
      }
    }

    for (let step = 0; step <= 3; step++) {
      const span = RX + 1 - step;
      fillBox(world, cx - span, floorY + 6 + step, cz - RZ - 1, cx + span, floorY + 6 + step, cz + RZ + 1, step === 0 ? BLOCK.WOOD : BLOCK.PLANKS);
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = 1; dy <= 3; dy++) world.setBlockRaw(cx + dx, floorY + dy, cz + RZ, BLOCK.AIR);
    }
    world.setBlockRaw(cx - 2, floorY + 3, cz + RZ, BLOCK.LANTERN);
    world.setBlockRaw(cx + 2, floorY + 3, cz + RZ, BLOCK.LANTERN);
    world.setBlockRaw(cx, floorY + 5, cz, BLOCK.LANTERN);
    fillBox(world, cx - RX + 1, floorY + 1, cz - RZ + 1, cx - RX + 2, floorY + 2, cz - RZ + 2, BLOCK.PLANKS);
    fillBox(world, cx + RX - 2, floorY + 1, cz - RZ + 1, cx + RX - 1, floorY + 1, cz - RZ + 3, BLOCK.PLANKS);

    const pz0 = cz + RZ + 1, pz1 = cz + RZ + 6;
    for (let dx = -RX; dx <= RX; dx++) {
      if (Math.abs(dx) > 1) world.setBlockRaw(cx + dx, floorY + 1, pz1, BLOCK.WOOD);
    }
    for (let z = pz0; z <= pz1; z++) {
      world.setBlockRaw(cx - RX, floorY + 1, z, BLOCK.WOOD);
      world.setBlockRaw(cx + RX, floorY + 1, z, BLOCK.WOOD);
    }
    world.setBlockRaw(cx - RX, floorY + 2, pz1, BLOCK.LANTERN);
    world.setBlockRaw(cx + RX, floorY + 2, pz1, BLOCK.LANTERN);
  }

  function buildCastle(world, cx, floorY, cz) {
    const R = 9, wallH = 6;
    prepareSite(world, cx, floorY, cz, R + 3, R + 3, 15, BLOCK.GRASS);
    fillBox(world, cx - R, floorY, cz - R, cx + R, floorY, cz + R, BLOCK.COBBLESTONE);

    for (let dy = 1; dy <= wallH; dy++) {
      for (let i = -R; i <= R; i++) {
        const id = dy === wallH ? BLOCK.STONE : BLOCK.COBBLESTONE;
        world.setBlockRaw(cx + i, floorY + dy, cz - R, id);
        world.setBlockRaw(cx + i, floorY + dy, cz + R, id);
        world.setBlockRaw(cx - R, floorY + dy, cz + i, id);
        world.setBlockRaw(cx + R, floorY + dy, cz + i, id);
      }
    }
    for (let i = -R; i <= R; i += 2) {
      world.setBlockRaw(cx + i, floorY + wallH + 1, cz - R, BLOCK.STONE);
      world.setBlockRaw(cx + i, floorY + wallH + 1, cz + R, BLOCK.STONE);
      world.setBlockRaw(cx - R, floorY + wallH + 1, cz + i, BLOCK.STONE);
      world.setBlockRaw(cx + R, floorY + wallH + 1, cz + i, BLOCK.STONE);
    }

    const towerH = 10;
    for (const [tx, tz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
      for (let dy = 1; dy <= towerH; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const ex = Math.abs(dx) === 2, ez = Math.abs(dz) === 2;
            if (ex || ez) {
              world.setBlockRaw(cx + tx + dx, floorY + dy, cz + tz + dz, ex && ez ? BLOCK.STONE : BLOCK.COBBLESTONE);
            } else if (dy === towerH) {
              world.setBlockRaw(cx + tx + dx, floorY + dy, cz + tz + dz, BLOCK.PLANKS);
            } else {
              world.setBlockRaw(cx + tx + dx, floorY + dy, cz + tz + dz, BLOCK.AIR);
            }
          }
        }
      }
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const ex = Math.abs(dx) === 2, ez = Math.abs(dz) === 2;
          if ((ex || ez) && (dx + dz) % 2 === 0) {
            world.setBlockRaw(cx + tx + dx, floorY + towerH + 1, cz + tz + dz, BLOCK.STONE);
          }
        }
      }
      world.setBlockRaw(cx + tx, floorY + towerH + 1, cz + tz, BLOCK.LANTERN);
      // Crimson roof banner on each corner tower
      for (let by = towerH + 2; by <= towerH + 4; by++) {
        world.setBlockRaw(cx + tx + 2, floorY + by, cz + tz, BLOCK.BRICK);
      }
    }

    const KR = 4, KH = 8;
    for (let dy = 1; dy <= KH; dy++) {
      for (let dx = -KR; dx <= KR; dx++) {
        for (let dz = -KR; dz <= KR; dz++) {
          const ex = Math.abs(dx) === KR, ez = Math.abs(dz) === KR;
          if (ex || ez) {
            let id = ex && ez ? BLOCK.STONE : dy === KH ? BLOCK.STONE : BLOCK.COBBLESTONE;
            const win = ((ex && Math.abs(dz) === 2) || (ez && Math.abs(dx) === 2)) && (dy >= 3 && dy <= 5);
            if (win) id = BLOCK.GLASS;
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, id);
          } else if (dy === KH) {
            world.setBlockRaw(cx + dx, floorY + dy, cz + dz, BLOCK.STONE);
          }
        }
      }
    }
    for (let i = -KR; i <= KR; i += 2) {
      world.setBlockRaw(cx + i, floorY + KH + 1, cz - KR, BLOCK.STONE);
      world.setBlockRaw(cx + i, floorY + KH + 1, cz + KR, BLOCK.STONE);
      world.setBlockRaw(cx - KR, floorY + KH + 1, cz + i, BLOCK.STONE);
      world.setBlockRaw(cx + KR, floorY + KH + 1, cz + i, BLOCK.STONE);
    }

    for (let z = cz - KR + 1; z <= cz + KR - 1; z++) world.setBlockRaw(cx, floorY, z, BLOCK.BRICK);
    fillBox(world, cx - 1, floorY + 1, cz - KR + 1, cx + 1, floorY + 1, cz - KR + 2, BLOCK.PLANKS);
    world.setBlockRaw(cx, floorY + 2, cz - KR + 1, BLOCK.BRICK);
    world.setBlockRaw(cx, floorY + 3, cz - KR + 1, BLOCK.LANTERN);
    world.setBlockRaw(cx + 2, floorY + 1, cz - 2, BLOCK.CRATE);
    for (const [lx, lz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      world.setBlockRaw(cx + lx, floorY + 4, cz + lz, BLOCK.LANTERN);
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = 1; dy <= 3; dy++) {
        world.setBlockRaw(cx + dx, floorY + dy, cz + KR, BLOCK.AIR);
        world.setBlockRaw(cx + dx, floorY + dy, cz + R, BLOCK.AIR);
      }
    }
    for (const z of [cz + KR, cz + R]) {
      world.setBlockRaw(cx - 2, floorY + 3, z, BLOCK.LANTERN);
      world.setBlockRaw(cx + 2, floorY + 3, z, BLOCK.LANTERN);
    }
  }

  /* ------------------------------------------------ 6. Road Network & Bridges */

  function paveRoad(world, x0, z0, x1, z1, halfW = 2) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    if (steps === 0) return;
    for (let s = 0; s <= steps; s++) {
      const cx = Math.round(x0 + ((x1 - x0) * s) / steps);
      const cz = Math.round(z0 + ((z1 - z0) * s) / steps);
      const dash = s % 6 < 2;
      for (let dx = -halfW; dx <= halfW; dx++) {
        for (let dz = -halfW; dz <= halfW; dz++) {
          const x = cx + dx, z = cz + dz;
          const y = Math.max(WATER_LEVEL + 1, world.getTerrainHeight(x, z));
          const isCenter = (Math.abs(x1 - x0) > Math.abs(z1 - z0)) ? dz === 0 : dx === 0;
          world.setBlockRaw(x, y, z, isCenter && dash ? BLOCK.CONCRETE : BLOCK.ASPHALT);
          for (let cy = y + 1; cy <= y + 4; cy++) world.setBlockRaw(x, cy, z, BLOCK.AIR);
        }
      }
    }
  }

  /** Places the core hub around (0,0) and all major explorer landmarks. */
  function placeAllStructures(world) {
    // 1. Player Home right at origin (0, 0) + Airfield at (-34, 6)
    const homeY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(0, 0));
    buildPlayerHome(world, 0, homeY, 0);
    buildAirfield(world, -34, homeY, 6);

    // 2. Rural Village & Windmill
    const vilX = 62, vilZ = -52;
    const vilY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(vilX, vilZ));
    buildVillage(world, vilX, vilY, vilZ);

    // 3. Expanded Abandoned Metropolis
    const cityX = 135, cityZ = 135;
    const cityY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(cityX, cityZ));
    buildAbandonedCity(world, cityX, cityY, cityZ, world.seed);

    // 4. Crashed Alien UFO & Glowing Crystal Crater
    const ufoX = -125, ufoZ = 115;
    const ufoY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(ufoX, ufoZ));
    buildCrashedUFO(world, ufoX, ufoY, ufoZ);

    // 5. Ancient Desert Pyramid & Ruins
    const pyrX = 145, pyrZ = -125;
    const pyrY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(pyrX, pyrZ));
    buildDesertPyramid(world, pyrX, pyrY, pyrZ);

    // 6. Floating Sky Island with Waterfall
    const skyX = -115, skyZ = -115;
    const skyGroundY = Math.max(WATER_LEVEL + 1, world.getTerrainHeight(skyX, skyZ));
    buildFloatingSkyIsland(world, skyX, skyGroundY, skyZ);

    // 7. Secret Underground Military Bunker
    const bunX = 0, bunZ = -135;
    const bunY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(bunX, bunZ));
    buildMilitaryBunker(world, bunX, bunY, bunZ);

    // 8. Giant Medieval Stone Fortress
    const casX = -145, casZ = -10;
    const casY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(casX, casZ));
    buildCastle(world, casX, casY, casZ);

    // 9. Ancient Obelisk & Stonehenge Ring
    const obeX = -75, obeZ = 70;
    const obeY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(obeX, obeZ));
    buildAncientObelisk(world, obeX, obeY, obeZ);

    // 10. Coastal Lighthouse & Watchtower & Barn
    const lgtX = 165, lgtZ = 10;
    const lgtY = Math.max(WATER_LEVEL + 1, world.getTerrainHeight(lgtX, lgtZ));
    buildLighthouse(world, lgtX, lgtY, lgtZ);

    const towX = 85, towZ = 38;
    const towY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(towX, towZ));
    buildWatchtower(world, towX, towY, towZ);

    const barnX = -65, barnZ = -75;
    const barnY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(barnX, barnZ));
    buildBarn(world, barnX, barnY, barnZ);

    // 11. Tactical Cover & Mission Arena (Multi-story buildings, dense bushes, hollow trees & 1-block secret vents)
    const tacX = 75, tacZ = 75;
    const tacY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(tacX, tacZ));
    buildTacticalCompound(world, tacX, tacY, tacZ);

    // 12. Fortified Bank / Military Gold Vault Compound (Mode 4 Heist)
    const bankX = -75, bankZ = -75;
    const bankY = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(bankX, bankZ));
    buildBankVaultCompound(world, bankX, bankY, bankZ);

    // Asphalt highway connections from Origin Hub
    paveRoad(world, 0, 11, 0, 22, 2);
    paveRoad(world, -22, 22, 50, 22, 2);
    paveRoad(world, 50, 22, 50, cityZ - 50, 2);
    paveRoad(world, 50, cityZ - 50, cityX - 48, cityZ - 24, 2);
    paveRoad(world, 50, 22, vilX, vilZ + 14, 2);

    return [
      { id: 'home', name: 'Player Home', icon: '🏠', color: '#44ff88', x: 0, y: homeY, z: 0, radius: 12, discovered: true },
      { id: 'airfield', name: 'Helipad/Runway', icon: '🚁', color: '#44d4ff', x: -34, y: homeY, z: 6, radius: 30, discovered: true },
      { id: 'tactical', name: 'Tactical Mission Arena', icon: '🎯', color: '#ff4477', x: tacX, y: tacY, z: tacZ, radius: 34, discovered: true },
      { id: 'bank', name: 'Bank Vault Compound', icon: '💰', color: '#ffd700', x: bankX, y: bankY, z: bankZ, radius: 22, discovered: true },
      { id: 'city', name: 'Abandoned City', icon: '🏙️', color: '#ff9933', x: cityX, y: cityY, z: cityZ, radius: 48, discovered: false },
      { id: 'ufo', name: 'UFO Crash Site', icon: '🛸', color: '#33ffff', x: ufoX, y: ufoY, z: ufoZ, radius: 16, discovered: false },
      { id: 'pyramid', name: 'Ancient Pyramid', icon: '🔺', color: '#ffcc33', x: pyrX, y: pyrY, z: pyrZ, radius: 18, discovered: false },
      { id: 'sky', name: 'Floating Sky Island', icon: '🏝️', color: '#77ffbb', x: skyX, y: skyGroundY + 32, z: skyZ, radius: 15, discovered: false },
      { id: 'bunker', name: 'Military Bunker', icon: '🛡️', color: '#a0b4c8', x: bunX, y: bunY, z: bunZ, radius: 14, discovered: false },
      { id: 'castle', name: 'Medieval Fortress', icon: '🏰', color: '#d088ff', x: casX, y: casY, z: casZ, radius: 14, discovered: false },
      { id: 'obelisk', name: 'Ancient Obelisk', icon: '🗿', color: '#aa77ff', x: obeX, y: obeY, z: obeZ, radius: 12, discovered: false },
      { id: 'village', name: 'Village & Windmill', icon: '🏘️', color: '#ffe066', x: vilX, y: vilY, z: vilZ, radius: 15, discovered: false },
      { id: 'light', name: 'Lighthouse', icon: '🚨', color: '#ff5555', x: lgtX, y: lgtY, z: lgtZ, radius: 10, discovered: false },
      { id: 'tower', name: 'Watchtower', icon: '🗼', color: '#a8d8ff', x: towX, y: towY, z: towZ, radius: 8, discovered: false },
      { id: 'barn', name: 'Barn', icon: '🏚️', color: '#ff7777', x: barnX, y: barnY, z: barnZ, radius: 10, discovered: false },
    ];
  }

  /**
   * Deterministically spawns a regional landmark in outer infinite regions
   * `(rx, rz)` (`|rx| >= 2` or `|rz| >= 2`, each region = 160x160 blocks).
   */
  function spawnInfiniteRegionLandmark(world, rx, rz) {
    const hash = Math.abs(Math.imul(rx, 73856093) ^ Math.imul(rz, 19349663) ^ world.seed) >>> 0;
    if (hash % 3 === 0) return null; // leave ~1/3 of outer regions as wild nature

    const cx = rx * 160 + ((hash % 70) - 35);
    const cz = rz * 160 + (((hash >>> 8) % 70) - 35);
    const y = Math.max(WATER_LEVEL + 2, world.getTerrainHeight(cx, cz));
    const kind = (hash >>> 4) % 7;

    if (kind === 0) {
      buildFloatingSkyIsland(world, cx, y, cz);
      return { name: `Sky Island (${rx},${rz})`, icon: '🏝️', color: '#77ffbb', x: cx, y: y + 32, z: cz, radius: 14, discovered: false };
    } else if (kind === 1) {
      buildDesertPyramid(world, cx, y, cz);
      return { name: `Desert Pyramid (${rx},${rz})`, icon: '🔺', color: '#ffcc33', x: cx, y, z: cz, radius: 16, discovered: false };
    } else if (kind === 2) {
      buildCrashedUFO(world, cx, y, cz);
      return { name: `UFO Crash (${rx},${rz})`, icon: '🛸', color: '#33ffff', x: cx, y, z: cz, radius: 15, discovered: false };
    } else if (kind === 3) {
      buildAncientObelisk(world, cx, y, cz);
      return { name: `Ancient Obelisk (${rx},${rz})`, icon: '🗿', color: '#aa77ff', x: cx, y, z: cz, radius: 12, discovered: false };
    } else if (kind === 4) {
      buildMilitaryBunker(world, cx, y, cz);
      return { name: `Military Bunker (${rx},${rz})`, icon: '🛡️', color: '#a0b4c8', x: cx, y, z: cz, radius: 12, discovered: false };
    } else if (kind === 5) {
      buildLighthouse(world, cx, y, cz);
      return { name: `Lighthouse (${rx},${rz})`, icon: '🚨', color: '#ff5555', x: cx, y, z: cz, radius: 10, discovered: false };
    } else {
      buildVillageHouse(world, cx, y, cz, 'z+');
      return { name: `Explorer Cabin (${rx},${rz})`, icon: '🏡', color: '#ffe066', x: cx, y, z: cz, radius: 8, discovered: false };
    }
  }

  /**
   * 11. Tactical Cover & Mission Arena at (cx, floorY, cz):
   *     - 6 tightly spaced multi-story buildings (Command HQ with underground
   *       Basement Vault, 2-Story Barracks with balcony & under-stair cubby,
   *       Warehouse with attic crawlspace, Sniper Overwatch Tower, Safehouse)
   *     - 1-block-tall Crouch Secret Vents connecting rooms & exteriors
   *     - Hollow Giant Stealth Trees & Walk-In Hollow Bushes for hiding
   *     - Shipping Containers, Wooden Fences & 1-block Sandbag/Stone Barricades
   */
  function buildTacticalCompound(world, cx, floorY, cz) {
    const R = 32;
    prepareSite(world, cx, floorY, cz, R + 3, R + 3, 24, BLOCK.GRASS);

    // Cobblestone & asphalt tactical courtyard + alleys
    fillBox(world, cx - R, floorY, cz - R, cx + R, floorY, cz + R, BLOCK.GRASS);
    fillBox(world, cx - 22, floorY, cz - 22, cx + 22, floorY, cz + 22, BLOCK.COBBLESTONE);
    // Central cross alleys
    fillBox(world, cx - 3, floorY, cz - R, cx + 3, floorY, cz + R, BLOCK.ASPHALT);
    fillBox(world, cx - R, floorY, cz - 3, cx + R, floorY, cz + 3, BLOCK.ASPHALT);

    // Outer compound perimeter wall with sniper gaps, wooden fence sections & 4 gates
    for (let i = -R; i <= R; i++) {
      for (const [wx, wz] of [[cx + i, cz - R], [cx + i, cz + R], [cx - R, cz + i], [cx + R, cz + i]]) {
        if (Math.abs(i) <= 3) continue; // 4 main entry gates
        const isWoodFence = Math.abs(i) >= 14 && Math.abs(i) <= 22;
        world.setBlockRaw(wx, floorY + 1, wz, isWoodFence ? BLOCK.PLANKS : BLOCK.COBBLESTONE);
        world.setBlockRaw(wx, floorY + 2, wz, isWoodFence ? BLOCK.PLANKS : BLOCK.CONCRETE);
        if (!isWoodFence && Math.abs(i) % 4 !== 0) {
          world.setBlockRaw(wx, floorY + 3, wz, BLOCK.COBBLESTONE);
        }
      }
    }

    // 1. Command HQ (NW Quadrant: cx - 12, cz - 12) with Underground Basement Vault & Secret 1-Block Vent!
    const hqX = cx - 12, hqZ = cz - 12;
    // Underground Basement Vault (floorY - 4 .. floorY - 1)
    fillBox(world, hqX - 5, floorY - 4, hqZ - 5, hqX + 5, floorY - 1, hqZ + 5, BLOCK.BASALT);
    fillBox(world, hqX - 4, floorY - 3, hqZ - 4, hqX + 4, floorY - 1, hqZ + 4, BLOCK.AIR);
    world.setBlockRaw(hqX - 3, floorY - 1, hqZ - 3, BLOCK.LANTERN);
    world.setBlockRaw(hqX + 3, floorY - 1, hqZ + 3, BLOCK.LANTERN);
    // 2-Story Command HQ above ground + rooftop parapet
    fillBox(world, hqX - 6, floorY + 1, hqZ - 6, hqX + 6, floorY + 8, hqZ + 6, BLOCK.CONCRETE);
    fillBox(world, hqX - 5, floorY + 1, hqZ - 5, hqX + 5, floorY + 3, hqZ + 5, BLOCK.AIR);
    fillBox(world, hqX - 5, floorY + 4, hqZ - 5, hqX + 5, floorY + 4, hqZ + 5, BLOCK.PLANKS);
    fillBox(world, hqX - 5, floorY + 5, hqZ - 5, hqX + 5, floorY + 7, hqZ + 5, BLOCK.AIR);
    // Stairwell down to Basement Vault & up to 2nd Floor + Under-Stair 1-Block Hiding Cubby!
    fillBox(world, hqX + 2, floorY, hqZ - 4, hqX + 4, floorY, hqZ - 2, BLOCK.AIR);
    for (let s = 1; s <= 3; s++) {
      world.setBlockRaw(hqX + 1 + s, floorY - 4 + s, hqZ - 3, BLOCK.COBBLESTONE);
      world.setBlockRaw(hqX - 4 + s, floorY + s, hqZ - 4, BLOCK.PLANKS);
    }
    fillBox(world, hqX - 3, floorY + 4, hqZ - 4, hqX, floorY + 4, hqZ - 4, BLOCK.AIR); // stair opening
    // Under-stair 1-block hiding cubby at (hqX - 1, floorY + 1, hqZ - 4)
    world.setBlockRaw(hqX - 1, floorY + 1, hqZ - 4, BLOCK.AIR);
    world.setBlockRaw(hqX - 1, floorY + 2, hqZ - 4, BLOCK.PLANKS);
    // Doors, broken windows & 1-Block Secret Crouch Vent on East & South walls!
    fillBox(world, hqX, floorY + 1, hqZ + 6, hqX + 1, floorY + 2, hqZ + 6, BLOCK.AIR);
    fillBox(world, hqX - 3, floorY + 2, hqZ + 6, hqX - 2, floorY + 2, hqZ + 6, BLOCK.AIR);
    fillBox(world, hqX - 3, floorY + 6, hqZ + 6, hqX + 3, floorY + 6, hqZ + 6, BLOCK.GLASS);
    // 1-Block-Tall Secret Crouch Vent (only 1 block high at floorY + 1!)
    world.setBlockRaw(hqX + 6, floorY + 1, hqZ + 2, BLOCK.AIR);
    world.setBlockRaw(hqX + 6, floorY + 2, hqZ + 2, BLOCK.MOSSY_CONCRETE);
    world.setBlockRaw(hqX - 6, floorY + 1, hqZ - 2, BLOCK.AIR);
    world.setBlockRaw(hqX - 6, floorY + 2, hqZ - 2, BLOCK.MOSSY_CONCRETE);
    world.setBlockRaw(hqX, floorY + 3, hqZ, BLOCK.LANTERN);
    world.setBlockRaw(hqX, floorY + 7, hqZ, BLOCK.LANTERN);

    // 2. Two-Story Barracks with Wooden Balcony (NE Quadrant: cx + 12, cz - 12)
    const barX = cx + 12, barZ = cz - 12;
    fillBox(world, barX - 6, floorY + 1, barZ - 5, barX + 6, floorY + 8, barZ + 5, BLOCK.BRICK);
    fillBox(world, barX - 5, floorY + 1, barZ - 4, barX + 5, floorY + 3, barZ + 4, BLOCK.AIR);
    fillBox(world, barX - 5, floorY + 4, barZ - 4, barX + 5, floorY + 4, barZ + 4, BLOCK.PLANKS);
    fillBox(world, barX - 5, floorY + 5, barZ - 4, barX + 5, floorY + 7, barZ + 4, BLOCK.AIR);
    // Exterior climbable stairs + wrap-around 2nd-floor balcony
    fillBox(world, barX - 6, floorY + 4, barZ + 6, barX + 6, floorY + 4, barZ + 7, BLOCK.PLANKS);
    fillBox(world, barX - 6, floorY + 5, barZ + 7, barX + 6, floorY + 5, barZ + 7, BLOCK.WOOD);
    for (let s = 1; s <= 4; s++) {
      world.setBlockRaw(barX - 7, floorY + s, barZ + 2 + s, BLOCK.PLANKS);
    }
    // Doors, balcony doorway & 1-block secret vent under stairs
    fillBox(world, barX, floorY + 1, barZ + 5, barX + 1, floorY + 2, barZ + 5, BLOCK.AIR);
    fillBox(world, barX, floorY + 5, barZ + 5, barX + 1, floorY + 6, barZ + 5, BLOCK.AIR);
    world.setBlockRaw(barX - 6, floorY + 1, barZ, BLOCK.AIR); // 1-block secret crawl vent!
    world.setBlockRaw(barX, floorY + 3, barZ, BLOCK.LANTERN);
    world.setBlockRaw(barX, floorY + 7, barZ, BLOCK.LANTERN);

    // 3. Warehouse & Attic Crawlspace (SW Quadrant: cx - 13, cz + 13)
    const warX = cx - 13, warZ = cz + 13;
    fillBox(world, warX - 6, floorY + 1, warZ - 6, warX + 6, floorY + 7, warZ + 6, BLOCK.COBBLESTONE);
    fillBox(world, warX - 5, floorY + 1, warZ - 5, warX + 5, floorY + 4, warZ + 5, BLOCK.AIR);
    // Low 1-Block Attic Crawlspace rafters at floorY + 5 (floorY + 6 is AIR, floorY + 7 is roof!)
    fillBox(world, warX - 5, floorY + 5, warZ - 5, warX + 5, floorY + 5, warZ + 2, BLOCK.PLANKS);
    fillBox(world, warX - 5, floorY + 6, warZ - 5, warX + 5, floorY + 6, warZ + 5, BLOCK.AIR);
    // Stacked crates ladder up into the 1-block Attic Crawlspace!
    world.setBlockRaw(warX + 4, floorY + 1, warZ + 4, BLOCK.CRATE);
    world.setBlockRaw(warX + 4, floorY + 2, warZ + 3, BLOCK.PLANKS);
    world.setBlockRaw(warX + 4, floorY + 3, warZ + 2, BLOCK.CRATE);
    world.setBlockRaw(warX + 4, floorY + 4, warZ + 1, BLOCK.PLANKS);
    // Hidden 1-block gap behind stacked crates in Warehouse corner
    fillBox(world, warX - 4, floorY + 1, warZ - 3, warX - 3, floorY + 2, warZ - 3, BLOCK.PLANKS);
    world.setBlockRaw(warX - 5, floorY + 1, warZ - 4, BLOCK.AIR); // secret crate cubby
    // Wide bay doors & secret crawl vent
    fillBox(world, warX + 6, floorY + 1, warZ - 1, warX + 6, floorY + 3, warZ + 1, BLOCK.AIR);
    world.setBlockRaw(warX, floorY + 1, warZ - 6, BLOCK.AIR); // 1-block secret vent!
    world.setBlockRaw(warX, floorY + 4, warZ, BLOCK.LANTERN);

    // 4. Safehouse & Sniper Overwatch Tower (SE Quadrant: cx + 13, cz + 13)
    const safX = cx + 13, safZ = cz + 13;
    fillBox(world, safX - 5, floorY + 1, safZ - 5, safX + 5, floorY + 6, safZ + 5, BLOCK.PLANKS);
    fillBox(world, safX - 4, floorY + 1, safZ - 4, safX + 4, floorY + 4, safZ + 4, BLOCK.AIR);
    // Tall Sniper Overwatch Tower on the SE corner
    fillBox(world, safX + 2, floorY + 6, safZ + 2, safX + 5, floorY + 12, safZ + 5, BLOCK.COBBLESTONE);
    fillBox(world, safX + 3, floorY + 6, safZ + 3, safX + 4, floorY + 11, safZ + 4, BLOCK.AIR);
    for (let s = 1; s <= 5; s++) {
      world.setBlockRaw(safX - 3 + s, floorY + s, safZ + 3, BLOCK.COBBLESTONE);
    }
    fillBox(world, safX - 5, floorY + 1, safZ, safX - 5, floorY + 2, safZ + 1, BLOCK.AIR);
    fillBox(world, safX - 5, floorY + 2, safZ - 3, safX - 5, floorY + 3, safZ - 2, BLOCK.AIR); // broken window
    world.setBlockRaw(safX, floorY + 1, safZ - 5, BLOCK.AIR); // 1-block secret vent!
    world.setBlockRaw(safX, floorY + 4, safZ, BLOCK.LANTERN);

    // 5. Steel Shipping Containers with crawl tunnels in the alleys
    const containers = [
      [cx - 2, cz - 14, BLOCK.BRICK, true],
      [cx + 14, cz - 2, BLOCK.SANDSTONE, false],
      [cx - 14, cz + 2, BLOCK.COBBLESTONE, false],
    ];
    for (const [kx, kz, mat, alongZ] of containers) {
      if (alongZ) {
        fillBox(world, kx - 1, floorY + 1, kz - 3, kx + 1, floorY + 3, kz + 3, mat);
        fillBox(world, kx, floorY + 1, kz - 3, kx, floorY + 2, kz + 3, BLOCK.AIR); // walk-through container tunnel!
      } else {
        fillBox(world, kx - 3, floorY + 1, kz - 1, kx + 3, floorY + 3, kz + 1, mat);
        fillBox(world, kx - 3, floorY + 1, kz, kx + 3, floorY + 2, kz, BLOCK.AIR);
      }
    }

    // 6. Waist-high 1-Block Sandbag / Stone Cover Barricades across the courtyard
    const barricades = [
      [cx - 5, cz - 5, 3, 0], [cx + 5, cz - 5, 3, 0],
      [cx - 5, cz + 5, 3, 0], [cx + 5, cz + 5, 3, 0],
      [cx - 8, cz, 0, 3], [cx + 8, cz, 0, 3],
    ];
    for (const [bx, bz, rx, rz] of barricades) {
      fillBox(world, bx - rx, floorY + 1, bz - rz, bx + rx, floorY + 1, bz + rz, BLOCK.SANDSTONE);
    }

    // 7. Hollow Walk-In Stealth Bushes (3x3 leaves with a hollow 1x1 interior hiding spot!)
    const bushes = [
      [cx - 25, cz - 18], [cx + 25, cz - 18],
      [cx - 25, cz + 18], [cx + 25, cz + 18],
      [cx - 18, cz - 25], [cx + 18, cz - 25],
      [cx - 18, cz + 25], [cx + 18, cz + 25],
      [cx - 6, cz - 24], [cx + 6, cz + 24],
    ];
    for (const [bx, bz] of bushes) {
      fillBox(world, bx - 1, floorY + 1, bz - 1, bx + 1, floorY + 2, bz + 1, BLOCK.LEAVES);
      // Hollow inside + 1-block crouch entry on one side so players can hide inside the bush!
      world.setBlockRaw(bx, floorY + 1, bz, BLOCK.AIR);
      world.setBlockRaw(bx, floorY + 1, bz + 1, BLOCK.AIR);
    }

    // 8. Hollow Giant Stealth Trees (3x3 trunk with 1-block crouch opening into hollow spy trunk!)
    for (const [tx, tz] of [[cx - 24, cz - 6], [cx + 24, cz + 6], [cx - 24, cz + 24], [cx + 24, cz - 24]]) {
      fillBox(world, tx - 1, floorY + 1, tz - 1, tx + 1, floorY + 6, tz + 1, BLOCK.WOOD);
      fillBox(world, tx - 3, floorY + 6, tz - 3, tx + 3, floorY + 9, tz + 3, BLOCK.LEAVES);
      // Hollow interior inside the trunk + 1-block crouch entry hole + spy window
      fillBox(world, tx, floorY + 1, tz, tx, floorY + 3, tz, BLOCK.AIR);
      world.setBlockRaw(tx + 1, floorY + 1, tz, BLOCK.AIR); // 1-block crouch entry
      world.setBlockRaw(tx - 1, floorY + 2, tz, BLOCK.AIR); // spy hole
    }

    world.tacticalOrigin = {
      x: cx,
      y: floorY,
      z: cz,
      intelSpots: [
        { x: hqX, y: floorY - 3, z: hqZ, label: 'Command HQ Basement Vault' },
        { x: barX, y: floorY + 5, z: barZ, label: 'Barracks 2nd-Floor Office' },
        { x: warX, y: floorY + 6, z: warZ - 2, label: 'Warehouse Attic Crawlspace' },
      ],
      extractPos: { x: cx, y: floorY + 1, z: cz + 26 },
      hidingSpots: [
        { x: hqX - 1, y: floorY + 1, z: hqZ - 4, label: 'HQ Under-Stair Cubby' },
        { x: warX - 2, y: floorY + 6, z: warZ - 3, label: 'Warehouse Attic Rafters' },
        { x: cx - 24, y: floorY + 1, z: cz - 6, label: 'Hollow Ancient Tree Trunk' },
        { x: cx + 25, y: floorY + 1, z: cz - 18, label: 'Hollow Stealth Bush' },
      ],
    };
  }

  function buildBankVaultCompound(world, cx, floorY, cz) {
    const R = 20;
    prepareSite(world, cx, floorY, cz, R + 3, R + 3, 18, BLOCK.ASPHALT);
    fillBox(world, cx - R, floorY, cz - R, cx + R, floorY, cz + R, BLOCK.COBBLESTONE);

    fillBox(world, cx - 10, floorY + 1, cz - 12, cx + 10, floorY + 8, cz + 8, BLOCK.CONCRETE);
    fillBox(world, cx - 9, floorY + 1, cz - 11, cx + 9, floorY + 7, cz + 7, BLOCK.AIR);
    for (const px of [-6, -2, 2, 6]) {
      fillBox(world, cx + px, floorY + 1, cz + 9, cx + px, floorY + 7, cz + 9, BLOCK.SANDSTONE);
    }
    fillBox(world, cx - 1, floorY + 1, cz + 8, cx + 1, floorY + 3, cz + 8, BLOCK.AIR);

    // Inner Gold Vault Partition Wall at cz - 3 with a 3x3 Steel Vault Door
    fillBox(world, cx - 9, floorY + 1, cz - 3, cx + 9, floorY + 7, cz - 3, BLOCK.BASALT);
    fillBox(world, cx - 1, floorY + 1, cz - 3, cx + 1, floorY + 3, cz - 3, BLOCK.SANDSTONE);

    // Side Power Generator Room on East wing (cx + 7, cz + 3)
    fillBox(world, cx + 5, floorY + 1, cz + 1, cx + 5, floorY + 4, cz + 7, BLOCK.CONCRETE);
    fillBox(world, cx + 5, floorY + 1, cz + 4, cx + 5, floorY + 2, cz + 5, BLOCK.AIR);
    world.setBlockRaw(cx + 8, floorY + 1, cz + 3, BLOCK.CRYSTAL);
    world.setBlockRaw(cx + 8, floorY + 2, cz + 3, BLOCK.LANTERN);

    for (const [lx, lz] of [[-5, 3], [5, 3], [-5, -8], [5, -8], [0, -8]]) {
      world.setBlockRaw(cx + lx, floorY + 6, cz + lz, BLOCK.LANTERN);
    }

    fillBox(world, cx - 4, floorY, cz + 12, cx + 4, floorY, cz + 18, BLOCK.ASPHALT);
    world.setBlockRaw(cx - 4, floorY + 1, cz + 12, BLOCK.LANTERN);
    world.setBlockRaw(cx + 4, floorY + 1, cz + 12, BLOCK.LANTERN);

    world.bankOrigin = {
      x: cx,
      y: floorY,
      z: cz,
      generatorPos: { x: cx + 7.5, y: floorY + 1, z: cz + 3.5 },
      vaultDoorPos: { x: cx + 0.5, y: floorY + 1, z: cz - 2.5 },
      vaultBlocks: [
        [cx - 1, floorY + 1, cz - 3], [cx, floorY + 1, cz - 3], [cx + 1, floorY + 1, cz - 3],
        [cx - 1, floorY + 2, cz - 3], [cx, floorY + 2, cz - 3], [cx + 1, floorY + 2, cz - 3],
        [cx - 1, floorY + 3, cz - 3], [cx, floorY + 3, cz - 3], [cx + 1, floorY + 3, cz - 3],
      ],
      lootBagSpots: [
        { x: cx - 3.5, y: floorY + 1, z: cz - 7.5 },
        { x: cx + 0.5, y: floorY + 1, z: cz - 8.5 },
        { x: cx + 4.5, y: floorY + 1, z: cz - 7.5 },
      ],
      helipadPos: { x: cx + 0.5, y: floorY + 1, z: cz + 15.5 },
    };
  }

  return { placeAllStructures, spawnInfiniteRegionLandmark, createHomeFurnitureMesh };
})();
