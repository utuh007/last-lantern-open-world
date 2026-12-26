// settlements-landmarks-beacons.js — six grounded villages (houses on stone
// foundations facing their plaza, market stalls, docks, windmill), seven beacon
// towers with emissive flames and rotating light beams, shrines, signposts with
// painted names, fences, crates and barrels — everything seated on the terrain.
'use strict';

LL.buildingColliders = [];
LL.lanternGlowSprites = [];
LL.smokeEmitters = [];
LL.beaconObjects = [];
LL.shrineObjects = [];

LL.makeSignTexture = function (text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#6f4c2a'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#4a3016'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(text, 256, 68);
  return new THREE.CanvasTexture(cv);
};

LL.buildVillageHouse = function (w, d, wallH, roofMat, wallMat) {
  const house = new THREE.Group();
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 1.1, d + 0.7), LL.mat.stone);
  foundation.position.y = 0.35; foundation.receiveShadow = true;
  house.add(foundation);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
  walls.position.y = 0.9 + wallH / 2;
  walls.castShadow = true; walls.receiveShadow = true;
  house.add(walls);
  // timber frame beams on the corners
  const beamGeo = new THREE.BoxGeometry(0.34, wallH, 0.34);
  for (const [bx, bz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
    const beam = new THREE.Mesh(beamGeo, LL.mat.woodDark);
    beam.position.set(bx, 0.9 + wallH / 2, bz);
    house.add(beam);
  }
  for (const by of [0.95, 0.9 + wallH - 0.15]) { // horizontal timber beams
    for (const bz of [-d / 2 - 0.04, d / 2 + 0.04]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.3, 0.14), LL.mat.woodDark);
      beam.position.set(0, by, bz);
      house.add(beam);
    }
  }
  // pitched roof: squashed 4-sided cone reads as a hip roof at distance
  const roofH = Math.min(w, d) * 0.52 + 0.9;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.55, roofH, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.hypot(w, d) * 1.3, 1, d / Math.hypot(w, d) * 1.3);
  roof.position.y = 0.9 + wallH + roofH / 2 - 0.12;
  roof.castShadow = true;
  house.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.4, 0.16), LL.mat.woodDark);
  door.position.set(0, 2.05, d / 2 + 0.06);
  house.add(door);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 0.9), LL.mat.stone);
  step.position.set(0, 0.72, d / 2 + 0.55);
  house.add(step);
  for (const wx of [-w / 4 - 0.4, w / 4 + 0.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.14), LL.mat.windowGlow);
    win.position.set(wx, 0.9 + wallH * 0.58, d / 2 + 0.06);
    house.add(win);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.2), LL.mat.woodDark);
    frame.position.set(wx, 0.9 + wallH * 0.58 + 0.72, d / 2 + 0.08);
    house.add(frame);
    const sill = frame.clone(); sill.position.y -= 1.44; house.add(sill);
  }
  // side windows + door lantern: houses glow warm from every approach angle
  for (const sx of [-1, 1]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 1), LL.mat.windowGlow);
    sideWin.position.set(sx * (w / 2 + 0.06), 0.9 + wallH * 0.58, 0);
    house.add(sideWin);
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.42), LL.mat.woodDark);
    shutter.position.set(sx * (w / 2 + 0.05), 0.9 + wallH * 0.58, 0.78);
    house.add(shutter);
  }
  const doorLamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.34), LL.mat.windowGlow);
  doorLamp.position.set(1.05, 3.1, d / 2 + 0.32);
  house.add(doorLamp);
  const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.7), LL.mat.woodDark);
  lampArm.position.set(1.05, 3.42, d / 2 + 0.12);
  house.add(lampArm);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.3, 0.42), LL.mat.woodDark);
  ridge.position.y = 0.9 + wallH + roofH - 0.18;
  house.add(ridge);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 0.85), LL.mat.stone);
  chimney.position.set(w * 0.28, 0.9 + wallH + roofH * 0.52, -d * 0.18);
  chimney.castShadow = true;
  house.add(chimney);
  house.userData.chimneyTop = new THREE.Vector3(w * 0.28, 0.9 + wallH + roofH * 0.52 + 1.3, -d * 0.18);
  house.userData.roofTopY = 0.9 + wallH + roofH;
  return house;
};

