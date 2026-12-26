// character-courier.js — the courier character (cloak, satchel, glowing lantern
// on a staff), procedural walk/run/jump animation with weight, fresnel rim-light
// shell, speed-trail motion-blur approximation, and the villager body builder.
'use strict';

// Fresnel rim-light shell: additive back-face halo whose strength follows view angle.
LL.addFresnelRimLight = function (mesh, color, power) {
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power || 2.6 } },
    vertexShader: [
      'varying vec3 vNormal; varying vec3 vView;',
      'void main(){',
      ' vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      ' vNormal = normalize(normalMatrix * normal);',
      ' vView = normalize(-mv.xyz);',
      ' gl_Position = projectionMatrix * mv; }',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vNormal; varying vec3 vView;',
      'uniform vec3 uColor; uniform float uPower;',
      'void main(){',
      ' float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), uPower);',
      ' gl_FragColor = vec4(uColor, rim * 0.85); }',
    ].join('\n'),
  });
  const shell = new THREE.Mesh(mesh.geometry, rimMat);
  shell.scale.setScalar(1.06);
  mesh.add(shell);
  return shell;
};

LL.buildCourierCharacter = function () {
  const courier = new THREE.Group();
  courier.name = 'courierWithLanternStaff';
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98a5e, roughness: 0.65 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x0f7285, roughness: 0.85 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 0.8 });

  const hips = new THREE.Group(); hips.position.y = 1.02; courier.add(hips);
  // fitted jacket torso (no cone dress): chest, waist, open front panel
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.92, 12), cloakMat);
  torso.scale.z = 0.78;
  torso.position.y = 0.5; torso.castShadow = true;
  hips.add(torso);
  LL.addFresnelRimLight(torso, 0xffc98a, 2.8);
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.78, 0.1), tunicMat);
  shirt.position.set(0, 0.52, 0.26); hips.add(shirt);
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.3, 12),
    new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.9 }));
  pelvis.scale.z = 0.8; pelvis.position.y = 0.02; hips.add(pelvis);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.15, 12), bootMat);
  belt.scale.z = 0.82; belt.position.y = 0.16; hips.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.07), LL.mat.goldTrim);
  buckle.position.set(0, 0.16, 0.32); hips.add(buckle);
  // short cape panel behind shoulders only — legs stay fully visible
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.8, 4, 3),
    new THREE.MeshStandardMaterial({ color: 0x0f7285, roughness: 0.9, side: THREE.DoubleSide }));
  cloak.position.set(0, 0.42, -0.34);
  cloak.rotation.x = 0.22;
  cloak.castShadow = true;
  hips.add(cloak);
  // parcel satchel on the back — the courier's trade, always visible
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xa9743c, roughness: 0.85 }));
  satchel.position.set(0, 0.58, -0.5);
  satchel.castShadow = true;
  hips.add(satchel);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 0.9 }));
  parcel.position.set(0, 1.1, -0.5); parcel.rotation.z = 0.14;
  hips.add(parcel);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.05), bootMat);
  strap.position.set(0, 0.55, 0.33); strap.rotation.z = 0.62;
  hips.add(strap);

  const headGroup = new THREE.Group(); headGroup.position.y = 1.18; hips.add(headGroup);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 13), skin);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 0.32; head.castShadow = true;
  headGroup.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 11, 0, Math.PI * 2, 0, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.95 }));
  hair.scale.set(0.95, 1.05, 1);
  hair.position.set(0, 0.38, -0.03);
  headGroup.add(hair);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x241812 });
  for (const ex of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), eyeMat);
    eye.position.set(ex, 0.34, 0.27);
    headGroup.add(eye);
  }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xe05a2b, roughness: 0.9 }));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.02;
  headGroup.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xe05a2b, roughness: 0.9, side: THREE.DoubleSide }));
  scarfTail.position.set(0.18, -0.32, -0.34); scarfTail.rotation.x = 0.4;
  headGroup.add(scarfTail);

  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.38 * side, 0.88, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.62, 9), cloakMat);
    upper.position.y = -0.3; upper.castShadow = true;
    shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -0.6; shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.55, 8), skin);
    fore.position.y = -0.26;
    elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 7), skin);
    hand.position.y = -0.56;
    elbow.add(hand);
    hips.add(shoulder);
    return { shoulder, elbow };
  }
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(0.22 * side, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.58, 8),
      new THREE.MeshStandardMaterial({ color: 0x6a5138, roughness: 0.9 }));
    thigh.position.y = -0.29; thigh.castShadow = true;
    hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.58; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.52, 8), bootMat);
    shin.position.y = -0.26;
    knee.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.42), bootMat);
    boot.position.set(0, -0.52, 0.09);
    knee.add(boot);
    courier.add(hip);
    hip.position.y = 1.02;
    return { hip, knee };
  }
  const armL = buildArm(-1), armR = buildArm(1);
  const legL = buildLeg(-1), legR = buildLeg(1);

  // Lantern staff in the right hand: emissive flame + glow sprite + real point light.
  const staff = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.5, 7), LL.mat.woodDark);
  pole.position.y = 0.55;
  staff.add(pole);
  const cageMat = LL.mat.lanternMetal.clone();
  cageMat.transparent = true; cageMat.opacity = 0.32; cageMat.side = THREE.DoubleSide;
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.62, 6, 1, true), cageMat);
  cage.position.y = 1.62;
  staff.add(cage);
  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), LL.mat.beaconFlame.clone());
  flame.material.emissiveIntensity = 3.6;
  flame.material.color.setHex(0xffb347);
  flame.position.y = 1.62;
  staff.add(flame);
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 6), LL.mat.lanternMetal);
  capTop.position.y = 2.08;
  staff.add(capTop);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: LL.glowTexture, transparent: true, opacity: 0.75, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffb347,
  }));
  glow.scale.set(4.6, 4.6, 1); glow.position.y = 1.62;
  staff.add(glow);
  const lanternLight = new THREE.PointLight(0xffa63e, 0.85, 30, 1.6);
  lanternLight.position.y = 1.62;
  staff.add(lanternLight);
  staff.position.set(0.34, -0.56, 0.22); // lantern rides beside the body, glow visible
  staff.rotation.x = 0.12; staff.rotation.z = -0.14;
  armR.elbow.add(staff);

  // Speed-trail ghosts: per-object motion-blur approximation at sprint / glide.
  LL.speedTrails = [];
  for (let i = 0; i < 5; i++) {
    const ghost = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 8),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, depthWrite: false }));
    ghost.visible = false;
    courier.add(ghost);
    LL.speedTrails.push(ghost);
  }

  courier.scale.setScalar(1.24); // reads clearly at third-person distance
  courier.userData = { hips, headGroup, armL, armR, legL, legR, cloak, scarfTail, flame, glow, lanternLight, staff };
  return courier;
};

