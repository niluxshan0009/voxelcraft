/* ==========================================================================
   world.js – TRUE INFINITE 16x16 chunk streaming voxel world (no fixed borders)
              with 6 exploration biomes (Plains, Giant Forest, Golden Desert
              & Oases, Snowy Alpine Mountains & Frozen Lakes, Volcanic
              Ashlands with Lava, Tropical Coast & Islands, Abandoned City),
              1-2 chunks/frame streaming queue, and clean mesh disposal.
   ========================================================================== */
'use strict';

const CHUNK_SIZE = 16;
const WATER_LEVEL = 13;
const WATER_SURFACE = 0.875;
const SKY_SHADOW = 0.42;
const AO_LEVELS = [0.52, 0.70, 0.86, 1.0];
const UV_INSET = 0.002;
const LIGHT_CURVE = Float32Array.from({ length: 16 }, (_, l) => (l === 0 ? 0 : Math.pow(0.85, 15 - l)));

/* --------------------------------------------------------------------------
   Block materials
   -------------------------------------------------------------------------- */

const LIGHTING = {
  daylight: { value: 1.0 },
  time: { value: 0.0 },
  wetness: { value: 0.0 },
};

function createBlockMaterials(texture) {
  const patchSolid = (mat, hook) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDaylight = LIGHTING.daylight;
      shader.uniforms.uWetness = LIGHTING.wetness;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aLight;\nvarying vec2 vLight;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = aLight;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDaylight;\nuniform float uWetness;\nvarying vec2 vLight;')
        .replace(
          hook,
          [
            hook,
            'reflectedLight.indirectDiffuse *= (0.32 + 0.68 * vLight.x);',
            hook === '#include <lights_fragment_end>' ? 'reflectedLight.directSpecular *= (1.0 + uWetness * 2.4);' : '',
            'vec3 torchLight = diffuseColor.rgb * (vLight.y * vLight.y) * vec3(1.15, 0.85, 0.52);',
            'totalEmissiveRadiance += torchLight;',
          ].join('\n')
        );
    };
    return mat;
  };

  const patchWater = (mat, hook) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDaylight = LIGHTING.daylight;
      shader.uniforms.uTime = LIGHTING.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aLight;\nvarying vec2 vLight;\nvarying vec3 vWorldPos;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvLight = aLight;\nvWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDaylight;\nuniform float uTime;\nvarying vec2 vLight;\nvarying vec3 vWorldPos;')
        .replace(
          hook,
          [
            hook,
            'float wave = sin(vWorldPos.x * 2.8 + uTime * 3.4) * cos(vWorldPos.z * 2.6 - uTime * 2.8);',
            'vec3 shimmer = vec3(0.14, 0.24, 0.34) * max(0.0, wave) * uDaylight;',
            'vec3 torchLight = diffuseColor.rgb * (vLight.y * vLight.y) * vec3(1.1, 0.85, 0.5);',
            'totalEmissiveRadiance += shimmer + torchLight;',
          ].join('\n')
        );
    };
    return mat;
  };

  // Fast tier: lightweight MeshLambertMaterial with true 360° directional face normals
  const solidFast = patchSolid(new THREE.MeshLambertMaterial({
    map: texture,
    vertexColors: true,
    alphaTest: 0.5,
  }), '#include <aomap_fragment>');

  const waterFast = patchWater(new THREE.MeshLambertMaterial({
    map: texture,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
  }), '#include <aomap_fragment>');

  // Medium / High tier: MeshPhongMaterial with wet specular sheen
  const solidHigh = patchSolid(new THREE.MeshPhongMaterial({
    map: texture,
    vertexColors: true,
    alphaTest: 0.5,
    shininess: 16,
    specular: new THREE.Color(0x1f242c),
  }), '#include <lights_fragment_end>');

  const waterHigh = patchWater(new THREE.MeshPhongMaterial({
    map: texture,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    shininess: 48,
    specular: new THREE.Color(0x6699cc),
    depthWrite: false,
    side: THREE.DoubleSide,
  }), '#include <lights_fragment_end>');

  return { solid: solidFast, water: waterFast, solidFast, waterFast, solidHigh, waterHigh };
}

/* --------------------------------------------------------------------------
   Cube faces (neutral uniform side albedo so real 3D lights control 360° shading!)
   -------------------------------------------------------------------------- */
const FACES = (() => {
  const raw = [
    { face: 'side', dir: [-1, 0, 0], shade: 0.98, corners: [[[0, 1, 0], [0, 1]], [[0, 0, 0], [0, 0]], [[0, 1, 1], [1, 1]], [[0, 0, 1], [1, 0]]] },
    { face: 'side', dir: [1, 0, 0], shade: 0.98, corners: [[[1, 1, 1], [0, 1]], [[1, 0, 1], [0, 0]], [[1, 1, 0], [1, 1]], [[1, 0, 0], [1, 0]]] },
    { face: 'bottom', dir: [0, -1, 0], shade: 0.82, corners: [[[1, 0, 1], [1, 0]], [[0, 0, 1], [0, 0]], [[1, 0, 0], [1, 1]], [[0, 0, 0], [0, 1]]] },
    { face: 'top', dir: [0, 1, 0], shade: 1.00, corners: [[[0, 1, 1], [1, 1]], [[1, 1, 1], [0, 1]], [[0, 1, 0], [1, 0]], [[1, 1, 0], [0, 0]]] },
    { face: 'side', dir: [0, 0, -1], shade: 0.98, corners: [[[1, 0, 0], [0, 0]], [[0, 0, 0], [1, 0]], [[1, 1, 0], [0, 1]], [[0, 1, 0], [1, 1]]] },
    { face: 'side', dir: [0, 0, 1], shade: 0.98, corners: [[[0, 0, 1], [0, 0]], [[1, 0, 1], [1, 0]], [[0, 1, 1], [0, 1]], [[1, 1, 1], [1, 1]]] },
  ];

  const add = (...vs) => vs.reduce((r, v) => [r[0] + v[0], r[1] + v[1], r[2] + v[2]], [0, 0, 0]);

  return raw.map(({ face, dir, shade, corners }) => ({
    face, dir, shade,
    corners: corners.map(([pos, uv]) => {
      const tangents = [];
      for (let a = 0; a < 3; a++) {
        if (dir[a] !== 0) continue;
        const t = [0, 0, 0];
        t[a] = pos[a] === 1 ? 1 : -1;
        tangents.push(t);
      }
      return {
        pos, uv,
        n: dir,
        side1: add(dir, tangents[0]),
        side2: add(dir, tangents[1]),
        corner: add(dir, tangents[0], tangents[1]),
      };
    }),
  }));
})();