LL.makeStripedCanvasTexture = function (colorHex) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const col = '#' + colorHex.toString(16).padStart(6, '0');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#f2e6cc' : col;
    ctx.fillRect(i * 32, 0, 32, 256);
  }
  ctx.fillStyle = 'rgba(90,60,30,0.16)';
  for (let i = 0; i < 500; i++) ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.encoding = THREE.sRGBEncoding;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

LL.buildMarketStall = function (canopyColor) {
  const stall = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 2), LL.mat.wood);
  counter.position.y = 0.85; counter.castShadow = true; counter.receiveShadow = true;
  stall.add(counter);
  for (const [px, pz] of [[-2, -0.85], [2, -0.85], [-2, 0.85], [2, 0.85]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.1, 6), LL.mat.woodDark);
    post.position.set(px, 1.55, pz);
    stall.add(post);
  }
  const canopyMat = new THREE.MeshStandardMaterial({
    map: LL.makeStripedCanvasTexture(canopyColor), roughness: 0.9, side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.5, 4), canopyMat);
  canopy.rotation.y = Math.PI / 4;
  canopy.scale.set(1.25, 1, 0.72);
  canopy.position.y = 3.85; canopy.castShadow = true;
  stall.add(canopy);
  // goods: fruit spheres in crates on the counter, seated not floating
  const fruitColors = [0xe2543e, 0xf2a03c, 0x8fbf4d, 0x7a4fa3];
  for (let c = 0; c < 3; c++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.15), LL.mat.woodDark);
    crate.position.set(-1.45 + c * 1.45, 1.62, 0.25);
    stall.add(crate);
    for (let f = 0; f < 6; f++) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 7),
        new THREE.MeshStandardMaterial({ color: fruitColors[(c + f) % 4], roughness: 0.45 }));
      fruit.position.set(-1.45 + c * 1.45 + (f % 3 - 1) * 0.34, 1.95, 0.25 + ((f / 3) | 0) * 0.36 - 0.18);
      stall.add(fruit);
    }
  }
  // hanging lantern + cloth bolts + painted sign: the stall reads as a shop
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), LL.mat.beaconFlame.clone());
  lamp.material.emissiveIntensity = 1.8;
  lamp.position.set(0, 3.05, 0.95);
  stall.add(lamp);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: LL.glowTexture, transparent: true, opacity: 0.5, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffb347,
  }));
  lampGlow.scale.set(3.4, 3.4, 1); lampGlow.position.copy(lamp.position);
  stall.add(lampGlow);
  LL.lanternGlowSprites.push(lampGlow);
  for (let c = 0; c < 3; c++) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.7, 8),
      new THREE.MeshStandardMaterial({ color: fruitColors[(c + 1) % 4], roughness: 0.9 }));
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(-1.3 + c * 1.3, 1.62, -0.62);
    stall.add(bolt);
  }
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.72, 0.14),
    [LL.mat.woodDark, LL.mat.woodDark, LL.mat.woodDark, LL.mat.woodDark,
     new THREE.MeshStandardMaterial({ map: LL.makeSignTexture('OUTFITTERS'), roughness: 0.85 }),
     LL.mat.woodDark]);
  signBoard.position.set(0, 3.32, 1.02);
  stall.add(signBoard);
  return stall;
};

LL.buildDock = function (scene, x, z, angle, length) {
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, length), LL.mat.wood);
  deck.position.y = 1.05; deck.castShadow = true; deck.receiveShadow = true;
  dock.add(deck);
  const pileGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.4, 7);
  for (let i = 0; i <= 4; i++) {
    for (const side of [-1.9, 1.9]) {
      const pile = new THREE.Mesh(pileGeo, LL.mat.woodDark);
      pile.position.set(side, -0.6, -length / 2 + (length / 4) * i);
      dock.add(pile);
    }
  }
  for (const [cx, cz] of [[-1.6, length / 2 - 2.2], [1.5, length / 2 - 3.6], [-1.4, -length / 2 + 3]]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), LL.mat.wood);
    crate.position.set(cx, 1.92, cz); crate.rotation.y = LL.rand() * 0.7;
    crate.castShadow = true;
    dock.add(crate);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 1.25, 10), LL.mat.woodDark);
    barrel.position.set(cx + 1.15, 1.88, cz + 0.4);
    barrel.castShadow = true;
    dock.add(barrel);
  }
  dock.position.set(x, 0, z);
  dock.rotation.y = angle;
  scene.add(dock);
  return dock;
};

