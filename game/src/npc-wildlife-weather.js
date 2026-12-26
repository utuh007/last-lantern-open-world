// npc-wildlife-weather.js — villagers walking the roads between districts,
// bird flocks, jumping fish, chimney/campfire volumetric smoke particles, and
// the weather system (rain slows dirt roads, wind lifts the glider).
'use strict';

LL.buildVillagerWalkers = function (scene) {
  LL.npcs = [];
  const tunics = [0xb03a2e, 0x2e6f7a, 0xd9a441, 0x4d8a4a, 0x7a4fa3, 0xc46a8a, 0x5a7ab0];
  const hats = [0xd9b96a, 0x8a5a34, 0x4a5a7a, 0x7a3a2e];
  for (let i = 0; i < 21; i++) {
    const npc = LL.buildVillager(tunics[i % tunics.length], hats[i % hats.length]);
    const road = LL.ROADS[i % LL.ROADS.length];
    const seg = (LL.rand() * (road.length - 1)) | 0;
    const t = LL.rand();
    const x = LL.lerp(road[seg][0], road[seg + 1][0], t) + LL.randRange(-2, 2);
    const z = LL.lerp(road[seg][1], road[seg + 1][1], t) + LL.randRange(-2, 2);
    npc.position.set(x, LL.heightAt(x, z), z);
    scene.add(npc);
    LL.addContactShadow(scene, x, LL.heightAt(x, z) + 0.04, z, 1.15, 0.4)
      .userData.followNpc = npc;
    LL.npcs.push({
      mesh: npc, road, seg, t, dir: LL.rand() < 0.5 ? 1 : -1,
      speed: LL.randRange(1.5, 2.4), phase: LL.rand() * 6.28,
      lane: LL.randRange(-2.1, 2.1),
    });
  }
  // Market crowd + harbour hands standing at their workplaces.
  const stands = [[145, 126], [152, 142], [138, 144], [-228, 196], [-242, 214], [58, -27], [-88, 63]];
  stands.forEach(([x, z], i) => {
    const npc = LL.buildVillager(tunics[(i + 3) % tunics.length], hats[i % hats.length]);
    npc.position.set(x, LL.heightAt(x, z), z);
    npc.rotation.y = LL.rand() * 6.28;
    scene.add(npc);
    LL.npcs.push({ mesh: npc, idle: true, phase: LL.rand() * 6.28, baseY: LL.heightAt(x, z) });
  });
};

LL.updateVillagerWalkers = function (dt, time) {
  for (const n of LL.npcs) {
    if (n.idle) {
      n.mesh.position.y = n.baseY + Math.sin(time * 1.6 + n.phase) * 0.03;
      n.mesh.rotation.y += Math.sin(time * 0.4 + n.phase) * dt * 0.24;
      continue;
    }
    const road = n.road;
    const a = road[n.seg], b = road[n.seg + 1];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    n.t += (n.speed * dt / segLen) * n.dir;
    if (n.t > 1) { n.t = 1; n.dir = -1; }
    if (n.t < 0) {
      if (n.seg > 0) { n.seg--; n.t = 1; }
      else { n.t = 0; n.dir = 1; }
    }
    if (n.t >= 1 && n.dir > 0 && n.seg < road.length - 2) { n.seg++; n.t = 0; }
    const aa = road[n.seg], bb = road[n.seg + 1];
    const dx = bb[0] - aa[0], dz = bb[1] - aa[1];
    const dl = Math.hypot(dx, dz) || 1;
    const x = LL.lerp(aa[0], bb[0], n.t) - (dz / dl) * n.lane;
    const z = LL.lerp(aa[1], bb[1], n.t) + (dx / dl) * n.lane;
    n.mesh.position.set(x, LL.heightAt(x, z), z);
    n.mesh.rotation.y = Math.atan2(dx * n.dir, dz * n.dir);
    n.phase += dt * n.speed * 2.6;
    LL.animateVillagerWalk(n.mesh, n.phase);
  }
};

LL.buildBirdFlocks = function (scene) {
  LL.birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2c3444, side: THREE.DoubleSide });
  for (let flock = 0; flock < 3; flock++) {
    const center = [[-180, 120], [120, -40], [40, 220]][flock];
    for (let i = 0; i < 9; i++) {
      const bird = new THREE.Group();
      const wingGeo = new THREE.PlaneGeometry(1.7, 0.55);
      const wl = new THREE.Mesh(wingGeo, birdMat); wl.position.x = -0.85;
      const wr = new THREE.Mesh(wingGeo, birdMat); wr.position.x = 0.85;
      const wlPivot = new THREE.Group(); wlPivot.add(wl);
      const wrPivot = new THREE.Group(); wrPivot.add(wr);
      bird.add(wlPivot); bird.add(wrPivot);
      scene.add(bird);
      LL.birds.push({
        mesh: bird, wl: wlPivot, wr: wrPivot, cx: center[0], cz: center[1],
        radius: LL.randRange(38, 95), height: LL.randRange(52, 88),
        angle: LL.rand() * 6.28, speed: LL.randRange(0.05, 0.1), phase: LL.rand() * 6.28,
      });
    }
  }
};
LL.updateBirdFlocks = function (dt, time) {
  for (const b of LL.birds) {
    b.angle += dt * b.speed * (1 + LL.windStrength);
    const x = b.cx + Math.cos(b.angle) * b.radius;
    const z = b.cz + Math.sin(b.angle) * b.radius;
    const y = b.height + Math.sin(time * 0.7 + b.phase) * 4;
    b.mesh.position.set(x, y, z);
    b.mesh.rotation.y = -b.angle;
    const flap = Math.sin(time * 9 + b.phase) * 0.75;
    b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
  }
};

