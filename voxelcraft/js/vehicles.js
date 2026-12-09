/* ==========================================================================
   vehicles.js – flyable 3D Blocky Helicopter & Airplane (with custom
                 "NILUKSHAN" fuselage/tail decals) + Parachute system:
                 - No world border clamping: fly endlessly across the
                   infinite chunk-streamed world!
   ========================================================================== */
'use strict';

class Aircraft {
  constructor(world, type, spawnPos) {
    this.world = world;
    this.type = type; // 'helicopter' | 'airplane'
    this.name = type === 'helicopter' ? 'Helicopter' : 'Airplane';
    this.position = new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.rotorAngle = 0;
    this.rotorSpeed = 0;
    this.throttle = 0;

    this.mesh = type === 'helicopter' ? this.buildHelicopter() : this.buildAirplane();
    this.mesh.position.copy(this.position);
  }

  part(parent, w, h, l, color, x, y, z, transparent = false, opacity = 1) {
    const mat = new THREE.MeshLambertMaterial({ color, transparent, opacity });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
    m.position.set(x, y, z);
    m.castShadow = !transparent;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  addCreatorDecal(parent, width, height, x, y, z, rotY, bg, border, color) {
    const tex = TextureFactory.createSignTexture(['NILUKSHAN'], {
      width: 384, height: 112, bg, border, color,
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    plate.position.set(x, y, z);
    plate.rotation.y = rotY;
    parent.add(plate);
  }

  buildHelicopter() {
    const root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    root.add(this.bodyGroup);
    const b = this.bodyGroup;

    // Landing skids & struts
    for (const sx of [-1.05, 1.05]) {
      this.part(b, 0.16, 0.14, 3.4, 0x2c323b, sx, 0.07, 0);
      this.part(b, 0.12, 0.55, 0.12, 0x3b424d, sx * 0.85, 0.35, -0.8);
      this.part(b, 0.12, 0.55, 0.12, 0x3b424d, sx * 0.85, 0.35, 0.8);
    }

    // Cabin floor, roof, side pillars & nose
    this.part(b, 2.0, 0.25, 3.0, 0x2e4b36, 0, 0.65, -0.1);
    this.part(b, 1.9, 0.5, 1.1, 0x395c43, 0, 1.0, -1.35);
    this.part(b, 1.9, 0.24, 2.5, 0x395c43, 0, 2.25, 0.1);
    this.part(b, 1.85, 1.35, 0.9, 0x2e4b36, 0, 1.45, 1.0);
    this.part(b, 0.7, 0.75, 0.7, 0x22262e, 0, 1.15, -0.1);
    this.part(b, 1.92, 0.85, 0.12, 0x8ad8ff, 0, 1.68, -1.3, true, 0.45);
    for (const sx of [-0.9, 0.9]) {
      this.part(b, 0.12, 1.35, 0.14, 0x222830, sx, 1.48, -1.25);
      this.part(b, 0.12, 1.35, 0.14, 0x222830, sx, 1.48, 0.45);
    }
    this.part(b, 1.96, 0.22, 1.4, 0xe8b923, 0, 1.15, 0.7);

    // Custom "NILUKSHAN" decals on both sides of the Helicopter cabin & tail boom
    this.addCreatorDecal(b, 1.45, 0.42, 0.99, 1.48, 0.85, Math.PI / 2, '#1e3324', '#e8b923', '#ffe47a');
    this.addCreatorDecal(b, 1.45, 0.42, -0.99, 1.48, 0.85, -Math.PI / 2, '#1e3324', '#e8b923', '#ffe47a');
    this.addCreatorDecal(b, 1.8, 0.36, 0.27, 1.65, 2.75, Math.PI / 2, '#1e3324', '#e8b923', '#ffffff');
    this.addCreatorDecal(b, 1.8, 0.36, -0.27, 1.65, 2.75, -Math.PI / 2, '#1e3324', '#e8b923', '#ffffff');

    // Tail boom & vertical stabilizer
    this.part(b, 0.5, 0.5, 3.4, 0x395c43, 0, 1.65, 3.0);
    this.part(b, 0.18, 1.15, 0.65, 0xe8b923, 0, 2.15, 4.55);

    // Main rotor mast & 4-blade rotor
    this.part(b, 0.25, 0.45, 0.25, 0x88929e, 0, 2.55, 0.1);
    this.mainRotor = new THREE.Group();
    this.mainRotor.position.set(0, 2.78, 0.1);
    this.part(this.mainRotor, 6.8, 0.06, 0.32, 0x20242a, 0, 0, 0);
    this.part(this.mainRotor, 0.32, 0.06, 6.8, 0x20242a, 0, 0, 0);
    b.add(this.mainRotor);

    // Tail rotor
    this.tailRotor = new THREE.Group();
    this.tailRotor.position.set(0.18, 2.25, 4.65);
    this.part(this.tailRotor, 0.06, 1.35, 0.16, 0x20242a, 0, 0, 0);
    this.part(this.tailRotor, 0.06, 0.16, 1.35, 0x20242a, 0, 0, 0);
    b.add(this.tailRotor);

    return root;
  }

  buildAirplane() {
    const root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    root.add(this.bodyGroup);
    const b = this.bodyGroup;

    // Landing gear wheels & struts
    for (const [wx, wz] of [[-1.1, -0.7], [1.1, -0.7], [0, -2.2]]) {
      this.part(b, 0.22, 0.42, 0.42, 0x1c2026, wx, 0.21, wz);
      this.part(b, 0.12, 0.48, 0.12, 0x7a8490, wx * 0.7, 0.55, wz);
    }

    // Fuselage
    this.part(b, 1.45, 1.15, 4.8, 0xf0f4f8, 0, 1.15, 0);
    this.part(b, 1.5, 0.28, 4.82, 0xd12e2e, 0, 1.12, 0);
    this.part(b, 1.25, 0.95, 1.0, 0xd12e2e, 0, 1.12, -2.7);
    this.part(b, 1.25, 0.72, 1.85, 0x8ad8ff, 0, 1.88, -0.35, true, 0.45);

    // Custom "NILUKSHAN" decals on both sides of the Airplane fuselage
    this.addCreatorDecal(b, 2.2, 0.46, 0.76, 1.18, 0.85, Math.PI / 2, '#d12e2e', '#ffffff', '#ffffff');
    this.addCreatorDecal(b, 2.2, 0.46, -0.76, 1.18, 0.85, -Math.PI / 2, '#d12e2e', '#ffffff', '#ffffff');

    // Main wings
    this.part(b, 8.2, 0.18, 1.45, 0xf0f4f8, 0, 1.25, -0.5);
    this.part(b, 0.45, 0.22, 1.5, 0xd12e2e, -3.95, 1.25, -0.5);
    this.part(b, 0.45, 0.22, 1.5, 0xd12e2e, 3.95, 1.25, -0.5);

    // Tail cone, horizontal elevator & vertical rudder
    this.part(b, 0.85, 0.75, 2.2, 0xf0f4f8, 0, 1.22, 3.2);
    this.part(b, 2.8, 0.14, 0.85, 0xd12e2e, 0, 1.32, 3.9);
    this.part(b, 0.18, 1.25, 0.95, 0xd12e2e, 0, 1.95, 3.85);

    // Front spinning propeller
    this.propeller = new THREE.Group();
    this.propeller.position.set(0, 1.12, -3.28);
    this.part(this.propeller, 0.26, 0.26, 0.24, 0x2c323b, 0, 0, 0);
    this.part(this.propeller, 2.3, 0.18, 0.06, 0x1e2228, 0, 0, -0.05);
    this.part(this.propeller, 0.18, 2.3, 0.06, 0x1e2228, 0, 0, -0.05);
    b.add(this.propeller);

    return root;
  }

  groundHeightAt(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    return Math.max(WATER_LEVEL + 1, this.world.getSurfaceHeight(ix, iz) + 1);
  }

  update(dt, keys, occupied) {
    const v = this.velocity;
    const groundY = this.groundHeightAt(this.position.x, this.position.z);
    const airborne = this.position.y > groundY + 0.15;

    if (this.type === 'helicopter') {
      const targetRotor = occupied ? 24 : 0;
      this.rotorSpeed += (targetRotor - this.rotorSpeed) * Math.min(1, dt * 3);
      this.rotorAngle = (this.rotorAngle + this.rotorSpeed * dt) % (Math.PI * 2);
      this.mainRotor.rotation.y = this.rotorAngle;
      this.tailRotor.rotation.x = this.rotorAngle * 1.6;

      if (occupied) {
        const fwd = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
        const turn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
        const up = (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0);

        this.yaw += turn * 1.45 * dt;
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        const topSpeed = 28;
        v.x += (fx * fwd * topSpeed - v.x) * Math.min(1, dt * 2.8);
        v.z += (fz * fwd * topSpeed - v.z) * Math.min(1, dt * 2.8);
        v.y += (up * 13 - v.y) * Math.min(1, dt * 3.5);

        this.pitch += (-fwd * 0.22 - this.pitch) * Math.min(1, dt * 5);
        this.roll += (turn * 0.25 - this.roll) * Math.min(1, dt * 5);
      } else {
        v.x *= Math.max(0, 1 - dt * 3);
        v.z *= Math.max(0, 1 - dt * 3);
        v.y = airborne ? Math.max(v.y - 18 * dt, -14) : 0;
        this.pitch *= Math.max(0, 1 - dt * 5);
        this.roll *= Math.max(0, 1 - dt * 5);
      }
    } else {
      if (occupied) {
        const thr = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
        const turn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
        const climb = (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0);

        this.throttle = Math.max(0, Math.min(1, this.throttle + thr * dt * 0.55));
        if (keys.has('Space') && this.throttle < 0.65) this.throttle = Math.min(1, this.throttle + dt * 0.7);
        const speed = this.throttle * 36;

        this.yaw += turn * (airborne ? 1.25 : 0.95) * dt;
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        v.x += (fx * speed - v.x) * Math.min(1, dt * 3.2);
        v.z += (fz * speed - v.z) * Math.min(1, dt * 3.2);

        const lift = speed > 10 ? (speed - 10) * 0.35 : (airborne ? -8 : 0);
        const targetVy = climb !== 0 ? climb * 14 : (airborne ? Math.max(-2, Math.min(2, lift * 0.1)) : 0);
        v.y += (targetVy - v.y) * Math.min(1, dt * 3.2);

        this.pitch += (climb * 0.28 - this.pitch) * Math.min(1, dt * 5);
        this.roll += (turn * 0.42 - this.roll) * Math.min(1, dt * 5);
      } else {
        this.throttle = Math.max(0, this.throttle - dt * 0.5);
        v.x *= Math.max(0, 1 - dt * 3);
        v.z *= Math.max(0, 1 - dt * 3);
        v.y = airborne ? Math.max(v.y - 18 * dt, -14) : 0;
        this.pitch *= Math.max(0, 1 - dt * 5);
        this.roll *= Math.max(0, 1 - dt * 5);
      }

      this.rotorSpeed = (occupied ? 10 : 0) + this.throttle * 28;
      this.rotorAngle = (this.rotorAngle + this.rotorSpeed * dt) % (Math.PI * 2);
      this.propeller.rotation.z = this.rotorAngle;
    }

    this.position.addScaledVector(v, dt);
    const floor = this.groundHeightAt(this.position.x, this.position.z);
    if (this.position.y < floor) {
      this.position.y = floor;
      if (v.y < 0) v.y = 0;
    }
    this.position.y = Math.min(this.world.height + 65, this.position.y);

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.yaw;
    this.bodyGroup.rotation.set(this.pitch, 0, this.roll);
  }
}

class VehicleManager {
  constructor(scene, world, player, camera, sound) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.camera = camera;
    this.sound = sound;

    this.vehicles = [];
    this.active = null;
    this.passengerOf = null; // RemotePlayer whose aircraft we are riding as passenger!
    this.thirdPerson = true;
    this.parachuteOpen = false;
    this.engineSoundTimer = 0;

    // PUBG-Style Supply Air Drops (drifting down on parachute with red flare smoke)
    this.airDrops = [];
    this.airDropSmoke = [];
    this.airDropTimer = 28; // first automatic Supply Air Drop arrives 28s into session
    this.airDropSeq = 0;
    this.onAirDropSpawned = null;
    this.onAirDropClaimed = null;

    this.parachuteMesh = this.buildParachuteMesh();
    this.parachuteMesh.visible = false;
    this.scene.add(this.parachuteMesh);

    // 3D Glowing Sky Waypoint Light-Beam (placed by clicking a landmark on the Full Map)
    this.waypoint = null; // { name, x, z }
    this.waypointBeam = this.buildWaypointBeam();
    this.waypointBeam.visible = false;
    this.scene.add(this.waypointBeam);

    // Shared unit smoke geometry to eliminate per-puff BoxGeometry allocations
    this._smokeBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this._smokeBoxGeo.userData.shared = true;
  }

  _disposeMesh(obj) {
    if (!obj) return;
    const geos = new Set();
    const mats = new Set();
    obj.traverse((o) => {
      if (o.geometry && !o.geometry.userData?.shared && !geos.has(o.geometry)) {
        geos.add(o.geometry);
        o.geometry.dispose();
      }
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (m && !m.userData?.shared && !mats.has(m)) {
            mats.add(m);
            if (m.map && !m.map.userData?.shared) m.map.dispose();
            m.dispose();
          }
        }
      }
    });
  }

