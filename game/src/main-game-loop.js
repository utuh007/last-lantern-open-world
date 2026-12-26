// main-game-loop.js — THE LAST LANTERN: every road you walk lights up forever.
// Open world systems: 6 districts, 7 beacons, 18 tasks (7 relightings + 11
// timed deliveries), 24 landmarks, 60 star shards, route-memory glowing trail,
// walk/sprint/jump + sailboat + canvas glider, minimap/compass/quest HUD,
// full map with shrine fast-travel, village shop upgrades, NPCs, day/night.
// Renderer setup (ACES, soft shadows), world assembly, third-person camera,
// weighted movement, traversal, quest completion, discovery and the loop.
'use strict';

LL.VERSION = 'last-lantern-v5';
LL.quality = 'high';
LL.mode = 'title'; // title | play
LL.player = {
  pos: new THREE.Vector3(-226, 8, 196), velY: 0, heading: -2.2,
  stamina: 100, staminaMax: 100, runSpeed: 9.6, grounded: true,
  travelMode: 'foot', boatSpeed: 0, boatHeading: -2.4, glideSpeed: 17, glidePitch: 0,
};
LL.cameraYaw = -2.2;
LL.cameraPitch = 0.32;
LL.cameraDist = 17;
LL.keys = {};
LL.interactLabel = '';
LL.boatSpeedFactor = 1;
LL.gliderSinkFactor = 1;
LL.currentDistrict = null;

LL.initRendererAndScene = function () {
  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  LL.applyAcesFilmicToneMapping(renderer);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf6c98a, 240, 1250);
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 3200);
  LL.renderer = renderer; LL.scene = scene; LL.camera = camera;
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
};

LL.assembleOpenWorld = function () {
  const scene = LL.scene;
  LL.buildProceduralMaterials();
  LL.buildRoadSamples();
  LL.buildSkyDomeWithSun(scene);
  LL.buildSunAndAmbientLights(scene);
  LL.buildDisplacedTerrain(scene);
  LL.buildRoadRibbons(scene);
  LL.buildAnimatedWater(scene);
  LL.buildBeaconReflectionStreaks(scene);
  LL.buildRipplePool(scene);
  LL.buildInstancedTrees(scene);
  LL.buildInstancedGrassAndFlowers(scene);
  LL.buildInstancedRocks(scene);
  LL.buildInstancedShoreReeds(scene);
  LL.rand = LL.makeSeededRandom(20261227); // stable village layout every visit
  LL.buildVillages(scene);
  LL.buildWindmill(scene);
  LL.buildBeaconTowers(scene);
  LL.buildShrines(scene);
  LL.buildGliderRacks(scene);
  LL.buildInstancedRoadLanterns(scene);
  LL.buildVolumetricValleyFog(scene);
  LL.buildGodRayShafts(scene);
  LL.buildProceduralClouds(scene);
  LL.buildVillagerWalkers(scene);
  LL.buildBirdFlocks(scene);
  LL.buildJumpingFish(scene);
  LL.buildVolumetricSmoke(scene);
  LL.buildRainParticles(scene);
  LL.buildStarShards(scene);
  LL.buildRouteMemoryTrail(scene);
  LL.buildParchmentMapBase();

  LL.courier = LL.buildCourierCharacter();
  scene.add(LL.courier);
  LL.courierShadow = LL.addContactShadow(scene, 0, 0, 0, 1.25, 0.45);
  LL.boat = LL.buildSailboat();
  LL.boat.position.set(-302, 0.55, 248);
  LL.boat.rotation.y = LL.player.boatHeading + Math.PI / 2;
  scene.add(LL.boat);
  LL.glider = LL.buildCanvasGlider();
  scene.add(LL.glider);

  // Golden task marker: floating diamond + light pillar pulling you forward.
  LL.questMarker = new THREE.Group();
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.15),
    new THREE.MeshStandardMaterial({ color: 0x664400, emissive: 0xffc93c, emissiveIntensity: 2.4 }));
  diamond.position.y = 9;
  LL.questMarker.add(diamond);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 42, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc93c, transparent: true, opacity: 0.07, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    }));
  pillar.position.y = 23;
  LL.questMarker.add(pillar);
  const markerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: LL.glowTexture, transparent: true, opacity: 0.7, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffc93c,
  }));
  markerGlow.scale.set(13, 13, 1); markerGlow.position.y = 9;
  LL.questMarker.add(markerGlow);
  LL.questMarker.userData = { diamond };
  scene.add(LL.questMarker);

  LL.buildDynamicReflectionProbe(scene, LL.renderer);
};

LL.setQuality = function (q) {
  LL.quality = q;
  const r = LL.renderer;
  if (!r) return;
  if (q === 'low') {
    r.setPixelRatio(1);
    LL.lights.sun.castShadow = false;
    if (LL.grassMesh) LL.grassMesh.visible = false;
    if (LL.reedMesh) LL.reedMesh.visible = false;
  } else if (q === 'medium') {
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    LL.lights.sun.castShadow = true;
    if (LL.grassMesh) LL.grassMesh.visible = true;
    if (LL.reedMesh) LL.reedMesh.visible = true;
  } else {
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    LL.lights.sun.castShadow = true;
    if (LL.grassMesh) LL.grassMesh.visible = true;
    if (LL.reedMesh) LL.reedMesh.visible = true;
  }
};