function shouldRenderFace(id, neighbour) {
  if (neighbour === BLOCK.AIR) return true;
  if (BLOCK_PROPS.opaque[neighbour]) return false;
  if (neighbour === id) return BLOCK_PROPS.isLeaf[id] === 1;
  return true;
}

class MeshData {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.lights = [];
    this.indices = [];
  }

  get vertexCount() {
    return this.positions.length / 3;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('aLight', new THREE.Float32BufferAttribute(this.lights, 2));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}

const BIOME_NAMES = [
  'Lush Plains',
  'Giant Forest',
  'Golden Desert',
  'Snowy Alps',
  'Volcanic Ashlands',
  'Tropical Coast',
  'Abandoned City',
];

class World {
  constructor(scene, materials, { height = 80 } = {}) {
    this.scene = scene;
    this.materials = materials;
    this.height = height;
    this.seed = 0;

    // Infinite chunk storage keyed by "cx,cz"
    this.chunks = new Map();        // key -> { cx, cz, blocks, skyHeight, biomes, maxY }
    this.chunkMeshes = new Map();   // key -> { cx, cz, solid, water }
    this.pendingStamps = new Map(); // key -> Array of [localIndex, blockId]
    this.edits = new Map();         // "x,y,z" -> blockId (player modifications)
    this.dirtyChunks = new Set();
    this.spawnedRegions = new Set();

    // Sparse emissive light source tracking: "x,y,z" -> { x, y, z, level, id }
    this.lightMap = new Map();
    this.renderDistance = 4;
    this.maxPointLights = 2;
    this._lightsDirty = true;
    this._lastLightPx = Infinity;
    this._lastLightPy = Infinity;
    this._lastLightPz = Infinity;
    this._lightCandidates = [];
    this._dirtyQueue = [];
    this._missingQueue = [];
    this._chunkLights = [];
    this.lastFrameChunksBuilt = 0;

    // 360° Omnidirectional Block PointLight Pool (dynamically attaches to closest emissive blocks!)
    this.pointLightPool = [];
    for (let i = 0; i < 8; i++) {
      const pl = new THREE.PointLight(0xffdca0, 0, 16, 1.5);
      pl.visible = false;
      this.scene.add(pl);
      this.pointLightPool.push(pl);
    }

    // Authentic Minecraft Water Flow & Flood Physics (Levels 8 down to 1 + Waterfalls)
    this.waterLevels = new Map();   // "x,y,z" -> 1..8 (default 8 for ocean/source)
    this.waterSources = new Set();  // "x,y,z" -> player/infinite water source blocks (Level 8)
    this.fallingWater = new Set();  // "x,y,z" -> vertical falling waterfall blocks (Level 8)
    this.activeWaterSet = new Set();// "x,y,z" -> cells queued for next water flow tick
    this.waterTickTimer = 0;

    this.landmarks = [];
    this.landmark = null;
    this.homeOrigin = null;
    this.cityOrigin = null;
    this.homeInteractables = [];
    this.furnitureMesh = null;
    this.helipadPos = null;
    this.runwayPos = null;
    this.onBlockChanged = null;

    this._ao = 3; this._sky = 1; this._blk = 0;
  }

  /* ---------------------------------------------- infinite coordinate helpers */

  chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  localIndex(lx, y, lz) {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  inBounds(x, y, z) {
    return y >= 0 && y < this.height;
  }

  getChunk(cx, cz, create = false) {
    const key = `${cx},${cz}`;
    let chunk = this.chunks.get(key);
    if (!chunk && create) {
      chunk = this.generateChunkData(cx, cz);
    }
    return chunk;
  }

  getBlock(x, y, z) {
    if (y < 0 || y >= this.height) return BLOCK.AIR;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return BLOCK.AIR;
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    return chunk.blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
  }

  isSolid(x, y, z) {
    return BLOCK_PROPS.solid[this.getBlock(x, y, z)] === 1;
  }

  isOpaque(x, y, z) {
    return BLOCK_PROPS.opaque[this.getBlock(x, y, z)] === 1;
  }

  /**
   * Used by structure builders at any infinite coordinate `(x, y, z)`.
   * Writes directly if the chunk is already generated, or queues a stamp.
   */
  setBlockRaw(x, y, z, id) {
    if (y < 0 || y >= this.height) return;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const key = `${cx},${cz}`;
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    const idx = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;

    if (BLOCK_PROPS.emissive[id]) {
      this.lightMap.set(`${x},${y},${z}`, { x, y, z, level: BLOCK_PROPS.emissive[id], id });
      this._lightsDirty = true;
    } else if (this.lightMap.has(`${x},${y},${z}`)) {
      this.lightMap.delete(`${x},${y},${z}`);
      this._lightsDirty = true;
    }

    const chunk = this.chunks.get(key);
    if (chunk) {
      chunk.blocks[idx] = id;
      if (y > chunk.maxY && id !== BLOCK.AIR) chunk.maxY = y;
      const col = lz * CHUNK_SIZE + lx;
      if (BLOCK_PROPS.opaque[id] && y > chunk.skyHeight[col]) {
        chunk.skyHeight[col] = y;
      }
    } else {
      let list = this.pendingStamps.get(key);
      if (!list) {
        list = [];
        this.pendingStamps.set(key, list);
      }
      list.push(idx, id);
    }
  }

  /** Set a block during gameplay, record in `this.edits`, and mark chunks dirty. */
  setBlock(x, y, z, id, isWaterFlow = false) {
    if (y < 0 || y >= this.height) return false;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz, true);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    const idx = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
    const old = chunk.blocks[idx];
    const wKey = `${x},${y},${z}`;

    if (old === id && (id !== BLOCK.WATER || isWaterFlow)) return false;

    chunk.blocks[idx] = id;
    if (y > chunk.maxY && id !== BLOCK.AIR) chunk.maxY = y;

    if (!isWaterFlow) {
      this.edits.set(wKey, id);
      if (id === BLOCK.WATER) {
        // Player placed a Water Source Block (Level 8)!
        this.waterSources.add(wKey);
        this.waterLevels.set(wKey, 8);
        this.fallingWater.delete(wKey);
        this.enqueueWaterNeighborhood(x, y, z);
      } else {
        // Breaking a water block or placing a solid block over water
        const wasSource = this.waterSources.delete(wKey);
        const wasWater = this.waterLevels.delete(wKey);
        this.fallingWater.delete(wKey);
        if (wasSource || wasWater || old === BLOCK.WATER) {
          this.enqueueWaterNeighborhood(x, y, z);
        } else {
          // Also check if an adjacent water block can now flow into or is blocked by this edit
          this.enqueueWaterNeighborhood(x, y, z);
        }
      }
    }

    const lKey = wKey;
    if (BLOCK_PROPS.emissive[id]) {
      this.lightMap.set(lKey, { x, y, z, level: BLOCK_PROPS.emissive[id], id });
      this._lightsDirty = true;
    } else if (this.lightMap.delete(lKey)) {
      this._lightsDirty = true;
    }

    if (BLOCK_PROPS.opaque[old] !== BLOCK_PROPS.opaque[id]) {
      this.updateColumnSkyHeight(chunk, lx, lz);
    }

    this.markDirty(x, z);
    if (!isWaterFlow && this.onBlockChanged) this.onBlockChanged(x, y, z, id);
    return true;
  }

