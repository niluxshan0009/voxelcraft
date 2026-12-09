/* ==========================================================================
   blocks.js – Authentic Minecraft-Style 90+ Block Library with Categories,
               Emissive Lighting, Translucent Stained Glass, Ores, Woods,
               Concretes, Wools, Decor, and Explodable TNT Block
   ========================================================================== */
'use strict';

/** Numeric block IDs stored in the world chunk data arrays (Uint8Array: 0..255). */
const BLOCK = Object.freeze({
  AIR: 0,
  // Original 1..24 IDs preserved for 100% compatibility with all world structures
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  WOOD: 4,
  LEAVES: 5,
  BEDROCK: 6,
  SAND: 7,
  GLASS: 8,
  BRICK: 9,
  WATER: 10,
  LANTERN: 11,
  PLANKS: 12,
  COBBLESTONE: 13,
  CACTUS: 14,
  ASPHALT: 15,
  CONCRETE: 16,
  MOSSY_CONCRETE: 17,
  CRATE: 18,
  SNOW: 19,
  ICE: 20,
  BASALT: 21,
  LAVA: 22,
  SANDSTONE: 23,
  CRYSTAL: 24,

  // Expanded Minecraft-Style Block Library (25..91)
  // 1. Nature & Terrain
  COARSE_DIRT: 25,
  PODZOL: 26,
  RED_SAND: 27,
  GRAVEL: 28,
  CLAY: 29,
  PACKED_ICE: 30,
  MOSS_BLOCK: 31,

  // 2. Wood & Foliage
  BIRCH_LOG: 32,
  SPRUCE_LOG: 33,
  DARK_OAK_LOG: 34,
  JUNGLE_LOG: 35,
  BIRCH_PLANKS: 36,
  SPRUCE_PLANKS: 37,
  DARK_OAK_PLANKS: 38,
  SPRUCE_LEAVES: 39,
  CHERRY_LEAVES: 40,

  // 3. Stone & Masonry
  MOSSY_COBBLESTONE: 41,
  SMOOTH_STONE: 42,
  STONE_BRICKS: 43,
  CRACKED_STONE_BRICKS: 44,
  GRANITE: 45,
  RED_SANDSTONE: 46,
  OBSIDIAN: 47,
  QUARTZ_BLOCK: 48,
  BLACK_CONCRETE: 49,
  WHITE_CONCRETE: 50,
  RED_CONCRETE: 51,
  BLUE_CONCRETE: 52,
  YELLOW_CONCRETE: 53,
  GREEN_CONCRETE: 54,
  CYAN_CONCRETE: 55,
  PURPLE_CONCRETE: 56,

  // 4. Ores & Valuable Blocks
  COAL_ORE: 57,
  IRON_ORE: 58,
  GOLD_ORE: 59,
  DIAMOND_ORE: 60,
  EMERALD_ORE: 61,
  REDSTONE_ORE: 62,
  LAPIS_ORE: 63,
  IRON_BLOCK: 64,
  GOLD_BLOCK: 65,
  DIAMOND_BLOCK: 66,
  EMERALD_BLOCK: 67,

  // 5. Glass & Lighting (Emissive / Transparent)
  STAINED_GLASS_BLUE: 68,
  STAINED_GLASS_RED: 69,
  STAINED_GLASS_YELLOW: 70,
  STAINED_GLASS_GREEN: 71,
  STAINED_GLASS_PURPLE: 72,
  GLOWSTONE: 73,
  SEA_LANTERN: 74,
  REDSTONE_LAMP: 75,
  JACK_O_LANTERN: 76,

  // 6. Functional & Decorative Blocks + Explodable TNT
  CRAFTING_TABLE: 77,
  FURNACE: 78,
  BOOKSHELF: 79,
  CHEST_BLOCK: 80,
  HAY_BALE: 81,
  PUMPKIN: 82,
  MELON: 83,
  SPONGE: 84,
  WHITE_WOOL: 85,
  RED_WOOL: 86,
  BLUE_WOOL: 87,
  GREEN_WOOL: 88,
  YELLOW_WOOL: 89,
  BLACK_WOOL: 90,
  TNT: 91,
});