// ---------- Game state application ----------
LL.applyStateToWorld = function () {
  const s = LL.state;
  LL.beaconObjects.forEach((b, i) => LL.setBeaconLit(i, s.beaconsLit.includes(i), true));
  LL.shardObjects.forEach((sh) => {
    sh.taken = s.shardsCollected.includes(sh.index);
    sh.mesh.visible = !sh.taken; sh.glow.visible = !sh.taken;
  });
  LL.shrineObjects.forEach((sh) => {
    sh.discovered = s.landmarksFound.length > 0 &&
      LL.LANDMARKS.some((l, i) => s.landmarksFound.includes(i) &&
        Math.hypot(l.x - sh.x, l.z - sh.z) < 90);
  });
  LL.restoreRouteMemoryTrail(s.trail);
  LL.player.pos.set(s.playerX, LL.heightAt(s.playerX, s.playerZ), s.playerZ);
  LL.skyState.timeOfDay = s.timeOfDay;
  const q = LL.currentQuest();
  if (q && q.time && !s.questTimeLeft) s.questTimeLeft = q.time * (s.upgrades.satchel ? 1.25 : 1);
  LL.applyUpgradeEffects();
};
LL.setBeaconLit = function (index, lit, silent) {
  const b = LL.beaconObjects[index];
  if (!b) return;
  b.lit = lit;
  b.flame.material.emissiveIntensity = lit ? 3.4 : 0.15;
  b.lampRoom.material.emissiveIntensity = lit ? 1.9 : 0.12;
  b.glow.material.opacity = lit ? 0.85 : 0;
  b.beam.material.opacity = lit ? 0.13 : 0;
  if (LL.reflectionStreaks && LL.reflectionStreaks[index]) {
    LL.reflectionStreaks[index].material.opacity = lit ? 0.58 : 0;
  }
  if (lit && !silent) LL.playBeaconIgnition();
};

LL.startJourney = function (fresh) {
  LL.initProceduralAudio();
  if (LL.audio.ctx && LL.audio.ctx.state === 'suspended') LL.audio.ctx.resume();
  if (fresh) {
    LL.state = LL.newGameState();
    LL.player.travelMode = 'foot';
    LL.player.heading = -2.2; LL.cameraYaw = -2.2; LL.cameraPitch = 0.3; LL.cameraDist = 17;
    LL.boat.position.set(-302, 0.55, 248);
    LL.currentDistrict = null;
  }
  LL.applyStateToWorld();
  LL.mode = 'play';
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  const q = LL.currentQuest();
  if (q) LL.showToast('➤ ' + q.title + '<small>' + q.desc + '</small>', 5600);
  LL.updateHud();
  LL.saveGameState();
};

// ---------- Quests ----------
LL.completeCurrentQuest = function () {
  const s = LL.state, q = LL.currentQuest();
  if (!q) return;
  let bonus = 0;
  if (q.kind === 'beacon') {
    if (!s.beaconsLit.includes(q.beacon)) s.beaconsLit.push(q.beacon);
    LL.setBeaconLit(q.beacon, true);
  }
  if (q.kind === 'delivery') {
    s.deliveriesDone++;
    if (s.questTimeLeft > 0) bonus = Math.round(s.questTimeLeft * 0.22);
  }
  const gained = q.reward + bonus;
  s.coins += gained;
  LL.playQuestChime(); LL.playCoinSound();
  s.questIndex++;
  const next = LL.currentQuest();
  s.questTimeLeft = next && next.time ? next.time * (s.upgrades.satchel ? 1.25 : 1) : 0;
  if (q.kind === 'finale') {
    s.finished = true;
    LL.showToast('🏮 The Festival of Roads!<small>Seven beacons burn and every road you lit shines. +' +
      gained + ' coins. Free roam unlocked.</small>', 9000);
  } else {
    LL.showToast('✓ ' + q.title + ' — +' + gained + ' coins' +
      (bonus ? ' (speed bonus +' + bonus + ')' : '') +
      (next ? '<small>Next: ' + next.title + '</small>' : ''), 5600);
  }
  LL.saveGameState();
  LL.updateHud();
};

