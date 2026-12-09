/* ==========================================================================
   sky.js – day/night cycle, golden-hour sunrise/sunset glare, stars, clouds,
            dynamic weather (Sunny, Rain particles with wet mist, Thunder &
            Lightning flashes), smart 360° shadow lighting, and
            3 Graphics Quality presets (Fast 60 FPS / Medium / High)
   ========================================================================== */
'use strict';

const DAY_LENGTH_SECONDS = 480;

const QUALITY_TIERS = Object.freeze({
  fast: {
    label: 'Fast (60 FPS)',
    pixelRatio: 1.0,
    shadows: false,
    shadowType: THREE.BasicShadowMap,
    shadowMapSize: 512,
    shadowSpan: 32,
    flashlightShadows: false,
    maxPointLights: 2,
    rainScale: 0.35,
    useLambert: true,
    fogNear: 36,
    fogFar: 86,
    defaultChunks: 4,
  },
  medium: {
    label: 'Medium',
    pixelRatio: 1.0,
    shadows: true,
    shadowType: THREE.BasicShadowMap,
    shadowMapSize: 512,
    shadowSpan: 34,
    flashlightShadows: false,
    maxPointLights: 4,
    rainScale: 0.70,
    useLambert: false,
    fogNear: 48,
    fogFar: 118,
    defaultChunks: 5,
  },
  high: {
    label: 'High',
    pixelRatio: 1.5,
    shadows: true,
    shadowType: THREE.PCFSoftShadowMap,
    shadowMapSize: 1024,
    shadowSpan: 52,
    flashlightShadows: true,
    maxPointLights: 8,
    rainScale: 1.0,
    useLambert: false,
    fogNear: 64,
    fogFar: 155,
    defaultChunks: 7,
  },
});
const QUALITY_ORDER = ['fast', 'medium', 'high'];

const SKY_VERTEX_SHADER = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAGMENT_SHADER = `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 glowColor;
uniform vec3 sunDir;
uniform float glowStrength;
uniform float sunGlare;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, horizonColor * 0.55, 1.0 - smoothstep(-0.35, 0.0, h));
  float s = max(dot(dir, normalize(sunDir)), 0.0);
  float band = 1.0 - smoothstep(0.0, 0.58, abs(h));
  col += glowColor * glowStrength * (pow(s, 4.0) * 0.95 + pow(s, 24.0) * 0.7) * band;
  col += vec3(1.0, 0.92, 0.75) * sunGlare * pow(s, 18.0) * 0.45;
  gl_FragColor = vec4(col, 1.0);
}`;

const STAR_VERTEX_SHADER = `
attribute vec3 color;
varying vec3 vColor;
varying float vElev;
void main() {
  vColor = color;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vElev = normalize(wp.xyz - cameraPosition).y;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_PointSize = 2.0;
}`;

const STAR_FRAGMENT_SHADER = `
uniform float opacity;
varying vec3 vColor;
varying float vElev;
void main() {
  float a = opacity * smoothstep(0.0, 0.14, vElev);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}`;

