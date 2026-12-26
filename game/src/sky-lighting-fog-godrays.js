// sky-lighting-fog-godrays.js — gradient sky dome with sun disc, ACES filmic
// tone mapping, soft directional shadows that follow the courier (two-range
// cascade approximation), layered volumetric valley fog, god-ray light shafts,
// procedural clouds and the full day/night cycle.
'use strict';

LL.applyAcesFilmicToneMapping = function (renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;   // ACES filmic tone mapping
  renderer.toneMappingExposure = 1.07;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;     // soft shadows
};

LL.skyState = { timeOfDay: 16.65, sunDir: new THREE.Vector3(0, 1, 0), dayFactor: 1 };

LL.buildSkyDomeWithSun = function (scene) {
  const geo = new THREE.SphereGeometry(1500, 32, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3a6ea8) },
      horizonColor: { value: new THREE.Color(0xf6c98a) },
      groundColor: { value: new THREE.Color(0x2c3a4a) },
      sunDirection: { value: new THREE.Vector3(0, 1, 0) },
      sunColor: { value: new THREE.Color(0xffd9a0) },
      uDay: { value: 1 },
    },
    vertexShader: [
      'varying vec3 vDir;',
      'void main(){ vDir = normalize(position);',
      ' gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vDir;',
      'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 groundColor;',
      'uniform vec3 sunDirection; uniform vec3 sunColor; uniform float uDay;',
      'float skyHash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }',
      'void main(){',
      ' float h = clamp(vDir.y, -1.0, 1.0);',
      ' vec3 col = h > 0.0 ? mix(horizonColor, topColor, pow(h, 0.48))',
      '                     : mix(horizonColor, groundColor, pow(-h, 0.6));',
      ' col = mix(col, horizonColor * 1.06, exp(-abs(h) * 9.0) * 0.55);', // horizon haze band
      ' float sunAmt = max(dot(normalize(vDir), normalize(sunDirection)), 0.0);',
      ' col += sunColor * (pow(sunAmt, 600.0) * 3.4 + pow(sunAmt, 90.0) * 0.55',
      '                  + pow(sunAmt, 8.0) * 0.22);', // disc + corona + warm wash
      ' vec3 cell = floor(normalize(vDir) * 220.0);',
      ' float star = step(0.9985, skyHash(cell)) * smoothstep(0.04, 0.3, h);',
      ' col += vec3(0.9, 0.95, 1.0) * star * (1.0 - uDay) * 0.85;', // night stars
      ' gl_FragColor = vec4(col, 1.0); }',
    ].join('\n'),
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.name = 'gradientSkyDomeWithSunDisc';
  scene.add(dome);
  LL.skyDome = dome;
  return dome;
};

LL.buildSunAndAmbientLights = function (scene) {
  const hemi = new THREE.HemisphereLight(0xbdd8f2, 0x55663f, 0.52);
  scene.add(hemi);
  // Near cascade: tight shadow camera that follows the courier (crisp soft shadows).
  const sun = new THREE.DirectionalLight(0xffe3b0, 1.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -125; sun.shadow.camera.right = 125;
  sun.shadow.camera.top = 125; sun.shadow.camera.bottom = -125;
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 720;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.45; sun.shadow.radius = 5;
  scene.add(sun); scene.add(sun.target);
  // Far cascade approximation: a second, wider, shadowless warm fill so distant
  // landmarks keep directional modelling beyond the near shadow range.
  const farFill = new THREE.DirectionalLight(0xffc890, 0.35);
  scene.add(farFill); scene.add(farFill.target);
  const moon = new THREE.DirectionalLight(0x8fb4e8, 0);
  scene.add(moon); scene.add(moon.target);
  LL.lights = { hemi, sun, farFill, moon };
  return LL.lights;
};

// Layered translucent fog planes in the valleys (volumetric fog approximation).
LL.buildVolumetricValleyFog = function (scene) {
  const group = new THREE.Group(); group.name = 'volumetricValleyFogLayers';
  const spots = [[-28, -96, 150], [-150, -60, 180], [90, 60, 160], [-40, 240, 200],
    [180, -180, 170], [-260, 60, 190], [40, -190, 180], [260, 120, 160]];
  LL.fogPlanes = [];
  for (const [x, z, size] of spots) {
    for (let layer = 0; layer < 3; layer++) {
      const mat = new THREE.MeshBasicMaterial({
        map: LL.cloudTexture, transparent: true, depthWrite: false,
        opacity: 0.13 - layer * 0.03, color: 0xf4e4cc, fog: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.62), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.rotation.z = LL.rand() * 3.14;
      plane.position.set(x + LL.randRange(-24, 24), 9 + layer * 5.5, z + LL.randRange(-24, 24));
      plane.renderOrder = 4;
      group.add(plane); LL.fogPlanes.push(plane);
    }
  }
  scene.add(group);
  return group;
};

// Additive light shafts slanting from the sun through pines and over beacons.
LL.buildGodRayShafts = function (scene) {
  const group = new THREE.Group(); group.name = 'godRayLightShafts';
  LL.godRays = [];
  const shaftGeo = new THREE.CylinderGeometry(0.55, 2.1, 46, 10, 1, true);
  const spots = [[70, -58], [38, -14], [96, -30], [-120, 30], [210, -60], [150, 112]];
  for (const [x, z] of spots) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0, transparent: true, opacity: 0.1, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    });
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.position.set(x, LL.heightAt(x, z) + 30, z);
    shaft.renderOrder = 5;
    group.add(shaft); LL.godRays.push(shaft);
  }
  scene.add(group);
  return group;
};