LL.checkDiscoveries = function () {
  const s = LL.state, p = LL.player.pos;
  LL.LANDMARKS.forEach((l, i) => {
    if (!s.landmarksFound.includes(i) && Math.hypot(p.x - l.x, p.z - l.z) < 44) {
      s.landmarksFound.push(i);
      s.coins += 8;
      LL.showToast('✦ Landmark discovered: ' + l.name +
        '<small>' + s.landmarksFound.length + '/24 · +8 coins</small>');
      LL.playShardPickup();
      LL.saveGameState();
    }
  });
  LL.shrineObjects.forEach((sh) => {
    if (!sh.discovered && Math.hypot(p.x - sh.x, p.z - sh.z) < 26) {
      sh.discovered = true;
      LL.showToast('✧ Shrine discovered<small>Open the map (M) and click it to fast-travel here.</small>');
    }
  });
  for (const sh of LL.shardObjects) {
    if (!sh.taken && Math.hypot(p.x - sh.x, p.z - sh.z) < 3.6 && Math.abs(p.y + 1.4 - sh.y) < 4.5) {
      sh.taken = true;
      sh.mesh.visible = false; sh.glow.visible = false;
      s.shardsCollected.push(sh.index);
      s.coins += 5;
      LL.playShardPickup();
      LL.showToast('✦ Star shard ' + s.shardsCollected.length + '/60<small>+5 coins</small>', 2400);
      LL.saveGameState();
    }
  }
  for (const v of LL.VILLAGES) {
    if (Math.hypot(p.x - v.x, p.z - v.z) < 58) {
      if (LL.currentDistrict !== v.id) {
        LL.currentDistrict = v.id;
        LL.showDistrictBanner(v.name, v.sub);
      }
      break;
    }
  }
};

LL.fastTravelToShrine = function (shrine) {
  LL.player.pos.set(shrine.x + 5, LL.heightAt(shrine.x + 5, shrine.z + 5), shrine.z + 5);
  LL.player.travelMode = 'foot';
  LL.glider.visible = false;
  document.getElementById('map-screen').classList.add('hidden');
  LL.showToast('✧ Fast travel<small>The lit roads carry you.</small>', 2600);
  LL.playQuestChime();
  LL.saveGameState();
};

// ---------- Interactions ----------
LL.nearestInteraction = function () {
  const p = LL.player.pos;
  const q = LL.currentQuest();
  if (q && q.kind === 'beacon' && Math.hypot(p.x - q.x, p.z - q.z) < 16) {
    return { label: 'Light the ' + LL.BEACONS[q.beacon].name, action: () => LL.completeCurrentQuest() };
  }
  for (let i = 0; i < LL.BEACONS.length; i++) {
    const b = LL.BEACONS[i];
    if (!LL.state.beaconsLit.includes(i) && Math.hypot(p.x - b.x, p.z - b.z) < 16) {
      return {
        label: 'Light the ' + b.name + ' early',
        action: () => {
          LL.state.beaconsLit.push(i);
          LL.setBeaconLit(i, true);
          LL.state.coins += 20;
          LL.showToast('◆ ' + b.name + ' lit ahead of schedule<small>+20 coins</small>');
          LL.saveGameState();
        },
      };
    }
  }
  const sm = LL.VILLAGES[3];
  if (Math.hypot(p.x - sm.x, p.z - sm.z) < 20) {
    return {
      label: 'Sunmarket Outfitters — shop',
      action: () => { LL.renderShop(); document.getElementById('shop').classList.remove('hidden'); },
    };
  }
  for (const rack of LL.gliderRacks) {
    if (Math.hypot(p.x - rack.x, p.z - rack.z) < 9) {
      return { label: 'Launch the canvas glider', action: () => LL.launchGlider() };
    }
  }
  return null;
};

LL.launchGlider = function () {
  LL.player.travelMode = 'glider';
  LL.player.glideSpeed = 19;
  LL.player.glidePitch = 0;
  LL.player.pos.y += 2.5;
  LL.glider.visible = true;
  LL.showToast('🪽 Gliding<small>Mouse / A D steer · W dive · S climb · breeze gives lift</small>', 3600);
};
LL.boardOrLeaveBoat = function () {
  const p = LL.player;
  if (p.travelMode === 'boat') {
    // step ashore: search a ring for land
    for (let r = 6; r < 46; r += 5) {
      for (let a = 0; a < 12; a++) {
        const x = p.pos.x + Math.cos(a / 12 * 6.283) * r;
        const z = p.pos.z + Math.sin(a / 12 * 6.283) * r;
        if (LL.heightAt(x, z) > 1.6) {
          p.pos.set(x, LL.heightAt(x, z), z);
          p.travelMode = 'foot';
          LL.showToast('⚓ Ashore<small>Press F beside the boat to sail again.</small>', 2600);
          return;
        }
      }
    }
    LL.showToast('No shore within reach<small>Sail closer to land to step ashore.</small>', 2800);
    return;
  }
  if (p.travelMode === 'glider') return;
  const d = Math.hypot(p.pos.x - LL.boat.position.x, p.pos.z - LL.boat.position.z);
  if (d < 26) {
    p.travelMode = 'boat';
    p.boatSpeed = 0;
    LL.showToast('⛵ Aboard the Amberwind<small>W/S sail · A/D steer · F step ashore near land</small>', 3800);
  } else if (!p.grounded && p.pos.y > LL.heightAt(p.pos.x, p.pos.z) + 6) {
    LL.launchGlider();
  } else {
    LL.showToast('Your boat waits at Emberport dock<small>Glider racks stand at high places; press F while falling to deploy.</small>', 3400);
  }
};