const CLOUD_VERTEX_SHADER = `
varying vec2 vUv;
varying float vDist;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDist = length(wp.xz - cameraPosition.xz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const CLOUD_FRAGMENT_SHADER = `
uniform sampler2D map;
uniform vec3 color;
uniform vec2 offset;
uniform float opacity;
varying vec2 vUv;
varying float vDist;
void main() {
  vec4 tex = texture2D(map, vUv * 3.5 + offset);
  float fade = 1.0 - smoothstep(160.0, 270.0, vDist);
  float a = tex.a * opacity * fade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(tex.rgb * color, a);
}`;

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

class Sky {
  constructor(scene, seed, worldSize = 512) {
    this.scene = scene;
    this.worldSize = worldSize;
    this.time = 0.10;   // 0 = sunrise, 0.25 = noon, 0.5 = sunset, 0.75 = midnight
    this.daylight = 1;
    this.quality = 'fast';
    this.rainScale = 0.35;
    this.resScale = 1.0;
    this.sunDir = new THREE.Vector3();
    this._flashColor = new THREE.Color(0.85, 0.9, 1.0);
    this._lightDir = new THREE.Vector3();
    this.elapsed = 0;

    // Dynamic weather: 'sunny' | 'rain' | 'storm'
    this.weather = 'sunny';
    this.weatherTimer = 95;
    this.rainIntensity = 0;
    this.lightningFlash = 0;
    this.thunderTimer = 12;
    this.onThunder = null;

    this.colors = {
      dayTop: new THREE.Color(0.22, 0.50, 0.96),
      dayHorizon: new THREE.Color(0.66, 0.84, 1.0),
      nightTop: new THREE.Color(0.01, 0.015, 0.05),
      nightHorizon: new THREE.Color(0.04, 0.06, 0.13),
      sunsetHorizon: new THREE.Color(0.99, 0.52, 0.28),
      sunsetGlow: new THREE.Color(1.0, 0.42, 0.12),
      sunsetCloud: new THREE.Color(1.0, 0.65, 0.5),
      stormSky: new THREE.Color(0.22, 0.26, 0.32),
      daySunLight: new THREE.Color(1.0, 0.97, 0.90),
      sunsetSunLight: new THREE.Color(1.0, 0.60, 0.32),
      nightMoonLight: new THREE.Color(0.42, 0.54, 0.82),
    };
    this.top = new THREE.Color();
    this.horizon = new THREE.Color();

    this.group = new THREE.Group();
    scene.add(this.group);

    this.dome = this.createDome();
    this.stars = this.createStars(seed);
    this.sun = this.createSun();
    this.moon = this.createMoon();
    this.group.add(this.dome, this.stars, this.sun, this.moon);

    this.clouds = this.createClouds(seed);
    this.rain = this.createRain();
    this.rainSplashes = this.createRainSplashes();
    this.lightningBolt = this.createLightningBolt();
    this.playerUnderRoof = false;
    scene.add(this.clouds, this.rain, this.rainSplashes, this.lightningBolt);

    this.hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x5c4f3d, 0.62);
    this.dirLight = new THREE.DirectionalLight(0xfff6e5, 0.95);
    this.dirLight.castShadow = false;
    this.dirLight.shadow.bias = -0.0007;
    this.dirLight.shadow.normalBias = 0.05;
    this.dirLight.shadow.mapSize.set(512, 512);

    const sc = this.dirLight.shadow.camera;
    const span = 32;
    sc.left = -span; sc.right = span;
    sc.top = span; sc.bottom = -span;
    sc.near = 10; sc.far = 220;
    sc.updateProjectionMatrix();

    scene.add(this.hemiLight, this.dirLight, this.dirLight.target);
  }

  /* ------------------------------------------------------ graphics quality */

  get fogNear() {
    const q = QUALITY_TIERS[this.quality] || QUALITY_TIERS.fast;
    return q.fogNear * (1 - this.rainIntensity * 0.35);
  }

  get fogFar() {
    const q = QUALITY_TIERS[this.quality] || QUALITY_TIERS.fast;
    return q.fogFar * (1 - this.rainIntensity * 0.32);
  }

  normalizeQuality(level) {
    if (level === 'low') return 'fast';
    if (level === 'ultra') return 'high';
    return QUALITY_TIERS[level] ? level : 'fast';
  }

  applyResolutionScale(resScale, renderer) {
    if (typeof resScale === 'number' && resScale > 0) {
      this.resScale = resScale;
    }
    const q = QUALITY_TIERS[this.quality] || QUALITY_TIERS.fast;
    const basePR = Math.min(window.devicePixelRatio || 1, q.pixelRatio);
    renderer.setPixelRatio(Math.max(0.4, basePR * this.resScale));
    renderer.setSize(window.innerWidth, window.innerHeight);
    return this.resScale;
  }

  applyQuality(level, renderer, materials, world = null, player = null, resScale = null) {
    this.quality = this.normalizeQuality(level);
    const q = QUALITY_TIERS[this.quality];
    if (typeof resScale === 'number' && resScale > 0) {
      this.resScale = resScale;
    }

    const basePR = Math.min(window.devicePixelRatio || 1, q.pixelRatio);
    renderer.setPixelRatio(Math.max(0.4, basePR * this.resScale));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const shadowsChanged = renderer.shadowMap.enabled !== q.shadows || renderer.shadowMap.type !== q.shadowType;
    renderer.shadowMap.enabled = q.shadows;
    renderer.shadowMap.type = q.shadowType;
    renderer.shadowMap.needsUpdate = true;
    this.dirLight.castShadow = q.shadows;

    if (!q.shadows) {
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    } else {
      if (this.dirLight.shadow.mapSize.width !== q.shadowMapSize) {
        this.dirLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
        if (this.dirLight.shadow.map) {
          this.dirLight.shadow.map.dispose();
          this.dirLight.shadow.map = null;
        }
      }
      const sc = this.dirLight.shadow.camera;
      if (sc.right !== q.shadowSpan) {
        sc.left = -q.shadowSpan;
        sc.right = q.shadowSpan;
        sc.top = q.shadowSpan;
        sc.bottom = -q.shadowSpan;
        sc.updateProjectionMatrix();
      }
    }

    if (player && player.flashlight) {
      player.flashlight.castShadow = !!q.flashlightShadows;
      if (!q.flashlightShadows && player.flashlight.shadow && player.flashlight.shadow.map) {
        player.flashlight.shadow.map.dispose();
        player.flashlight.shadow.map = null;
      }
    }

    if (world) {
      world.maxPointLights = q.maxPointLights;
      world._lightsDirty = true;
      if (world.setMaterialTier) world.setMaterialTier(q.useLambert);
    }

    this.rainScale = q.rainScale;
    if (this.rain && this.rainDrops) {
      const activeDrops = Math.max(1, Math.round(this.rainDrops.length * this.rainScale));
      this.rain.geometry.setDrawRange(0, activeDrops * 2);
    }
    if (this.rainSplashes && this.splashData) {
      const activeSplashes = Math.max(1, Math.round(this.splashData.length * this.rainScale));
      this.rainSplashes.geometry.setDrawRange(0, activeSplashes);
    }

    if (shadowsChanged) {
      if (materials) {
        for (const k of ['solid', 'water', 'solidFast', 'waterFast', 'solidHigh', 'waterHigh']) {
          if (materials[k]) materials[k].needsUpdate = true;
        }
      }
      this.scene.traverse((obj) => {
        if (!obj.material) return;
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) if (m) m.needsUpdate = true;
        } else {
          obj.material.needsUpdate = true;
        }
      });
    }

    if (this.scene.fog) {
      this.scene.fog.near = this.fogNear;
      this.scene.fog.far = this.fogFar;
    }
    return q;
  }

  cycleQuality(renderer, materials, world = null, player = null) {
    const idx = (QUALITY_ORDER.indexOf(this.quality) + 1) % QUALITY_ORDER.length;
    return this.applyQuality(QUALITY_ORDER[idx], renderer, materials, world, player);
  }

  /* ------------------------------------------------------ dynamic weather */

  setWeather(mode) {
    this.weather = mode;
    this.weatherTimer = 110;
    if (mode === 'storm') this.thunderTimer = 2.5;
  }

  cycleWeather() {
    const order = ['sunny', 'rain', 'storm'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    return next;
  }

  triggerLightning(camera = null) {
    this.lightningFlash = 1.0;
    if (this.lightningBolt) {
      const cx = camera ? camera.position.x : 0;
      const cz = camera ? camera.position.z : 0;
      const ang = Math.random() * Math.PI * 2;
      const dist = 28 + Math.random() * 45;
      this.lightningBolt.position.set(cx + Math.cos(ang) * dist, 18, cz + Math.sin(ang) * dist);
      this.lightningBolt.rotation.y = Math.random() * Math.PI;
      this.lightningBolt.visible = true;
    }
    if (this.onThunder) this.onThunder();
  }

  /* ------------------------------------------------------------ builders */

  createDome() {
    this.uniforms = {
      topColor: { value: new THREE.Color() },
      horizonColor: { value: new THREE.Color() },
      glowColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(1, 0, 0) },
      glowStrength: { value: 0 },
      sunGlare: { value: 1 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(450, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    dome.renderOrder = -3;
    return dome;
  }

  createStars(seed) {
    const rng = mulberry32(seed + 7);
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = rng() * 2 - 1, theta = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      positions.set([Math.cos(theta) * r * 420, u * 420, Math.sin(theta) * r * 420], i * 3);
      const b = 0.5 + rng() * 0.5;
      colors.set([b, b, b * (0.9 + rng() * 0.2)], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.starUniforms = { opacity: { value: 0 } };
    const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: this.starUniforms,
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    }));
    stars.renderOrder = -2;
    return stars;
  }

  createSun() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const glow = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255, 238, 180, 0.98)');
    glow.addColorStop(0.5, 'rgba(255, 210, 120, 0.45)');
    glow.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#fff9de';
    ctx.fillRect(20, 20, 24, 24);
    return this.createBillboard(c, 92, THREE.AdditiveBlending);
  }

  createMoon() {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e4e8f0';
    ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = '#b8bfcc';
    [[5, 5, 2], [9, 7, 3], [6, 10, 1], [10, 4, 1]].forEach(([x, y, s]) => ctx.fillRect(x, y, s, s));
    return this.createBillboard(c, 40, THREE.NormalBlending);
  }

  createBillboard(canvas, size, blending) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, blending })
    );
    mesh.renderOrder = -1;
    return mesh;
  }

  createClouds(seed) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const noise = new ValueNoise2D(seed + 99);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = noise.fbm(x / 8, y / 8, 3, 8);
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = n > 0.58 ? 220 : 0;
      }
    }
    ctx.putImageData(img, 0, 0);

    const texture = new THREE.CanvasTexture(c);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;

    this.cloudUniforms = {
      map: { value: texture },
      color: { value: new THREE.Color(1, 1, 1) },
      offset: { value: new THREE.Vector2(0, 0) },
      opacity: { value: 0.85 },
    };

    const geometry = new THREE.PlaneGeometry(580, 580, 16, 16);
    geometry.rotateX(-Math.PI / 2);
    const clouds = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: this.cloudUniforms,
      vertexShader: CLOUD_VERTEX_SHADER,
      fragmentShader: CLOUD_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    clouds.position.set(this.worldSize / 2, 92, this.worldSize / 2);
    return clouds;
  }

  /** Creates a 3D falling rain streak system centered around the camera. */
  createRain() {
    const count = 1100;
    const positions = new Float32Array(count * 6);
    this.rainDrops = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 60;
      const y = Math.random() * 34 - 10;
      const z = (Math.random() - 0.5) * 60;
      this.rainDrops.push({ x, y, z, speed: 25 + Math.random() * 9 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xb4d8ff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.visible = false;
    lines.frustumCulled = false;
    return lines;
  }

  /** Creates 3D rain splash droplets/rings on solid block tops & water surfaces. */
  createRainSplashes() {
    const count = 220;
    const positions = new Float32Array(count * 3);
    this.splashData = [];
    for (let i = 0; i < count; i++) {
      this.splashData.push({
        dx: (Math.random() - 0.5) * 34,
        dz: (Math.random() - 0.5) * 34,
        phase: Math.random(),
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8f0ff,
      size: 0.22,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    pts.frustumCulled = false;
    return pts;
  }

  /** Creates a glowing 3D jagged lightning bolt mesh in the sky during thunderstorms. */
  createLightningBolt() {
    const pts = [];
    let lx = 0, ly = 72, lz = 0;
    pts.push(new THREE.Vector3(lx, ly, lz));
    for (let i = 0; i < 12; i++) {
      ly -= 6;
      lx += (Math.random() - 0.5) * 5.5;
      lz += (Math.random() - 0.5) * 5.5;
      pts.push(new THREE.Vector3(lx, ly, lz));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: 0xeef8ff, linewidth: 3 });
    const bolt = new THREE.Line(geo, mat);
    bolt.visible = false;
    return bolt;
  }

  updateRain(dt, camera, world = null) {
    const targetRain = this.weather === 'sunny' ? 0 : this.weather === 'rain' ? 0.78 : 1.0;
    this.rainIntensity += (targetRain - this.rainIntensity) * Math.min(1, dt * 1.5);
    if (typeof LIGHTING !== 'undefined' && LIGHTING.wetness) {
      LIGHTING.wetness.value = this.rainIntensity;
    }

    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    this.playerUnderRoof = !!(world && world.isUnderRoof && world.isUnderRoof(cx, cy, cz));

    this.rain.visible = this.rainIntensity > 0.02;
    if (this.rainSplashes) this.rainSplashes.visible = this.rain.visible;
    if (!this.rain.visible) return;

    this.rain.material.opacity = this.rainIntensity * (this.playerUnderRoof ? 0.35 : 0.62);
    const pos = this.rain.geometry.attributes.position.array;
    const activeDrops = Math.max(1, Math.round(this.rainDrops.length * this.rainScale));

    for (let i = 0; i < activeDrops; i++) {
      const d = this.rainDrops[i];
      d.y -= d.speed * dt;
      d.x -= 2.4 * dt;
      if (d.y < -14) {
        d.y = 22 + Math.random() * 6;
        d.x = (Math.random() - 0.5) * 60;
        d.z = (Math.random() - 0.5) * 60;
      }

      const wx = cx + d.x;
      let wy = cy + d.y;
      const wz = cz + d.z;

      // Indoor Roof Detection: prevent rain streaks from falling through roofs/ceilings!
      if (world && this.playerUnderRoof && Math.abs(d.x) < 12 && Math.abs(d.z) < 12) {
        const surfY = world.getSurfaceHeight(Math.floor(wx), Math.floor(wz)) + 1.05;
        if (wy < surfY) {
          d.y = 20 + Math.random() * 6;
          wy = cy + d.y;
        }
      }

      const j = i * 6;
      pos[j] = wx;
      pos[j + 1] = wy;
      pos[j + 2] = wz;
      pos[j + 3] = wx + 0.14;
      pos[j + 4] = wy + 0.92;
      pos[j + 5] = wz;
    }
    this.rain.geometry.setDrawRange(0, activeDrops * 2);
    this.rain.geometry.attributes.position.needsUpdate = true;

    // Update 3D Rain Splash Droplets on top of solid blocks & water surfaces
    if (this.rainSplashes && world) {
      const sPos = this.rainSplashes.geometry.attributes.position.array;
      const activeSplashes = Math.max(1, Math.round(this.splashData.length * this.rainScale));
      for (let i = 0; i < activeSplashes; i++) {
        const sp = this.splashData[i];
        sp.phase = (sp.phase + dt * 3.8) % 1;
        if (sp.phase < 0.08) {
          sp.dx = (Math.random() - 0.5) * 34;
          sp.dz = (Math.random() - 0.5) * 34;
        }
        const sx = Math.floor(cx + sp.dx);
        const sz = Math.floor(cz + sp.dz);
        const sy = world.getSurfaceHeight(sx, sz) + 1.02 + Math.sin(sp.phase * Math.PI) * 0.22;
        sPos[i * 3] = sx + 0.5;
        sPos[i * 3 + 1] = sy;
        sPos[i * 3 + 2] = sz + 0.5;
      }
      this.rainSplashes.geometry.setDrawRange(0, activeSplashes);
      this.rainSplashes.geometry.attributes.position.needsUpdate = true;
    }
  }

  /* -------------------------------------------------------------- update */

  update(dt, camera, world = null) {
    this.time = (this.time + dt / DAY_LENGTH_SECONDS) % 1;
    this.elapsed += dt;
    LIGHTING.time.value = this.elapsed;

    // Natural weather progression
    if (dt > 0) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const r = Math.random();
        this.weather = r < 0.62 ? 'sunny' : r < 0.85 ? 'rain' : 'storm';
        this.weatherTimer = 75 + Math.random() * 90;
      }
      if (this.weather === 'storm') {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.thunderTimer = 8 + Math.random() * 14;
          this.triggerLightning(camera);
        }
      }
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
      if (this.lightningBolt) {
        this.lightningBolt.visible = this.lightningFlash > 0.35;
      }
    }

    this.updateRain(dt, camera, world);

    const angle = this.time * Math.PI * 2;
    this.sunDir.set(Math.cos(angle), Math.sin(angle), 0.36).normalize();
    const h = this.sunDir.y;

    const dayF = smoothstep(-0.12, 0.22, h);
    const sunsetF = 1 - smoothstep(0, 0.34, Math.abs(h + 0.02));
    const stormDim = 1 - this.rainIntensity * 0.42;
    this.daylight = Math.min(1, (0.14 + 0.86 * dayF) * stormDim + this.lightningFlash * 0.65);
    LIGHTING.daylight.value = this.daylight;

    const C = this.colors;
    this.top.copy(C.nightTop).lerp(C.dayTop, dayF).lerp(C.stormSky, this.rainIntensity * 0.7);
    this.horizon.copy(C.nightHorizon).lerp(C.dayHorizon, dayF).lerp(C.sunsetHorizon, sunsetF * 0.6).lerp(C.stormSky, this.rainIntensity * 0.75);
    if (this.lightningFlash > 0) {
      this.top.lerp(this._flashColor, this.lightningFlash * 0.6);
      this.horizon.lerp(this._flashColor, this.lightningFlash * 0.7);
    }

    this.uniforms.topColor.value.copy(this.top);
    this.uniforms.horizonColor.value.copy(this.horizon);
    this.uniforms.glowColor.value.copy(C.sunsetGlow);
    this.uniforms.glowStrength.value = sunsetF * (1 - this.rainIntensity * 0.7);
    this.uniforms.sunGlare.value = dayF * (1 - this.rainIntensity * 0.85);
    this.uniforms.sunDir.value.copy(this.sunDir);

    if (this.scene.fog) this.scene.fog.color.copy(this.horizon);
    this.scene.background = this.horizon;

    this.group.position.copy(camera.position);
    this.group.updateMatrixWorld();
    this.sun.position.copy(this.sunDir).multiplyScalar(400);
    this.moon.position.copy(this.sunDir).multiplyScalar(-400);
    this.sun.lookAt(camera.position);
    this.moon.lookAt(camera.position);
    this.sun.visible = h > -0.2 && this.rainIntensity < 0.85;
    this.moon.visible = h < 0.2 && this.rainIntensity < 0.85;

    const starAlpha = (1 - smoothstep(-0.3, 0.05, h)) * (1 - this.rainIntensity * 0.9);
    this.starUniforms.opacity.value = starAlpha;
    this.stars.visible = starAlpha > 0.01;
    this.stars.rotation.z = angle;

    const cb = (0.25 + 0.75 * dayF) * (1 - this.rainIntensity * 0.45);
    this.cloudUniforms.color.value.setRGB(cb, cb, cb).lerp(C.sunsetCloud, sunsetF * 0.5);
    this.cloudUniforms.opacity.value = Math.min(0.95, 0.32 + 0.53 * dayF + this.rainIntensity * 0.25);
    this.cloudUniforms.offset.value.x = (this.cloudUniforms.offset.value.x + dt * (0.002 + this.rainIntensity * 0.003)) % 1;
    this.clouds.position.x = camera.position.x;
    this.clouds.position.z = camera.position.z;

    this.hemiLight.intensity = (0.25 + 0.58 * dayF) * stormDim + this.lightningFlash * 0.8;
    this.dirLight.intensity = (0.14 + 0.95 * dayF) * stormDim + this.lightningFlash * 1.1;
    this.dirLight.color.copy(C.nightMoonLight).lerp(C.daySunLight, dayF).lerp(C.sunsetSunLight, sunsetF * 0.68);

    const lightDir = h > -0.05
      ? this._lightDir.copy(this.sunDir)
      : this._lightDir.copy(this.sunDir).negate();
    const snap = 2.0;
    const tx = Math.round(camera.position.x / snap) * snap;
    const tz = Math.round(camera.position.z / snap) * snap;
    this.dirLight.target.position.set(tx, 18, tz);
    this.dirLight.position.set(tx + lightDir.x * 105, 18 + Math.max(0.25, lightDir.y) * 105, tz + lightDir.z * 105);
    this.dirLight.updateMatrixWorld();
    this.dirLight.target.updateMatrixWorld();
  }

  skipHours(hours) {
    this.time = (this.time + hours / 24) % 1;
  }

  get timeString() {
    const total = (this.time * 24 + 6) % 24;
    const hh = Math.floor(total);
    const mm = Math.floor((total - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
}