  /* -------------------- Authentic Minecraft Water Flow / Flood Physics (Levels 8..1) */

  getWaterLevel(x, y, z) {
    if (this.getBlock(x, y, z) !== BLOCK.WATER) return 0;
    const lvl = this.waterLevels.get(`${x},${y},${z}`);
    return lvl !== undefined ? lvl : 8;
  }

  isWaterSource(x, y, z) {
    if (this.getBlock(x, y, z) !== BLOCK.WATER) return false;
    const key = `${x},${y},${z}`;
    if (this.waterSources.has(key)) return true;
    // Natural ocean/lake water (not in waterLevels map) is treated as source if at/below WATER_LEVEL
    return !this.waterLevels.has(key) && y <= WATER_LEVEL;
  }

  enqueueWaterNeighborhood(x, y, z) {
    const coords = [
      [x, y, z],
      [x + 1, y, z], [x - 1, y, z], [x, y, z + 1], [x, y, z - 1],
      [x, y - 1, z], [x, y + 1, z],
    ];
    for (const [nx, ny, nz] of coords) {
      if (ny >= 1 && ny < this.height) {
        this.activeWaterSet.add(`${nx},${ny},${nz}`);
      }
    }
  }

  setWaterCell(x, y, z, level, falling = false) {
    const key = `${x},${y},${z}`;
    if (level <= 0) {
      this.waterSources.delete(key);
      this.waterLevels.delete(key);
      this.fallingWater.delete(key);
      if (this.getBlock(x, y, z) === BLOCK.WATER) {
        this.setBlock(x, y, z, BLOCK.AIR, true);
      }
      return;
    }
    this.waterLevels.set(key, level);
    if (falling) this.fallingWater.add(key);
    else this.fallingWater.delete(key);

    if (this.getBlock(x, y, z) !== BLOCK.WATER) {
      this.setBlock(x, y, z, BLOCK.WATER, true);
    } else {
      this.markDirty(x, z);
    }
  }

  /**
   * 4-Block Drop-Off Pathfinding:
   * If a drop-off edge exists within 4 blocks horizontally, water preferentially
   * flows toward the closest drop-off direction(s); otherwise flows in all 4 cardinal directions.
   */
  getPreferredFlowDirections(x, y, z) {
    const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let bestWeight = 999;
    const weights = [999, 999, 999, 999];

    const findDropDist = (sx, sz, depth) => {
      const below = this.getBlock(sx, y - 1, sz);
      if (below === BLOCK.AIR || below === BLOCK.WATER) return depth;
      if (depth >= 4) return 999;
      let minD = 999;
      for (const [dx, dz] of cardinals) {
        const nx = sx + dx, nz = sz + dz;
        const nId = this.getBlock(nx, y, nz);
        if (nId !== BLOCK.AIR && nId !== BLOCK.WATER) continue;
        const d = findDropDist(nx, nz, depth + 1);
        if (d < minD) minD = d;
      }
      return minD;
    };

    for (let i = 0; i < 4; i++) {
      const [dx, dz] = cardinals[i];
      const nx = x + dx, nz = z + dz;
      const nId = this.getBlock(nx, y, nz);
      if (nId !== BLOCK.AIR && nId !== BLOCK.WATER) continue;
      if (this.waterSources.has(`${nx},${y},${nz}`)) continue;
      const d = findDropDist(nx, nz, 1);
      weights[i] = d;
      if (d < bestWeight) bestWeight = d;
    }

    if (bestWeight < 999) {
      return cardinals.filter((_, idx) => weights[idx] === bestWeight);
    }
    return cardinals;
  }