/** Tile indices inside the generated texture atlas (one row of 64x64 HD tiles). */
const TILE = Object.freeze({
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  WOOD_SIDE: 4,
  WOOD_TOP: 5,
  LEAVES: 6,
  BEDROCK: 7,
  SAND: 8,
  GLASS: 9,
  BRICK: 10,
  WATER: 11,
  LANTERN: 12,
  PLANKS: 13,
  COBBLESTONE: 14,
  CACTUS: 15,
  ASPHALT: 16,
  CONCRETE: 17,
  MOSSY_CONCRETE: 18,
  CRATE: 19,
  SNOW: 20,
  SNOW_SIDE: 21,
  ICE: 22,
  BASALT: 23,
  LAVA: 24,
  SANDSTONE: 25,
  CRYSTAL: 26,

  // New procedural texture tiles (27..105)
  COARSE_DIRT: 27,
  PODZOL_TOP: 28,
  PODZOL_SIDE: 29,
  RED_SAND: 30,
  GRAVEL: 31,
  CLAY: 32,
  PACKED_ICE: 33,
  MOSS_BLOCK: 34,

  BIRCH_LOG_SIDE: 35,
  BIRCH_LOG_TOP: 36,
  SPRUCE_LOG_SIDE: 37,
  SPRUCE_LOG_TOP: 38,
  DARK_OAK_LOG_SIDE: 39,
  DARK_OAK_LOG_TOP: 40,
  JUNGLE_LOG_SIDE: 41,
  JUNGLE_LOG_TOP: 42,
  BIRCH_PLANKS: 43,
  SPRUCE_PLANKS: 44,
  DARK_OAK_PLANKS: 45,
  SPRUCE_LEAVES: 46,
  CHERRY_LEAVES: 47,

  MOSSY_COBBLESTONE: 48,
  SMOOTH_STONE: 49,
  STONE_BRICKS: 50,
  CRACKED_STONE_BRICKS: 51,
  GRANITE: 52,
  RED_SANDSTONE: 53,
  OBSIDIAN: 54,
  QUARTZ_BLOCK: 55,
  BLACK_CONCRETE: 56,
  WHITE_CONCRETE: 57,
  RED_CONCRETE: 58,
  BLUE_CONCRETE: 59,
  YELLOW_CONCRETE: 60,
  GREEN_CONCRETE: 61,
  CYAN_CONCRETE: 62,
  PURPLE_CONCRETE: 63,

  COAL_ORE: 64,
  IRON_ORE: 65,
  GOLD_ORE: 66,
  DIAMOND_ORE: 67,
  EMERALD_ORE: 68,
  REDSTONE_ORE: 69,
  LAPIS_ORE: 70,
  IRON_BLOCK: 71,
  GOLD_BLOCK: 72,
  DIAMOND_BLOCK: 73,
  EMERALD_BLOCK: 74,

  STAINED_GLASS_BLUE: 75,
  STAINED_GLASS_RED: 76,
  STAINED_GLASS_YELLOW: 77,
  STAINED_GLASS_GREEN: 78,
  STAINED_GLASS_PURPLE: 79,
  GLOWSTONE: 80,
  SEA_LANTERN: 81,
  REDSTONE_LAMP: 82,
  JACK_O_LANTERN_SIDE: 83,
  PUMPKIN_TOP: 84,
  PUMPKIN_SIDE: 85,

  CRAFTING_TABLE_TOP: 86,
  CRAFTING_TABLE_SIDE: 87,
  FURNACE_SIDE: 88,
  FURNACE_TOP: 89,
  BOOKSHELF_SIDE: 90,
  CHEST_SIDE: 91,
  CHEST_TOP: 92,
  HAY_BALE_SIDE: 93,
  HAY_BALE_TOP: 94,
  MELON_SIDE: 95,
  MELON_TOP: 96,
  SPONGE: 97,
  WHITE_WOOL: 98,
  RED_WOOL: 99,
  BLUE_WOOL: 100,
  GREEN_WOOL: 101,
  YELLOW_WOOL: 102,
  BLACK_WOOL: 103,
  TNT_SIDE: 104,
  TNT_TOP: 105,
  TNT_BOTTOM: 106,
});

