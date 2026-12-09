/* ==========================================================================
   textures.js – Ultra-HD 64x64 procedural block textures with micro-bump
                 normal shading (27 tiles), hotbar icons, and high-res 3D
                 sign/decal/billboard textures for Nilukshan branding
   ========================================================================== */
'use strict';

const TILE_SIZE = 64;
const ATLAS_TILES = 107;

const TextureFactory = (() => {
  const COLORS = {
    grass:     [92, 168, 54],
    dirt:      [136, 96, 66],
    stone:     [130, 133, 138],
    bark:      [104, 78, 48],
    rings:     [184, 146, 92],
    leaves:    [56, 128, 38],
    sand:      [224, 206, 148],
    mortar:    [186, 178, 168],
    brick:     [162, 68, 48],
    water:     [42, 108, 208],
    wave:      [130, 188, 250],
    glass:     [210, 238, 248],
    iron:      [48, 44, 42],
    planks:    [178, 140, 86],
    cobble:    [118, 120, 124],
    cactus:    [52, 138, 54],
    asphalt:   [58, 62, 68],
    concrete:  [164, 168, 172],
    moss:      [78, 134, 58],
    crate:     [168, 122, 64],
    snow:      [240, 246, 254],
    ice:       [145, 206, 250],
    basalt:    [54, 52, 60],
    sandstone: [214, 190, 130],
    crystal:   [65, 240, 255],
  };

  const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

  function createAtlasCanvas(seed = 7) {
    const canvas = document.createElement('canvas');
    canvas.width = TILE_SIZE * ATLAS_TILES;
    canvas.height = TILE_SIZE;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(canvas.width, canvas.height);
    const rng = mulberry32(seed);
    const noise = new ValueNoise2D(seed + 31);
    const S = TILE_SIZE;

    const baseR = new Float32Array(S * S);
    const baseG = new Float32Array(S * S);
    const baseB = new Float32Array(S * S);
    const baseA = new Uint8Array(S * S);
    const height = new Float32Array(S * S);

    const setPx = (x, y, rgb, f = 1, h = 0, a = 255) => {
      const i = y * S + x;
      baseR[i] = rgb[0] * f;
      baseG[i] = rgb[1] * f;
      baseB[i] = rgb[2] * f;
      baseA[i] = a;
      height[i] = h;
    };

    const flushTile = (tile, bumpStrength = 0.22) => {
      for (let y = 0; y < S; y++) {
        const yn = (y - 1 + S) % S, yp = (y + 1) % S;
        for (let x = 0; x < S; x++) {
          const xn = (x - 1 + S) % S, xp = (x + 1) % S;
          const idx = y * S + x;
          const dx = height[y * S + xp] - height[y * S + xn];
          const dy = height[yp * S + x] - height[yn * S + x];
          const shade = 1 - (dx * 0.7 + dy * 0.9) * bumpStrength;
          const out = (y * canvas.width + tile * S + x) * 4;
          img.data[out]     = clamp255(baseR[idx] * shade);
          img.data[out + 1] = clamp255(baseG[idx] * shade);
          img.data[out + 2] = clamp255(baseB[idx] * shade);
          img.data[out + 3] = baseA[idx];
        }
      }
    };

    const each = (fn) => {
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) fn(x, y);
    };

    // 0. Grass top
    each((x, y) => {
      const n = noise.fbm(x / 8, y / 8, 3, 8);
      const blade = ((x * 7 + y * 13) % 5 === 0 ? 0.08 : 0) + (rng() - 0.5) * 0.1;
      const h = n * 0.8 + blade * 2;
      const tint = [COLORS.grass[0] + (n - 0.5) * 22, COLORS.grass[1] + (n - 0.5) * 18, COLORS.grass[2]];
      setPx(x, y, tint, 0.86 + n * 0.24 + blade, h);
    });
    flushTile(TILE.GRASS_TOP, 0.24);

    // 2. Dirt & 1. Grass side
    const paintDirtBuffer = () => each((x, y) => {
      const n = noise.fbm(x / 7 + 10, y / 7 + 10, 3, 8);
      const pebble = noise.noise(x / 2.5 + 30, y / 2.5 + 30, 16);
      const f = 0.8 + n * 0.28 + (pebble > 0.76 ? 0.16 : pebble < 0.2 ? -0.14 : 0) + (rng() - 0.5) * 0.07;
      setPx(x, y, COLORS.dirt, f, n + pebble * 0.7);
    });
    paintDirtBuffer();
    flushTile(TILE.DIRT, 0.28);

    paintDirtBuffer();
    for (let x = 0; x < S; x++) {
      const wave = Math.floor(8 + noise.fbm(x / 8, 0, 2, 8) * 12);
      for (let y = 0; y < wave; y++) {
        const n = noise.fbm(x / 8, y / 8, 3, 8);
        const edge = y >= wave - 2 ? -0.12 : 0;
        setPx(x, y, COLORS.grass, 0.86 + n * 0.25 + edge + (rng() - 0.5) * 0.08, 1.3 + n);
      }
    }
    flushTile(TILE.GRASS_SIDE, 0.28);

    // 3. Stone
    each((x, y) => {
      const strata = noise.fbm(x / 12, y / 5, 3, 8);
      const grain = (rng() - 0.5) * 0.07;
      const crack = Math.abs(noise.noise(x / 7 + 4, y / 7 + 9, 8) - 0.5) < 0.028 ? -0.22 : 0;
      const h = strata + crack * 1.5 + grain;
      setPx(x, y, COLORS.stone, 0.82 + strata * 0.28 + crack + grain, h);
    });
    flushTile(TILE.STONE, 0.34);

    // 4. Wood bark
    each((x, y) => {
      const ridge = noise.fbm(x / 3.5, y / 18, 3, 16);
      const knot = Math.hypot(x - 22, (y - 36) * 0.5) < 5 ? -0.18 : 0;
      const grain = (rng() - 0.5) * 0.06;
      setPx(x, y, COLORS.bark, 0.76 + ridge * 0.36 + knot + grain, ridge * 1.5 + knot);
    });
    flushTile(TILE.WOOD_SIDE, 0.35);

    // 5. Wood top
    each((x, y) => {
      const d = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5));
      const r = Math.hypot(x - 31.5, y - 31.5);
      if (d > 26) {
        const n = noise.fbm(x / 5, y / 5, 2, 8);
        setPx(x, y, COLORS.bark, 0.78 + n * 0.25, n);
      } else {
        const ring = Math.sin(r * 1.35) * 0.5 + 0.5;
        setPx(x, y, COLORS.rings, 0.84 + ring * 0.2 + (rng() - 0.5) * 0.05, ring * 0.6);
      }
    });
    flushTile(TILE.WOOD_TOP, 0.22);

    // 6. Leaves
    each((x, y) => {
      const cluster = noise.fbm(x / 5, y / 5, 3, 8);
      const hole = cluster < 0.31 && (x + y) % 2 === 0;
      if (hole) {
        setPx(x, y, COLORS.leaves, 1, 0, 0);
      } else {
        const vein = (x % 4 === 0 || y % 4 === 0) ? -0.05 : 0.04;
        setPx(x, y, COLORS.leaves, 0.72 + cluster * 0.48 + vein + (rng() - 0.5) * 0.08, cluster * 1.4);
      }
    });
    flushTile(TILE.LEAVES, 0.28);

    // 7. Bedrock
    each((x, y) => {
      const n = noise.fbm(x / 4, y / 4, 3, 16);
      const c = 45 + Math.floor(n * 3.99) * 28;
      setPx(x, y, [c, c, c + 4], 0.9 + (rng() - 0.5) * 0.15, n * 1.8);
    });
    flushTile(TILE.BEDROCK, 0.4);

    // 8. Sand
    each((x, y) => {
      const wave = Math.sin((x * 0.35 + y * 0.9) * 0.45 + noise.noise(x / 10, y / 10, 8) * 3) * 0.5 + 0.5;
      const grain = (rng() - 0.5) * 0.07;
      setPx(x, y, COLORS.sand, 0.9 + wave * 0.14 + grain, wave * 0.9 + grain);
    });
    flushTile(TILE.SAND, 0.24);

    // 9. Glass
    each((x, y) => {
      const border = x < 3 || y < 3 || x >= S - 3 || y >= S - 3;
      const inner = x === 3 || y === 3 || x === S - 4 || y === S - 4;
      const s1 = Math.abs((x - y) - 10) <= 1 && x > 10 && x < 34;
      const s2 = Math.abs((x - y) - 18) === 0 && x > 18 && x < 44;
      if (border) setPx(x, y, COLORS.glass, 0.88, 1.0);
      else if (inner) setPx(x, y, [150, 195, 215], 0.9, 0.4);
      else if (s1 || s2) setPx(x, y, [255, 255, 255], 1, 0.5, 235);
      else setPx(x, y, COLORS.glass, 1, 0, 0);
    });
    flushTile(TILE.GLASS, 0.2);

    // 10. Brick
    const brickTint = Array.from({ length: 64 }, () => 0.86 + rng() * 0.24);
    each((x, y) => {
      const rowH = 16, brickW = 32;
      const row = Math.floor(y / rowH);
      const off = (row % 2) * (brickW / 2);
      const lx = (x + off) % brickW;
      const ly = y % rowH;
      const mortar = ly < 2 || lx < 2;
      if (mortar) {
        const g = 0.88 + (rng() - 0.5) * 0.1;
        setPx(x, y, COLORS.mortar, g, 0.0);
      } else {
        const id = row * 4 + Math.floor((x + off) / brickW);
        const n = noise.fbm(x / 6, y / 6, 2, 8);
        const bevel = (ly === 2 || lx === 2 || ly === rowH - 1 || lx === brickW - 1) ? 0.65 : 1.0;
        setPx(x, y, COLORS.brick, brickTint[id] * (0.88 + n * 0.2) + (rng() - 0.5) * 0.05, bevel + n * 0.3);
      }
    });
    flushTile(TILE.BRICK, 0.36);

    // 11. Water
    each((x, y) => {
      const n1 = noise.fbm(x / 8, y / 8, 3, 8);
      const n2 = noise.fbm((x + 20) / 8, (y + 20) / 8, 3, 8);
      const caustic = 1 - Math.min(1, Math.abs(n1 - n2) * 4.5);
      const crest = caustic > 0.72;
      const rgb = crest ? COLORS.wave : COLORS.water;
      setPx(x, y, rgb, 0.86 + n1 * 0.2 + caustic * 0.15, n1 + caustic * 0.5);
    });
    flushTile(TILE.WATER, 0.15);

    // 12. Lantern
    each((x, y) => {
      const d = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5));
      const bar = y >= 15 && y <= 17 || y >= 46 && y <= 48 || x >= 15 && x <= 17 || x >= 46 && x <= 48;
      if (d > 26 || (bar && d > 21)) {
        setPx(x, y, COLORS.iron, 0.85 + (rng() - 0.5) * 0.15, 1.2);
      } else {
        const glow = Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 30);
        setPx(x, y, [255, 185 + 68 * glow, 75 + 165 * glow], 0.96 + (rng() - 0.5) * 0.05, glow);
      }
    });
    flushTile(TILE.LANTERN, 0.18);

    // 13. Wooden Planks
    each((x, y) => {
      const boardH = 16;
      const row = Math.floor(y / boardH);
      const ly = y % boardH;
      const jointX = (row * 23 + 14) % S;
      const seam = ly === 0 || ly === boardH - 1 || Math.abs(x - jointX) <= 0;
      const grain = noise.fbm(x / 16 + row * 3, y / 3, 2, 16);
      if (seam) {
        setPx(x, y, COLORS.bark, 0.65, 0.1);
      } else {
        const boardShade = 0.94 + (row % 2) * 0.08;
        setPx(x, y, COLORS.planks, boardShade * (0.86 + grain * 0.24) + (rng() - 0.5) * 0.04, 0.8 + grain * 0.4);
      }
    });
    flushTile(TILE.PLANKS, 0.3);

    // 14. Cobblestone
    const cells = [];
    const cellRng = mulberry32(seed + 101);
    for (let cy = 0; cy < 4; cy++) {
      for (let cx = 0; cx < 4; cx++) {
        cells.push({
          x: (cx + 0.2 + cellRng() * 0.6) * 16,
          y: (cy + 0.2 + cellRng() * 0.6) * 16,
          shade: 0.82 + cellRng() * 0.32,
        });
      }
    }
    each((x, y) => {
      let d1 = 1e9, d2 = 1e9, best = cells[0];
      for (const c of cells) {
        let dx = Math.abs(x - c.x); if (dx > S / 2) dx = S - dx;
        let dy = Math.abs(y - c.y); if (dy > S / 2) dy = S - dy;
        const d = Math.hypot(dx, dy);
        if (d < d1) { d2 = d1; d1 = d; best = c; }
        else if (d < d2) { d2 = d; }
      }
      const edge = d2 - d1;
      const n = noise.fbm(x / 5, y / 5, 2, 8);
      if (edge < 2.1) {
        setPx(x, y, [72, 74, 78], 0.8 + n * 0.2, 0.0);
      } else {
        const dome = Math.min(1, (edge - 2.1) / 5);
        setPx(x, y, COLORS.cobble, best.shade * (0.85 + n * 0.22) + (rng() - 0.5) * 0.05, dome + n * 0.25);
      }
    });
    flushTile(TILE.COBBLESTONE, 0.42);

    // 15. Cactus
    each((x, y) => {
      const rib = Math.sin((x / S) * Math.PI * 8) * 0.5 + 0.5;
      const spine = (x % 8 === 4 && (y + Math.floor(x / 8) * 5) % 12 === 3);
      if (spine) {
        setPx(x, y, [235, 230, 195], 1.0, 1.5);
      } else {
        const n = noise.fbm(x / 6, y / 6, 2, 8);
        setPx(x, y, COLORS.cactus, 0.74 + rib * 0.34 + (n - 0.5) * 0.12, rib * 1.2);
      }
    });
    flushTile(TILE.CACTUS, 0.32);

    // 16. Asphalt
    each((x, y) => {
      const n = noise.fbm(x / 6, y / 6, 3, 8);
      const crack = Math.abs(noise.noise(x / 9 + 17, y / 9 + 29, 8) - 0.5) < 0.022 ? -0.26 : 0;
      const speck = (rng() - 0.5) * 0.16;
      setPx(x, y, COLORS.asphalt, 0.86 + n * 0.26 + crack + speck, n + crack * 2 + speck);
    });
    flushTile(TILE.ASPHALT, 0.32);

    // 17. Concrete & 18. Mossy Concrete
    const paintConcrete = (withMoss) => each((x, y) => {
      const n = noise.fbm(x / 9, y / 9, 3, 8);
      const seam = x === 0 || y === 0 || x === 31 || y === 31;
      const crack = Math.abs(noise.noise(x / 8 + 3, y / 8 + 11, 8) - 0.5) < 0.024 ? -0.18 : 0;
      const mossMask = withMoss ? noise.fbm(x / 6 + 44, y / 6 + 19, 3, 8) : 0;
      if (withMoss && (mossMask > 0.53 || (y < 14 && mossMask > 0.42))) {
        setPx(x, y, COLORS.moss, 0.78 + mossMask * 0.35 + (rng() - 0.5) * 0.08, 1.1 + mossMask);
      } else if (seam) {
        setPx(x, y, COLORS.concrete, 0.72, 0.1);
      } else {
        setPx(x, y, COLORS.concrete, 0.88 + n * 0.2 + crack + (rng() - 0.5) * 0.05, 0.7 + n * 0.4 + crack);
      }
    });
    paintConcrete(false);
    flushTile(TILE.CONCRETE, 0.28);

    paintConcrete(true);
    flushTile(TILE.MOSSY_CONCRETE, 0.34);

    // 19. Supply Crate
    each((x, y) => {
      const border = x < 7 || y < 7 || x >= S - 7 || y >= S - 7;
      const diag = Math.abs(x - y) < 5 || Math.abs((S - 1 - x) - y) < 5;
      const beacon = Math.abs(x - 31.5) < 8 && Math.abs(y - 31.5) < 8;
      const grain = noise.fbm(x / 10, y / 4, 2, 8);
      if (beacon) {
        setPx(x, y, [255, 200, 55], 1.0, 1.3);
      } else if (border || diag) {
        setPx(x, y, [92, 66, 38], 0.85 + grain * 0.2, 1.1);
      } else {
        const plank = (y % 12 === 0) ? 0.7 : 0.92 + grain * 0.18;
        setPx(x, y, COLORS.crate, plank, 0.6 + grain * 0.3);
      }
    });
    flushTile(TILE.CRATE, 0.32);

    // 20. Snow top & 21. Snow side
    each((x, y) => {
      const n = noise.fbm(x / 8, y / 8, 3, 8);
      const sparkle = rng() > 0.92 ? 0.08 : 0;
      setPx(x, y, COLORS.snow, 0.92 + n * 0.12 + sparkle, n * 0.9);
    });
    flushTile(TILE.SNOW, 0.18);

    paintDirtBuffer();
    for (let x = 0; x < S; x++) {
      const wave = Math.floor(10 + noise.fbm(x / 8, 2, 2, 8) * 14);
      for (let y = 0; y < wave; y++) {
        const n = noise.fbm(x / 8, y / 8, 3, 8);
        setPx(x, y, COLORS.snow, 0.92 + n * 0.12, 1.3 + n);
      }
    }
    flushTile(TILE.SNOW_SIDE, 0.25);

    // 22. Glacial Ice
    each((x, y) => {
      const n = noise.fbm(x / 9, y / 9, 3, 8);
      const streak = Math.abs((x * 0.7 - y) % 22) < 1.8 ? 0.16 : 0;
      const crack = Math.abs(noise.noise(x / 7 + 5, y / 7 + 19, 8) - 0.5) < 0.025 ? 0.22 : 0;
      setPx(x, y, COLORS.ice, 0.88 + n * 0.18 + streak + crack, n + crack);
    });
    flushTile(TILE.ICE, 0.22);

    // 23. Volcanic Basalt
    each((x, y) => {
      const n = noise.fbm(x / 5, y / 5, 3, 8);
      const fissure = Math.abs(noise.noise(x / 6 + 12, y / 6 + 4, 8) - 0.5) < 0.026;
      if (fissure) {
        setPx(x, y, [220, 75, 18], 1.0, 0.1);
      } else {
        setPx(x, y, COLORS.basalt, 0.75 + n * 0.4 + (rng() - 0.5) * 0.1, n * 1.6);
      }
    });
    flushTile(TILE.BASALT, 0.42);

    // 24. Molten Lava
    each((x, y) => {
      const n = noise.fbm(x / 7, y / 7, 3, 8);
      const crust = n < 0.36;
      const rgb = crust ? [135, 36, 12] : n > 0.65 ? [255, 215, 65] : [255, 105, 18];
      setPx(x, y, rgb, 0.92 + n * 0.18, n);
    });
    flushTile(TILE.LAVA, 0.15);

    // 25. Carved Temple Sandstone
    each((x, y) => {
      const row = Math.floor(y / 16);
      const off = (row % 2) * 32;
      const seam = y % 16 < 2 || (x + off) % 32 < 2 || y === 6 || y === 8;
      const n = noise.fbm(x / 8, y / 8, 2, 8);
      if (seam) {
        setPx(x, y, COLORS.sandstone, 0.76, 0.1);
      } else {
        setPx(x, y, COLORS.sandstone, 0.9 + n * 0.18 + (rng() - 0.5) * 0.05, 0.8 + n * 0.3);
      }
    });
    flushTile(TILE.SANDSTONE, 0.32);

    // 26. Glowing Alien Crystal
    each((x, y) => {
      const facet = ((Math.floor(x / 8) + Math.floor(y / 8)) % 2) * 0.14;
      const d = Math.hypot(x - 31.5, y - 31.5) / 45;
      const pulse = Math.sin(x * 0.3) * Math.cos(y * 0.3) * 0.15;
      const rgb = d < 0.45 ? [160, 255, 255] : (x + y) % 16 < 8 ? COLORS.crystal : [175, 95, 255];
      setPx(x, y, rgb, 0.9 + facet + pulse, facet * 3);
    });
    flushTile(TILE.CRYSTAL, 0.25);

    /* ----------------------------------------------------------------------
       Expanded Minecraft-Style 64x64 Procedural Textures (Tiles 27..106)
       ---------------------------------------------------------------------- */

    // Helper: Wood Log Bark & Log Rings
    const paintLogBark = (tile, barkCol, streakCol) => {
      each((x, y) => {
        const ridge = noise.fbm(x / 3.5, y / 16, 3, 16);
        const streak = (x % 7 === 0 || (x + y) % 19 === 0) ? 0.14 : 0;
        const rgb = streak > 0 ? streakCol : barkCol;
        setPx(x, y, rgb, 0.78 + ridge * 0.34 + (rng() - 0.5) * 0.06, ridge * 1.4);
      });
      flushTile(tile, 0.34);
    };
    const paintLogTop = (tile, barkCol, coreCol) => {
      each((x, y) => {
        const d = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5));
        const r = Math.hypot(x - 31.5, y - 31.5);
        if (d > 26) {
          const n = noise.fbm(x / 5, y / 5, 2, 8);
          setPx(x, y, barkCol, 0.8 + n * 0.24, n);
        } else {
          const ring = Math.sin(r * 1.35) * 0.5 + 0.5;
          setPx(x, y, coreCol, 0.85 + ring * 0.2, ring * 0.6);
        }
      });
      flushTile(tile, 0.22);
    };
    const paintPlanks = (tile, plankCol, seamCol) => {
      each((x, y) => {
        const boardH = 16;
        const row = Math.floor(y / boardH);
        const ly = y % boardH;
        const jointX = (row * 23 + 14) % S;
        const seam = ly === 0 || ly === boardH - 1 || x === jointX;
        const grain = noise.fbm(x / 16 + row * 3, y / 3, 2, 16);
        if (seam) {
          setPx(x, y, seamCol, 0.68, 0.1);
        } else {
          const shade = 0.93 + (row % 2) * 0.08;
          setPx(x, y, plankCol, shade * (0.86 + grain * 0.24) + (rng() - 0.5) * 0.04, 0.8 + grain * 0.4);
        }
      });
      flushTile(tile, 0.3);
    };
    const paintOre = (tile, oreCol, glow = false) => {
      each((x, y) => {
        const strata = noise.fbm(x / 12, y / 5, 3, 8);
        const gx = Math.floor(x / 4), gy = Math.floor(y / 4);
        const hVal = ((gx * 73 + gy * 151 + tile * 19) % 37);
        const inCluster = (gx >= 2 && gx <= 13 && gy >= 2 && gy <= 13) && (hVal < 5);
        if (inCluster) {
          const spark = ((x + y) % 3 === 0) ? 1.16 : 0.92;
          setPx(x, y, oreCol, spark, 1.45);
        } else {
          setPx(x, y, COLORS.stone, 0.82 + strata * 0.28 + (rng() - 0.5) * 0.05, strata);
        }
      });
      flushTile(tile, glow ? 0.24 : 0.35);
    };
    const paintGemBlock = (tile, baseCol, hiCol) => {
      each((x, y) => {
        const border = x < 4 || y < 4 || x >= S - 4 || y >= S - 4;
        const inner = (x >= 10 && x < S - 10 && y >= 10 && y < S - 10) && (x === 10 || y === 10 || x === S - 11 || y === S - 11);
        const diag = ((x + y) % 24) < 5;
        const n = noise.fbm(x / 10, y / 10, 2, 8);
        const rgb = diag ? hiCol : baseCol;
        const f = border ? 0.78 : inner ? 1.12 : 0.92 + n * 0.16;
        setPx(x, y, rgb, f, border ? 1.2 : inner ? 1.4 : 0.8 + n * 0.3);
      });
      flushTile(tile, 0.28);
    };
    const paintColoredConcrete = (tile, col) => {
      each((x, y) => {
        const n = noise.fbm(x / 10, y / 10, 2, 8);
        const micro = (rng() - 0.5) * 0.035;
        setPx(x, y, col, 0.93 + n * 0.12 + micro, n * 0.5);
      });
      flushTile(tile, 0.16);
    };
    const paintColoredWool = (tile, col) => {
      each((x, y) => {
        const weave = ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0) ? 0.06 : -0.05;
        const n = noise.fbm(x / 5, y / 5, 3, 8);
        setPx(x, y, col, 0.88 + n * 0.22 + weave + (rng() - 0.5) * 0.05, n * 1.3 + weave * 2);
      });
      flushTile(tile, 0.34);
    };
    const paintStainedGlass = (tile, col) => {
      each((x, y) => {
        const border = x < 3 || y < 3 || x >= S - 3 || y >= S - 3;
        const s1 = Math.abs((x - y) - 10) <= 1 && x > 10 && x < 36;
        const s2 = Math.abs((x - y) - 20) === 0 && x > 18 && x < 46;
        if (border) {
          setPx(x, y, col, 0.95, 1.0, 245);
        } else if (s1 || s2) {
          setPx(x, y, [255, 255, 255], 1.0, 0.5, 225);
        } else {
          setPx(x, y, col, 1.05, 0.1, 135);
        }
      });
      flushTile(tile, 0.18);
    };

    // 27. Coarse Dirt
    each((x, y) => {
      const n = noise.fbm(x / 5, y / 5, 3, 8);
      const gravel = ((x * 13 + y * 29) % 11 === 0);
      const col = gravel ? [115, 110, 106] : [120, 82, 54];
      setPx(x, y, col, 0.78 + n * 0.34 + (rng() - 0.5) * 0.1, n * 1.5);
    });
    flushTile(TILE.COARSE_DIRT, 0.35);

    // 28 & 29. Podzol Top & Side
    each((x, y) => {
      const n = noise.fbm(x / 6, y / 6, 3, 8);
      const leaf = (x * 7 + y * 11) % 9 === 0;
      const col = leaf ? [142, 92, 42] : [98, 62, 34];
      setPx(x, y, col, 0.82 + n * 0.3 + (rng() - 0.5) * 0.08, n * 1.2);
    });
    flushTile(TILE.PODZOL_TOP, 0.28);

    paintDirtBuffer();
    for (let x = 0; x < S; x++) {
      const wave = Math.floor(9 + noise.fbm(x / 8, 5, 2, 8) * 11);
      for (let y = 0; y < wave; y++) {
        const n = noise.fbm(x / 6, y / 6, 3, 8);
        setPx(x, y, [112, 70, 36], 0.85 + n * 0.28, 1.2 + n);
      }
    }
    flushTile(TILE.PODZOL_SIDE, 0.28);

    // 30. Red Sand
    each((x, y) => {
      const wave = Math.sin((x * 0.35 + y * 0.9) * 0.45 + noise.noise(x / 10, y / 10, 8) * 3) * 0.5 + 0.5;
      setPx(x, y, [198, 104, 42], 0.88 + wave * 0.18 + (rng() - 0.5) * 0.07, wave);
    });
    flushTile(TILE.RED_SAND, 0.26);

    // 31. Gravel
    each((x, y) => {
      const n = noise.fbm(x / 4, y / 4, 3, 16);
      const p = ((Math.floor(x / 3) * 17 + Math.floor(y / 3) * 31) % 5) * 0.05;
      setPx(x, y, [136, 132, 130], 0.76 + n * 0.28 + p + (rng() - 0.5) * 0.08, n * 1.6 + p * 3);
    });
    flushTile(TILE.GRAVEL, 0.38);

    // 32. Clay
    each((x, y) => {
      const n = noise.fbm(x / 8, y / 8, 3, 8);
      setPx(x, y, [160, 166, 180], 0.88 + n * 0.18 + (rng() - 0.5) * 0.04, n * 0.7);
    });
    flushTile(TILE.CLAY, 0.22);

    // 33. Packed Ice
    each((x, y) => {
      const n = noise.fbm(x / 8, y / 8, 3, 8);
      const streak = Math.abs((x + y * 0.8) % 18) < 2 ? 0.12 : 0;
      setPx(x, y, [130, 182, 240], 0.88 + n * 0.18 + streak, n);
    });
    flushTile(TILE.PACKED_ICE, 0.22);

    // 34. Moss Block
    each((x, y) => {
      const n = noise.fbm(x / 6, y / 6, 3, 8);
      setPx(x, y, [82, 138, 50], 0.84 + n * 0.28 + (rng() - 0.5) * 0.08, n * 1.2);
    });
    flushTile(TILE.MOSS_BLOCK, 0.28);

    // 35..47. Wood Logs, Planks & Leaves
    // Birch Log (white bark with dark horizontal notches)
    each((x, y) => {
      const n = noise.fbm(x / 8, y / 8, 2, 8);
      const notch = (y % 13 === 4 && (x + y * 3) % 16 < 6);
      const col = notch ? [62, 58, 52] : [226, 222, 212];
      setPx(x, y, col, 0.88 + n * 0.16, notch ? 0.2 : 0.9 + n * 0.3);
    });
    flushTile(TILE.BIRCH_LOG_SIDE, 0.26);
    paintLogTop(TILE.BIRCH_LOG_TOP, [215, 210, 200], [216, 198, 142]);

    paintLogBark(TILE.SPRUCE_LOG_SIDE, [68, 46, 28], [52, 34, 20]);
    paintLogTop(TILE.SPRUCE_LOG_TOP, [68, 46, 28], [134, 98, 60]);

    paintLogBark(TILE.DARK_OAK_LOG_SIDE, [54, 38, 22], [40, 28, 16]);
    paintLogTop(TILE.DARK_OAK_LOG_TOP, [54, 38, 22], [96, 68, 40]);

    paintLogBark(TILE.JUNGLE_LOG_SIDE, [94, 74, 42], [72, 92, 44]);
    paintLogTop(TILE.JUNGLE_LOG_TOP, [94, 74, 42], [168, 128, 82]);

    paintPlanks(TILE.BIRCH_PLANKS, [216, 198, 140], [168, 150, 102]);
    paintPlanks(TILE.SPRUCE_PLANKS, [118, 86, 52], [82, 58, 34]);
    paintPlanks(TILE.DARK_OAK_PLANKS, [76, 50, 28], [48, 32, 16]);

    // Spruce Leaves & Cherry Blossom Pink Leaves
    each((x, y) => {
      const cluster = noise.fbm(x / 5, y / 5, 3, 8);
      if (cluster < 0.28 && (x + y) % 2 === 0) setPx(x, y, [38, 88, 48], 1, 0, 0);
      else setPx(x, y, [38, 92, 50], 0.75 + cluster * 0.42 + (rng() - 0.5) * 0.08, cluster * 1.4);
    });
    flushTile(TILE.SPRUCE_LEAVES, 0.28);

    each((x, y) => {
      const cluster = noise.fbm(x / 5, y / 5, 3, 8);
      if (cluster < 0.27 && (x + y) % 2 === 0) setPx(x, y, [244, 162, 198], 1, 0, 0);
      else {
        const petal = ((x * 5 + y * 9) % 7 === 0) ? [255, 210, 232] : [242, 148, 190];
        setPx(x, y, petal, 0.84 + cluster * 0.32 + (rng() - 0.5) * 0.06, cluster * 1.3);
      }
    });
    flushTile(TILE.CHERRY_LEAVES, 0.26);

    // 48. Mossy Cobblestone
    each((x, y) => {
      const n = noise.fbm(x / 5, y / 5, 3, 8);
      const moss = noise.fbm(x / 6 + 21, y / 6 + 37, 2, 8) > 0.50;
      const col = moss ? [78, 138, 56] : COLORS.cobble;
      setPx(x, y, col, 0.8 + n * 0.3 + (rng() - 0.5) * 0.08, n * 1.5);
    });
    flushTile(TILE.MOSSY_COBBLESTONE, 0.38);

    // 49. Smooth Stone
    each((x, y) => {
      const border = x < 2 || y < 2 || x >= S - 2 || y >= S - 2 || y === 31;
      const n = noise.fbm(x / 10, y / 10, 2, 8);
      setPx(x, y, [162, 164, 168], border ? 0.72 : 0.92 + n * 0.14, border ? 0.1 : 0.8 + n * 0.2);
    });
    flushTile(TILE.SMOOTH_STONE, 0.25);

    // 50 & 51. Stone Bricks & Cracked Stone Bricks
    const paintStoneBricks = (tile, cracked) => {
      each((x, y) => {
        const row = Math.floor(y / 32);
        const off = (row % 2) * 32;
        const seam = y % 32 < 2 || (x + off) % 32 < 2;
        const n = noise.fbm(x / 7, y / 7, 3, 8);
        const crack = cracked && Math.abs(noise.noise(x / 5 + 9, y / 5 + 14, 8) - 0.5) < 0.042;
        if (seam || crack) {
          setPx(x, y, [72, 74, 78], 0.75, 0.05);
        } else {
          setPx(x, y, [132, 134, 138], 0.86 + n * 0.22 + (rng() - 0.5) * 0.05, 0.9 + n * 0.35);
        }
      });
      flushTile(tile, 0.35);
    };
    paintStoneBricks(TILE.STONE_BRICKS, false);
    paintStoneBricks(TILE.CRACKED_STONE_BRICKS, true);

    // 52. Granite
    each((x, y) => {
      const n = noise.fbm(x / 5, y / 5, 3, 8);
      const speck = ((x * 11 + y * 17) % 7 === 0) ? [192, 146, 128] : [154, 102, 86];
      setPx(x, y, speck, 0.82 + n * 0.28 + (rng() - 0.5) * 0.08, n * 1.3);
    });
    flushTile(TILE.GRANITE, 0.32);

    // 53. Red Sandstone
    each((x, y) => {
      const row = Math.floor(y / 16);
      const off = (row % 2) * 32;
      const seam = y % 16 < 2 || (x + off) % 32 < 2;
      const n = noise.fbm(x / 8, y / 8, 2, 8);
      setPx(x, y, [188, 98, 42], seam ? 0.74 : 0.9 + n * 0.18, seam ? 0.1 : 0.8 + n * 0.3);
    });
    flushTile(TILE.RED_SANDSTONE, 0.32);

    // 54. Obsidian
    each((x, y) => {
      const n = noise.fbm(x / 6, y / 6, 3, 8);
      const glint = ((x * 13 + y * 7) % 23 === 0) ? [92, 54, 142] : [26, 18, 42];
      setPx(x, y, glint, 0.78 + n * 0.38, n * 1.5);
    });
    flushTile(TILE.OBSIDIAN, 0.36);

    // 55. Quartz Block
    each((x, y) => {
      const border = x < 2 || y < 2 || x >= S - 2 || y >= S - 2;
      const n = noise.fbm(x / 10, y / 10, 2, 8);
      setPx(x, y, [240, 236, 228], border ? 0.84 : 0.95 + n * 0.08, border ? 0.3 : 0.9 + n * 0.2);
    });
    flushTile(TILE.QUARTZ_BLOCK, 0.2);

    // 56..63. Colored Concretes
    paintColoredConcrete(TILE.BLACK_CONCRETE, [26, 28, 34]);
    paintColoredConcrete(TILE.WHITE_CONCRETE, [234, 238, 240]);
    paintColoredConcrete(TILE.RED_CONCRETE, [172, 38, 34]);
    paintColoredConcrete(TILE.BLUE_CONCRETE, [44, 72, 174]);
    paintColoredConcrete(TILE.YELLOW_CONCRETE, [240, 192, 36]);
    paintColoredConcrete(TILE.GREEN_CONCRETE, [74, 148, 46]);
    paintColoredConcrete(TILE.CYAN_CONCRETE, [34, 152, 168]);
    paintColoredConcrete(TILE.PURPLE_CONCRETE, [124, 46, 172]);

    // 64..74. Ores & Solid Valuable Blocks
    paintOre(TILE.COAL_ORE, [28, 30, 34]);
    paintOre(TILE.IRON_ORE, [216, 174, 142]);
    paintOre(TILE.GOLD_ORE, [252, 212, 48]);
    paintOre(TILE.DIAMOND_ORE, [92, 246, 242]);
    paintOre(TILE.EMERALD_ORE, [42, 228, 98]);
    paintOre(TILE.REDSTONE_ORE, [242, 36, 36], true);
    paintOre(TILE.LAPIS_ORE, [38, 86, 218]);

    paintGemBlock(TILE.IRON_BLOCK, [214, 218, 224], [244, 248, 252]);
    paintGemBlock(TILE.GOLD_BLOCK, [246, 198, 42], [255, 238, 120]);
    paintGemBlock(TILE.DIAMOND_BLOCK, [78, 232, 226], [185, 255, 252]);
    paintGemBlock(TILE.EMERALD_BLOCK, [38, 206, 92], [135, 255, 168]);

    // 75..79. Stained Glass
    paintStainedGlass(TILE.STAINED_GLASS_BLUE, [64, 132, 245]);
    paintStainedGlass(TILE.STAINED_GLASS_RED, [235, 64, 64]);
    paintStainedGlass(TILE.STAINED_GLASS_YELLOW, [250, 216, 58]);
    paintStainedGlass(TILE.STAINED_GLASS_GREEN, [68, 208, 84]);
    paintStainedGlass(TILE.STAINED_GLASS_PURPLE, [176, 84, 245]);

    // 80. Glowstone
    each((x, y) => {
      const n = noise.fbm(x / 4, y / 4, 3, 16);
      const bright = n > 0.56 ? [255, 242, 156] : n > 0.38 ? [242, 188, 72] : [156, 104, 38];
      setPx(x, y, bright, 0.94 + (rng() - 0.5) * 0.1, n * 1.5);
    });
    flushTile(TILE.GLOWSTONE, 0.24);

    // 81. Sea Lantern
    each((x, y) => {
      const border = x < 5 || y < 5 || x >= S - 5 || y >= S - 5;
      const d = Math.hypot(x - 31.5, y - 31.5) / 36;
      const col = border ? [96, 162, 158] : d < 0.55 ? [225, 255, 250] : [158, 232, 224];
      setPx(x, y, col, 0.96, border ? 1.1 : 0.5);
    });
    flushTile(TILE.SEA_LANTERN, 0.18);

    // 82. Redstone Lamp
    each((x, y) => {
      const frame = x < 5 || y < 5 || x >= S - 5 || y >= S - 5 || Math.abs(x - 31.5) < 2 || Math.abs(y - 31.5) < 2;
      const d = Math.hypot(x - 31.5, y - 31.5) / 38;
      const col = frame ? [78, 48, 28] : [255, 196 - d * 45, 84];
      setPx(x, y, col, 0.95, frame ? 1.2 : 0.6);
    });
    flushTile(TILE.REDSTONE_LAMP, 0.22);

    // 83..85. Jack o'Lantern & Pumpkin
    each((x, y) => {
      const rib = Math.sin((x / S) * Math.PI * 6) * 0.5 + 0.5;
      const n = noise.fbm(x / 8, y / 8, 2, 8);
      setPx(x, y, [226, 132, 28], 0.8 + rib * 0.25 + (n - 0.5) * 0.1, rib);
    });
    flushTile(TILE.PUMPKIN_SIDE, 0.3);

    each((x, y) => {
      const r = Math.hypot(x - 31.5, y - 31.5);
      const col = r < 6 ? [112, 88, 42] : [224, 132, 28];
      setPx(x, y, col, 0.88 + Math.sin(r * 0.6) * 0.1, r < 6 ? 1.3 : 0.7);
    });
    flushTile(TILE.PUMPKIN_TOP, 0.26);

    each((x, y) => {
      const rib = Math.sin((x / S) * Math.PI * 6) * 0.5 + 0.5;
      const eyeL = x >= 12 && x <= 23 && y >= 16 && y <= 27 && (x - 12 >= (27 - y) * 0.5);
      const eyeR = x >= 40 && x <= 51 && y >= 16 && y <= 27 && (51 - x >= (27 - y) * 0.5);
      const mouth = y >= 38 && y <= 49 && x >= 12 && x <= 51 && ((Math.floor(x / 6) % 2 === 0) || (y >= 41 && y <= 46));
      if (eyeL || eyeR || mouth) {
        setPx(x, y, [255, 238, 110], 1.0, 0.2);
      } else {
        setPx(x, y, [226, 132, 28], 0.8 + rib * 0.24, rib);
      }
    });
    flushTile(TILE.JACK_O_LANTERN_SIDE, 0.26);

    // 86 & 87. Crafting Table Top & Side
    each((x, y) => {
      const border = x < 6 || y < 6 || x >= S - 6 || y >= S - 6;
      const grid = (x % 16 < 2 || y % 16 < 2) && !border;
      const col = border ? [118, 76, 42] : grid ? [78, 48, 26] : [176, 124, 74];
      setPx(x, y, col, 0.92, border ? 1.1 : 0.7);
    });
    flushTile(TILE.CRAFTING_TABLE_TOP, 0.28);

    each((x, y) => {
      const topBand = y < 14;
      const tool = (x >= 14 && x <= 26 && y >= 22 && y <= 46) || (x >= 38 && x <= 48 && y >= 24 && y <= 44);
      const col = topBand ? [142, 88, 52] : tool ? [84, 88, 96] : [172, 132, 82];
      setPx(x, y, col, 0.9 + (rng() - 0.5) * 0.06, topBand || tool ? 1.1 : 0.7);
    });
    flushTile(TILE.CRAFTING_TABLE_SIDE, 0.28);

    // 88 & 89. Furnace Side & Top
    each((x, y) => {
      const border = x < 4 || y < 4 || x >= S - 4 || y >= S - 4;
      const holeTop = x >= 16 && x <= 47 && y >= 14 && y <= 27;
      const fireBot = x >= 16 && x <= 47 && y >= 36 && y <= 50;
      const n = noise.fbm(x / 6, y / 6, 2, 8);
      if (holeTop) setPx(x, y, [32, 34, 38], 0.8, 0.1);
      else if (fireBot) setPx(x, y, y > 43 ? [255, 165, 36] : [58, 32, 24], 0.95, 0.2);
      else setPx(x, y, [126, 128, 132], (border ? 0.75 : 0.9) + (n - 0.5) * 0.15, 0.9 + n * 0.3);
    });
    flushTile(TILE.FURNACE_SIDE, 0.32);

    each((x, y) => {
      const border = x < 4 || y < 4 || x >= S - 4 || y >= S - 4;
      const n = noise.fbm(x / 6, y / 6, 2, 8);
      setPx(x, y, [126, 128, 132], (border ? 0.75 : 0.9) + (n - 0.5) * 0.15, 0.8 + n * 0.3);
    });
    flushTile(TILE.FURNACE_TOP, 0.3);

    // 90. Bookshelf Side
    each((x, y) => {
      const plankBand = y < 8 || (y >= 28 && y < 36) || y >= 56 || x < 4 || x >= S - 4;
      if (plankBand) {
        setPx(x, y, COLORS.planks, 0.88, 1.1);
      } else {
        const bookIdx = Math.floor(x / 7) + (y >= 36 ? 9 : 0);
        const palette = [[186, 44, 42], [44, 118, 186], [52, 156, 68], [214, 172, 46], [138, 62, 168]];
        const spine = x % 7 === 0 ? [38, 28, 20] : palette[bookIdx % palette.length];
        setPx(x, y, spine, 0.9, 0.6);
      }
    });
    flushTile(TILE.BOOKSHELF_SIDE, 0.28);

    // 91 & 92. Storage Chest Side & Top
    each((x, y) => {
      const border = x < 4 || y < 4 || x >= S - 4 || y >= S - 4 || (y >= 22 && y <= 26);
      const latch = x >= 27 && x <= 36 && y >= 18 && y <= 32;
      const col = latch ? [238, 204, 68] : border ? [78, 52, 28] : [176, 124, 54];
      setPx(x, y, col, 0.92, latch ? 1.4 : border ? 1.1 : 0.7);
    });
    flushTile(TILE.CHEST_SIDE, 0.3);

    each((x, y) => {
      const border = x < 4 || y < 4 || x >= S - 4 || y >= S - 4;
      const col = border ? [78, 52, 28] : [176, 124, 54];
      setPx(x, y, col, 0.92, border ? 1.1 : 0.7);
    });
    flushTile(TILE.CHEST_TOP, 0.26);

    // 93 & 94. Hay Bale Side & Top
    each((x, y) => {
      const band = (y >= 14 && y <= 17) || (y >= 46 && y <= 49);
      const straw = ((x * 5 + y) % 4 === 0) ? 0.1 : -0.05;
      const col = band ? [188, 48, 38] : [218, 184, 56];
      setPx(x, y, col, 0.9 + straw, band ? 1.2 : 0.8 + straw);
    });
    flushTile(TILE.HAY_BALE_SIDE, 0.28);

    each((x, y) => {
      const straw = ((x + y * 3) % 4 === 0) ? 0.1 : -0.05;
      setPx(x, y, [218, 184, 56], 0.9 + straw, 0.8 + straw);
    });
    flushTile(TILE.HAY_BALE_TOP, 0.26);

    // 95 & 96. Melon Side & Top
    each((x, y) => {
      const stripe = Math.sin((x / S) * Math.PI * 7) > 0.25;
      const col = stripe ? [84, 138, 32] : [136, 188, 52];
      setPx(x, y, col, 0.9 + (rng() - 0.5) * 0.06, stripe ? 0.9 : 0.6);
    });
    flushTile(TILE.MELON_SIDE, 0.26);

    each((x, y) => {
      const n = noise.fbm(x / 8, y / 8, 2, 8);
      setPx(x, y, [128, 180, 48], 0.88 + n * 0.18, n);
    });
    flushTile(TILE.MELON_TOP, 0.24);

    // 97. Sponge
    each((x, y) => {
      const pore = ((Math.floor(x / 5) * 19 + Math.floor(y / 5) * 37) % 7 === 0);
      const col = pore ? [162, 152, 46] : [224, 216, 78];
      setPx(x, y, col, 0.92 + (rng() - 0.5) * 0.08, pore ? 0.2 : 1.0);
    });
    flushTile(TILE.SPONGE, 0.34);

    // 98..103. Colored Wools
    paintColoredWool(TILE.WHITE_WOOL, [238, 240, 244]);
    paintColoredWool(TILE.RED_WOOL, [192, 44, 42]);
    paintColoredWool(TILE.BLUE_WOOL, [52, 82, 194]);
    paintColoredWool(TILE.GREEN_WOOL, [76, 162, 52]);
    paintColoredWool(TILE.YELLOW_WOOL, [244, 202, 48]);
    paintColoredWool(TILE.BLACK_WOOL, [34, 36, 42]);

    // 104..106. Explodable TNT Block (Side with white 'TNT' label, Top with fuse, Bottom)
    each((x, y) => {
      const whiteBand = y >= 20 && y <= 43;
      const stickSeam = x % 16 === 0;
      if (whiteBand) {
        // Draw crisp pixel-font "TNT" letters across the white center band
        const ly = y - 24;
        const inT1 = ly >= 0 && ly < 16 && ((ly < 3 && x >= 8 && x < 20) || (x >= 12 && x < 16));
        const inN  = ly >= 0 && ly < 16 && ((x >= 24 && x < 27) || (x >= 36 && x < 39) || (Math.abs((x - 26) - ly * 0.65) < 1.8 && x >= 26 && x <= 37));
        const inT2 = ly >= 0 && ly < 16 && ((ly < 3 && x >= 44 && x < 56) || (x >= 48 && x < 52));
        const col = (inT1 || inN || inT2) ? [24, 24, 28] : [242, 242, 244];
        setPx(x, y, col, 0.96, 1.0);
      } else {
        const col = stickSeam ? [138, 26, 20] : [218, 44, 34];
        setPx(x, y, col, 0.92 + (rng() - 0.5) * 0.05, stickSeam ? 0.3 : 0.9);
      }
    });
    flushTile(TILE.TNT_SIDE, 0.28);

    each((x, y) => {
      const r = Math.hypot(x - 31.5, y - 31.5);
      const grid = x % 16 === 0 || y % 16 === 0;
      const col = r < 4.5 ? [245, 245, 245] : r < 8 ? [42, 42, 46] : grid ? [142, 28, 22] : [214, 44, 34];
      setPx(x, y, col, 0.94, r < 8 ? 1.3 : 0.8);
    });
    flushTile(TILE.TNT_TOP, 0.28);

    each((x, y) => {
      const grid = x % 16 === 0 || y % 16 === 0;
      setPx(x, y, grid ? [132, 26, 20] : [196, 40, 32], 0.9, 0.7);
    });
    flushTile(TILE.TNT_BOTTOM, 0.26);

    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function createAtlasTexture(canvas, maxAnisotropy = 4) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.anisotropy = maxAnisotropy;
    texture.generateMipmaps = false;
    return texture;
  }

  function createBlockIcon(atlas, blockId, size = 64) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const s = size;
    const tiles = BLOCK_DEFS[blockId].tiles;
    const scale = s / (2 * TILE_SIZE);
    const faces = [
      [tiles.top,  [scale, -scale / 2, scale, scale / 2, 0, s / 4], 0],
      [tiles.side, [scale,  scale / 2, 0, scale, 0, s / 4], 0.22],
      [tiles.side, [scale, -scale / 2, 0, scale, s / 2, s / 2], 0.42],
    ];

    if (blockId === BLOCK.WATER) ctx.globalAlpha = 0.85;
    for (const [tile, m, shade] of faces) {
      ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(atlas, tile * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
      if (shade > 0 && !BLOCK_DEFS[blockId].emissive) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      }
    }
    return canvas.toDataURL();
  }

  function createWeaponIcon(weaponId, size = 64) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const box = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    if (weaponId === 'pistol') {
      box(14, 20, 34, 10, '#cfd6df');
      box(14, 20, 34, 4, '#eef3f8');
      box(44, 17, 3, 3, '#ff5533');
      box(15, 29, 24, 4, '#444b55');
      box(16, 31, 11, 18, '#5a3d28');
      box(18, 33, 7, 14, '#724d33');
      box(27, 33, 7, 5, '#88929e');
    } else if (weaponId === 'smg') {
      box(12, 24, 10, 4, '#454e59');
      box(20, 21, 22, 10, '#2f353d');
      box(42, 24, 14, 4, '#1c2026');
      box(31, 31, 6, 18, '#3e4650');
      box(21, 31, 6, 12, '#20242a');
      box(39, 18, 3, 3, '#44ff88');
    } else if (weaponId === 'shotgun') {
      box(6, 27, 16, 11, '#8b5a2b');
      box(8, 29, 13, 7, '#a66d38');
      box(20, 23, 14, 9, '#555d66');
      box(34, 23, 24, 4, '#9aa3ad');
      box(34, 27, 22, 3, '#68707a');
      box(36, 29, 14, 6, '#9c6332');
      box(22, 32, 6, 11, '#754922');
    } else if (weaponId === 'rifle') {
      box(6, 26, 13, 10, '#30363d');
      box(19, 22, 20, 10, '#58626e');
      box(24, 16, 9, 6, '#23282e');
      box(26, 18, 5, 2, '#44ddff');
      box(39, 24, 19, 4, '#8d97a3');
      box(39, 23, 11, 7, '#3b424a');
      box(29, 32, 7, 15, '#3a4048');
      box(19, 32, 6, 11, '#262b30');
    } else if (weaponId === 'sniper') {
      box(4, 27, 15, 9, '#344730');
      box(18, 24, 20, 8, '#3d5238');
      box(21, 16, 18, 5, '#181c22');
      box(37, 15, 4, 7, '#11151a');
      box(38, 25, 22, 3, '#262b32');
      box(57, 24, 4, 5, '#1a1e24');
      box(27, 32, 7, 10, '#232830');
    } else if (weaponId === 'rpg') {
      box(6, 24, 40, 9, '#4b5e3c');
      box(4, 22, 5, 13, '#333940');
      box(46, 21, 10, 15, '#6b784e');
      box(55, 25, 6, 7, '#d9442b');
      box(24, 33, 6, 12, '#5c3c24');
    } else if (weaponId === 'minigun') {
      box(8, 22, 18, 16, '#2e343d');
      box(26, 23, 30, 3, '#9aa4b2');
      box(26, 28, 30, 3, '#cfd8e3');
      box(26, 33, 30, 3, '#7d8794');
      box(46, 21, 4, 17, '#f5b82e');
      box(14, 38, 14, 12, '#3d5238');
    } else if (weaponId === 'goldsniper') {
      box(4, 27, 15, 9, '#b8860b');
      box(18, 24, 20, 8, '#ffd700');
      box(21, 16, 18, 5, '#2b2412');
      box(37, 15, 4, 7, '#ffea75');
      box(38, 25, 22, 3, '#ffe055');
      box(57, 24, 4, 5, '#b8860b');
      box(27, 32, 7, 10, '#8b6508');
    } else if (weaponId === 'c4') {
      box(14, 16, 22, 32, '#4b5d3f');
      box(17, 19, 7, 26, '#8c9684');
      box(26, 19, 7, 26, '#8c9684');
      box(14, 28, 22, 5, '#22262c');
      box(22, 22, 6, 6, '#ff2a2a');
      box(40, 24, 12, 22, '#2d333b');
      box(44, 17, 4, 7, '#e04433');
    } else if (weaponId === 'grapple') {
      box(10, 26, 24, 9, '#2b333d');
      box(14, 35, 8, 13, '#1f252d');
      box(34, 28, 14, 4, '#7cd4ff');
      box(48, 18, 4, 24, '#cfd8e3');
      box(50, 15, 8, 4, '#cfd8e3');
      box(50, 41, 8, 4, '#cfd8e3');
    } else if (weaponId === 'portalgun') {
      box(10, 25, 16, 12, '#f0f4f8');
      box(24, 22, 20, 15, '#ffffff');
      box(28, 25, 12, 8, '#00e5ff');
      box(44, 26, 10, 6, '#262c34');
      box(52, 18, 5, 8, '#ff7700');
      box(52, 33, 5, 8, '#00bfff');
    } else if (weaponId === 'railgun') {
      box(6, 25, 16, 12, '#1e1b2e');
      box(22, 22, 34, 11, '#2d2846');
      box(25, 25, 28, 5, '#00ffff');
      box(30, 19, 4, 17, '#d946ef');
      box(42, 19, 4, 17, '#d946ef');
      box(16, 34, 8, 13, '#171524');
    } else if (weaponId === 'katana') {
      box(8, 42, 12, 6, '#1f1b2c');
      box(18, 36, 4, 14, '#ffd700');
      box(22, 32, 12, 5, '#00ffff');
      box(32, 24, 14, 5, '#ff00ff');
      box(44, 16, 14, 4, '#00ffff');
    }
    return canvas.toDataURL();
  }

  /**
   * Creates a crisp high-resolution 3D sign, plaque, aircraft decal, or
   * rooftop billboard texture for in-world Nilukshan creator signatures.
   */
  function createSignTexture(lines, {
    width = 512,
    height = 192,
    bg = '#1b222c',
    border = '#e0b044',
    color = '#ffffff',
    subColor = '#8fd16a',
    weathered = false,
  } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = Math.max(4, Math.round(height * 0.055));
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, width - ctx.lineWidth, height - ctx.lineWidth);
    }

    if (weathered) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let i = 0; i < 28; i++) {
        ctx.fillRect((i * 73) % width, (i * 41) % height, 18 + (i % 20), 6 + (i % 12));
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const arr = Array.isArray(lines) ? lines : [lines];
    if (arr.length === 1) {
      ctx.font = `900 ${Math.round(height * 0.52)}px "Segoe UI", Impact, Arial, sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(arr[0], width / 2, height / 2);
    } else {
      ctx.font = `900 ${Math.round(height * 0.34)}px "Segoe UI", Impact, Arial, sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(arr[0], width / 2, height * 0.36);

      ctx.font = `700 ${Math.round(height * 0.20)}px "Segoe UI", Consolas, Arial, sans-serif`;
      ctx.fillStyle = subColor;
      ctx.fillText(arr[1], width / 2, height * 0.72);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  return { createAtlasCanvas, createAtlasTexture, createBlockIcon, createWeaponIcon, createSignTexture };
})();
