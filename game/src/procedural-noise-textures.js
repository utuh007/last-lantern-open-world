// procedural-noise-textures.js — seeded procedural noise and every canvas-generated
// texture in the game: rock, moss, snow, road, grass, sand, wood, roof, leaf cards,
// plus generated normal maps and roughness maps. No image assets are loaded.
'use strict';
window.LL = window.LL || {};

// Deterministic seeded random so the world is identical on every visit.
LL.makeSeededRandom = function (seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
LL.rand = LL.makeSeededRandom(20261226);
LL.randRange = function (a, b) { return a + LL.rand() * (b - a); };
LL.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
LL.lerp = function (a, b, t) { return a + (b - a) * t; };
LL.smoothstep = function (a, b, v) {
  const t = LL.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Value-noise fBm used for terrain displacement, clouds and texture detail.
LL.hashNoise2D = function (x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
LL.valueNoise2D = function (x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = LL.hashNoise2D(xi, yi), b = LL.hashNoise2D(xi + 1, yi);
  const c = LL.hashNoise2D(xi, yi + 1), d = LL.hashNoise2D(xi + 1, yi + 1);
  return LL.lerp(LL.lerp(a, b, u), LL.lerp(c, d, u), v);
};
LL.fbmNoise = function (x, y, octaves) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < (octaves || 4); i++) {
    sum += LL.valueNoise2D(x * freq, y * freq) * amp;
    norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return sum / norm;
};

// Paint a tileable-ish canvas texture with layered procedural noise blotches.
LL.paintProceduralTexture = function (size, base, blotches, speckle, painter) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  const rng = LL.makeSeededRandom(size * 7919 + base.length * 131);
  for (const b of blotches) {
    for (let i = 0; i < b.count; i++) {
      const x = rng() * size, y = rng() * size, r = b.rMin + rng() * (b.rMax - b.rMin);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, b.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      // wrap copies so the texture tiles without hard seams
      ctx.beginPath(); ctx.arc(x - size, y, r, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - size, r, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x + size, y + size, r, 0, 6.2832); ctx.fill();
    }
  }
  if (painter) painter(ctx, size, rng);
  if (speckle) {
    for (let i = 0; i < speckle.count; i++) {
      ctx.fillStyle = speckle.colors[(rng() * speckle.colors.length) | 0];
      ctx.globalAlpha = 0.25 + rng() * 0.55;
      ctx.fillRect(rng() * size, rng() * size, 1 + rng() * speckle.size, 1 + rng() * speckle.size);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
};

// Derive a tangent-space normal map from a height canvas (Sobel).
LL.heightCanvasToNormalMap = function (heightCanvas, strength) {
  const size = heightCanvas.width;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, size, size).data;
  const out = document.createElement('canvas'); out.width = out.height = size;
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(size, size);
  const h = (x, y) => src[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
    const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    const i = (y * size + x) * 4;
    img.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
    img.data[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
    img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

// Grayscale roughness map from noise: bright = rough, dark = polished.
LL.makeRoughnessMap = function (size, base, variation) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = LL.fbmNoise(x / size * 9, y / size * 9, 4);
    const v = LL.clamp(base + (n - 0.5) * variation, 0, 255);
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

// Alpha-cut leaf card: drawn leaf clusters with transparent gaps (alphaTest foliage).
LL.makeLeafCardTexture = function (hueA, hueB) {
  const size = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const rng = LL.makeSeededRandom(hueA.length * 31337);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 1500; i++) {
    const ang = rng() * 6.2832, rad = Math.pow(rng(), 0.55) * size * 0.47;
    const x = size / 2 + Math.cos(ang) * rad, y = size / 2 + Math.sin(ang) * rad * 0.92;
    const s = 9 + rng() * 22, rot = rng() * 6.2832;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = rng() < 0.55 ? hueA : hueB;
    ctx.globalAlpha = 0.85 + rng() * 0.15;
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.55, 0, 0, s);
    ctx.quadraticCurveTo(-s * 0.55, 0, 0, -s); ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
};

// Soft round sprite for glow (fake bloom), smoke puffs and clouds.
LL.makeSoftDiscTexture = function (inner, outer) {
  const size = 128;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
};

// Build the full procedural material library once.
LL.buildProceduralMaterials = function () {
  const grassTex = LL.paintProceduralTexture(512, '#55763a', [
    { color: 'rgba(122,168,72,0.55)', count: 90, rMin: 14, rMax: 52 },
    { color: 'rgba(66,104,44,0.55)', count: 80, rMin: 12, rMax: 44 },
    { color: 'rgba(168,178,84,0.35)', count: 40, rMin: 8, rMax: 30 },
  ], { count: 2600, size: 2.2, colors: ['#7fae4e', '#4c7434', '#a9b95c', '#679647'] });
  const rockTex = LL.paintProceduralTexture(512, '#76726a', [
    { color: 'rgba(96,94,88,0.6)', count: 70, rMin: 16, rMax: 60 },
    { color: 'rgba(158,152,140,0.5)', count: 60, rMin: 10, rMax: 42 },
    { color: 'rgba(88,104,70,0.4)', count: 34, rMin: 8, rMax: 30 },
  ], { count: 5200, size: 2.6, colors: ['#5d5b54', '#99948a', '#6d7a5c'] }, (ctx, size, rng) => {
    // sedimentary strata bands, wavy like real cliff faces
    for (let band = 0; band < 9; band++) {
      const y0 = band * size / 9;
      ctx.fillStyle = band % 2 ? 'rgba(70,66,60,0.28)' : 'rgba(172,164,150,0.2)';
      ctx.beginPath(); ctx.moveTo(0, y0);
      for (let x = 0; x <= size; x += 32) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.02 + band * 2.4) * 7);
      }
      ctx.lineTo(size, y0 + size / 9); ctx.lineTo(0, y0 + size / 9);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(52,50,46,0.5)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 26; i++) { // cracks
      let x = rng() * size, y = rng() * size;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += (rng() - 0.5) * 46; y += rng() * 30; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  });
  const mossTex = LL.paintProceduralTexture(512, '#47653c', [
    { color: 'rgba(110,150,74,0.55)', count: 80, rMin: 12, rMax: 44 },
    { color: 'rgba(52,84,52,0.6)', count: 70, rMin: 10, rMax: 40 },
  ], { count: 2200, size: 2, colors: ['#6f9a52', '#3e5f38', '#8fae5e'] });
  const snowTex = LL.paintProceduralTexture(512, '#eef3f8', [
    { color: 'rgba(205,220,238,0.55)', count: 60, rMin: 18, rMax: 64 },
    { color: 'rgba(255,255,255,0.7)', count: 50, rMin: 12, rMax: 44 },
  ], { count: 900, size: 1.6, colors: ['#ffffff', '#d7e5f2'] });
  const sandTex = LL.paintProceduralTexture(512, '#d3b982', [
    { color: 'rgba(238,214,158,0.55)', count: 60, rMin: 16, rMax: 54 },
    { color: 'rgba(188,152,96,0.45)', count: 50, rMin: 12, rMax: 42 },
  ], { count: 2400, size: 1.8, colors: ['#eed9a4', '#c4a068', '#fff0c4'] });
  const roadTex = LL.paintProceduralTexture(512, '#93744e', [
    { color: 'rgba(176,144,100,0.55)', count: 70, rMin: 14, rMax: 48 },
    { color: 'rgba(122,96,64,0.55)', count: 60, rMin: 10, rMax: 38 },
  ], { count: 2000, size: 2.4, colors: ['#b08c5c', '#7d6242', '#c8a878', '#8f8578'] }, (ctx, size, rng) => {
    // two worn wheel ruts down the road texture
    for (const rx of [size * 0.3, size * 0.7]) {
      const g = ctx.createLinearGradient(rx - 13, 0, rx + 13, 0);
      g.addColorStop(0, 'rgba(90,68,44,0)'); g.addColorStop(0.5, 'rgba(90,68,44,0.55)');
      g.addColorStop(1, 'rgba(90,68,44,0)');
      ctx.fillStyle = g; ctx.fillRect(rx - 13, 0, 26, size);
    }
    for (let i = 0; i < 90; i++) { // embedded stones
      ctx.fillStyle = 'rgba(150,142,130,0.8)';
      ctx.beginPath(); ctx.ellipse(rng() * size, rng() * size, 2 + rng() * 4, 1.5 + rng() * 3, rng() * 3, 0, 6.2832); ctx.fill();
    }
  });
  const woodTex = LL.paintProceduralTexture(512, '#82603a', [
    { color: 'rgba(112,76,42,0.5)', count: 40, rMin: 16, rMax: 50 },
  ], { count: 500, size: 2, colors: ['#6f4c2a', '#a67c48'] }, (ctx, size, rng) => {
    for (let p = 0; p < 4; p++) { // planks with grain
      const y0 = p * size / 4;
      ctx.fillStyle = 'rgba(60,38,18,0.85)'; ctx.fillRect(0, y0, size, 3);
      for (let i = 0; i < 22; i++) {
        ctx.strokeStyle = 'rgba(84,54,26,' + (0.25 + rng() * 0.4) + ')';
        ctx.lineWidth = 1 + rng() * 1.6;
        ctx.beginPath();
        const yy = y0 + 6 + rng() * (size / 4 - 12);
        ctx.moveTo(0, yy);
        ctx.bezierCurveTo(size * 0.3, yy + (rng() - 0.5) * 7, size * 0.7, yy + (rng() - 0.5) * 7, size, yy);
        ctx.stroke();
      }
    }
  });
  const plasterTex = LL.paintProceduralTexture(512, '#f0e5cb', [
    { color: 'rgba(226,208,174,0.16)', count: 60, rMin: 24, rMax: 90 },
    { color: 'rgba(252,246,230,0.22)', count: 50, rMin: 18, rMax: 70 },
  ], { count: 700, size: 1.6, colors: ['#e8dcc0', '#f8f0dc'] });
  const roofTex = LL.paintProceduralTexture(512, '#9a4a30', [], { count: 1200, size: 2.4, colors: ['#843c26', '#b25c38', '#6e4a3a'] },
    (ctx, size, rng) => { // curved roof tiles in rows
      const rows = 9, cols = 12;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * size / cols, y = r * size / rows;
        const g = ctx.createLinearGradient(x, y, x + size / cols, y);
        g.addColorStop(0, '#7e3620'); g.addColorStop(0.5, '#c05f36'); g.addColorStop(1, '#7e3620');
        ctx.fillStyle = g;
        ctx.fillRect(x + 1, y + 1, size / cols - 2, size / rows - 2);
        ctx.fillStyle = 'rgba(60,24,12,0.55)';
        ctx.fillRect(x, y + size / rows - 4, size / cols, 4);
      }
    });

  // Height canvases -> normal maps for rock / road / wood (normal mapping).
  const rockHeight = document.createElement('canvas'); rockHeight.width = rockHeight.height = 256;
  {
    const ctx = rockHeight.getContext('2d');
    const img = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const v = LL.fbmNoise(x / 256 * 10, y / 256 * 10, 5) * 255;
      const i = (y * 256 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const rockNormal = LL.heightCanvasToNormalMap(rockHeight, 2.4);
  const groundNormal = LL.heightCanvasToNormalMap(rockHeight, 1.1);
  const roughHigh = LL.makeRoughnessMap(128, 225, 60);
  const roughMid = LL.makeRoughnessMap(128, 165, 90);

  const std = (opts) => new THREE.MeshStandardMaterial(opts);
  LL.tex = { grassTex, rockTex, mossTex, snowTex, sandTex, roadTex, woodTex, plasterTex, roofTex };
  LL.mat = {
    grassDetail: std({ map: grassTex, roughness: 1, roughnessMap: roughHigh }),
    rock: std({ map: rockTex, normalMap: rockNormal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.96, roughnessMap: roughHigh }),
    mossRock: std({ map: mossTex, normalMap: rockNormal, roughness: 1 }),
    snow: std({ map: snowTex, roughness: 0.62, roughnessMap: roughMid }),
    sand: std({ map: sandTex, normalMap: groundNormal, roughness: 0.9 }),
    road: std({ map: roadTex, color: 0xcbb490, normalMap: groundNormal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1, roughnessMap: roughHigh, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }),
    wood: std({ map: woodTex, normalMap: groundNormal, roughness: 0.82, roughnessMap: roughMid }),
    woodDark: std({ map: woodTex, color: 0x9a7a58, roughness: 0.88 }),
    plaster: std({ map: plasterTex, roughness: 0.94 }),
    plasterWarm: std({ map: plasterTex, color: 0xf2cf9e, roughness: 0.94 }),
    plasterRose: std({ map: plasterTex, color: 0xeec4ae, roughness: 0.94 }),
    roof: std({ map: roofTex, color: 0xb98a72, normalMap: groundNormal, roughness: 0.85 }),
    roofSlate: std({ map: roofTex, color: 0x7e8aa0, roughness: 0.8 }),
    stone: std({ map: rockTex, color: 0xcfc8ba, normalMap: rockNormal, roughness: 0.95 }),
    trunk: std({ map: woodTex, color: 0x8a6a4c, roughness: 1 }),
    // Clearcoat flake paint for the boat hull and lantern metal (MeshPhysicalMaterial).
    boatPaint: new THREE.MeshPhysicalMaterial({ color: 0x1f6f7a, roughness: 0.32, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.18, roughnessMap: roughMid }),
    lanternMetal: new THREE.MeshPhysicalMaterial({ color: 0xc98a34, roughness: 0.35, metalness: 0.35,
      clearcoat: 0.7, clearcoatRoughness: 0.25 }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.28, metalness: 0.9 }),
    windowGlow: new THREE.MeshStandardMaterial({ color: 0x442200, emissive: 0xffb347, emissiveIntensity: 2.3 }),
    beaconFlame: new THREE.MeshStandardMaterial({ color: 0x331a00, emissive: 0xff9a2e, emissiveIntensity: 3.2 }),
    shard: new THREE.MeshStandardMaterial({ color: 0x14506b, emissive: 0x2fb9e8, emissiveIntensity: 1.15, roughness: 0.2 }),
  };
  LL.glowTexture = LL.makeSoftDiscTexture('rgba(255,220,160,1)', 'rgba(255,150,50,0.35)');
  LL.smokeTexture = LL.makeSoftDiscTexture('rgba(235,232,228,0.55)', 'rgba(200,198,196,0.22)');
  LL.cloudTexture = LL.makeSoftDiscTexture('rgba(255,252,248,0.85)', 'rgba(255,240,225,0.32)');
};