LL.buildVillages = function (scene) {
  const wallMats = [LL.mat.plaster, LL.mat.plasterWarm, LL.mat.plasterRose];
  for (const v of LL.VILLAGES) {
    const group = new THREE.Group();
    group.name = 'village_' + v.id;
    // plaza disc of packed earth at the village heart
    const plazaTex = LL.tex.roadTex.clone();
    plazaTex.needsUpdate = true;
    plazaTex.repeat.set(7, 7);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(21, 32),
      new THREE.MeshStandardMaterial({ map: plazaTex, color: 0xb8a888, roughness: 1 }));
    plaza.rotation.x = -Math.PI / 2;
    const plazaY = LL.heightAt(v.x, v.z);
    plaza.position.set(v.x, plazaY + 0.09, v.z);
    plaza.receiveShadow = true;
    group.add(plaza);
    // central lantern tree / well: the village heart landmark
    const heartPost = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 7.5, 8), LL.mat.woodDark);
    heartPost.position.set(v.x, plazaY + 3.75, v.z);
    heartPost.castShadow = true;
    group.add(heartPost);
    const heartGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: LL.glowTexture, transparent: true, opacity: 0.55, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xffb347,
    }));
    heartGlow.scale.set(11, 11, 1);
    heartGlow.position.set(v.x, plazaY + 7.6, v.z);
    group.add(heartGlow);
    LL.lanternGlowSprites.push(heartGlow);
    const heartLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.85), LL.mat.beaconFlame);
    heartLamp.position.set(v.x, plazaY + 7.6, v.z);
    group.add(heartLamp);
    LL.buildingColliders.push({ x: v.x, z: v.z, r: 1.1 });

    const houseCount = v.id === 'sunmarket' ? 9 : 11;
    for (let i = 0; i < houseCount; i++) {
      const ang = (i / houseCount) * Math.PI * 2 + LL.randRange(-0.14, 0.14);
      const ringR = LL.randRange(24, 36);
      const hx = v.x + Math.cos(ang) * ringR, hz = v.z + Math.sin(ang) * ringR;
      const w = LL.randRange(6.5, 10), d = LL.randRange(6, 8.5), wallH = LL.randRange(3.6, 5.6);
      const house = LL.buildVillageHouse(w, d, wallH, LL.mat[v.roof], wallMats[i % 3]);
      const gy = LL.heightAt(hx, hz);
      house.position.set(hx, gy - 0.55, hz);
      house.rotation.y = Math.atan2(v.x - hx, v.z - hz); // face the plaza
      group.add(house);
      LL.addContactShadow(group, hx, gy + 0.02, hz, Math.max(w, d) * 0.72, 0.34);
      LL.buildingColliders.push({ x: hx, z: hz, r: Math.max(w, d) * 0.52 });
      if (i % 2 === 0) {
        const top = house.userData.chimneyTop.clone()
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), house.rotation.y);
        LL.smokeEmitters.push(new THREE.Vector3(hx + top.x, gy - 0.55 + top.y, hz + top.z));
      }
    }
    // low fences edging the plaza gardens, posts seated on the ground
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.22;
      if (i % 4 === 0) continue; // gaps where paths leave the plaza
      const fx = v.x + Math.cos(ang) * 19.5, fz = v.z + Math.sin(ang) * 19.5;
      const fy = LL.heightAt(fx, fz);
      const fence = new THREE.Group();
      for (const off of [-1.7, 0, 1.7]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.25, 0.2), LL.mat.woodDark);
        post.position.set(off, 0.62, 0);
        fence.add(post);
      }
      for (const ry of [0.55, 1.02]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.16, 0.12), LL.mat.wood);
        rail.position.y = ry;
        fence.add(rail);
      }
      fence.position.set(fx, fy - 0.05, fz);
      fence.rotation.y = -ang + Math.PI / 2;
      group.add(fence);
    }
    // signpost at the plaza edge with the painted district name
    const sign = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.6, 7), LL.mat.woodDark);
    post.position.y = 1.8; sign.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 0.18),
      [LL.mat.woodDark, LL.mat.woodDark, LL.mat.woodDark, LL.mat.woodDark,
       new THREE.MeshStandardMaterial({ map: LL.makeSignTexture(v.name.toUpperCase()), roughness: 0.85 }),
       LL.mat.woodDark]);
    board.position.y = 3.1; board.castShadow = true;
    sign.add(board);
    const sx = v.x + 13, sz = v.z + 10;
    sign.position.set(sx, LL.heightAt(sx, sz), sz);
    sign.rotation.y = LL.randRange(-0.5, 0.5);
    group.add(sign);
    // crates and barrels by the plaza, grounded
    for (let i = 0; i < 5; i++) {
      const ang = LL.rand() * 6.28, rr = LL.randRange(12, 16);
      const cx = v.x + Math.cos(ang) * rr, cz = v.z + Math.sin(ang) * rr;
      const gy = LL.heightAt(cx, cz);
      if (i % 2) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 1.3, 10), LL.mat.woodDark);
        barrel.position.set(cx, gy + 0.65, cz); barrel.castShadow = true;
        group.add(barrel);
      } else {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), LL.mat.wood);
        crate.position.set(cx, gy + 0.68, cz); crate.rotation.y = LL.rand();
        crate.castShadow = true;
        group.add(crate);
      }
    }
    scene.add(group);
  }
  // Sunmarket: a ring of market stalls around the plaza
  const sm = LL.VILLAGES[3];
  const canopyColors = [0xc2543a, 0x2e7d8c, 0xd9a441, 0x7a4fa3, 0x4d8a4a, 0xb03a5c];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const sx = sm.x + Math.cos(ang) * 14.5, sz = sm.z + Math.sin(ang) * 14.5;
    const stall = LL.buildMarketStall(canopyColors[i]);
    stall.position.set(sx, LL.heightAt(sx, sz), sz);
    stall.rotation.y = Math.atan2(sm.x - sx, sm.z - sz);
    scene.add(stall);
    LL.buildingColliders.push({ x: sx, z: sz, r: 2.6 });
  }
  // Emberport harbour dock reaching into the sea, plus Gull Islet landing
  LL.buildDock(scene, -292, 238, 0.72, 44);
  LL.buildDock(scene, 306, 222, -0.85, 34);
  LL.buildDock(scene, 196, 236, 0.2, 36);
};

