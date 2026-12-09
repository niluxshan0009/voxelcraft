/* ==========================================================================
   storage.js – High-Capacity Delta World Save & Load System using IndexedDB
                (database: `VoxelCraftWorldsDB`, with automatic localStorage
                mirror/fallback), Multiple Named World Slots, 60-Second
                Auto-Save, and `.voxelworld.json` File Export & Import
   ========================================================================== */
'use strict';

const SaveSystem = (() => {
  const DB_NAME = 'VoxelCraftWorldsDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'worlds';

  const LEGACY_KEY = 'voxelcraft-save-v1';
  const META_KEY = 'voxelcraft-save-v1-meta';
  const FALLBACK_LIST_KEY = 'voxelcraft-worlds-fallback-v2';
  const LAST_ID_KEY = 'voxelcraft-last-world-id-v2';

  let dbPromise = null;
  let memoryCache = new Map(); // id -> worldRecord

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      const timer = setTimeout(() => done(null), 200);
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => { clearTimeout(timer); done(e.target.result); };
        req.onerror = () => { clearTimeout(timer); done(null); };
        req.onblocked = () => { clearTimeout(timer); done(null); };
      } catch (_) {
        clearTimeout(timer);
        done(null);
      }
    });
    return dbPromise;
  }

  function readFallbackMap() {
    try {
      const raw = localStorage.getItem(FALLBACK_LIST_KEY);
      if (!raw) return {};
      return JSON.parse(raw) || {};
    } catch (_) {
      return {};
    }
  }

  function writeFallbackRecord(record) {
    try {
      const map = readFallbackMap();
      map[record.id] = record;
      localStorage.setItem(FALLBACK_LIST_KEY, JSON.stringify(map));
      localStorage.setItem(LAST_ID_KEY, record.id);
      localStorage.setItem(META_KEY, JSON.stringify({
        savedAt: record.updatedAt,
        lastId: record.id,
        name: record.name,
        blockCount: record.blockCount,
      }));
    } catch (_) {
      // If localStorage quota is exceeded on huge worlds, IndexedDB still holds the full record
      try {
        localStorage.setItem(LAST_ID_KEY, record.id);
        localStorage.setItem(META_KEY, JSON.stringify({
          savedAt: record.updatedAt,
          lastId: record.id,
          name: record.name,
          blockCount: record.blockCount,
        }));
      } catch (__) {}
    }
  }

  function deleteFallbackRecord(id) {
    try {
      const map = readFallbackMap();
      delete map[id];
      localStorage.setItem(FALLBACK_LIST_KEY, JSON.stringify(map));
      if (localStorage.getItem(LAST_ID_KEY) === id) {
        const remainingIds = Object.keys(map);
        if (remainingIds.length > 0) {
          localStorage.setItem(LAST_ID_KEY, remainingIds[0]);
        } else {
          localStorage.removeItem(LAST_ID_KEY);
          localStorage.removeItem(META_KEY);
        }
      }
    } catch (_) {}
  }

  /**
   * Normalizes and validates any world save payload (from gameplay, IndexedDB,
   * or an imported `.voxelworld.json` file).
   */
  function normalizeWorldRecord(raw) {
    const now = Date.now();
    const blockEdits = Array.isArray(raw.blockEdits)
      ? raw.blockEdits
      : Array.isArray(raw.edits)
        ? raw.edits
        : [];
    const worldSeed = typeof raw.worldSeed === 'number'
      ? raw.worldSeed
      : typeof raw.seed === 'number'
        ? raw.seed
        : 123456;
    const id = String(raw.id || `world_${now}`);
    const name = String(raw.name || 'Nilukshan World').trim().slice(0, 32) || 'Nilukshan World';
    const updatedAt = typeof raw.updatedAt === 'number'
      ? raw.updatedAt
      : typeof raw.savedAt === 'number'
        ? raw.savedAt
        : now;

    return {
      version: 6,
      id,
      name,
      updatedAt,
      savedAt: updatedAt,
      blockCount: blockEdits.length,
      worldSeed,
      seed: worldSeed,
      blockEdits,
      edits: blockEdits,
      playerState: raw.playerState || raw.player || null,
      environment: raw.environment || {
        timeOfDay: typeof raw.time === 'number' ? raw.time : 0.08,
        weather: raw.weather || 'sunny',
      },
      inventory: raw.inventory || (raw.playerState && raw.playerState.inventory) || null,
      activeWeapon: raw.activeWeapon !== undefined ? raw.activeWeapon : 'rifle',
      grenades: typeof raw.grenades === 'number' ? raw.grenades : 4,
      waypoint: raw.waypoint || null,
      mobs: Array.isArray(raw.mobs) ? raw.mobs : null,
    };
  }

  /** Saves a named world slot into IndexedDB (`VoxelCraftWorldsDB`) + mirror cache. */
  async function saveWorldSlot(rawRecord) {
    const record = normalizeWorldRecord(rawRecord);
    memoryCache.set(record.id, record);
    writeFallbackRecord(record);

    const db = await openDB();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(record);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (_) {
          resolve(false);
        }
      });
    }
    return { ok: true, record };
  }

  /** Loads a specific world slot by `id` from IndexedDB (with memory/localStorage fallback). */
  async function loadWorldSlot(id) {
    if (!id) return getLastWorld();
    const db = await openDB();
    if (db) {
      const dbRec = await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(id);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
      if (dbRec) {
        const norm = normalizeWorldRecord(dbRec);
        memoryCache.set(norm.id, norm);
        return norm;
      }
    }

    if (memoryCache.has(id)) return memoryCache.get(id);
    const map = readFallbackMap();
    if (map[id]) return normalizeWorldRecord(map[id]);
    return null;
  }

  /** Lists all saved world slots sorted newest-first. */
  async function listWorlds() {
    const combined = new Map();
    const fallback = readFallbackMap();
    for (const [k, v] of Object.entries(fallback)) {
      combined.set(k, normalizeWorldRecord(v));
    }
    for (const [k, v] of memoryCache.entries()) {
      combined.set(k, normalizeWorldRecord(v));
    }

    const db = await openDB();
    if (db) {
      const dbList = await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch (_) {
          resolve([]);
        }
      });
      for (const item of dbList) {
        const norm = normalizeWorldRecord(item);
        combined.set(norm.id, norm);
        memoryCache.set(norm.id, norm);
      }
    }

    return Array.from(combined.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /** Deletes a saved world slot by `id` from IndexedDB and fallback cache. */
  async function deleteWorldSlot(id) {
    memoryCache.delete(id);
    deleteFallbackRecord(id);
    const db = await openDB();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (_) {
          resolve(false);
        }
      });
    }
    return true;
  }

  /** Loads the most recently saved world slot (async IndexedDB + fallback). */
  async function getLastWorld() {
    const all = await listWorlds();
    if (all.length > 0) return all[0];
    const legacy = load();
    return legacy ? normalizeWorldRecord(legacy) : null;
  }

  /** Triggers a browser file download of the world record as `<name>.voxelworld.json`. */
  function exportWorldFile(rawRecord) {
    const record = normalizeWorldRecord(rawRecord);
    const json = JSON.stringify(record, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = record.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_') || 'voxelcraft_world';
    a.href = url;
    a.download = `${safeName}.voxelworld.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return record;
  }

  /** Parses an uploaded `.voxelworld.json` File or JSON string and saves it into IndexedDB. */
  async function importWorldJson(jsonText) {
    const parsed = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid .voxelworld.json format');
    }
    const record = normalizeWorldRecord({
      ...parsed,
      id: parsed.id || `world_${Date.now()}`,
      updatedAt: Date.now(),
    });
    await saveWorldSlot(record);
    return record;
  }

  /** Synchronous quick save helper (also kicks off async IndexedDB write). */
  function save(state) {
    try {
      const record = normalizeWorldRecord(state);
      memoryCache.set(record.id, record);
      writeFallbackRecord(record);
      try {
        localStorage.setItem(LEGACY_KEY, JSON.stringify(record));
      } catch (_) {}
      saveWorldSlot(record);
      return { ok: true, record };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  /** Synchronous load helper for immediate fallback access. */
  function load() {
    try {
      const lastId = localStorage.getItem(LAST_ID_KEY);
      if (lastId && memoryCache.has(lastId)) return memoryCache.get(lastId);
      const map = readFallbackMap();
      if (lastId && map[lastId]) return normalizeWorldRecord(map[lastId]);
      const keys = Object.keys(map);
      if (keys.length > 0) return normalizeWorldRecord(map[keys[0]]);
      const raw = localStorage.getItem(LEGACY_KEY);
      return raw ? normalizeWorldRecord(JSON.parse(raw)) : null;
    } catch (_) {
      return null;
    }
  }

  function lastSavedMeta() {
    try {
      return JSON.parse(localStorage.getItem(META_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function lastSavedAt() {
    const meta = lastSavedMeta();
    return meta && meta.savedAt ? meta.savedAt : null;
  }

  return {
    openDB,
    saveWorldSlot,
    loadWorldSlot,
    listWorlds,
    deleteWorldSlot,
    getLastWorld,
    exportWorldFile,
    importWorldJson,
    save,
    load,
    lastSavedAt,
    lastSavedMeta,
  };
})();
