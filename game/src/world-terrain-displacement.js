// world-terrain-displacement.js — the Amber Isles layout (6 districts, roads,
// 7 beacons), heightmap displacement terrain with smooth normals, vertex-colour
// biomes (sand / grass / moss / rock / snow), vertex ambient occlusion, dirt
// roads with wheel ruts, and grounded-prop helpers.
'use strict';

// Six districts. h = flattened village plateau height.
LL.VILLAGES = [
  { id: 'emberport', name: 'Emberport', sub: 'Harbour of first light', x: -235, z: 205, h: 7, roof: 'roof' },
  { id: 'millbrook', name: 'Millbrook', sub: 'Where the river turns the wheel', x: -95, z: 55, h: 13, roof: 'roof' },
  { id: 'pinehollow', name: 'Pinehollow', sub: 'Lanterns under tall pines', x: 55, z: -35, h: 18, roof: 'roofSlate' },
  { id: 'sunmarket', name: 'Sunmarket', sub: 'Every road sells something', x: 145, z: 135, h: 11, roof: 'roof' },
  { id: 'stonewatch', name: 'Stonewatch', sub: 'Gate of the high passes', x: 225, z: -85, h: 26, roof: 'roofSlate' },
  { id: 'frostmere', name: 'Frostmere', sub: 'Snow on the northern roofs', x: 35, z: -255, h: 30, roof: 'roofSlate' },
];

// Seven beacons: one watching over each district, the seventh alone on Gull Islet.
LL.BEACONS = [
  { name: 'Emberport Beacon', x: -272, z: 168 },
  { name: 'Millbrook Beacon', x: -128, z: 18 },
  { name: 'Pinehollow Beacon', x: 92, z: -72 },
  { name: 'Sunmarket Beacon', x: 188, z: 172 },
  { name: 'Stonewatch Beacon', x: 262, z: -122 },
  { name: 'Frostmere Beacon', x: -2, z: -292 },
  { name: 'Gull Islet Beacon', x: 338, z: 248 },
];

// Dirt roads between districts (polylines the ribbons and flattening follow).
LL.ROADS = [
  [[-235, 205], [-190, 168], [-150, 118], [-118, 82], [-95, 55]],
  [[-95, 55], [-40, 30], [8, -8], [55, -35]],
  [[55, -35], [96, 22], [122, 82], [145, 135]],
  [[145, 135], [70, 168], [-30, 196], [-140, 212], [-235, 205]],
  [[55, -35], [128, -58], [182, -72], [225, -85]],
  [[55, -35], [44, -120], [38, -190], [35, -255]],
  [[225, -85], [168, -158], [104, -216], [35, -255]],
  [[145, 135], [196, 52], [218, -18], [225, -85]],
  [[-95, 55], [-52, 128], [24, 162], [145, 135]],
];

LL.MOUNTAIN = { x: 298, z: -228, h: 96, r: 150 };

// Raw island height before village / road flattening.
LL.rawHeightAt = function (x, z) {
  const dx = x / 438, dz = (z + 8) / 392;
  const d = Math.sqrt(dx * dx + dz * dz);
  const land = LL.smoothstep(1.06, 0.52, d);
  let h = -15 + land * 17;
  h += land * (LL.fbmNoise(x * 0.006 + 7, z * 0.006 + 3, 4) - 0.42) * 34;
  h += land * (LL.fbmNoise(x * 0.02, z * 0.02, 3) - 0.5) * 5;
  const gauss = (cx, cz, r, amp) => {
    const dd = ((x - cx) * (x - cx) + (z - cz) * (z - cz)) / (r * r);
    return amp * Math.exp(-dd * 1.9);
  };
  h += gauss(LL.MOUNTAIN.x, LL.MOUNTAIN.z, LL.MOUNTAIN.r, LL.MOUNTAIN.h);
  h += gauss(-196, -148, 150, 42);          // western highlands
  h += gauss(120, -196, 130, 34);           // northern ridge
  h += gauss(-60, 268, 120, 16);            // southern downs
  h += gauss(338, 248, 62, 26);             // Gull Islet (boat only)
  h += gauss(-392, -36, 54, 20);            // west islet
  h += gauss(392, 44, 48, 17);              // east islet
  // a shallow lake basin west of Pinehollow
  h -= gauss(-28, -96, 74, 15);
  return h;
};

// Pre-sample road centre heights so terrain can flatten toward the road bed.
LL.roadSamples = [];
LL.buildRoadSamples = function () {
  LL.roadSamples = [];
  for (const road of LL.ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.round(len / 13));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const x = LL.lerp(ax, bx, t), z = LL.lerp(az, bz, t);
        LL.roadSamples.push({ x, z, h: Math.max(2.4, LL.rawHeightAt(x, z)) });
      }
    }
  }
  // smooth the sampled road heights so roads never step
  for (let pass = 0; pass < 3; pass++) {
    const src = LL.roadSamples.map((p) => p.h);
    LL.roadSamples.forEach((p, i) => {
      const a = src[Math.max(0, i - 1)], b = src[Math.min(src.length - 1, i + 1)];
      p.h = (a + src[i] * 2 + b) / 4;
    });
  }
};