LL.buildWindmill = function (scene) {
  const v = LL.VILLAGES[1];
  const x = v.x - 34, z = v.z - 26;
  const gy = LL.heightAt(x, z);
  const mill = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 17, 10), LL.mat.plasterWarm);
  tower.position.y = 8.5; tower.castShadow = true; tower.receiveShadow = true;
  mill.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.6, 10), LL.mat.roof);
  cap.position.y = 19.2; cap.castShadow = true;
  mill.add(cap);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, 0.2), LL.mat.woodDark);
  door.position.set(0, 1.6, 4.35);
  mill.add(door);
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 11.5, 0.32), LL.mat.woodDark);
    spar.position.y = 5.2;
    blade.add(spar);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.6),
      new THREE.MeshStandardMaterial({ color: 0xf2e4c4, side: THREE.DoubleSide, roughness: 0.9 }));
    sail.position.set(1.5, 6.4, 0);
    sail.castShadow = true;
    blade.add(sail);
    blade.rotation.z = i * Math.PI / 2;
    blades.add(blade);
  }
  blades.position.set(0, 16.4, 4.6);
  mill.add(blades);
  mill.position.set(x, gy - 0.4, z);
  mill.rotation.y = 0.7;
  scene.add(mill);
  LL.windmillBlades = blades;
  LL.buildingColliders.push({ x, z, r: 5 });
  LL.addContactShadow(scene, x, gy + 0.03, z, 7, 0.36);
};

