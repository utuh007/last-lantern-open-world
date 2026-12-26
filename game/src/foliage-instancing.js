// foliage-instancing.js — GPU instancing for the whole living layer: alpha-cut
// leaf-card trees (broadleaf + pine), grass tufts, flowers, displaced rocks and
// road lanterns. Leaf material fakes subsurface translucency with a warm
// backlight emissive term that follows the sun (approximation, labelled as such).
'use strict';

LL.treeColliders = [];

// Leaf-card material: alphaTest cut-out foliage + translucency approximation.
LL.createLeafTranslucencyMaterial = function (tex, tint) {
  const mat = new THREE.MeshLambertMaterial({
    map: tex, alphaTest: 0.42, side: THREE.DoubleSide, color: tint,
    emissive: 0x1c3010, emissiveIntensity: 0.16,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDirLeaf = { value: new THREE.Vector3(0, 1, 0) };
    mat.userData.shader = shader;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunDirLeaf;')
      .replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
        // subsurface-scattering approximation: leaves glow when backlit by the sun
        'totalEmissiveRadiance += vec3(0.3, 0.42, 0.12) * pow(max(dot(normalize(vViewPosition), uSunDirLeaf), 0.0), 2.0) * 0.16;');
  };
  return mat;
};

LL.scatterPointOnLand = function (opts) {
  for (let tries = 0; tries < 40; tries++) {
    const x = LL.randRange(-430, 430), z = LL.randRange(-400, 400);
    const h = LL.heightAt(x, z);
    if (h < (opts.minH || 2.6) || h > (opts.maxH || 52)) continue;
    const n = LL.groundNormalAt(x, z);
    if (n.y < (opts.minNormalY || 0.82)) continue;
    let bad = false;
    for (const v of LL.VILLAGES) if (Math.hypot(x - v.x, z - v.z) < 47) { bad = true; break; }
    if (bad) continue;
    let roadD = 1e9;
    for (const p of LL.roadSamples) {
      const dd = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (dd < roadD) roadD = dd;
    }
    if (roadD < (opts.roadClear || 12) * (opts.roadClear || 12)) continue;
    if (opts.near && Math.hypot(x - opts.near[0], z - opts.near[1]) > opts.near[2]) continue;
    return { x, z, h };
  }
  return null;
};