// ---------- Movement ----------
LL.resolveCollisions = function (pos, radius) {
  const pools = [LL.buildingColliders, LL.treeColliders];
  for (const pool of pools) {
    for (const c of pool) {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const rr = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        pos.x = c.x + dx / d * rr;
        pos.z = c.z + dz / d * rr;
      }
    }
  }
};

LL.updateFootMovement = function (dt) {
  const p = LL.player, k = LL.keys;
  let ix = 0, iz = 0;
  if (k.KeyW || k.ArrowUp) iz += 1;
  if (k.KeyS || k.ArrowDown) iz -= 1;
  if (k.KeyA || k.ArrowLeft) ix -= 1;
  if (k.KeyD || k.ArrowRight) ix += 1;
  const moving = ix !== 0 || iz !== 0;
  const groundH = LL.heightAt(p.pos.x, p.pos.z);
  const inWater = groundH < -0.6;
  const sprinting = (k.ShiftLeft || k.ShiftRight) && moving && p.stamina > 1 && !inWater;
  let speed = sprinting ? p.runSpeed : 5.6;
  if (inWater) speed = 2.6;
  if (LL.weather.kind === 'rain' && groundH > 0.4) speed *= 0.88; // wet dirt
  if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 17);
  else p.stamina = Math.min(p.staminaMax, p.stamina + dt * (moving ? 9 : 16));

  LL.playerSpeed = 0;
  if (moving) {
    const len = Math.hypot(ix, iz);
    ix /= len; iz /= len;
    const sin = Math.sin(LL.cameraYaw), cos = Math.cos(LL.cameraYaw);
    const wx = sin * iz + cos * ix;
    const wz = cos * iz - sin * ix;
    const targetHeading = Math.atan2(wx, wz);
    let dh = targetHeading - p.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    p.heading += dh * Math.min(1, dt * 11);
    p.pos.x += wx * speed * dt;
    p.pos.z += wz * speed * dt;
    LL.playerSpeed = speed;
    LL.footstepTimer = (LL.footstepTimer || 0) - dt * speed;
    if (LL.footstepTimer <= 0 && p.grounded) {
      LL.footstepTimer = 3.4;
      LL.playFootstep(sprinting);
      if (inWater) LL.spawnRipple(p.pos.x, p.pos.z, 3.4);
    }
  }
  LL.resolveCollisions(p.pos, 0.75);
  p.pos.x = LL.clamp(p.pos.x, -520, 520);
  p.pos.z = LL.clamp(p.pos.z, -520, 520);
  const floorY = Math.max(LL.heightAt(p.pos.x, p.pos.z), inWater ? -0.4 : -99);
  if ((k.Space) && p.grounded && !inWater) {
    p.velY = 8.6; p.grounded = false;
  }
  if (!p.grounded) {
    p.velY -= 24 * dt;
    p.pos.y += p.velY * dt;
    if (p.pos.y <= floorY) { p.pos.y = floorY; p.velY = 0; p.grounded = true; }
  } else {
    // smooth over terrain steps, keep weight on slopes
    p.pos.y = LL.lerp(p.pos.y, floorY, Math.min(1, dt * 14));
    if (Math.abs(p.pos.y - floorY) < 0.04) p.pos.y = floorY;
  }
  LL.courier.position.copy(p.pos);
  LL.courier.rotation.y = p.heading;
  LL.courier.visible = true;
};

LL.updateBoatMovement = function (dt, time) {
  const p = LL.player, k = LL.keys;
  if (k.KeyW) p.boatSpeed += dt * 7.5 * LL.boatSpeedFactor;
  if (k.KeyS) p.boatSpeed -= dt * 9;
  p.boatSpeed *= Math.pow(0.42, dt);
  p.boatSpeed = LL.clamp(p.boatSpeed, -4, 17 * LL.boatSpeedFactor);
  const steer = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0);
  p.boatHeading += steer * dt * 0.62 * LL.clamp(Math.abs(p.boatSpeed) / 7, 0.25, 1) * Math.sign(p.boatSpeed || 1);
  const nx = p.pos.x + Math.sin(p.boatHeading) * p.boatSpeed * dt;
  const nz = p.pos.z + Math.cos(p.boatHeading) * p.boatSpeed * dt;
  if (LL.heightAt(nx, nz) < 0.9) { p.pos.x = nx; p.pos.z = nz; }
  else p.boatSpeed *= 0.4; // hull kisses the shallows
  p.pos.y = 0.55 + Math.sin(time * 1.25) * 0.14;
  p.heading = p.boatHeading;
  LL.boat.position.copy(p.pos);
  LL.boat.rotation.y = p.boatHeading + Math.PI / 2;
  LL.boat.rotation.z = Math.sin(time * 1.1) * 0.028 + steer * -0.05;
  LL.boat.rotation.x = Math.sin(time * 0.9 + 2) * 0.02;
  LL.courier.position.set(p.pos.x, p.pos.y + 1.05, p.pos.z);
  LL.courier.rotation.y = p.boatHeading;
  LL.playerSpeed = Math.abs(p.boatSpeed);
  if (LL.boat.userData.wake) {
    LL.boat.userData.wake.material.opacity =
      0.1 + LL.clamp(Math.abs(p.boatSpeed) / 17, 0, 1) * 0.34;
  }
  LL.rippleTimer = (LL.rippleTimer || 0) - dt;
  if (Math.abs(p.boatSpeed) > 2.5 && LL.rippleTimer <= 0) {
    LL.rippleTimer = 0.34;
    LL.spawnRipple(p.pos.x - Math.sin(p.boatHeading) * 3.4,
      p.pos.z - Math.cos(p.boatHeading) * 3.4, 6.5);
  }
  LL.interactLabel = 'F — step ashore near land';
};