// Procedural locomotion: weighted bob, arm swing, cloak and scarf flutter.
LL.animateCourier = function (courier, speed, grounded, time, dt) {
  const u = courier.userData;
  const runBlend = LL.clamp(speed / 9, 0, 1.25);
  LL.courierAnimPhase = (LL.courierAnimPhase || 0) + dt * (2.2 + speed * 1.35);
  const ph = LL.courierAnimPhase;
  const swing = Math.sin(ph) * 0.75 * runBlend;
  if (grounded) {
    u.legL.hip.rotation.x = swing;
    u.legR.hip.rotation.x = -swing;
    u.legL.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 1.05 * runBlend;
    u.legR.knee.rotation.x = Math.max(0, Math.cos(ph)) * 1.05 * runBlend;
    u.armL.shoulder.rotation.x = -swing * 0.85;
    u.armR.shoulder.rotation.x = -0.42 + swing * 0.22; // staff arm stays raised
    u.armL.elbow.rotation.x = -0.5 - runBlend * 0.5;
    u.armR.elbow.rotation.x = -0.85;
    u.hips.position.y = 1.02 + Math.abs(Math.cos(ph)) * 0.09 * runBlend
      + Math.sin(time * 1.7) * 0.012 * (1 - runBlend);
    u.hips.rotation.z = Math.sin(ph) * 0.045 * runBlend;
    u.hips.rotation.x = runBlend * 0.13; // lean into the run: movement with weight
  } else {
    u.legL.hip.rotation.x = -0.55; u.legR.hip.rotation.x = 0.4;
    u.legL.knee.rotation.x = 0.9; u.legR.knee.rotation.x = 0.35;
    u.armL.shoulder.rotation.x = -2.4; u.armR.shoulder.rotation.x = -0.7;
    u.hips.rotation.x = 0.08;
  }
  u.cloak.rotation.x = 0.22 + runBlend * 0.55 + Math.sin(time * 3.1) * 0.06;
  u.scarfTail.rotation.x = 0.4 + runBlend * 0.9 + Math.sin(time * 5.2) * 0.16;
  u.flame.scale.setScalar(1 + Math.sin(time * 11) * 0.13 + Math.sin(time * 23) * 0.06);
  u.glow.material.opacity = 0.55 + 0.3 * (1 - LL.skyState.dayFactor) + Math.sin(time * 9) * 0.07;
  u.lanternLight.intensity = 0.55 + 1.15 * (1 - LL.skyState.dayFactor);
  LL.speedTrails.forEach((ghost, i) => {
    const active = speed > 11;
    ghost.visible = active;
    if (active) {
      ghost.position.set(0, 1.15, -0.7 - i * 0.85);
      ghost.rotation.x = Math.PI / 2 + 0.25;
      ghost.material.opacity = 0.13 * (1 - i / 5) * LL.clamp((speed - 11) / 9, 0, 1);
    }
  });
};