// Procedural-noise cloud sprites drifting over the isles.
LL.buildProceduralClouds = function (scene) {
  const group = new THREE.Group(); group.name = 'proceduralNoiseClouds';
  LL.clouds = [];
  for (let i = 0; i < 34; i++) {
    const mat = new THREE.SpriteMaterial({
      map: LL.cloudTexture, transparent: true, depthWrite: false,
      opacity: LL.randRange(0.42, 0.72), color: 0xfff4e2, fog: false,
    });
    const cloud = new THREE.Sprite(mat);
    const s = LL.randRange(150, 340);
    cloud.scale.set(s, s * 0.34, 1);
    cloud.position.set(LL.randRange(-720, 720), LL.randRange(190, 300), LL.randRange(-720, 720));
    group.add(cloud); LL.clouds.push(cloud);
  }
  scene.add(group);
  return group;
};

// Advance the clock; recolour sky, fog, sun and shadows for the hour.
LL.updateDayNightCycle = function (scene, dt, focus) {
  const st = LL.skyState;
  st.timeOfDay = (st.timeOfDay + dt * (24 / 720)) % 24; // full day = 12 minutes
  const t = st.timeOfDay;
  const sunAngle = ((t - 6) / 12) * Math.PI;            // sunrise 6h, sunset 18h
  const elev = Math.sin(sunAngle);
  const azim = Math.cos(sunAngle);
  st.sunDir.set(-azim * 0.82, elev, 0.42).normalize();
  st.dayFactor = LL.smoothstep(-0.06, 0.24, elev);
  const duskFactor = LL.clamp(1 - Math.abs(elev) * 2.6, 0, 1) * LL.smoothstep(-0.22, 0.02, elev);

  const top = new THREE.Color(0x101a34).lerp(new THREE.Color(0x3a6ea8), st.dayFactor);
  top.lerp(new THREE.Color(0x4a4a86), duskFactor * 0.55);
  const horizon = new THREE.Color(0x1c2440).lerp(new THREE.Color(0xbfe0ee), st.dayFactor);
  horizon.lerp(new THREE.Color(0xff9a4e), duskFactor * 0.85);
  if (LL.skyDome) {
    LL.skyDome.material.uniforms.topColor.value.copy(top);
    LL.skyDome.material.uniforms.horizonColor.value.copy(horizon);
    LL.skyDome.material.uniforms.sunDirection.value.copy(st.sunDir);
    LL.skyDome.material.uniforms.sunColor.value.setHex(0xffd9a0)
      .lerp(new THREE.Color(0xff7a30), duskFactor);
    LL.skyDome.material.uniforms.uDay.value = st.dayFactor;
    LL.skyDome.position.copy(focus);
  }
  scene.fog.color.copy(horizon).lerp(top, 0.35);
  scene.fog.near = LL.lerp(90, 330, st.dayFactor);
  scene.fog.far = LL.lerp(640, 1500, st.dayFactor); // mountains read at distance

  const L = LL.lights;
  L.sun.intensity = 1.78 * LL.smoothstep(-0.02, 0.3, elev);
  L.sun.color.setHex(0xfff0d0).lerp(new THREE.Color(0xff8a3c), duskFactor);
  L.sun.position.copy(focus).addScaledVector(st.sunDir, 330);
  L.sun.target.position.copy(focus);
  L.farFill.intensity = 0.38 * st.dayFactor;
  L.farFill.position.copy(focus).addScaledVector(st.sunDir, 500);
  L.farFill.target.position.copy(focus);
  L.moon.intensity = 0.34 * (1 - st.dayFactor);
  L.moon.position.set(focus.x + 160, focus.y + 260, focus.z - 120);
  L.moon.target.position.copy(focus);
  L.hemi.intensity = LL.lerp(0.2, 0.54, st.dayFactor);
  L.hemi.color.copy(top).lerp(new THREE.Color(0xffffff), 0.35);

  if (LL.godRays) for (const shaft of LL.godRays) {
    shaft.material.opacity = 0.028 * duskFactor + 0.008 * st.dayFactor;
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      st.sunDir.clone().negate().add(new THREE.Vector3(0, 0.55, 0)).normalize());
  }
  if (LL.fogPlanes) LL.fogPlanes.forEach((p, i) => {
    p.position.x += Math.sin(performance.now() * 0.00002 + i) * dt * 1.6;
    p.material.opacity = (0.1 + 0.09 * (1 - st.dayFactor)) * (1 - (i % 3) * 0.22);
  });
  if (LL.clouds) for (const cloud of LL.clouds) {
    cloud.position.x += dt * (2.2 + LL.windStrength * 5);
    if (cloud.position.x > 780) cloud.position.x = -780;
    cloud.material.color.setHex(0x8a94b8).lerp(new THREE.Color(0xfff4e2), st.dayFactor)
      .lerp(new THREE.Color(0xffb27a), duskFactor * 0.7);
  }
  return st;
};
LL.windStrength = 0.4;