LL.updateGliderMovement = function (dt, time) {
  const p = LL.player, k = LL.keys;
  const steer = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0);
  p.heading += steer * dt * 0.85;
  if (k.KeyW) p.glidePitch = Math.min(0.55, p.glidePitch + dt * 0.9);
  else if (k.KeyS) p.glidePitch = Math.max(-0.32, p.glidePitch - dt * 0.9);
  else p.glidePitch = LL.lerp(p.glidePitch, 0.06, dt * 1.6);
  p.glideSpeed = LL.clamp(p.glideSpeed + p.glidePitch * dt * 26 - dt * 1.1, 10.5, 34);
  const windLift = LL.windStrength > 0.7 ? 2.6 : 0.7;
  const sink = (2.5 * LL.gliderSinkFactor - windLift * 0.55) * (p.glidePitch < 0 ? 1.7 : 1);
  p.pos.x += Math.sin(p.heading) * p.glideSpeed * dt;
  p.pos.z += Math.cos(p.heading) * p.glideSpeed * dt;
  p.pos.y += (-sink - p.glidePitch * p.glideSpeed * 0.55) * dt;
  const groundH = Math.max(LL.heightAt(p.pos.x, p.pos.z), 0.4);
  LL.glider.position.set(p.pos.x, p.pos.y + 1.55, p.pos.z);
  LL.glider.rotation.y = p.heading;
  LL.glider.rotation.z = steer * 0.55;
  LL.glider.rotation.x = p.glidePitch * 0.8;
  LL.courier.position.copy(p.pos);
  LL.courier.rotation.y = p.heading;
  LL.courier.rotation.x = 0.5;
  LL.playerSpeed = p.glideSpeed;
  if (p.pos.y <= groundH + 0.15) {
    p.pos.y = groundH;
    p.travelMode = 'foot';
    p.grounded = true;
    LL.glider.visible = false;
    LL.courier.rotation.x = 0;
    LL.showToast('🪽 Touchdown<small>The trail remembers even the sky road.</small>', 2600);
  }
};

LL.updateCamera = function (dt, time) {
  const cam = LL.camera;
  if (LL.mode === 'title') {
    const t = time * 0.045;
    const cx = -235 + Math.cos(t) * 86, cz = 205 + Math.sin(t) * 86;
    cam.position.set(cx, LL.heightAt(cx, cz) + 26, cz);
    cam.lookAt(-248, 20, 196);
    cam.fov = LL.lerp(cam.fov, 55, dt * 2);
    cam.updateProjectionMatrix();
    return;
  }
  const p = LL.player;
  const speedFov = p.travelMode === 'glider' ? 68 : (LL.playerSpeed > 8.6 ? 63 : 58);
  cam.fov = LL.lerp(cam.fov, speedFov, dt * 3.2); // FOV kick: motion-blur companion
  cam.updateProjectionMatrix();
  document.getElementById('speed-lines').style.opacity =
    LL.playerSpeed > 11 ? String(LL.clamp((LL.playerSpeed - 11) / 14, 0, 0.85)) : '0';
  const target = new THREE.Vector3(p.pos.x, p.pos.y + 3.1, p.pos.z);
  const cx = target.x - Math.sin(LL.cameraYaw) * Math.cos(LL.cameraPitch) * LL.cameraDist;
  const cz = target.z - Math.cos(LL.cameraYaw) * Math.cos(LL.cameraPitch) * LL.cameraDist;
  let cy = target.y + Math.sin(LL.cameraPitch) * LL.cameraDist;
  cy = Math.max(cy, LL.heightAt(cx, cz) + 2.4, 2.2);
  cam.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 9));
  cam.lookAt(target.x + Math.sin(LL.cameraYaw) * 7, target.y + 0.6, target.z + Math.cos(LL.cameraYaw) * 7);
};

