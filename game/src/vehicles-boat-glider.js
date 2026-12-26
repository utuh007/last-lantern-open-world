// vehicles-boat-glider.js — the courier's sailboat (clearcoat-flake painted
// hull, cloth sail, wake ripples) and the canvas glider (banking flight, wind
// lift, speed trails). Both are real traversal modes, not decorations.
'use strict';

LL.buildSailboat = function () {
  const boat = new THREE.Group();
  boat.name = 'courierSailboatClearcoatHull';
  // Hull from a lathe-like profile: scaled, tapered box segments read as planking.
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-3.4, 0);
  hullShape.quadraticCurveTo(-3.1, -1.25, -1.2, -1.45);
  hullShape.lineTo(1.9, -1.45);
  hullShape.quadraticCurveTo(3.3, -1.1, 3.9, 0.55);
  hullShape.lineTo(3.55, 0.95);
  hullShape.lineTo(-3.15, 0.95);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 2.5, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 0.5, bevelSegments: 2, steps: 1,
  });
  hullGeo.translate(0, 0, -1.25);
  const hull = new THREE.Mesh(hullGeo, LL.mat.wood); // wooden plank hull
  hull.castShadow = true;
  boat.add(hull);
  // painted teal strake + plank seams along both hull sides
  for (const side of [-1, 1]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.34, 0.1), LL.mat.boatPaint);
    strake.position.set(0.1, 0.62, side * 1.72);
    boat.add(strake);
    for (const py of [-0.15, -0.62, -1.05]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.07, 0.06), LL.mat.woodDark);
      seam.position.set(-0.1, py, side * (1.62 + py * 0.18));
      boat.add(seam);
    }
  }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.24, 3.35), LL.mat.wood);
  trim.position.y = 0.98;
  boat.add(trim);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.16, 2.7), LL.mat.wood);
  deck.position.y = 0.82; deck.receiveShadow = true;
  boat.add(deck);
  for (const bx of [-1.9, 0.4, 2.2]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 2.5), LL.mat.woodDark);
    bench.position.set(bx, 1.12, 0);
    boat.add(bench);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8), LL.mat.woodDark);
  mast.position.set(0.55, 4.6, 0); mast.castShadow = true;
  boat.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 6), LL.mat.woodDark);
  boom.rotation.z = Math.PI / 2 - 0.1;
  boom.position.set(-1.45, 1.85, 0);
  boat.add(boom);
  // Triangular cloth sail with a painted amber sun.
  const sailCanvas = document.createElement('canvas'); sailCanvas.width = sailCanvas.height = 256;
  const sctx = sailCanvas.getContext('2d');
  sctx.fillStyle = '#f4e8cc'; sctx.fillRect(0, 0, 256, 256);
  sctx.fillStyle = '#c65a1e';
  sctx.beginPath(); sctx.arc(96, 150, 54, 0, 6.2832); sctx.fill();
  sctx.fillStyle = '#8a3a12'; // lantern diamond at the sun's heart
  sctx.beginPath();
  sctx.moveTo(96, 112); sctx.lineTo(122, 150); sctx.lineTo(96, 188); sctx.lineTo(70, 150);
  sctx.closePath(); sctx.fill();
  sctx.strokeStyle = 'rgba(150,110,60,0.5)'; sctx.lineWidth = 3;
  for (let i = 1; i < 6; i++) { sctx.beginPath(); sctx.moveTo(0, i * 43); sctx.lineTo(256, i * 43); sctx.stroke(); }
  const sailTex = new THREE.CanvasTexture(sailCanvas);
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0.55, 8.15, 0,  0.55, 1.95, 0,  -3.35, 2.25, 0,
  ], 3));
  sailGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 2));
  sailGeo.setIndex([0, 1, 2]);
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({
    map: sailTex, side: THREE.DoubleSide, roughness: 0.9,
    emissive: 0x66502a, emissiveIntensity: 0.22, // cloth translucency approximation
  }));
  sail.castShadow = true;
  boat.add(sail);
  const jibGeo = new THREE.BufferGeometry();
  jibGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0.55, 7.6, 0,  0.55, 1.95, 0,  3.55, 1.35, 0,
  ], 3));
  jibGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 2));
  jibGeo.setIndex([0, 1, 2]);
  jibGeo.computeVertexNormals();
  const jib = new THREE.Mesh(jibGeo, sail.material);
  boat.add(jib);
  // standing rigging: forestay + backstay ropes masthead to bow/stern
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x3a2c1c });
  for (const [tx, ty] of [[3.7, 1.1], [-3.3, 1.2]]) {
    const from = new THREE.Vector3(0.55, 8.2, 0), to = new THREE.Vector3(tx, ty, 0);
    const len = from.distanceTo(to);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 5), ropeMat);
    rope.position.copy(from).lerp(to, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    boat.add(rope);
  }
  // Stern lantern + cargo crates lashed on deck.
  const sternLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), LL.mat.beaconFlame.clone());
  sternLamp.material.emissiveIntensity = 2;
  sternLamp.position.set(-3.35, 2.1, 0);
  boat.add(sternLamp);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: LL.glowTexture, transparent: true, opacity: 0.6, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffb347,
  }));
  lampGlow.scale.set(4.2, 4.2, 1); lampGlow.position.copy(sternLamp.position);
  boat.add(lampGlow);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), LL.mat.wood);
  crate.position.set(-2.5, 1.48, 0.6); crate.castShadow = true;
  boat.add(crate);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 1.1, 10), LL.mat.woodDark);
  barrel.position.set(-2.45, 1.45, -0.75);
  boat.add(barrel);
  // foam wake trailing the hull (fades with speed in the boat update)
  const wakeGeo = new THREE.BufferGeometry();
  wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -3.2, 0, -1.15, -3.2, 0, 1.15, -17, 0, -4.6,
    -3.2, 0, 1.15, -17, 0, 4.6, -17, 0, -4.6,
  ], 3));
  wakeGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0], 2));
  wakeGeo.computeVertexNormals();
  const wake = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({
    map: LL.smokeTexture, transparent: true, opacity: 0.34, depthWrite: false,
    color: 0xeaf6ff, side: THREE.DoubleSide,
  }));
  wake.position.y = -0.28;
  wake.renderOrder = 2;
  boat.add(wake);
  boat.userData = { sail, jib, sternLamp, lampGlow, wake };
  return boat;
};