  /**
   * Timed Minecraft water simulation tick (~140ms per step, capped at 96 cells/tick).
   * Handles horizontal spread (Levels 8 -> 7 -> 6 -> 5 -> 4 -> 3 -> 2 -> 1),
   * vertical waterfalls, infinite 2x2 / 1x3 water sources, and downstream draining.
   */
  updateWaterPhysics(dt) {
    if (this.activeWaterSet.size === 0) return;
    this.waterTickTimer += dt;
    if (this.waterTickTimer < 0.13) return;
    this.waterTickTimer = 0;

    const batch = Array.from(this.activeWaterSet).slice(0, 96);
    for (const k of batch) this.activeWaterSet.delete(k);

    const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    for (const key of batch) {
      const [x, y, z] = key.split(',').map(Number);
      if (y < 1 || y >= this.height) continue;
      const id = this.getBlock(x, y, z);

      // 1. Check Infinite Water Source formation (2+ adjacent horizontal source blocks over solid/source ground)
      if (id === BLOCK.AIR || (id === BLOCK.WATER && !this.waterSources.has(key))) {
        let adjSources = 0;
        for (const [dx, dz] of cardinals) {
          if (this.waterSources.has(`${x + dx},${y},${z + dz}`)) adjSources++;
        }
        const belowSolidOrSource = this.isSolid(x, y - 1, z) || this.waterSources.has(`${x},${y - 1},${z}`);
        if (adjSources >= 2 && belowSolidOrSource) {
          this.waterSources.add(key);
          this.setWaterCell(x, y, z, 8, false);
          this.enqueueWaterNeighborhood(x, y, z);
          continue;
        }
      }

      if (id !== BLOCK.WATER) continue;

      let lvl = this.getWaterLevel(x, y, z);
      let isFall = this.fallingWater.has(key);

      // 2. Re-evaluate non-source flowing water level (drains when source is removed!)
      if (!this.waterSources.has(key) && this.waterLevels.has(key)) {
        const aboveIsWater = this.getBlock(x, y + 1, z) === BLOCK.WATER;
        let targetLvl = 0;
        let targetFall = false;

        if (aboveIsWater) {
          targetLvl = 8;
          targetFall = true;
        } else {
          let maxNeighbor = 0;
          for (const [dx, dz] of cardinals) {
            const nx = x + dx, nz = z + dz;
            if (this.getBlock(nx, y, nz) !== BLOCK.WATER) continue;
            // Only receive horizontal flow from a neighbor that is a source or has a floor below it
            const nKey = `${nx},${y},${nz}`;
            const neighborSupported = this.waterSources.has(nKey) || this.isSolid(nx, y - 1, nz) || this.getBlock(nx, y - 1, nz) === BLOCK.WATER;
            if (!neighborSupported) continue;
            const nLvl = this.getWaterLevel(nx, y, nz);
            if (nLvl > maxNeighbor) maxNeighbor = nLvl;
          }
          targetLvl = Math.max(0, maxNeighbor - 1);
          targetFall = false;
        }

        if (targetLvl <= 0) {
          // Evaporate / drain this cell back to AIR and propagate drain downstream
          this.setWaterCell(x, y, z, 0, false);
          this.enqueueWaterNeighborhood(x, y, z);
          continue;
        }

        if (targetLvl !== lvl || targetFall !== isFall) {
          // Step down smoothly (1 level per tick when draining) so drying up looks natural
          const newLvl = targetLvl < lvl ? lvl - 1 : targetLvl;
          if (newLvl <= 0) {
            this.setWaterCell(x, y, z, 0, false);
          } else {
            this.setWaterCell(x, y, z, newLvl, targetFall);
          }
          this.enqueueWaterNeighborhood(x, y, z);
          lvl = newLvl;
          isFall = targetFall;
          if (lvl <= 0) continue;
        }
      }

      // 3. Downward Gravity / Waterfall Check
      if (y > 1) {
        const belowId = this.getBlock(x, y - 1, z);
        if (belowId === BLOCK.AIR) {
          this.setWaterCell(x, y - 1, z, 8, true);
          this.enqueueWaterNeighborhood(x, y - 1, z);
          // Non-source flowing water pours straight down without spreading sideways in mid-air
          if (!this.waterSources.has(key)) continue;
        } else if (belowId === BLOCK.WATER && !this.waterSources.has(`${x},${y - 1},${z}`)) {
          if (this.getWaterLevel(x, y - 1, z) < 8 || !this.fallingWater.has(`${x},${y - 1},${z}`)) {
            this.setWaterCell(x, y - 1, z, 8, true);
            this.enqueueWaterNeighborhood(x, y - 1, z);
          }
          if (!this.waterSources.has(key)) continue;
        }
      }

      // 4. Horizontal Outward Spread (Levels 8 -> 7 -> 6 -> 5 -> 4 -> 3 -> 2 -> 1)
      const hasFloorBelow = this.isSolid(x, y - 1, z) || (this.getBlock(x, y - 1, z) === BLOCK.WATER && this.waterSources.has(`${x},${y - 1},${z}`));
      if (lvl > 1 && (hasFloorBelow || this.waterSources.has(key))) {
        const nextLvl = lvl - 1;
        const dirs = this.waterSources.has(key)
          ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
          : this.getPreferredFlowDirections(x, y, z);
        for (const [dx, dz] of dirs) {
          const nx = x + dx, nz = z + dz;
          const nId = this.getBlock(nx, y, nz);
          const nKey = `${nx},${y},${nz}`;
          if (nId === BLOCK.AIR) {
            this.setWaterCell(nx, y, nz, nextLvl, false);
            this.enqueueWaterNeighborhood(nx, y, nz);
          } else if (nId === BLOCK.WATER && !this.waterSources.has(nKey) && !this.fallingWater.has(nKey)) {
            if (this.getWaterLevel(nx, y, nz) < nextLvl) {
              this.setWaterCell(nx, y, nz, nextLvl, false);
              this.enqueueWaterNeighborhood(nx, y, nz);
            }
          }
        }
      }
    }
  }