// ---------- Input ----------
LL.bindInput = function () {
  window.addEventListener('keydown', (e) => {
    LL.keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (LL.mode !== 'play') return;
    const panel = document.getElementById('panel');
    const map = document.getElementById('map-screen');
    const shop = document.getElementById('shop');
    if (e.code === 'Escape') {
      if (!shop.classList.contains('hidden')) shop.classList.add('hidden');
      else if (!map.classList.contains('hidden')) map.classList.add('hidden');
      else {
        panel.classList.toggle('hidden');
        if (!panel.classList.contains('hidden')) LL.renderPanel();
      }
    }
    if (e.code === 'KeyM') {
      map.classList.toggle('hidden');
      if (!map.classList.contains('hidden')) LL.drawFullMap();
    }
    if (e.code === 'KeyJ') {
      LL.panelTab = 'journal';
      panel.classList.remove('hidden');
      LL.renderPanel();
    }
    const uiOpen = !panel.classList.contains('hidden') ||
      !map.classList.contains('hidden') || !shop.classList.contains('hidden');
    if (uiOpen) return;
    if (e.code === 'KeyE' && LL.currentInteraction) LL.currentInteraction.action();
    if (e.code === 'KeyF') LL.boardOrLeaveBoat();
  });
  window.addEventListener('keyup', (e) => { LL.keys[e.code] = false; });
  let dragging = false, lastX = 0, lastY = 0;
  const canvas = document.getElementById('game-canvas');
  canvas.addEventListener('mousedown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('mouseup', () => { dragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (!dragging || LL.mode !== 'play') return;
    LL.cameraYaw -= (e.clientX - lastX) * 0.0052;
    LL.cameraPitch = LL.clamp(LL.cameraPitch + (e.clientY - lastY) * 0.004, -0.08, 1.05);
    lastX = e.clientX; lastY = e.clientY;
    if (LL.player.travelMode === 'glider') LL.player.heading = LL.cameraYaw;
  });
  window.addEventListener('wheel', (e) => {
    if (LL.mode !== 'play') return;
    LL.cameraDist = LL.clamp(LL.cameraDist + Math.sign(e.deltaY) * 2.2, 9, 34);
  }, { passive: true });

  document.getElementById('btn-new').addEventListener('click', () => LL.startJourney(true));
  document.getElementById('btn-continue').addEventListener('click', () => {
    const saved = LL.loadGameState();
    LL.state = saved || LL.newGameState();
    LL.startJourney(false);
  });
  document.getElementById('btn-how').addEventListener('click', () => {
    LL.state = LL.state || LL.newGameState();
    LL.panelTab = 'how';
    document.getElementById('panel').classList.remove('hidden');
    LL.renderPanel();
  });
  document.getElementById('btn-settings').addEventListener('click', () => {
    LL.state = LL.state || LL.newGameState();
    LL.panelTab = 'settings';
    document.getElementById('panel').classList.remove('hidden');
    LL.renderPanel();
  });
  document.getElementById('btn-resume').addEventListener('click', () =>
    document.getElementById('panel').classList.add('hidden'));
  document.querySelectorAll('#panel-tabs .tab[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { LL.panelTab = btn.dataset.tab; LL.renderPanel(); });
  });
  document.getElementById('btn-map-close').addEventListener('click', () =>
    document.getElementById('map-screen').classList.add('hidden'));
  document.getElementById('fullmap').addEventListener('click', LL.handleFullMapClick);
  document.getElementById('btn-shop-close').addEventListener('click', () =>
    document.getElementById('shop').classList.add('hidden'));
  LL.onWeatherChange = (kind) => {
    if (LL.mode === 'play') {
      LL.showToast(kind === 'rain' ? '🌧 Rain over the isles<small>Dirt roads run slow; lanterns shine brighter.</small>'
        : kind === 'breeze' ? '🍃 A fair breeze rises<small>Gliders climb in this wind.</small>'
        : '☀ The sky clears', 3200);
    }
  };
};