LL.buildJumpingFish = function (scene) {
  LL.fish = [];
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x9fc8d8, roughness: 0.35, metalness: 0.4 });
  const spots = [[-310, 190], [-270, 280], [250, 210], [330, 150], [-60, -96], [-10, -70]];
  for (const [x, z] of spots) {
    const fish = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 7), fishMat);
    fish.visible = false;
    scene.add(fish);
    LL.fish.push({ mesh: fish, x, z, timer: LL.randRange(1, 7), jumpT: -1 });
  }
};
LL.updateJumpingFish = function (dt) {
  for (const f of LL.fish) {
    f.timer -= dt;
    if (f.timer <= 0 && f.jumpT < 0) {
      f.jumpT = 0;
      f.x += LL.randRange(-14, 14); f.z += LL.randRange(-14, 14);
      LL.spawnRipple(f.x, f.z, 4.5);
    }
    if (f.jumpT >= 0) {
      f.jumpT += dt * 1.5;
      const t = f.jumpT;
      if (t >= 1) { f.jumpT = -1; f.timer = LL.randRange(2.5, 8); f.mesh.visible = false; LL.spawnRipple(f.x, f.z, 5); }
      else {
        f.mesh.visible = true;
        f.mesh.position.set(f.x + t * 3.2, Math.sin(t * Math.PI) * 2.6, f.z);
        f.mesh.rotation.z = -0.9 + t * 1.9;
      }
    }
  }
};

// Volumetric smoke: soft sprite puffs rising, expanding and drifting with wind.
LL.buildVolumetricSmoke = function (scene) {
  LL.smokePuffs = [];
  const emitters = LL.smokeEmitters.slice(0, 26);
  for (const origin of emitters) {
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.SpriteMaterial({
        map: LL.smokeTexture, transparent: true, opacity: 0.3, depthWrite: false,
      });
      const puff = new THREE.Sprite(mat);
      scene.add(puff);
      LL.smokePuffs.push({ puff, origin, age: LL.rand() * 6, life: LL.randRange(4.5, 7) });
    }
  }
};
LL.updateVolumetricSmoke = function (dt) {
  for (const s of LL.smokePuffs) {
    s.age += dt;
    if (s.age > s.life) s.age = 0;
    const t = s.age / s.life;
    s.puff.position.set(
      s.origin.x + t * (3 + LL.windStrength * 14),
      s.origin.y + t * 13,
      s.origin.z + Math.sin(t * 5 + s.origin.x) * 1.6);
    const scale = 2.2 + t * 9;
    s.puff.scale.set(scale, scale * 0.82, 1);
    s.puff.material.opacity = 0.34 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
    s.puff.material.rotation = t * 1.4;
  }
};

// Weather: clear / breeze / rain. Rain slows dirt, wind lifts the glider.
LL.weather = { kind: 'clear', timer: 55, rain: null };
LL.buildRainParticles = function (scene) {
  const COUNT = 2600;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = LL.randRange(-70, 70);
    pos[i * 3 + 1] = LL.randRange(0, 55);
    pos[i * 3 + 2] = LL.randRange(-70, 70);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xbdd8ee, size: 0.55, transparent: true, opacity: 0.65, depthWrite: false,
  }));
  rain.visible = false;
  rain.frustumCulled = false;
  scene.add(rain);
  LL.weather.rain = rain;
};
LL.updateWeatherSystem = function (dt, focus) {
  const w = LL.weather;
  w.timer -= dt;
  if (w.timer <= 0) {
    const roll = LL.rand();
    w.kind = roll < 0.52 ? 'clear' : (roll < 0.8 ? 'breeze' : 'rain');
    w.timer = LL.randRange(60, 110);
    if (LL.onWeatherChange) LL.onWeatherChange(w.kind);
  }
  LL.windStrength = LL.lerp(LL.windStrength,
    w.kind === 'breeze' ? 1 : (w.kind === 'rain' ? 0.55 : 0.32), dt * 0.4);
  if (w.rain) {
    w.rain.visible = w.kind === 'rain';
    if (w.rain.visible) {
      w.rain.position.set(focus.x, focus.y, focus.z);
      const pos = w.rain.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 46;
        if (y < 0) y = 55;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + dt * LL.windStrength * 7);
        if (pos.getX(i) > 70) pos.setX(i, -70);
      }
      pos.needsUpdate = true;
    }
  }
  return w.kind;
};