const allFaces = (tile) => ({ top: tile, bottom: tile, side: tile });
const logFaces = (side, top) => ({ top, bottom: top, side });

/** Categories used in the `I` Key Minecraft-style Block Catalog & Selector Menu. */
const BLOCK_CATEGORIES = Object.freeze([
  'All',
  'Building',
  'Nature',
  'Wood',
  'Ores & Gems',
  'Glass & Lights',
  'Decor & Wool',
]);

/**
 * Per-block definitions (91 blocks across 6 categories).
 */
const BLOCK_DEFS = Object.freeze({
  // --- Nature & Terrain ---
  [BLOCK.GRASS]:          { name: 'Grass Block',       category: 'Nature',   tiles: { top: TILE.GRASS_TOP, bottom: TILE.DIRT, side: TILE.GRASS_SIDE }, sound: 'grass', mapColor: [98, 164, 58] },
  [BLOCK.DIRT]:           { name: 'Dirt',              category: 'Nature',   tiles: allFaces(TILE.DIRT), sound: 'dirt', mapColor: [134, 96, 67] },
  [BLOCK.COARSE_DIRT]:    { name: 'Coarse Dirt',       category: 'Nature',   tiles: allFaces(TILE.COARSE_DIRT), sound: 'dirt', mapColor: [118, 84, 58] },
  [BLOCK.PODZOL]:         { name: 'Podzol',            category: 'Nature',   tiles: { top: TILE.PODZOL_TOP, bottom: TILE.DIRT, side: TILE.PODZOL_SIDE }, sound: 'dirt', mapColor: [112, 74, 42] },
  [BLOCK.SAND]:           { name: 'Sand',              category: 'Nature',   tiles: allFaces(TILE.SAND), sound: 'sand', mapColor: [224, 208, 148] },
  [BLOCK.RED_SAND]:       { name: 'Red Sand',          category: 'Nature',   tiles: allFaces(TILE.RED_SAND), sound: 'sand', mapColor: [198, 108, 48] },
  [BLOCK.GRAVEL]:         { name: 'Gravel',            category: 'Nature',   tiles: allFaces(TILE.GRAVEL), sound: 'sand', mapColor: [136, 130, 128] },
  [BLOCK.CLAY]:           { name: 'Clay Block',        category: 'Nature',   tiles: allFaces(TILE.CLAY), sound: 'dirt', mapColor: [158, 164, 176] },
  [BLOCK.SNOW]:           { name: 'Snow Block',        category: 'Nature',   tiles: { top: TILE.SNOW, bottom: TILE.DIRT, side: TILE.SNOW_SIDE }, sound: 'sand', mapColor: [238, 244, 252] },
  [BLOCK.ICE]:            { name: 'Ice',               category: 'Nature',   tiles: allFaces(TILE.ICE), sound: 'glass', mapColor: [148, 204, 248] },
  [BLOCK.PACKED_ICE]:     { name: 'Packed Ice',        category: 'Nature',   tiles: allFaces(TILE.PACKED_ICE), sound: 'glass', mapColor: [130, 182, 238] },
  [BLOCK.MOSS_BLOCK]:     { name: 'Moss Block',        category: 'Nature',   tiles: allFaces(TILE.MOSS_BLOCK), sound: 'grass', mapColor: [84, 136, 52] },
  [BLOCK.CACTUS]:         { name: 'Cactus',            category: 'Nature',   tiles: allFaces(TILE.CACTUS), sound: 'wood', mapColor: [48, 140, 56] },
  [BLOCK.WATER]:          { name: 'Water',             category: 'Nature',   tiles: allFaces(TILE.WATER), transparent: true, solid: false, sound: 'water', mapColor: [48, 108, 210] },
  [BLOCK.LAVA]:           { name: 'Lava',              category: 'Nature',   tiles: allFaces(TILE.LAVA), emissive: 15, sound: 'stone', mapColor: [255, 96, 20] },

  // --- Wood & Foliage ---
  [BLOCK.WOOD]:           { name: 'Oak Log',           category: 'Wood',     tiles: logFaces(TILE.WOOD_SIDE, TILE.WOOD_TOP), sound: 'wood', mapColor: [110, 84, 52] },
  [BLOCK.BIRCH_LOG]:      { name: 'Birch Log',         category: 'Wood',     tiles: logFaces(TILE.BIRCH_LOG_SIDE, TILE.BIRCH_LOG_TOP), sound: 'wood', mapColor: [216, 212, 202] },
  [BLOCK.SPRUCE_LOG]:     { name: 'Spruce Log',        category: 'Wood',     tiles: logFaces(TILE.SPRUCE_LOG_SIDE, TILE.SPRUCE_LOG_TOP), sound: 'wood', mapColor: [74, 52, 32] },
  [BLOCK.DARK_OAK_LOG]:   { name: 'Dark Oak Log',      category: 'Wood',     tiles: logFaces(TILE.DARK_OAK_LOG_SIDE, TILE.DARK_OAK_LOG_TOP), sound: 'wood', mapColor: [60, 44, 26] },
  [BLOCK.JUNGLE_LOG]:     { name: 'Jungle Log',        category: 'Wood',     tiles: logFaces(TILE.JUNGLE_LOG_SIDE, TILE.JUNGLE_LOG_TOP), sound: 'wood', mapColor: [96, 76, 44] },
  [BLOCK.PLANKS]:         { name: 'Oak Planks',        category: 'Wood',     tiles: allFaces(TILE.PLANKS), sound: 'wood', mapColor: [176, 138, 86] },
  [BLOCK.BIRCH_PLANKS]:   { name: 'Birch Planks',      category: 'Wood',     tiles: allFaces(TILE.BIRCH_PLANKS), sound: 'wood', mapColor: [214, 196, 138] },
  [BLOCK.SPRUCE_PLANKS]:  { name: 'Spruce Planks',     category: 'Wood',     tiles: allFaces(TILE.SPRUCE_PLANKS), sound: 'wood', mapColor: [118, 86, 52] },
  [BLOCK.DARK_OAK_PLANKS]:{ name: 'Dark Oak Planks',   category: 'Wood',     tiles: allFaces(TILE.DARK_OAK_PLANKS), sound: 'wood', mapColor: [74, 50, 28] },
  [BLOCK.LEAVES]:         { name: 'Oak Leaves',        category: 'Wood',     tiles: allFaces(TILE.LEAVES), transparent: true, isLeaf: true, sound: 'leaves', mapColor: [52, 118, 38] },
  [BLOCK.SPRUCE_LEAVES]:  { name: 'Spruce Leaves',     category: 'Wood',     tiles: allFaces(TILE.SPRUCE_LEAVES), transparent: true, isLeaf: true, sound: 'leaves', mapColor: [38, 88, 48] },
  [BLOCK.CHERRY_LEAVES]:  { name: 'Cherry Blossom Leaves', category: 'Wood', tiles: allFaces(TILE.CHERRY_LEAVES), transparent: true, isLeaf: true, sound: 'leaves', mapColor: [244, 162, 198] },

  // --- Stone & Masonry (Building) ---
  [BLOCK.STONE]:                { name: 'Stone',                  category: 'Building', tiles: allFaces(TILE.STONE), sound: 'stone', mapColor: [132, 134, 138] },
  [BLOCK.COBBLESTONE]:          { name: 'Cobblestone',            category: 'Building', tiles: allFaces(TILE.COBBLESTONE), sound: 'stone', mapColor: [112, 114, 118] },
  [BLOCK.MOSSY_COBBLESTONE]:    { name: 'Mossy Cobblestone',      category: 'Building', tiles: allFaces(TILE.MOSSY_COBBLESTONE), sound: 'stone', mapColor: [92, 122, 84] },
  [BLOCK.SMOOTH_STONE]:         { name: 'Smooth Stone',           category: 'Building', tiles: allFaces(TILE.SMOOTH_STONE), sound: 'stone', mapColor: [162, 164, 168] },
  [BLOCK.STONE_BRICKS]:         { name: 'Stone Bricks',           category: 'Building', tiles: allFaces(TILE.STONE_BRICKS), sound: 'stone', mapColor: [126, 128, 132] },
  [BLOCK.CRACKED_STONE_BRICKS]: { name: 'Cracked Stone Bricks',   category: 'Building', tiles: allFaces(TILE.CRACKED_STONE_BRICKS), sound: 'stone', mapColor: [116, 118, 122] },
  [BLOCK.GRANITE]:              { name: 'Granite',                category: 'Building', tiles: allFaces(TILE.GRANITE), sound: 'stone', mapColor: [158, 108, 92] },
  [BLOCK.SANDSTONE]:            { name: 'Sandstone',              category: 'Building', tiles: allFaces(TILE.SANDSTONE), sound: 'stone', mapColor: [212, 188, 128] },
  [BLOCK.RED_SANDSTONE]:        { name: 'Red Sandstone',          category: 'Building', tiles: allFaces(TILE.RED_SANDSTONE), sound: 'stone', mapColor: [186, 98, 42] },
  [BLOCK.BRICK]:                { name: 'Red Clay Bricks',        category: 'Building', tiles: allFaces(TILE.BRICK), sound: 'stone', mapColor: [168, 74, 54] },
  [BLOCK.OBSIDIAN]:             { name: 'Obsidian',               category: 'Building', tiles: allFaces(TILE.OBSIDIAN), sound: 'stone', mapColor: [28, 20, 44] },
  [BLOCK.BEDROCK]:              { name: 'Bedrock',                category: 'Building', tiles: allFaces(TILE.BEDROCK), unbreakable: true, sound: 'stone', mapColor: [60, 60, 60] },
  [BLOCK.QUARTZ_BLOCK]:         { name: 'Quartz Block',           category: 'Building', tiles: allFaces(TILE.QUARTZ_BLOCK), sound: 'stone', mapColor: [238, 234, 226] },
  [BLOCK.ASPHALT]:              { name: 'Asphalt',                category: 'Building', tiles: allFaces(TILE.ASPHALT), sound: 'stone', mapColor: [62, 66, 72] },
  [BLOCK.BASALT]:               { name: 'Volcanic Basalt',        category: 'Building', tiles: allFaces(TILE.BASALT), sound: 'stone', mapColor: [52, 50, 56] },
  [BLOCK.CONCRETE]:             { name: 'Gray Concrete',          category: 'Building', tiles: allFaces(TILE.CONCRETE), sound: 'stone', mapColor: [158, 162, 166] },
  [BLOCK.MOSSY_CONCRETE]:       { name: 'Mossy Concrete',         category: 'Building', tiles: allFaces(TILE.MOSSY_CONCRETE), sound: 'stone', mapColor: [104, 132, 92] },
  [BLOCK.BLACK_CONCRETE]:       { name: 'Polished Black Concrete',category: 'Building', tiles: allFaces(TILE.BLACK_CONCRETE), sound: 'stone', mapColor: [24, 26, 32] },
  [BLOCK.WHITE_CONCRETE]:       { name: 'White Concrete',         category: 'Building', tiles: allFaces(TILE.WHITE_CONCRETE), sound: 'stone', mapColor: [232, 236, 238] },
  [BLOCK.RED_CONCRETE]:         { name: 'Red Concrete',           category: 'Building', tiles: allFaces(TILE.RED_CONCRETE), sound: 'stone', mapColor: [168, 38, 34] },
  [BLOCK.BLUE_CONCRETE]:        { name: 'Blue Concrete',          category: 'Building', tiles: allFaces(TILE.BLUE_CONCRETE), sound: 'stone', mapColor: [44, 68, 168] },
  [BLOCK.YELLOW_CONCRETE]:      { name: 'Yellow Concrete',        category: 'Building', tiles: allFaces(TILE.YELLOW_CONCRETE), sound: 'stone', mapColor: [236, 188, 34] },
  [BLOCK.GREEN_CONCRETE]:       { name: 'Green Concrete',         category: 'Building', tiles: allFaces(TILE.GREEN_CONCRETE), sound: 'stone', mapColor: [72, 142, 44] },
  [BLOCK.CYAN_CONCRETE]:        { name: 'Cyan Concrete',          category: 'Building', tiles: allFaces(TILE.CYAN_CONCRETE), sound: 'stone', mapColor: [34, 148, 164] },
  [BLOCK.PURPLE_CONCRETE]:      { name: 'Purple Concrete',        category: 'Building', tiles: allFaces(TILE.PURPLE_CONCRETE), sound: 'stone', mapColor: [118, 42, 162] },

  // --- Ores & Valuable Blocks ---
  [BLOCK.COAL_ORE]:             { name: 'Coal Ore',               category: 'Ores & Gems', tiles: allFaces(TILE.COAL_ORE), sound: 'stone', mapColor: [78, 80, 84] },
  [BLOCK.IRON_ORE]:             { name: 'Iron Ore',               category: 'Ores & Gems', tiles: allFaces(TILE.IRON_ORE), sound: 'stone', mapColor: [168, 142, 124] },
  [BLOCK.GOLD_ORE]:             { name: 'Gold Ore',               category: 'Ores & Gems', tiles: allFaces(TILE.GOLD_ORE), sound: 'stone', mapColor: [224, 188, 64] },
  [BLOCK.DIAMOND_ORE]:          { name: 'Diamond Ore',            category: 'Ores & Gems', tiles: allFaces(TILE.DIAMOND_ORE), sound: 'stone', mapColor: [92, 232, 228] },
  [BLOCK.EMERALD_ORE]:          { name: 'Emerald Ore',            category: 'Ores & Gems', tiles: allFaces(TILE.EMERALD_ORE), sound: 'stone', mapColor: [48, 214, 96] },
  [BLOCK.REDSTONE_ORE]:         { name: 'Redstone Ore',           category: 'Ores & Gems', tiles: allFaces(TILE.REDSTONE_ORE), emissive: 7, sound: 'stone', mapColor: [204, 42, 42] },
  [BLOCK.LAPIS_ORE]:            { name: 'Lapis Lazuli Ore',       category: 'Ores & Gems', tiles: allFaces(TILE.LAPIS_ORE), sound: 'stone', mapColor: [44, 88, 196] },
  [BLOCK.IRON_BLOCK]:           { name: 'Solid Iron Block',       category: 'Ores & Gems', tiles: allFaces(TILE.IRON_BLOCK), sound: 'stone', mapColor: [216, 220, 226] },
  [BLOCK.GOLD_BLOCK]:           { name: 'Solid Gold Block',       category: 'Ores & Gems', tiles: allFaces(TILE.GOLD_BLOCK), sound: 'stone', mapColor: [250, 206, 48] },
  [BLOCK.DIAMOND_BLOCK]:        { name: 'Solid Diamond Block',    category: 'Ores & Gems', tiles: allFaces(TILE.DIAMOND_BLOCK), sound: 'stone', mapColor: [98, 242, 236] },
  [BLOCK.EMERALD_BLOCK]:        { name: 'Solid Emerald Block',    category: 'Ores & Gems', tiles: allFaces(TILE.EMERALD_BLOCK), sound: 'stone', mapColor: [44, 218, 102] },

  // --- Glass & Lighting (Emissive / Transparent) ---
  [BLOCK.GLASS]:                { name: 'Clear Glass',            category: 'Glass & Lights', tiles: allFaces(TILE.GLASS), transparent: true, sound: 'glass', mapColor: [200, 235, 245] },
  [BLOCK.STAINED_GLASS_BLUE]:   { name: 'Blue Stained Glass',     category: 'Glass & Lights', tiles: allFaces(TILE.STAINED_GLASS_BLUE), transparent: true, translucent: true, sound: 'glass', mapColor: [68, 128, 235] },
  [BLOCK.STAINED_GLASS_RED]:    { name: 'Red Stained Glass',      category: 'Glass & Lights', tiles: allFaces(TILE.STAINED_GLASS_RED), transparent: true, translucent: true, sound: 'glass', mapColor: [220, 64, 64] },
  [BLOCK.STAINED_GLASS_YELLOW]: { name: 'Yellow Stained Glass',   category: 'Glass & Lights', tiles: allFaces(TILE.STAINED_GLASS_YELLOW), transparent: true, translucent: true, sound: 'glass', mapColor: [245, 212, 64] },
  [BLOCK.STAINED_GLASS_GREEN]:  { name: 'Green Stained Glass',    category: 'Glass & Lights', tiles: allFaces(TILE.STAINED_GLASS_GREEN), transparent: true, translucent: true, sound: 'glass', mapColor: [74, 198, 84] },
  [BLOCK.STAINED_GLASS_PURPLE]: { name: 'Purple Stained Glass',   category: 'Glass & Lights', tiles: allFaces(TILE.STAINED_GLASS_PURPLE), transparent: true, translucent: true, sound: 'glass', mapColor: [168, 84, 235] },
  [BLOCK.LANTERN]:              { name: 'Lantern',                category: 'Glass & Lights', tiles: allFaces(TILE.LANTERN), emissive: 15, sound: 'glass', mapColor: [255, 220, 120] },
  [BLOCK.GLOWSTONE]:            { name: 'Glowstone',              category: 'Glass & Lights', tiles: allFaces(TILE.GLOWSTONE), emissive: 15, sound: 'glass', mapColor: [255, 212, 94] },
  [BLOCK.SEA_LANTERN]:          { name: 'Sea Lantern',            category: 'Glass & Lights', tiles: allFaces(TILE.SEA_LANTERN), emissive: 15, sound: 'glass', mapColor: [172, 242, 234] },
  [BLOCK.REDSTONE_LAMP]:        { name: 'Redstone Lamp',          category: 'Glass & Lights', tiles: allFaces(TILE.REDSTONE_LAMP), emissive: 15, sound: 'glass', mapColor: [242, 168, 72] },
  [BLOCK.JACK_O_LANTERN]:       { name: "Jack o'Lantern",         category: 'Glass & Lights', tiles: { top: TILE.PUMPKIN_TOP, bottom: TILE.PUMPKIN_TOP, side: TILE.JACK_O_LANTERN_SIDE }, emissive: 15, sound: 'wood', mapColor: [245, 152, 36] },
  [BLOCK.CRYSTAL]:              { name: 'Alien Crystal',          category: 'Glass & Lights', tiles: allFaces(TILE.CRYSTAL), emissive: 15, sound: 'glass', mapColor: [64, 245, 255] },

  // --- Functional & Decorative Blocks + Explodable TNT ---
  [BLOCK.CRAFTING_TABLE]:       { name: 'Crafting Table',         category: 'Decor & Wool', tiles: { top: TILE.CRAFTING_TABLE_TOP, bottom: TILE.PLANKS, side: TILE.CRAFTING_TABLE_SIDE }, sound: 'wood', mapColor: [156, 104, 62] },
  [BLOCK.FURNACE]:              { name: 'Furnace',                category: 'Decor & Wool', tiles: { top: TILE.FURNACE_TOP, bottom: TILE.FURNACE_TOP, side: TILE.FURNACE_SIDE }, sound: 'stone', mapColor: [114, 116, 120] },
  [BLOCK.BOOKSHELF]:            { name: 'Bookshelf',              category: 'Decor & Wool', tiles: { top: TILE.PLANKS, bottom: TILE.PLANKS, side: TILE.BOOKSHELF_SIDE }, sound: 'wood', mapColor: [148, 108, 64] },
  [BLOCK.CHEST_BLOCK]:          { name: 'Storage Chest',          category: 'Decor & Wool', tiles: { top: TILE.CHEST_TOP, bottom: TILE.CHEST_TOP, side: TILE.CHEST_SIDE }, sound: 'wood', mapColor: [172, 122, 54] },
  [BLOCK.CRATE]:                { name: 'Supply Crate',           category: 'Decor & Wool', tiles: allFaces(TILE.CRATE), emissive: 10, lootCrate: true, sound: 'wood', mapColor: [215, 165, 55] },
  [BLOCK.HAY_BALE]:             { name: 'Hay Bale',               category: 'Decor & Wool', tiles: logFaces(TILE.HAY_BALE_SIDE, TILE.HAY_BALE_TOP), sound: 'grass', mapColor: [216, 182, 58] },
  [BLOCK.PUMPKIN]:              { name: 'Pumpkin',                category: 'Decor & Wool', tiles: logFaces(TILE.PUMPKIN_SIDE, TILE.PUMPKIN_TOP), sound: 'wood', mapColor: [226, 132, 32] },
  [BLOCK.MELON]:                { name: 'Melon',                  category: 'Decor & Wool', tiles: logFaces(TILE.MELON_SIDE, TILE.MELON_TOP), sound: 'wood', mapColor: [124, 178, 44] },
  [BLOCK.SPONGE]:               { name: 'Sponge',                 category: 'Decor & Wool', tiles: allFaces(TILE.SPONGE), sound: 'grass', mapColor: [218, 212, 78] },
  [BLOCK.WHITE_WOOL]:           { name: 'White Wool',             category: 'Decor & Wool', tiles: allFaces(TILE.WHITE_WOOL), sound: 'grass', mapColor: [238, 240, 242] },
  [BLOCK.RED_WOOL]:             { name: 'Red Wool',               category: 'Decor & Wool', tiles: allFaces(TILE.RED_WOOL), sound: 'grass', mapColor: [188, 44, 42] },
  [BLOCK.BLUE_WOOL]:            { name: 'Blue Wool',              category: 'Decor & Wool', tiles: allFaces(TILE.BLUE_WOOL), sound: 'grass', mapColor: [52, 78, 188] },
  [BLOCK.GREEN_WOOL]:           { name: 'Green Wool',             category: 'Decor & Wool', tiles: allFaces(TILE.GREEN_WOOL), sound: 'grass', mapColor: [78, 158, 52] },
  [BLOCK.YELLOW_WOOL]:          { name: 'Yellow Wool',            category: 'Decor & Wool', tiles: allFaces(TILE.YELLOW_WOOL), sound: 'grass', mapColor: [242, 198, 48] },
  [BLOCK.BLACK_WOOL]:           { name: 'Black Wool',             category: 'Decor & Wool', tiles: allFaces(TILE.BLACK_WOOL), sound: 'grass', mapColor: [32, 34, 38] },
  [BLOCK.TNT]:                  { name: 'Explodable TNT Block',   category: 'Decor & Wool', tiles: { top: TILE.TNT_TOP, bottom: TILE.TNT_BOTTOM, side: TILE.TNT_SIDE }, isTNT: true, sound: 'grass', mapColor: [218, 48, 38] },
});