// Beacon tower: stone shaft, gallery, emissive flame, glow, rotating beam.
LL.buildBeaconTowers = function (scene) {
  LL.BEACONS.forEach((b, idx) => {
    const gy = LL.heightAt(b.x, b.z);
    const tower = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.8, 3, 10), LL.mat.stone);
    base.position.y = 1.5; base.castShadow = true; base.receiveShadow = true;
    tower.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.9, 19, 10),
      idx % 2 ? LL.mat.plasterWarm : LL.mat.stone);
    shaft.position.y = 12.4; shaft.castShadow = true;
    tower.add(shaft);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.35, 3.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.8 }));
    stripe.position.y = 15.5;
    tower.add(stripe);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.7, 12), LL.mat.woodDark);
    gallery.position.y = 22.2; gallery.castShadow = true;
    tower.add(gallery);
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x554422, emissive: 0xff9a2e, emissiveIntensity: 0.12, transparent: true, opacity: 0.92 }));
    lampRoom.position.y = 24.2;
    tower.add(lampRoom);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(1.25), LL.mat.beaconFlame.clone());
    flame.material.emissiveIntensity = 0.15;
    flame.position.y = 24.2;
    tower.add(flame);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 3.4, 8), LL.mat.roofSlate);
    cap.position.y = 27.6; cap.castShadow = true;
    tower.add(cap);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: LL.glowTexture, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xffa63e,
    }));
    glow.scale.set(30, 30, 1);
    glow.position.y = 24.2;
    tower.add(glow);
    // rotating light beam cone (visible once lit, strongest at dusk/night)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffc06a, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(5.5, 92, 14, 1, true), beamMat);
    beam.rotation.z = Math.PI / 2 - 0.1;
    beam.position.set(45, 22.5, 0);
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 0;
    beamPivot.add(beam);
    tower.add(beamPivot);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3, 0.24), LL.mat.woodDark);
    door.position.set(0, 3.4, 4.15);
    tower.add(door);
    tower.position.set(b.x, gy - 0.6, b.z);
    scene.add(tower);
    LL.addContactShadow(scene, b.x, gy + 0.03, b.z, 8.5, 0.38);
    LL.buildingColliders.push({ x: b.x, z: b.z, r: 5.2 });
    LL.beaconObjects.push({ data: b, tower, flame, glow, beam, beamPivot, lampRoom, lit: false, groundY: gy });
  });
};

// Fast-travel shrines: stone arch + floating shard (shard bobs, arch is grounded).
LL.buildShrines = function (scene) {
  const spots = [[-200, 140], [-20, 8], [110, 60], [180, -30], [70, -160], [-120, -90]];
  spots.forEach(([x, z], i) => {
    const gy = LL.heightAt(x, z);
    const shrine = new THREE.Group();
    for (const side of [-2.4, 2.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), LL.mat.stone);
      pillar.position.set(side, 3.2, 0); pillar.castShadow = true;
      shrine.add(pillar);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.15, 1.5), LL.mat.stone);
    lintel.position.y = 6.9; lintel.castShadow = true;
    shrine.add(lintel);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.95), LL.mat.shard);
    shard.position.y = 4.4;
    shrine.add(shard);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: LL.glowTexture, transparent: true, opacity: 0.4, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0x7fe8ff,
    }));
    glow.scale.set(8, 8, 1); glow.position.y = 4.4;
    shrine.add(glow);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 0.8, 10), LL.mat.stone);
    plinth.position.y = 0.4; plinth.receiveShadow = true;
    shrine.add(plinth);
    shrine.position.set(x, gy - 0.15, z);
    shrine.rotation.y = LL.rand() * 6.28;
    scene.add(shrine);
    LL.shrineObjects.push({ x, z, y: gy, shard, discovered: false, index: i });
  });
};