  /* -------------------------------------- PUBG-Style Supply Air Drops */

  buildAirDropMesh() {
    const group = new THREE.Group();
    const box = (parent, w, h, l, color, x, y, z, emissive = 0x000000) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, l),
        new THREE.MeshLambertMaterial({ color, emissive })
      );
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // Military red/blue Supply Crate with golden beacon
    box(group, 1.35, 1.15, 1.35, 0xc82828, 0, 0.58, 0);
    box(group, 1.40, 0.28, 1.40, 0x1e4d94, 0, 1.05, 0); // blue tarp top
    box(group, 1.42, 1.18, 0.16, 0x22262e, 0, 0.58, 0); // steel straps
    box(group, 0.16, 1.18, 1.42, 0x22262e, 0, 0.58, 0);
    const beacon = box(group, 0.28, 0.22, 0.28, 0xffdd44, 0, 1.25, 0, 0xffaa00);
    const light = new THREE.PointLight(0xff3322, 2.5, 22);
    light.position.set(0, 1.6, 0);
    group.add(light);

    const chute = this.buildParachuteMesh();
    chute.position.set(0, 0.2, 0);
    group.add(chute);

    group.userData = { chute, beacon, light };
    return group;
  }

  spawnAirDrop(customX = null, customZ = null, rewardKind = null, dropId = null) {
    // Limit active unlooted air drops to 3 to keep scene clean
    if (this.airDrops.length >= 3) {
      const old = this.airDrops.shift();
      this.scene.remove(old.mesh);
      this._disposeMesh(old.mesh);
    }

    const angle = Math.random() * Math.PI * 2;
    const dist = 32 + Math.random() * 45;
    const x = customX !== null ? customX : Math.round(this.player.position.x + Math.cos(angle) * dist);
    const z = customZ !== null ? customZ : Math.round(this.player.position.z + Math.sin(angle) * dist);
    const groundY = Math.max(WATER_LEVEL + 1, this.world.getSurfaceHeight(x, z) + 1);
    const startY = groundY + 38;

    const rewards = ['minigun', 'goldsniper', 'jetpack'];
    const reward = rewardKind || rewards[this.airDropSeq % rewards.length];
    const id = dropId || `drop_${++this.airDropSeq}_${Date.now()}`;

    const mesh = this.buildAirDropMesh();
    mesh.position.set(x + 0.5, startY, z + 0.5);
    this.scene.add(mesh);

    const drop = {
      id,
      name: 'Supply Air Drop',
      icon: '📦',
      color: '#ff4444',
      x: x + 0.5,
      y: startY,
      z: z + 0.5,
      groundY,
      landed: false,
      reward,
      mesh,
      smokeTimer: 0,
      age: 0,
    };
    this.airDrops.push(drop);
    if (this.onAirDropSpawned) this.onAirDropSpawned(drop);
    return drop;
  }

  getNearbyAirDrop(maxDist = 4.2) {
    let best = null, bestD = maxDist;
    for (const d of this.airDrops) {
      const dist = Math.hypot(
        d.x - this.player.position.x,
        d.y - this.player.position.y,
        d.z - this.player.position.z
      );
      if (dist <= bestD) { best = d; bestD = dist; }
    }
    return best;
  }

  claimAirDrop(drop, silent = false) {
    const idx = this.airDrops.indexOf(drop);
    if (idx === -1) return null;
    this.scene.remove(drop.mesh);
    this._disposeMesh(drop.mesh);
    this.airDrops.splice(idx, 1);
    if (!silent && this.onAirDropClaimed) {
      this.onAirDropClaimed(drop);
    }
    return drop;
  }

  /* ------------------------------ Aircraft Piloting & Passenger Riding */

  getNearbyRemoteAircraft(remotePlayers, maxDist = 8.5) {
    if (!remotePlayers) return null;
    let best = null, bestD = maxDist;
    for (const [, rp] of remotePlayers) {
      if (!rp.vehicleType) continue;
      const d = rp.position.distanceTo(this.player.position);
      if (d <= bestD) { best = rp; bestD = d; }
    }
    return best;
  }

  buildWaypointBeam() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 220, 12),
      new THREE.MeshBasicMaterial({
        color: 0x33ffff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    core.position.y = 110;
    const halo = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 220, 12),
      new THREE.MeshBasicMaterial({
        color: 0x00aaff,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.y = 110;
    group.add(core, halo);
    return group;
  }

  setWaypoint(wp) {
    this.waypoint = wp;
    if (wp) {
      this.waypointBeam.position.set(wp.x, 0, wp.z);
      this.waypointBeam.visible = true;
    } else {
      this.waypointBeam.visible = false;
    }
  }

  buildParachuteMesh() {
    const group = new THREE.Group();
    const canopyMat = new THREE.MeshLambertMaterial({ color: 0xff5522 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });
    const cordMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });

    const center = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 1.6), canopyMat);
    center.position.set(0, 3.2, 0);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 1.55), stripeMat);
    left.position.set(-1.65, 3.0, 0);
    left.rotation.z = 0.25;
    const right = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 1.55), stripeMat);
    right.position.set(1.65, 3.0, 0);
    right.rotation.z = -0.25;
    group.add(center, left, right);

    for (const [cx, cz] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]]) {
      const cord = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.8, 0.03), cordMat);
      cord.position.set(cx * 0.6, 2.2, cz * 0.6);
      cord.rotation.z = -cx * 0.22;
      group.add(cord);
    }
    return group;
  }

  spawnVehicles() {
    for (const v of this.vehicles) this.scene.remove(v.mesh);
    this.vehicles = [];
    this.active = null;
    this.closeParachute();

    const heliPos = this.world.helipadPos || { x: -27, y: 18, z: -8 };
    const planePos = this.world.runwayPos || { x: -39, y: 18, z: 24 };

    const heli = new Aircraft(this.world, 'helicopter', heliPos);
    const plane = new Aircraft(this.world, 'airplane', planePos);
    this.vehicles.push(heli, plane);
    this.scene.add(heli.mesh, plane.mesh);
  }

  getNearbyVehicle(maxDist = 6.5) {
    if (this.active) return this.active;
    let best = null, bestD = maxDist;
    for (const v of this.vehicles) {
      const d = v.position.distanceTo(this.player.position);
      if (d <= bestD) { best = v; bestD = d; }
    }
    return best;
  }

  toggleEnterExit(remotePlayers = null) {
    // 1. Exit Passenger seat if riding with a friend
    if (this.passengerOf) {
      const pilot = this.passengerOf;
      this.passengerOf = null;
      this.player.position.set(pilot.position.x + 2.2, pilot.position.y + 0.5, pilot.position.z);
      this.player.flying = false;
      this.player.updateCamera();
      return { action: 'exit_passenger', pilot };
    }

    // 2. Exit Pilot seat if flying local aircraft
    if (this.active) {
      const exited = this.active;
      this.active = null;
      this.player.position.set(exited.position.x + 2.4, exited.position.y + 0.5, exited.position.z);
      this.player.velocity.copy(exited.velocity);
      this.player.yaw = exited.yaw;
      this.player.pitch = 0;
      this.player.flying = false;
      this.player.updateCamera();
      return { action: 'exit', vehicle: exited };
    }

    // 3. Check if a friend is piloting a Helicopter/Airplane nearby -> Hop in as Passenger!
    const friendPilot = this.getNearbyRemoteAircraft(remotePlayers);
    if (friendPilot) {
      this.passengerOf = friendPilot;
      this.closeParachute();
      return { action: 'enter_passenger', pilot: friendPilot };
    }

    // 4. Otherwise board local Helicopter or Airplane as Pilot
    const near = this.getNearbyVehicle();
    if (!near) return null;
    this.active = near;
    this.thirdPerson = true;
    this.closeParachute();
    if (near.type === 'airplane') near.throttle = Math.max(near.throttle, 0.35);
    return { action: 'enter', vehicle: near };
  }

  toggleCameraView() {
    if (!this.active) return this.thirdPerson;
    this.thirdPerson = !this.thirdPerson;
    return this.thirdPerson;
  }

  tryDeployParachute() {
    if (this.active || this.parachuteOpen || this.player.onGround || this.player.inWater || this.player.flying) {
      return false;
    }
    const groundY = this.world.getSurfaceHeight(Math.floor(this.player.position.x), Math.floor(this.player.position.z)) + 1;
    if (this.player.position.y - groundY < 3.5) return false;

    this.parachuteOpen = true;
    this.parachuteMesh.visible = true;
    this.player.velocity.y = Math.max(this.player.velocity.y, -3.2);
    this.sound.playJump();
    return true;
  }

  closeParachute() {
    this.parachuteOpen = false;
    this.parachuteMesh.visible = false;
  }

  isAirborneHigh() {
    if (this.active || this.player.onGround || this.player.inWater || this.player.flying) return false;
    const groundY = this.world.getSurfaceHeight(Math.floor(this.player.position.x), Math.floor(this.player.position.z)) + 1;
    return this.player.position.y - groundY >= 4.0;
  }

  update(dt) {
    const cullDist = ((this.world && this.world.renderDistance ? this.world.renderDistance : 4) + 2) * CHUNK_SIZE;
    for (const v of this.vehicles) {
      if (this.active !== v) {
        const d = Math.hypot(v.position.x - this.player.position.x, v.position.z - this.player.position.z);
        v.mesh.visible = d <= cullDist;
        if (!v.mesh.visible) continue;
      } else {
        v.mesh.visible = true;
      }
      v.update(dt, this.player.keys, this.active === v);
    }

    if (this.waypointBeam.visible) {
      this.waypointBeam.rotation.y += dt * 1.5;
    }

    // Periodic PUBG-Style Supply Air Drop spawner
    if (dt > 0) {
      this.airDropTimer -= dt;
      if (this.airDropTimer <= 0) {
        this.airDropTimer = 85;
        this.spawnAirDrop();
      }
    }

    // Update descending Supply Air Drops & rising red flare smoke
    for (let i = this.airDrops.length - 1; i >= 0; i--) {
      const d = this.airDrops[i];
      d.age += dt;
      if (!d.landed) {
        d.y -= 4.4 * dt;
        d.mesh.rotation.y += dt * 0.6;
        if (d.y <= d.groundY) {
          d.y = d.groundY;
          d.landed = true;
          if (d.mesh.userData.chute) d.mesh.userData.chute.visible = false;
        }
        d.mesh.position.y = d.y;
      }

      // Red flare smoke column rising from the Air Drop crate
      d.smokeTimer -= dt;
      if (d.smokeTimer <= 0 && this.airDropSmoke.length < 36) {
        d.smokeTimer = 0.14;
        const sSize = 0.35 + Math.random() * 0.25;
        const sMesh = new THREE.Mesh(
          this._smokeBoxGeo,
          new THREE.MeshBasicMaterial({
            color: Math.random() < 0.5 ? 0xff2e22 : 0xff6b4a,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          })
        );
        sMesh.scale.setScalar(sSize);
        sMesh.position.set(
          d.x + (Math.random() - 0.5) * 0.5,
          d.y + 1.35,
          d.z + (Math.random() - 0.5) * 0.5
        );
        this.scene.add(sMesh);
        this.airDropSmoke.push({
          mesh: sMesh,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 3.4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.1),
          age: 0,
          maxAge: 2.2,
        });
      }

      // Auto-claim if player walks right up to a landed Air Drop crate
      if (d.landed && Math.hypot(d.x - this.player.position.x, d.y - this.player.position.y, d.z - this.player.position.z) < 2.2) {
        this.claimAirDrop(d, false);
      }
    }

    for (let i = this.airDropSmoke.length - 1; i >= 0; i--) {
      const sm = this.airDropSmoke[i];
      sm.age += dt;
      if (sm.age >= sm.maxAge) {
        this.scene.remove(sm.mesh);
        sm.mesh.material.dispose();
        this.airDropSmoke.splice(i, 1);
      } else {
        sm.mesh.position.addScaledVector(sm.vel, dt);
        sm.mesh.scale.addScalar(dt * 0.8);
        sm.mesh.material.opacity = (1 - sm.age / sm.maxAge) * 0.75;
      }
    }

    // Passenger riding mode: ride in friend's Helicopter/Airplane while aiming & shooting freely!
    if (this.passengerOf) {
      if (!this.passengerOf.vehicleType) {
        this.passengerOf = null;
      } else {
        const p = this.passengerOf;
        const sideX = Math.cos(p.yaw) * 0.9;
        const sideZ = -Math.sin(p.yaw) * 0.9;
        this.player.position.set(p.position.x + sideX, p.position.y + 0.85, p.position.z + sideZ);
        this.player.velocity.set(0, 0, 0);
        this.player.onGround = true;
        this.player.updateCamera();
        return;
      }
    }

    if (this.active) {
      const v = this.active;
      this.player.position.set(v.position.x, v.position.y + 0.6, v.position.z);
      this.player.velocity.set(0, 0, 0);
      this.player.yaw = v.yaw;

      if (this.thirdPerson) {
        const backX = Math.sin(v.yaw) * 8.5;
        const backZ = Math.cos(v.yaw) * 8.5;
        this.camera.position.set(v.position.x + backX, v.position.y + 4.2, v.position.z + backZ);
        this.camera.rotation.set(-0.22 + v.pitch * 0.35, v.yaw, 0);
      } else {
        const fwdX = -Math.sin(v.yaw) * 0.4;
        const fwdZ = -Math.cos(v.yaw) * 0.4;
        this.camera.position.set(v.position.x + fwdX, v.position.y + 1.55, v.position.z + fwdZ);
        this.camera.rotation.set(v.pitch * 0.6, v.yaw, -v.roll * 0.35);
      }

      this.engineSoundTimer -= dt;
      if (this.engineSoundTimer <= 0 && this.sound.playEnginePulse) {
        this.engineSoundTimer = 0.14;
        this.sound.playEnginePulse(v.type);
      }
      return;
    }

    if (this.parachuteOpen) {
      if (this.player.onGround || this.player.inWater || this.player.flying) {
        this.closeParachute();
      } else {
        this.player.velocity.y = Math.max(this.player.velocity.y, -3.2);
        this.parachuteMesh.position.copy(this.player.position);
        this.parachuteMesh.rotation.y = this.player.yaw;
      }
    }
  }
}