// Simple villager body reused by NPCs (varied tunic colours, basket or staff).
LL.buildVillager = function (tunicColor, hatColor) {
  const npc = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98a5e, roughness: 0.7 });
  const tunic = new THREE.MeshStandardMaterial({ color: tunicColor, roughness: 0.9 });
  const body = new THREE.Group(); body.position.y = 1.0; npc.add(body);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.9, 11), tunic);
  torso.scale.z = 0.78; torso.position.y = 0.48; torso.castShadow = true;
  body.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 11),
    new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 0.9 }));
  belt.scale.z = 0.82; belt.position.y = 0.1; body.add(belt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 11), skin);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 1.28; head.castShadow = true;
  body.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, 1.45),
    new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.95 }));
  hair.position.set(0, 1.34, -0.02); body.add(hair);
  const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.9 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.07, 14), hatMat);
  brim.position.y = 1.47; body.add(brim);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.34, 12), hatMat);
  hat.position.y = 1.64; body.add(hat);
  const armGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.85, 8);
  armGeo.translate(0, -0.42, 0);
  const armL = new THREE.Mesh(armGeo, tunic); armL.position.set(-0.4, 0.82, 0); body.add(armL);
  const armR = new THREE.Mesh(armGeo, tunic); armR.position.set(0.4, 0.82, 0); body.add(armR);
  const legGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.95, 8);
  legGeo.translate(0, -0.47, 0);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 0.9 });
  const legL = new THREE.Mesh(legGeo, legMat); legL.position.set(-0.19, 1.0, 0); npc.add(legL);
  const legR = new THREE.Mesh(legGeo, legMat); legR.position.set(0.19, 1.0, 0); npc.add(legR);
  for (const leg of [legL, legR]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.38), legMat);
    boot.position.set(0, -0.93, 0.08); leg.add(boot);
  }
  npc.userData = { armL, armR, legL, legR, body };
  return npc;
};
LL.animateVillagerWalk = function (npc, phase) {
  const u = npc.userData;
  const s = Math.sin(phase) * 0.55;
  u.legL.rotation.x = s; u.legR.rotation.x = -s;
  u.armL.rotation.x = -s * 0.8; u.armR.rotation.x = s * 0.8;
  u.body.position.y = 1.0 + Math.abs(Math.cos(phase)) * 0.05;
};