LL.buildCanvasGlider = function () {
  const glider = new THREE.Group();
  glider.name = 'canvasWingGlider';
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xe8a33c, roughness: 0.8, side: THREE.DoubleSide,
    emissive: 0x5a3410, emissiveIntensity: 0.3, // wing translucency approximation
  });
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.5);
  wingShape.quadraticCurveTo(3.4, 1.1, 5.6, -0.9);
  wingShape.quadraticCurveTo(2.8, -0.55, 0, -1.15);
  wingShape.quadraticCurveTo(-2.8, -0.55, -5.6, -0.9);
  wingShape.quadraticCurveTo(-3.4, 1.1, 0, 1.5);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 10);
  wingGeo.rotateX(-Math.PI / 2);
  const wing = new THREE.Mesh(wingGeo, wingMat);
  wing.castShadow = true;
  glider.add(wing);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2e6f7a, side: THREE.DoubleSide, roughness: 0.8 });
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 0.5), stripeMat);
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(0, 0.03, 0.55);
  glider.add(stripe);
  const sparGeo = new THREE.CylinderGeometry(0.05, 0.05, 11, 6);
  const spar = new THREE.Mesh(sparGeo, LL.mat.woodDark);
  spar.rotation.z = Math.PI / 2;
  spar.position.z = 0.35;
  glider.add(spar);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), LL.mat.woodDark);
    strut.position.set(1.5 * side, -0.75, 0.1);
    strut.rotation.z = 0.62 * side;
    glider.add(strut);
    const tipLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), LL.mat.beaconFlame.clone());
    tipLamp.material.emissiveIntensity = 2.2;
    tipLamp.position.set(5.55 * side, 0, -0.85);
    glider.add(tipLamp);
  }
  const harness = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 1.5), LL.mat.woodDark);
  harness.position.set(0, -1.35, 0);
  glider.add(harness);
  glider.visible = false;
  return glider;
};

// Glider racks at high places: interact to launch into the wind.
LL.buildGliderRacks = function (scene) {
  LL.gliderRacks = [];
  const spots = [[238, -104], [92, -72], [-128, 18], [288, -208]];
  for (const [x, z] of spots) {
    const gy = LL.heightAt(x, z);
    const rack = new THREE.Group();
    for (const side of [-2.2, 2.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.6, 6), LL.mat.woodDark);
      post.position.set(side, 1.3, 0); post.castShadow = true;
      rack.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.4, 6), LL.mat.wood);
    bar.rotation.z = Math.PI / 2; bar.position.y = 2.6;
    rack.add(bar);
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.7),
      new THREE.MeshStandardMaterial({ color: 0xe8a33c, side: THREE.DoubleSide, roughness: 0.85 }));
    wing.rotation.x = -0.5; wing.position.y = 2.75; wing.castShadow = true;
    rack.add(wing);
    rack.position.set(x, gy, z);
    rack.rotation.y = LL.rand() * 6.28;
    scene.add(rack);
    LL.gliderRacks.push({ x, z, y: gy });
  }
};