// ---------- Screenshot staging (?shot=cover|map|boat|market) ----------
LL.applyShotStaging = function (shot) {
  LL.state = LL.newGameState();
  LL.state.coins = 145;
  LL.state.beaconsLit = [0, 1];
  LL.state.deliveriesDone = 2;
  LL.state.questIndex = 3;
  LL.state.landmarksFound = [0, 1, 2, 3, 4, 16, 17];
  LL.state.shardsCollected = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  LL.startJourney(false);
  // seed lit routes along travelled roads (Emberport–Millbrook, Pinehollow–Stonewatch)
  for (const road of [LL.ROADS[0], LL.ROADS[2], LL.ROADS[4]]) {
    for (let i = 0; i < road.length - 1; i++) {
      for (let s = 0; s <= 8; s++) {
        LL.recordRouteMemoryPoint(
          LL.lerp(road[i][0], road[i + 1][0], s / 8),
          LL.lerp(road[i][1], road[i + 1][1], s / 8), true);
      }
    }
  }
  const p = LL.player;
  if (shot === 'cover') {
    // Stonewatch approach: courier, village, beacon and the snow-capped
    // mountain on one horizon; radar arrow + golden route point north-east.
    LL.state.questIndex = 6;
    LL.state.beaconsLit = [0, 1, 2];
    LL.state.deliveriesDone = 3;
    LL.state.questTimeLeft = 0;
    LL.beaconObjects.forEach((b, i) => LL.setBeaconLit(i, i < 3, true));
    // ON the Pinehollow–Sunmarket road: dirt road leads eye through the
    // market village to its beacon and the southern sea horizon.
    p.pos.set(122, LL.heightAt(122, 82), 82);
    // hero framing: courier large, three-quarter, lit road + village + beacon
    p.heading = 0.62; LL.cameraYaw = 0.28; LL.cameraPitch = 0.13; LL.cameraDist = 9.5;
    LL.skyState.timeOfDay = 16.85; // golden hour, saturated sky
  } else if (shot === 'map') {
    p.pos.set(-95, LL.heightAt(-95, 55), 55);
    LL.skyState.timeOfDay = 15.8;
    document.getElementById('map-screen').classList.remove('hidden');
    LL.drawFullMap();
  } else if (shot === 'boat') {
    p.travelMode = 'boat';
    p.pos.set(-322, 0.55, 252);
    p.boatHeading = 2.05; p.heading = 2.05; // sailing in toward Emberport harbour
    p.boatSpeed = 8;
    LL.boat.position.copy(p.pos);
    LL.boat.rotation.y = p.boatHeading + Math.PI / 2;
    LL.cameraYaw = 2.85; LL.cameraPitch = 0.2; LL.cameraDist = 19; // three-quarter sail view
    LL.skyState.timeOfDay = 17.3;
    for (let i = 0; i < 9; i++) LL.spawnRipple(p.pos.x - i * 3.1, p.pos.z + i * 2.6, 5 + i);
  } else if (shot === 'market') {
    // inside the plaza at courier height: stalls, crowd, sign, beacon beyond
    p.pos.set(138, LL.heightAt(138, 130), 130);
    p.heading = 0.95; LL.cameraYaw = 0.6;
    LL.cameraPitch = 0.22; LL.cameraDist = 10.5;
    LL.skyState.timeOfDay = 16.8;
  }
  // staged shots: no discovery toasts or district banners over the frame
  LL.shrineObjects.forEach((sh) => { sh.discovered = true; });
  LL.currentDistrict = LL.VILLAGES.reduce((best, v) =>
    Math.hypot(p.pos.x - v.x, p.pos.z - v.z) < Math.hypot(p.pos.x - best.x, p.pos.z - best.z) ? v : best).id;
  document.getElementById('toast').classList.add('hidden');
  document.getElementById('district-banner').classList.add('hidden');
  LL.courier.position.copy(p.pos);
  LL.courier.rotation.y = p.heading;
  // snap the camera behind the courier so staged shots frame immediately
  LL.camera.position.set(
    p.pos.x - Math.sin(LL.cameraYaw) * Math.cos(LL.cameraPitch) * LL.cameraDist,
    p.pos.y + 3.1 + Math.sin(LL.cameraPitch) * LL.cameraDist,
    p.pos.z - Math.cos(LL.cameraYaw) * Math.cos(LL.cameraPitch) * LL.cameraDist);
  LL.camera.lookAt(p.pos.x, p.pos.y + 3.4, p.pos.z);
  LL.updateHud();
  LL.drawMinimap();
};