// Final ground height: island, flattened at villages and along roads.
LL.heightAt = function (x, z) {
  let h = LL.rawHeightAt(x, z);
  for (const v of LL.VILLAGES) {
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < 78) h = LL.lerp(v.h, h, LL.smoothstep(34, 78, d));
  }
  let bestD = 1e9, bestH = h;
  for (const p of LL.roadSamples) {
    const dd = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
    if (dd < bestD) { bestD = dd; bestH = p.h; }
  }
  const rd = Math.sqrt(bestD);
  if (rd < 17) h = LL.lerp(bestH, h, LL.smoothstep(5.5, 17, rd));
  return h;
};
LL.groundNormalAt = function (x, z) {
  const e = 2.2;
  const hx = LL.heightAt(x + e, z) - LL.heightAt(x - e, z);
  const hz = LL.heightAt(x, z + e) - LL.heightAt(x, z - e);
  const n = new THREE.Vector3(-hx / (2 * e), 1, -hz / (2 * e));
  return n.normalize();
};
LL.isWaterAt = function (x, z) { return LL.heightAt(x, z) < 0.4; };

// Biome colour per vertex, with crevice darkening as cheap ambient occlusion.
LL.terrainBiomeColor = function (x, z, h, slope) {
  const n = LL.fbmNoise(x * 0.014 + 31, z * 0.014 + 9, 3);
  const c = new THREE.Color();
  const sand = new THREE.Color(0xdcc08a), grass = new THREE.Color(0x6f9c46);
  const meadow = new THREE.Color(0x93b657), moss = new THREE.Color(0x4d7a44);
  const rock = new THREE.Color(0x7e7a70), snow = new THREE.Color(0xf2f6fb);
  const pineDist = Math.hypot(x - 55, z + 35);
  c.copy(grass).lerp(meadow, LL.smoothstep(0.35, 0.75, n));
  if (pineDist < 190) c.lerp(moss, LL.smoothstep(190, 70, pineDist) * 0.75);
  if (h < 3.1) c.lerp(sand, LL.smoothstep(3.1, 1.1, h));
  if (h < 0.2) c.lerp(new THREE.Color(0x9a8a62), LL.smoothstep(0.2, -4, h));
  c.lerp(rock, LL.smoothstep(0.34, 0.72, slope));
  const snowLine = 47 - Math.max(0, -z - 120) * 0.05;
  if (h > snowLine) c.lerp(snow, LL.smoothstep(snowLine, snowLine + 17, h) * (1 - slope * 0.55));
  const ao = 0.9 + 0.1 * LL.fbmNoise(x * 0.05, z * 0.05, 2); // gentle vertex AO
  c.multiplyScalar(ao);
  return c;
};

// Heightmap-displaced terrain mesh (smooth shapes, smooth normals).
LL.buildDisplacedTerrain = function (scene) {
  const SIZE = 1080, SEG = 216;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, LL.heightAt(x, z));
  }
  geo.computeVertexNormals(); // smooth shading over the displacement
  const nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
    const slope = 1 - nor.getY(i);
    const c = LL.terrainBiomeColor(x, z, h, slope * 2.1);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const detail = LL.paintProceduralTexture(256, '#c9d2bd', [
    { color: 'rgba(226,232,208,0.26)', count: 70, rMin: 14, rMax: 52 },
    { color: 'rgba(158,170,140,0.24)', count: 60, rMin: 10, rMax: 42 },
  ], { count: 2200, size: 2, colors: ['#dde5cc', '#aebba0', '#c2cdb2'] });
  detail.repeat.set(150, 150);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: detail, roughness: 1,
    normalMap: LL.mat.rock.normalMap, normalScale: new THREE.Vector2(0.35, 0.35),
    bumpMap: LL.mat.road.bumpMap || null, bumpScale: 0.4, // parallax-occlusion approximation
  });
  mat.map.repeat.set(150, 150);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'displacedTerrainAmberIsles';
  scene.add(mesh);
  return mesh;
};

// Dirt road ribbons laid on the terrain, following the flattened road bed.
LL.buildRoadRibbons = function (scene) {
  const group = new THREE.Group(); group.name = 'dirtRoadsWithWheelRuts';
  for (const road of LL.ROADS) {
    const pts = [];
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.round(len / 7));
      for (let s = 0; s < steps; s++) pts.push([LL.lerp(ax, bx, s / steps), LL.lerp(az, bz, s / steps)]);
    }
    pts.push(road[road.length - 1]);
    const verts = [], uvs = [], idx = [];
    let dist = 0;
    pts.forEach((p, i) => {
      const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      let dx = q[0] - o[0], dz = q[1] - o[1];
      const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      if (i > 0) dist += Math.hypot(p[0] - o[0], p[1] - o[1]) / 2;
      const w = 3.6;
      const lx = p[0] - dz * w, lz = p[1] + dx * w;
      const rx = p[0] + dz * w, rz = p[1] - dx * w;
      verts.push(lx, LL.heightAt(lx, lz) + 0.14, lz, rx, LL.heightAt(rx, rz) + 0.14, rz);
      uvs.push(0, dist / 7, 1, dist / 7);
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, LL.mat.road);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  scene.add(group);
  return group;
};

// Soft contact-shadow disc: grounds props and characters (ambient occlusion).
LL.addContactShadow = function (parent, x, y, z, radius, opacity) {
  const mat = new THREE.MeshBasicMaterial({
    map: LL.smokeTexture, transparent: true, opacity: opacity || 0.42,
    depthWrite: false, color: 0x0a0c14,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(x, y + 0.06, z);
  disc.renderOrder = 1;
  parent.add(disc);
  return disc;
};

// Place an object so its base sits exactly on the terrain (never floating).
LL.groundObject = function (obj, x, z, sink) {
  obj.position.set(x, LL.heightAt(x, z) - (sink || 0), z);
  return obj;
};