LL.buildInstancedTrees = function (scene) {
  const broadTex = LL.makeLeafCardTexture('#356324', '#5d8f3a');
  const pineTex = LL.makeLeafCardTexture('#1f4630', '#38663f');
  const autumnTex = LL.makeLeafCardTexture('#9a551f', '#c07f2e');
  LL.leafMaterials = [
    LL.createLeafTranslucencyMaterial(broadTex, 0xffffff),
    LL.createLeafTranslucencyMaterial(pineTex, 0xe8f2e2),
    LL.createLeafTranslucencyMaterial(autumnTex, 0xffffff),
  ];
  // crossed alpha-cut cards = one canopy; instanced hundreds of times
  const canopyGeos = [];
  for (let i = 0; i < 3; i++) { // wide lower canopy layer
    const g = new THREE.PlaneGeometry(6.4, 5.6);
    g.rotateY(i * Math.PI / 3);
    g.translate(0, 4.1, 0);
    canopyGeos.push(g);
  }
  for (let i = 0; i < 3; i++) { // smaller crown layer: trees read layered, not discs
    const g = new THREE.PlaneGeometry(4.3, 4.1);
    g.rotateY(i * Math.PI / 3 + 0.5);
    g.translate(0, 6.3, 0);
    canopyGeos.push(g);
  }
  const canopyGeo = LL.mergeGeometriesSimple(canopyGeos);
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.58, 5.6, 7);
  trunkGeo.translate(0, 2.8, 0);

  const kinds = [
    { mat: LL.leafMaterials[0], count: 380, scale: [0.85, 1.5], opts: { maxH: 40 } },
    { mat: LL.leafMaterials[1], count: 340, scale: [0.9, 1.7], opts: { maxH: 58, near: [55, -60, 330] } },
    { mat: LL.leafMaterials[2], count: 130, scale: [0.8, 1.3], opts: { maxH: 34, near: [145, 135, 300] } },
  ];
  const dummy = new THREE.Object3D();
  let totalTrunks = 0;
  const placements = kinds.map((k) => {
    const list = [];
    for (let i = 0; i < k.count; i++) {
      const p = LL.scatterPointOnLand(k.opts);
      if (p) list.push(p);
    }
    totalTrunks += list.length;
    return list;
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, LL.mat.trunk, totalTrunks);
  trunks.castShadow = true; trunks.name = 'instancedTreeTrunks';
  let ti = 0;
  kinds.forEach((kind, ki) => {
    const canopy = new THREE.InstancedMesh(canopyGeo, kind.mat, placements[ki].length);
    canopy.castShadow = true;
    canopy.name = 'instancedAlphaCutCanopy' + ki;
    placements[ki].forEach((p, i) => {
      const s = LL.randRange(kind.scale[0], kind.scale[1]);
      dummy.position.set(p.x, p.h - 0.25, p.z);
      dummy.rotation.set(0, LL.rand() * 6.28, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      canopy.setMatrixAt(i, dummy.matrix);
      trunks.setMatrixAt(ti++, dummy.matrix);
      LL.treeColliders.push({ x: p.x, z: p.z, r: 0.8 * s });
    });
    scene.add(canopy);
  });
  scene.add(trunks);
};

// Minimal geometry merge (positions/normals/uvs/index) for crossed cards.
LL.mergeGeometriesSimple = function (geos) {
  let vTotal = 0, iTotal = 0;
  geos.forEach((g) => { vTotal += g.attributes.position.count; iTotal += g.index.count; });
  const pos = new Float32Array(vTotal * 3), nor = new Float32Array(vTotal * 3);
  const uv = new Float32Array(vTotal * 2), idx = new Uint32Array(iTotal);
  let vo = 0, io = 0;
  geos.forEach((g) => {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    uv.set(g.attributes.uv.array, vo * 2);
    for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
    vo += g.attributes.position.count; io += g.index.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
};

LL.buildInstancedGrassAndFlowers = function (scene) {
  const bladeTex = LL.makeLeafCardTexture('#4d7a34', '#6f9c46');
  const tuftGeo = LL.mergeGeometriesSimple([0, 1, 2].map((i) => {
    const g = new THREE.PlaneGeometry(1.25, 1.05);
    g.rotateY(i * Math.PI / 3); g.translate(0, 0.46, 0);
    return g;
  }));
  const grassMat = new THREE.MeshLambertMaterial({
    map: bladeTex, alphaTest: 0.4, side: THREE.DoubleSide, emissive: 0x1e3310, emissiveIntensity: 0.3,
  });
  const COUNT = 5200;
  const grass = new THREE.InstancedMesh(tuftGeo, grassMat, COUNT);
  grass.name = 'instancedGrassTufts';
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < COUNT; i++) {
    const p = LL.scatterPointOnLand({ maxH: 46, roadClear: 5.2 });
    if (!p) continue;
    dummy.position.set(p.x, p.h - 0.08, p.z);
    dummy.rotation.set(0, LL.rand() * 6.28, 0);
    dummy.scale.setScalar(LL.randRange(0.38, 0.78));
    dummy.updateMatrix();
    grass.setMatrixAt(placed++, dummy.matrix);
  }
  grass.count = placed;
  scene.add(grass);
  LL.grassMesh = grass;

  const flowerGeo = new THREE.SphereGeometry(0.12, 6, 5);
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.6, emissiveIntensity: 0.12 });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, 850);
  flowers.name = 'instancedMeadowFlowers';
  const palette = [0xff8fb2, 0xffd24d, 0xc49aff, 0xff7a5c, 0xffffff].map((c) => new THREE.Color(c));
  let fp = 0;
  for (let i = 0; i < 850; i++) {
    const p = LL.scatterPointOnLand({ maxH: 38, roadClear: 5.4 });
    if (!p) continue;
    dummy.position.set(p.x, p.h + 0.3, p.z);
    dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(LL.randRange(0.7, 1.2));
    dummy.updateMatrix();
    flowers.setMatrixAt(fp, dummy.matrix);
    flowers.setColorAt(fp, palette[(LL.rand() * palette.length) | 0]);
    fp++;
  }
  flowers.count = fp;
  scene.add(flowers);
};