/** Ordered array of all placeable catalog block IDs for the `I` key Block Inventory. */
const PLACEABLE_BLOCKS = Object.freeze(
  Object.keys(BLOCK_DEFS)
    .map(Number)
    .filter((id) => id !== BLOCK.AIR)
);

/** Fast lookup tables used in hot loops (meshing, lighting, collision). */
const BLOCK_PROPS = (() => {
  const opaque = new Uint8Array(256);
  const solid = new Uint8Array(256);
  const emissive = new Uint8Array(256);
  const translucent = new Uint8Array(256);
  const isLeaf = new Uint8Array(256);
  for (const [key, def] of Object.entries(BLOCK_DEFS)) {
    const id = Number(key);
    opaque[id] = def.transparent ? 0 : 1;
    solid[id] = def.solid === false ? 0 : 1;
    emissive[id] = def.emissive || 0;
    translucent[id] = (id === BLOCK.WATER || def.translucent) ? 1 : 0;
    isLeaf[id] = def.isLeaf ? 1 : 0;
  }
  return { opaque, solid, emissive, translucent, isLeaf };
})();

const HOTBAR_SIZE = 9;

/** Default Creative 9-slot Build Hotbar. */
const CREATIVE_HOTBAR = [
  BLOCK.GRASS,
  BLOCK.STONE_BRICKS,
  BLOCK.PLANKS,
  BLOCK.BRICK,
  BLOCK.GLASS,
  BLOCK.DIAMOND_BLOCK,
  BLOCK.GLOWSTONE,
  BLOCK.CRAFTING_TABLE,
  BLOCK.TNT,
];

function isTransparent(id) {
  return BLOCK_PROPS.opaque[id] === 0;
}

function getBlockTile(id, face) {
  const def = BLOCK_DEFS[id] || BLOCK_DEFS[BLOCK.STONE];
  return def.tiles[face];
}