  /** Returns the 3D water current flow push vector at `(x, y, z)` for players & mobs. */
  getWaterFlowVector(x, y, z) {
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    if (this.getBlock(bx, by, bz) !== BLOCK.WATER) return { x: 0, y: 0, z: 0 };
    const hereLvl = this.getWaterLevel(bx, by, bz);
    let vx = 0, vy = 0, vz = 0;
    const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dz] of cardinals) {
      const nLvl = this.getWaterLevel(bx + dx, by, bz + dz);
      if (nLvl > 0 && nLvl !== hereLvl) {
        const diff = hereLvl - nLvl;
        vx += dx * diff;
        vz += dz * diff;
      } else if (nLvl === 0 && this.getBlock(bx + dx, by - 1, bz + dz) === BLOCK.WATER) {
        vx += dx * 2;
        vz += dz * 2;
      }
    }
    if (this.fallingWater.has(`${bx},${by},${bz}`)) {
      vy = -2.6;
    }
    const len = Math.hypot(vx, vz);
    if (len > 0.001) {
      vx = (vx / len) * 2.2;
      vz = (vz / len) * 2.2;
    }
    return { x: vx, y: vy, z: vz };
  }

  /** Returns true if `(x, y, z)` is sheltered underneath a solid roof/ceiling block. */
  isUnderRoof(x, y, z) {
    const bx = Math.floor(x), by = Math.floor(y) + 1, bz = Math.floor(z);
    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return false;
    const lx = bx - cx * CHUNK_SIZE;
    const lz = bz - cz * CHUNK_SIZE;
    return chunk.skyHeight[lz * CHUNK_SIZE + lx] >= by;
  }

  /** Switches chunk block materials between lightweight Lambert (Fast) and Phong (Medium/High). */
  setMaterialTier(useLambert) {
    if (!this.materials || !this.materials.solidFast || !this.materials.solidHigh) return;
    const targetSolid = useLambert ? this.materials.solidFast : this.materials.solidHigh;
    const targetWater = useLambert ? this.materials.waterFast : this.materials.waterHigh;
    if (this.materials.solid === targetSolid && this.materials.water === targetWater) return;
    this.materials.solid = targetSolid;
    this.materials.water = targetWater;
    for (const entry of this.chunkMeshes.values()) {
      if (entry.solid) entry.solid.material = targetSolid;
      if (entry.water) entry.water.material = targetWater;
    }
  }

  /** Updates the 360° Omnidirectional Block PointLight Pool around `(px, py, pz)`. */
  updateBlockPointLights(px, py, pz) {
    if (!this.pointLightPool || this.pointLightPool.length === 0) return;
    const dxp = px - this._lastLightPx;
    const dyp = py - this._lastLightPy;
    const dzp = pz - this._lastLightPz;
    if (!this._lightsDirty && (dxp * dxp + dyp * dyp + dzp * dzp) < 2.25) return;

    this._lightsDirty = false;
    this._lastLightPx = px;
    this._lastLightPy = py;
    this._lastLightPz = pz;

    const candidates = this._lightCandidates;
    candidates.length = 0;
    for (const s of this.lightMap.values()) {
      const d2 = (s.x - px) * (s.x - px) + (s.y - py) * (s.y - py) + (s.z - pz) * (s.z - pz);
      if (d2 <= 32 * 32) {
        s.d2 = d2;
        candidates.push(s);
      }
    }
    candidates.sort((a, b) => a.d2 - b.d2);

    const cap = Math.min(this.maxPointLights || 2, this.pointLightPool.length);
    for (let i = 0; i < this.pointLightPool.length; i++) {
      const pl = this.pointLightPool[i];
      if (i < cap && i < candidates.length) {
        const c = candidates[i];
        const def = BLOCK_DEFS[c.id];
        const rgb = (def && def.mapColor) ? def.mapColor : [255, 220, 140];
        pl.color.setRGB(
          Math.min(1, rgb[0] / 255 + 0.18),
          Math.min(1, rgb[1] / 255 + 0.15),
          Math.min(1, rgb[2] / 255 + 0.12)
        );
        pl.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
        pl.intensity = (c.level / 15) * 1.45;
        pl.distance = 15;
        pl.visible = true;
      } else {
        pl.visible = false;
        pl.intensity = 0;
      }
    }
  }

  markDirty(x, z) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = Math.floor((x + dx) / CHUNK_SIZE);
        const cz = Math.floor((z + dz) / CHUNK_SIZE);
        this.dirtyChunks.add(`${cx},${cz}`);
      }
    }
  }

  updateColumnSkyHeight(chunk, lx, lz) {
    let y = this.height - 1;
    while (y >= 0 && !BLOCK_PROPS.opaque[chunk.blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx]]) y--;
    chunk.skyHeight[lz * CHUNK_SIZE + lx] = y;
  }

  getSurfaceHeight(x, z) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz, true);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    for (let y = Math.min(this.height - 1, chunk.maxY + 2); y >= 0; y--) {
      if (chunk.blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] !== BLOCK.AIR) return y;
    }
    return WATER_LEVEL;
  }

  getBiomeName(x, z) {
    const sample = this.sampleTerrain(Math.floor(x), Math.floor(z));
    return BIOME_NAMES[sample.biome] || 'Lush Plains';
  }

  getNearbyHomeProp(pos) {
    if (!this.homeInteractables) return null;
    for (const p of this.homeInteractables) {
      if (Math.hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z) <= p.radius) return p;
    }
    return null;
  }

  /* ------------------------------------ deterministic infinite biome & terrain */

  initNoise(seed) {
    this.seed = seed;
    this.elevNoise = new ValueNoise2D(seed);
    this.tempNoise = new ValueNoise2D(seed + 137);
    this.moistNoise = new ValueNoise2D(seed + 293);
    this.riverNoise = new ValueNoise2D(seed + 521);
    this.volcNoise = new ValueNoise2D(seed + 787);
  }

  /**
   * Computes deterministic terrain height, surface/subsurface blocks, and biome
   * code at any infinite world coordinate `(x, z)`.
   */
  sampleTerrain(x, z) {
    const base = this.elevNoise.fbm(x / 92, z / 92, 3);
    const hillMask = Math.max(0, this.elevNoise.fbm(x / 64 + 900, z / 64 + 900, 3) - 0.52) * 2.4;
    const temp = this.tempNoise.fbm(x / 120, z / 120, 2);
    const moist = this.moistNoise.fbm(x / 120, z / 120, 2);
    const river = Math.abs(this.riverNoise.fbm(x / 130 + 50, z / 130 + 50, 2) - 0.5);
    const volc = this.volcNoise.fbm(x / 110 - 400, z / 110 + 400, 2);
    const detail = this.elevNoise.noise(x / 14 + 200, z / 14 + 200);

    // Flatten the central origin hub around (0, 0) for Player Home & Airfield
    const distFromOrigin = Math.hypot(x + 10, z - 2);
    const hubFlatten = Math.max(0, 1 - distFromOrigin / 65);
    const inCity = Math.abs(x - 135) <= 50 && Math.abs(z - 135) <= 50;

    // Biome classification:
    // 0=Lush Plains, 1=Giant Forest, 2=Golden Desert, 3=Snowy Alps, 4=Volcanic Ashlands, 5=Tropical Coast, 6=Abandoned City
    let biome = 0;
    if (inCity) {
      biome = 6;
    } else if (volc > 0.68 && temp > 0.52 && hubFlatten < 0.1) {
      biome = 4; // Volcanic Ashlands
    } else if (hillMask > 0.34 && temp < 0.52 && hubFlatten < 0.2) {
      biome = 3; // Snowy Alpine Mountains
    } else if (temp > 0.56 && moist < 0.48 && hubFlatten < 0.2) {
      biome = 2; // Golden Desert
    } else if (base < 0.38 && hubFlatten < 0.15) {
      biome = 5; // Deep Ocean & Tropical Islands
    } else if (moist > 0.51) {
      biome = 1; // Giant Redwood / Oak Forest
    }

    let h = Math.floor(
      16 + (base - 0.46) * 28 * (1 - hubFlatten * 0.78) +
      (detail - 0.5) * 3.5 +
      hillMask * hillMask * 36 * (1 - hubFlatten)
    );

    if (river < 0.026 && hubFlatten < 0.12 && !inCity) {
      const depth = Math.round((1 - river / 0.026) * 6);
      h = Math.min(h, WATER_LEVEL - depth);
    }
    h = Math.max(3, Math.min(this.height - 20, h));

    return { h, biome, detail, river };
  }

  getTerrainHeight(x, z) {
    return this.sampleTerrain(x, z).h;
  }

  /** Generates a single 16x16 chunk at `(cx, cz)` and applies any pending stamps. */
  generateChunkData(cx, cz) {
    const key = `${cx},${cz}`;
    const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * this.height);
    const skyHeight = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
    const biomes = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    let maxY = WATER_LEVEL + 2;

    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    const rng = mulberry32((Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ this.seed) >>> 0);

    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const z = z0 + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = x0 + lx;
        const { h, biome, detail } = this.sampleTerrain(x, z);
        const col = lz * CHUNK_SIZE + lx;
        biomes[col] = biome;

        const beach = h <= WATER_LEVEL + 1;
        for (let y = 0; y <= h; y++) {
          let id;
          if (y === 0) {
            id = BLOCK.BEDROCK;
          } else if (biome === 4) {
            // Volcanic Ashlands: dark basalt & glowing lava craters
            id = (y === h && h === WATER_LEVEL + 1 && detail > 0.66) ? BLOCK.LAVA : BLOCK.BASALT;
            if (id === BLOCK.LAVA) {
              this.lightMap.set(`${x},${y},${z}`, { x, y, z, level: 15, id: BLOCK.LAVA });
              this._lightsDirty = true;
            }
          } else if (biome === 3) {
            // Snowy Alpine Mountains
            id = y === h ? BLOCK.SNOW : y >= h - 2 && h >= 26 ? BLOCK.STONE : y < h - 3 ? BLOCK.STONE : BLOCK.DIRT;
          } else if (biome === 2 || beach) {
            id = y < h - 3 ? BLOCK.STONE : BLOCK.SAND;
          } else {
            id = y < h - 3 ? BLOCK.STONE : y < h ? BLOCK.DIRT : BLOCK.GRASS;
          }
          blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = id;
        }

        // Fill lakes/oceans (frozen Glacial Ice in Snowy Alps!)
        for (let y = h + 1; y <= WATER_LEVEL; y++) {
          const isIce = biome === 3 && y === WATER_LEVEL;
          blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = isIce ? BLOCK.ICE : BLOCK.WATER;
        }

        skyHeight[col] = Math.max(h, WATER_LEVEL);
        if (skyHeight[col] > maxY) maxY = skyHeight[col];
      }
    }

    const chunk = { cx, cz, blocks, skyHeight, biomes, maxY };
    this.chunks.set(key, chunk);

    // Ensure any infinite regional landmark for this chunk's 160x160 region is registered
    const rx = Math.floor((x0 + 8) / 160);
    const rz = Math.floor((z0 + 8) / 160);
    if ((Math.abs(rx) >= 2 || Math.abs(rz) >= 2) && !this.spawnedRegions.has(`${rx},${rz}`)) {
      this.spawnedRegions.add(`${rx},${rz}`);
      const lm = StructureBuilder.spawnInfiniteRegionLandmark(this, rx, rz);
      if (lm) this.landmarks.push(lm);
    }

    // Apply any pending multi-chunk structure stamps for this chunk
    const stamps = this.pendingStamps.get(key);
    if (stamps) {
      for (let i = 0; i < stamps.length; i += 2) {
        const idx = stamps[i], id = stamps[i + 1];
        blocks[idx] = id;
        const y = Math.floor(idx / (CHUNK_SIZE * CHUNK_SIZE));
        if (y > chunk.maxY && id !== BLOCK.AIR) chunk.maxY = y;
      }
      this.pendingStamps.delete(key);
    }

    // Vegetation pass inside this chunk (avoiding landmarks)
    const nearLandmark = this.landmarks.some(
      (l) => Math.abs(l.x - (x0 + 8)) <= l.radius + 14 && Math.abs(l.z - (z0 + 8)) <= l.radius + 14
    );

    if (!nearLandmark) {
      for (let k = 0; k < 3; k++) {
        const lx = 3 + Math.floor(rng() * 10);
        const lz = 3 + Math.floor(rng() * 10);
        const x = x0 + lx, z = z0 + lz;
        const col = lz * CHUNK_SIZE + lx;
        const biome = biomes[col];
        const y = skyHeight[col];
        const ground = blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];

        if (biome === 2 && ground === BLOCK.SAND && y > WATER_LEVEL + 1) {
          if (rng() < 0.45) {
            const ch = 2 + Math.floor(rng() * 3);
            for (let dy = 1; dy <= ch; dy++) this.setBlockRaw(x, y + dy, z, BLOCK.CACTUS);
          }
        } else if ((ground === BLOCK.GRASS || ground === BLOCK.SNOW) && y > WATER_LEVEL + 1) {
          const chance = biome === 1 ? 0.85 : biome === 3 ? 0.45 : 0.25;
          if (rng() < chance) {
            this.placeChunkTree(chunk, lx, y, lz, rng, biome === 1);
          }
        }
      }
    }

    // Re-apply any player edits in this chunk
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        this.updateColumnSkyHeight(chunk, lx, lz);
      }
    }

    return chunk;
  }

  placeChunkTree(chunk, lx, groundY, lz, rng, isGiant) {
    const trunkHeight = isGiant ? 6 + Math.floor(rng() * 3) : 4 + Math.floor(rng() * 2);
    const top = groundY + trunkHeight;
    if (top + 2 >= this.height) return;

    chunk.blocks[(groundY * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = BLOCK.DIRT;
    for (let i = 1; i <= trunkHeight; i++) {
      chunk.blocks[((groundY + i) * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = BLOCK.WOOD;
    }

    for (let dy = -2; dy <= 1; dy++) {
      const r = dy < 0 ? 2 : 1;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          const nx = lx + dx, nz = lz + dz, ny = top + dy;
          if (nx < 0 || nz < 0 || nx >= CHUNK_SIZE || nz >= CHUNK_SIZE) continue;
          const isCorner = Math.abs(dx) === r && Math.abs(dz) === r;
          if (isCorner && (dy === 1 || rng() < 0.5)) continue;
          const idx = (ny * CHUNK_SIZE + nz) * CHUNK_SIZE + nx;
          if (chunk.blocks[idx] === BLOCK.AIR) chunk.blocks[idx] = BLOCK.LEAVES;
        }
      }
    }
    if (top + 2 > chunk.maxY) chunk.maxY = top + 2;
  }

  /* -------------------------------------------- lighting & world bootstrap */

  skyAt(x, y, z) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return 1;
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    return y > chunk.skyHeight[lz * CHUNK_SIZE + lx] ? 1 : SKY_SHADOW;
  }

  /** Fast local light lookup from nearby emissive sources in `this.lightMap`. */
  lightAt(x, y, z, chunkLights) {
    if (chunkLights.length === 0) return 0;
    let best = 0;
    for (let i = 0; i < chunkLights.length; i++) {
      const s = chunkLights[i];
      const d = Math.abs(x - s.x) + Math.abs(y - s.y) + Math.abs(z - s.z);
      const lvl = s.level - d;
      if (lvl > best) best = lvl;
    }
    return best;
  }

  generate(seed) {
    this.clearAllChunkMeshes();
    this.chunks.clear();
    this.pendingStamps.clear();
    this.edits.clear();
    this.lightMap.clear();
    this._lightsDirty = true;
    this.spawnedRegions.clear();
    this.waterLevels.clear();
    this.waterSources.clear();
    this.fallingWater.clear();
    this.activeWaterSet.clear();

    this.initNoise(seed);
    this.landmarks = StructureBuilder.placeAllStructures(this);
    this.landmark = this.landmarks[0] || null;

    if (this.furnitureMesh) {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      this.furnitureMesh.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              if (m.map) m.map.dispose();
              m.dispose();
            }
          }
        }
      });
      this.scene.remove(this.furnitureMesh);
    }
    this.furnitureMesh = StructureBuilder.createHomeFurnitureMesh(this.homeOrigin, this.cityOrigin);
    this.scene.add(this.furnitureMesh);
  }

  /* ------------------------------------ infinite chunk streaming & meshing */

  clearAllChunkMeshes() {
    for (const [, entry] of this.chunkMeshes) {
      if (entry.solid) { this.scene.remove(entry.solid); entry.solid.geometry.dispose(); }
      if (entry.water) { this.scene.remove(entry.water); entry.water.geometry.dispose(); }
    }
    this.chunkMeshes.clear();
    this.dirtyChunks.clear();
  }

  /**
   * Streams infinite chunks around `(px, pz)`.
   * Caps total chunk rebuilds (dirty + missing combined) to at most 2 per frame
   * during normal gameplay so water flooding or flight never freezes FPS.
   */
  updateStreaming(px, pz, immediate = false) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    const R = this.renderDistance;
    const unloadR = R + 3;

    // 1. Unload & dispose chunk meshes beyond unloadR
    for (const [key, entry] of this.chunkMeshes) {
      if (Math.abs(entry.cx - pcx) > unloadR || Math.abs(entry.cz - pcz) > unloadR) {
        if (entry.solid) { this.scene.remove(entry.solid); entry.solid.geometry.dispose(); }
        if (entry.water) { this.scene.remove(entry.water); entry.water.geometry.dispose(); }
        this.chunkMeshes.delete(key);
        this.dirtyChunks.delete(key);
      }
    }

    // Also prune very distant raw chunk data beyond unloadR + 6 to cap memory
    if (this.chunks.size > 420) {
      const dataLimit = unloadR + 6;
      for (const [key, ch] of this.chunks) {
        if (Math.abs(ch.cx - pcx) > dataLimit || Math.abs(ch.cz - pcz) > dataLimit) {
          this.chunks.delete(key);
        }
      }
    }

    let remainingBudget = immediate ? 49 : 2;
    let built = 0;

    // 2. Rebuild modified (dirty) chunks nearest-first within the per-frame budget
    if (this.dirtyChunks.size > 0 && remainingBudget > 0) {
      if (immediate) {
        for (const key of this.dirtyChunks) {
          const comma = key.indexOf(',');
          const cx = Number(key.slice(0, comma));
          const cz = Number(key.slice(comma + 1));
          if (Math.abs(cx - pcx) <= unloadR && Math.abs(cz - pcz) <= unloadR) {
            this.buildChunk(cx, cz);
            built++;
          }
        }
        this.dirtyChunks.clear();
      } else {
        const dirtyQueue = this._dirtyQueue;
        dirtyQueue.length = 0;
        for (const key of this.dirtyChunks) {
          const comma = key.indexOf(',');
          const cx = Number(key.slice(0, comma));
          const cz = Number(key.slice(comma + 1));
          if (Math.abs(cx - pcx) > unloadR || Math.abs(cz - pcz) > unloadR) {
            this.dirtyChunks.delete(key);
            continue;
          }
          const dx = cx - pcx, dz = cz - pcz;
          dirtyQueue.push({ key, cx, cz, dist2: dx * dx + dz * dz });
        }
        dirtyQueue.sort((a, b) => a.dist2 - b.dist2);
        const count = Math.min(dirtyQueue.length, remainingBudget);
        for (let i = 0; i < count; i++) {
          const item = dirtyQueue[i];
          this.buildChunk(item.cx, item.cz);
          this.dirtyChunks.delete(item.key);
          remainingBudget--;
          built++;
        }
      }
    }

    // 3. Queue missing chunks within renderDistance sorted nearest-first with remaining budget
    if (remainingBudget > 0) {
      const missing = this._missingQueue;
      missing.length = 0;
      for (let dz = -R; dz <= R; dz++) {
        for (let dx = -R; dx <= R; dx++) {
          const dist2 = dx * dx + dz * dz;
          if (dist2 > R * R + 2) continue;
          const cx = pcx + dx, cz = pcz + dz;
          const key = `${cx},${cz}`;
          if (!this.chunkMeshes.has(key)) missing.push({ cx, cz, dist2 });
        }
      }
      if (missing.length > 0) {
        missing.sort((a, b) => a.dist2 - b.dist2);
        const budget = Math.min(missing.length, remainingBudget);
        for (let i = 0; i < budget; i++) {
          this.buildChunk(missing[i].cx, missing[i].cz);
          built++;
        }
      }
    }

    this.lastFrameChunksBuilt = built;
  }

  buildAllChunks(px = 0, pz = 0) {
    this.clearAllChunkMeshes();
    this.updateStreaming(px, pz, true);
  }

  update(px = 0, pz = 0, dt = 0.016, py = 20) {
    this.updateWaterPhysics(dt);
    this.updateStreaming(px, pz, false);
    this.updateBlockPointLights(px, py, pz);
  }

  /** Computes the sloped top corner height (0.12..1.0) of a water block at corner `(cxOff, czOff)`. */
  computeWaterCornerHeight(x, y, z, cxOff, czOff) {
    if (this.getBlock(x, y + 1, z) === BLOCK.WATER) return 1.0;
    let sum = 0;
    let count = 0;
    for (let dx = -1; dx <= 0; dx++) {
      for (let dz = -1; dz <= 0; dz++) {
        const nx = x + cxOff + dx;
        const nz = z + czOff + dz;
        if (this.getBlock(nx, y + 1, nz) === BLOCK.WATER) return 1.0;
        if (this.getBlock(nx, y, nz) === BLOCK.WATER) {
          const lvl = this.getWaterLevel(nx, y, nz);
          const h = 0.10 + (lvl / 8) * (WATER_SURFACE - 0.10);
          sum += h;
          count++;
        }
      }
    }
    return count > 0 ? sum / count : WATER_SURFACE;
  }

  _addLight(x, y, z, chunkLights) {
    this._sky += this.skyAt(x, y, z);
    this._blk += LIGHT_CURVE[this.lightAt(x, y, z, chunkLights)];
    this._cnt++;
  }

  computeVertexLight(x, y, z, c, emissive, chunkLights) {
    const s1 = this.isOpaque(x + c.side1[0], y + c.side1[1], z + c.side1[2]);
    const s2 = this.isOpaque(x + c.side2[0], y + c.side2[1], z + c.side2[2]);
    const cr = this.isOpaque(x + c.corner[0], y + c.corner[1], z + c.corner[2]);
    this._ao = s1 && s2 ? 0 : 3 - ((s1 ? 1 : 0) + (s2 ? 1 : 0) + (cr ? 1 : 0));

    this._sky = 0; this._blk = 0; this._cnt = 0;
    this._addLight(x + c.n[0], y + c.n[1], z + c.n[2], chunkLights);
    if (!s1) this._addLight(x + c.side1[0], y + c.side1[1], z + c.side1[2], chunkLights);
    if (!s2) this._addLight(x + c.side2[0], y + c.side2[1], z + c.side2[2], chunkLights);
    if (!cr && !(s1 && s2)) this._addLight(x + c.corner[0], y + c.corner[1], z + c.corner[2], chunkLights);
    this._sky /= this._cnt;
    this._blk = emissive ? 1 : this._blk / this._cnt;
  }

  buildChunk(cx, cz) {
    // Ensure this chunk and its 4 cardinal neighbours have data so border faces cull cleanly
    const chunk = this.getChunk(cx, cz, true);
    this.getChunk(cx - 1, cz, true);
    this.getChunk(cx + 1, cz, true);
    this.getChunk(cx, cz - 1, true);
    this.getChunk(cx, cz + 1, true);

    const solid = new MeshData();
    const water = new MeshData();

    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    const x1 = x0 + CHUNK_SIZE, z1 = z0 + CHUNK_SIZE;
    const maxY = Math.min(this.height, chunk.maxY + 2);

    // Gather emissive light sources within 14 blocks of this chunk
    const chunkLights = this._chunkLights;
    chunkLights.length = 0;
    for (const s of this.lightMap.values()) {
      if (s.x >= x0 - 14 && s.x < x1 + 14 && s.z >= z0 - 14 && s.z < z1 + 14) {
        chunkLights.push(s);
      }
    }

    for (let y = 0; y < maxY; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = z0 + lz;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const id = chunk.blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
          if (id === BLOCK.AIR) continue;

          const x = x0 + lx;
          const isWater = id === BLOCK.WATER;
          const isTranslucent = BLOCK_PROPS.translucent[id] === 1;
          const out = isTranslucent ? water : solid;
          const emissive = BLOCK_PROPS.emissive[id] > 0;
          const waterAbove = isWater && this.getBlock(x, y + 1, z) === BLOCK.WATER;
          let wHeights = null;
          if (isWater && !waterAbove) {
            wHeights = [
              [this.computeWaterCornerHeight(x, y, z, 0, 0), this.computeWaterCornerHeight(x, y, z, 0, 1)],
              [this.computeWaterCornerHeight(x, y, z, 1, 0), this.computeWaterCornerHeight(x, y, z, 1, 1)],
            ];
          }

          for (const f of FACES) {
            const ny = y + f.dir[1];
            if (ny < 0) continue;
            const nBlock = this.getBlock(x + f.dir[0], ny, z + f.dir[2]);
            if (isWater && nBlock === BLOCK.WATER) {
              // Render top face of sloped flowing water if there isn't water directly above
              if (f.face !== 'top') continue;
              if (waterAbove) continue;
            } else if (!shouldRenderFace(id, nBlock)) {
              continue;
            }

            const tile = getBlockTile(id, f.face);
            const start = out.vertexCount;
            const ao = [0, 0, 0, 0];

            for (let k = 0; k < 4; k++) {
              const c = f.corners[k];
              const topH = wHeights ? wHeights[c.pos[0]][c.pos[2]] : 1.0;
              const py = (wHeights && c.pos[1] === 1) ? y + topH : y + c.pos[1];
              out.positions.push(x + c.pos[0], py, z + c.pos[2]);
              out.normals.push(f.dir[0], f.dir[1], f.dir[2]);
              out.uvs.push((tile + UV_INSET + c.uv[0] * (1 - 2 * UV_INSET)) / ATLAS_TILES, c.uv[1]);

              this.computeVertexLight(x, y, z, c, emissive, chunkLights);
              const level = isWater || emissive ? 3 : this._ao;
              ao[k] = level;
              const b = (emissive ? 1 : f.shade) * AO_LEVELS[level];
              out.colors.push(b, b, b);
              out.lights.push(this._sky, this._blk);
            }

            if (ao[0] + ao[3] > ao[1] + ao[2]) {
              out.indices.push(start, start + 1, start + 3, start, start + 3, start + 2);
            } else {
              out.indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
            }
          }
        }
      }
    }

    const key = `${cx},${cz}`;
    this.applyMesh(key, cx, cz, 'solid', solid, this.materials.solid);
    this.applyMesh(key, cx, cz, 'water', water, this.materials.water);
  }

  applyMesh(key, cx, cz, kind, meshData, material) {
    let entry = this.chunkMeshes.get(key);
    if (!entry) {
      entry = { cx, cz, solid: null, water: null };
      this.chunkMeshes.set(key, entry);
    }
    const mesh = entry[kind];

    if (meshData.indices.length === 0) {
      if (mesh) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        entry[kind] = null;
      }
      return;
    }

    const geometry = meshData.toGeometry();
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
      if (mesh.material !== material) mesh.material = material;
    } else {
      const m = new THREE.Mesh(geometry, material);
      m.matrixAutoUpdate = false;
      if (kind === 'solid') {
        m.castShadow = true;
        m.receiveShadow = true;
      } else {
        m.renderOrder = 1;
        m.receiveShadow = true;
      }
      this.scene.add(m);
      entry[kind] = m;
    }
  }

  /* ------------------------------------------------ persistence (edits delta) */

  serializeEdits() {
    const out = [];
    for (const [k, id] of this.edits) {
      const [x, y, z] = k.split(',').map(Number);
      out.push([x, y, z, id]);
    }
    return out;
  }

  applySerializedEdits(list, markChunksDirty = false) {
    if (!Array.isArray(list)) return;
    for (const [x, y, z, id] of list) {
      const wKey = `${x},${y},${z}`;
      this.edits.set(wKey, id);
      this.setBlockRaw(x, y, z, id);
      if (id === BLOCK.WATER) {
        this.waterSources.add(wKey);
        this.waterLevels.set(wKey, 8);
        this.enqueueWaterNeighborhood(x, y, z);
      }
      if (markChunksDirty) this.markDirty(x, z);
    }
  }

  /* ---------------------------------------------------------- raycasting */

  raycast(origin, direction, maxDistance) {
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = Math.sign(direction.x), stepY = Math.sign(direction.y), stepZ = Math.sign(direction.z);
    const tDeltaX = stepX !== 0 ? Math.abs(1 / direction.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / direction.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / direction.z) : Infinity;
    let tMaxX = stepX > 0 ? (x + 1 - origin.x) * tDeltaX : stepX < 0 ? (origin.x - x) * tDeltaX : Infinity;
    let tMaxY = stepY > 0 ? (y + 1 - origin.y) * tDeltaY : stepY < 0 ? (origin.y - y) * tDeltaY : Infinity;
    let tMaxZ = stepZ > 0 ? (z + 1 - origin.z) * tDeltaZ : stepZ < 0 ? (origin.z - z) * tDeltaZ : Infinity;

    let normal = [0, 0, 0];
    let t = 0;
    while (t <= maxDistance) {
      const id = this.getBlock(x, y, z);
      if (id !== BLOCK.AIR && id !== BLOCK.WATER) return { x, y, z, id, normal, t };

      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; normal = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; normal = [0, -stepY, 0];
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; normal = [0, 0, -stepZ];
      }
    }
    return null;
  }
}