LL.buildInstancedRocks = function (scene) {
  // displaced icosahedron: high-detail procedural rock (photoscanned substitute)
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = LL.fbmNoise(v.x * 2.1 + 5, v.y * 2.1 + v.z, 3);
    v.multiplyScalar(0.78 + n * 0.55);
    v.y *= 0.78;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(geo, LL.mat.rock, 430);
  rocks.castShadow = true; rocks.receiveShadow = true;
  rocks.name = 'instancedDisplacedRocks';
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < 430; i++) {
    const p = LL.scatterPointOnLand({ minH: 0.6, maxH: 88, minNormalY: 0.3, roadClear: 7 });
    if (!p) continue;
    const s = LL.randRange(0.5, 3.4) * (p.h > 40 ? 1.7 : 1);
    dummy.position.set(p.x, p.h + s * 0.18, p.z);
    dummy.rotation.set(LL.rand() * 0.6, LL.rand() * 6.28, LL.rand() * 0.6);
    dummy.scale.set(s, s * LL.randRange(0.6, 1), s);
    dummy.updateMatrix();
    rocks.setMatrixAt(placed++, dummy.matrix);
    if (s > 1.6) LL.treeColliders.push({ x: p.x, z: p.z, r: s * 0.85 });
  }
  rocks.count = placed;
  scene.add(rocks);
};

// Road lanterns on wooden posts: instanced posts + emissive heads + glow sprites.
LL.buildInstancedRoadLanterns = function (scene) {
  const spots = [];
  for (const road of LL.ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.floor(len / 46);
      for (let s = 1; s <= n; s++) {
        const t = s / (n + 1);
        const x = LL.lerp(ax, bx, t), z = LL.lerp(az, bz, t);
        const side = (s % 2 === 0) ? 1 : -1;
        const dx = (bx - ax) / len, dz = (bz - az) / len;
        spots.push([x - dz * 5.4 * side, z + dx * 5.4 * side]);
      }
    }
  }
  const postGeo = new THREE.CylinderGeometry(0.11, 0.15, 3.4, 6);
  postGeo.translate(0, 1.7, 0);
  const posts = new THREE.InstancedMesh(postGeo, LL.mat.woodDark, spots.length);
  posts.castShadow = true; posts.name = 'instancedLanternPosts';
  const headGeo = new THREE.BoxGeometry(0.52, 0.62, 0.52);
  headGeo.translate(0, 3.55, 0);
  LL.lanternHeadMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a2408, emissive: 0xffa63e, emissiveIntensity: 0.7,
  });
  const heads = new THREE.InstancedMesh(headGeo, LL.lanternHeadMaterial, spots.length);
  heads.name = 'instancedLanternHeadsEmissive';
  const dummy = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    const h = LL.heightAt(x, z);
    dummy.position.set(x, h - 0.1, z);
    dummy.rotation.set(0, LL.rand() * 6.28, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    heads.setMatrixAt(i, dummy.matrix);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: LL.glowTexture, transparent: true, opacity: 0.25, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xffb347,
    }));
    glow.scale.set(4.6, 4.6, 1);
    glow.position.set(x, h + 3.55, z);
    scene.add(glow);
    LL.lanternGlowSprites.push(glow);
  });
  scene.add(posts); scene.add(heads);
};