// ---------- Main loop ----------
LL.lastFrameTime = 0;
LL.hudTimer = 0; LL.saveTimer = 0; LL.probeTimer = 2;
LL.gameLoop = function (nowMs) {
  requestAnimationFrame(LL.gameLoop);
  const time = nowMs / 1000;
  const dt = Math.min(0.05, time - (LL.lastFrameTime || time));
  LL.lastFrameTime = time;
  const scene = LL.scene, p = LL.player;
  const uiOpen = !document.getElementById('panel').classList.contains('hidden') ||
    !document.getElementById('map-screen').classList.contains('hidden') ||
    !document.getElementById('shop').classList.contains('hidden');

  if (LL.mode === 'play' && !uiOpen) {
    if (p.travelMode === 'foot') LL.updateFootMovement(dt);
    else if (p.travelMode === 'boat') LL.updateBoatMovement(dt, time);
    else if (p.travelMode === 'glider') LL.updateGliderMovement(dt, time);
    LL.recordRouteMemoryPoint(p.pos.x, p.pos.z);
    LL.checkDiscoveries();
    const q = LL.currentQuest();
    if (q) {
      if (q.time && LL.state.questTimeLeft > 0) LL.state.questTimeLeft -= dt;
      const dist = Math.hypot(p.pos.x - q.x, p.pos.z - q.z);
      if ((q.kind === 'delivery' || q.kind === 'finale') && dist < 17 && p.travelMode === 'foot') {
        LL.completeCurrentQuest();
      }
      LL.questMarker.visible = true;
      LL.questMarker.position.set(q.x, Math.max(LL.heightAt(q.x, q.z), 0.4), q.z);
      LL.questMarker.userData.diamond.rotation.y = time * 1.8;
      LL.questMarker.userData.diamond.position.y = 9 + Math.sin(time * 2.2) * 1.1;
    } else LL.questMarker.visible = false;
    LL.currentInteraction = LL.nearestInteraction();
    LL.interactLabel = LL.currentInteraction ? LL.currentInteraction.label
      : (p.travelMode === 'boat' ? 'F — step ashore near land' : '');
    if (LL.currentInteraction && LL.currentInteraction.label.indexOf('shop') >= 0) {
      LL.interactLabel = LL.currentInteraction.label;
    }
  } else if (LL.mode === 'title') {
    LL.courier.position.set(-226, LL.heightAt(-226, 196), 196);
    LL.courier.rotation.y = -2.2;
    LL.playerSpeed = 0;
  }

  // ambient world life
  LL.updateVillagerWalkers(dt, time);
  LL.updateBirdFlocks(dt, time);
  LL.updateJumpingFish(dt);
  LL.updateVolumetricSmoke(dt);
  LL.updateRipples(dt);
  LL.updateWeatherSystem(dt, p.pos);
  if (LL.windmillBlades) LL.windmillBlades.rotation.z += dt * (0.35 + LL.windStrength * 0.8);
  LL.beaconObjects.forEach((b, i) => {
    if (b.lit) {
      b.beamPivot.rotation.y = time * 0.32 + i * 1.7;
      b.flame.scale.setScalar(1 + Math.sin(time * 7 + i) * 0.12);
      b.glow.material.opacity = 0.55 + 0.4 * (1 - LL.skyState.dayFactor);
      b.beam.material.opacity = 0.025 + 0.07 * (1 - LL.skyState.dayFactor);
    }
  });
  LL.shardObjects.forEach((sh, i) => {
    if (sh.taken) return;
    sh.mesh.rotation.y = time * 2 + i;
    sh.mesh.position.y = sh.y + Math.sin(time * 2.4 + i * 1.3) * 0.32;
    sh.glow.position.y = sh.mesh.position.y;
  });
  LL.shrineObjects.forEach((sh, i) => {
    sh.shard.rotation.y = time * 1.4 + i;
    sh.shard.position.y = 4.4 + Math.sin(time * 1.8 + i) * 0.35;
  });
  const nightGlow = 0.25 + 0.75 * (1 - LL.skyState.dayFactor);
  if (LL.lanternHeadMaterial) LL.lanternHeadMaterial.emissiveIntensity = 0.55 + nightGlow * 1.7;
  if (LL.lanternGlowSprites) for (const g of LL.lanternGlowSprites) g.material.opacity = 0.14 + nightGlow * 0.5;
  if (LL.leafMaterials) for (const m of LL.leafMaterials) {
    if (m.userData.shader) m.userData.shader.uniforms.uSunDirLeaf.value.copy(LL.skyState.sunDir);
  }
  LL.animateCourier(LL.courier, LL.mode === 'play' ? (LL.playerSpeed || 0) : 0,
    p.travelMode !== 'glider', time, dt);
  LL.courierShadow.position.set(LL.courier.position.x,
    Math.max(LL.heightAt(LL.courier.position.x, LL.courier.position.z), 0.25) + 0.07,
    LL.courier.position.z);

  const focus = LL.mode === 'title' ? new THREE.Vector3(-235, 12, 205) : p.pos;
  LL.updateDayNightCycle(scene, LL.mode === 'play' && !uiOpen ? dt : dt * 0.25, focus);
  LL.updateWater(time, LL.camera);
  LL.updateCamera(dt, time);
  LL.updateAudioAmbience(LL.heightAt(p.pos.x, p.pos.z) < 3);

  LL.hudTimer -= dt;
  if (LL.mode === 'play' && LL.hudTimer <= 0) {
    LL.hudTimer = 0.14;
    LL.updateHud();
    LL.drawMinimap();
    if (!document.getElementById('map-screen').classList.contains('hidden')) LL.drawFullMap();
  }
  LL.saveTimer -= dt;
  if (LL.mode === 'play' && LL.saveTimer <= 0) { LL.saveTimer = 12; LL.saveGameState(); }
  LL.probeTimer -= dt;
  if (LL.probeTimer <= 0) {
    LL.probeTimer = 7;
    LL.refreshDynamicReflection(focus);
  }
  LL.renderer.render(scene, LL.camera);
};

LL.bootGame = function () {
  LL.initRendererAndScene();
  LL.assembleOpenWorld();
  LL.state = LL.newGameState();
  LL.bindInput();
  LL.setQuality('high');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) LL.applyShotStaging(shot);
  document.getElementById('loading').classList.add('hidden');
  window.__LL_VERSION = LL.VERSION;
  window.__LL = LL;
  requestAnimationFrame(LL.gameLoop);
};
window.addEventListener('DOMContentLoaded', LL.bootGame);
