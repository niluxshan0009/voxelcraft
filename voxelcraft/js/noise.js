/* ==========================================================================
   noise.js – seeded random numbers and 2D value noise for terrain/clouds
   ========================================================================== */
'use strict';

/** Small, fast seeded PRNG. Returns a function producing floats in [0, 1). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 2D value noise with optional tiling (period) and fractal sum. */
class ValueNoise2D {
  constructor(seed = 1) {
    this.seed = seed | 0;
  }

  /** Deterministic pseudo-random value in [0, 1] for an integer lattice point. */
  hash(x, y) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(this.seed, 144665)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }

  /** Single octave of noise in [0, 1]. If `period` is given the noise tiles. */
  noise(x, y, period = 0) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);

    const wrap = (n) => (period > 0 ? ((n % period) + period) % period : n);
    const x0 = wrap(xi), x1 = wrap(xi + 1);
    const y0 = wrap(yi), y1 = wrap(yi + 1);

    const a = this.hash(x0, y0);
    const b = this.hash(x1, y0);
    const c = this.hash(x0, y1);
    const d = this.hash(x1, y1);

    const top = a + (b - a) * u;
    const bottom = c + (d - c) * u;
    return top + (bottom - top) * v;
  }

  /** Fractal Brownian motion: several octaves summed, normalised to [0, 1]. */
  fbm(x, y, octaves = 4, period = 0) {
    let total = 0, amplitude = 1, frequency = 1, max = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.noise(x * frequency, y * frequency, period * frequency) * amplitude;
      max += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return total / max;
  }
}
