// water-reflection-caustics.js — animated-normal water shader with fresnel rim,
// sun glitter, shoreline caustics, expanding ripple rings, mirrored beacon
// reflections (planar-reflection approximation) and a periodic CubeCamera
// dynamic reflection probe for the boat hull and lantern metal.
'use strict';

LL.buildAnimatedWater = function (scene) {
  const SIZE = 1600, SEG = 110;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  // per-vertex water depth drives caustics and shore foam in the shader
  const pos = geo.attributes.position;
  const depth = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    depth[i] = Math.max(0, -LL.heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uCamPos: { value: new THREE.Vector3() },
      uDeep: { value: new THREE.Color(0x0f3550) },
      uShallow: { value: new THREE.Color(0x2e7f96) },
      uSky: { value: new THREE.Color(0xbfe0ee) },
      uSunColor: { value: new THREE.Color(0xffd9a0) },
      uDay: { value: 1 },
    },
    vertexShader: [
      'attribute float aDepth;',
      'varying vec3 vWorld; varying float vDepth; varying vec3 vNormalW;',
      'uniform float uTime;',
      'void main(){',
      ' vec4 wp = modelMatrix * vec4(position, 1.0);',
      ' float wave = sin(wp.x * 0.055 + uTime * 1.15) * 0.16',
      '            + sin(wp.z * 0.043 - uTime * 0.9) * 0.14',
      '            + sin((wp.x + wp.z) * 0.021 + uTime * 0.55) * 0.2;',
      ' wp.y += wave * smoothstep(0.0, 2.5, aDepth);',
      ' vWorld = wp.xyz; vDepth = aDepth;',
      ' vNormalW = vec3(sin(wp.x*0.11+uTime*1.4)*0.14, 1.0, cos(wp.z*0.09-uTime*1.1)*0.14);',
      ' gl_Position = projectionMatrix * viewMatrix * wp; }',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vWorld; varying float vDepth; varying vec3 vNormalW;',
      'uniform float uTime; uniform float uDay;',
      'uniform vec3 uSunDir; uniform vec3 uCamPos;',
      'uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uSunColor;',
      'float causticPattern(vec2 p, float t){',
      ' float a = sin(p.x * 1.7 + t) + sin(p.y * 1.9 - t * 1.2)',
      '         + sin((p.x + p.y) * 1.25 + t * 0.7);',
      ' return pow(clamp(a / 3.0 * 0.5 + 0.5, 0.0, 1.0), 5.0); }',
      'void main(){',
      ' vec3 viewDir = normalize(uCamPos - vWorld);',
      ' vec3 n = normalize(vNormalW + vec3(',
      '   sin(vWorld.x * 0.55 + uTime * 1.8) * 0.075',
      ' + sin(vWorld.x * 1.7 - uTime * 2.6 + vWorld.z * 0.8) * 0.035, 0.0,',
      '   cos(vWorld.z * 0.5 - uTime * 1.5) * 0.075',
      ' + cos(vWorld.z * 1.9 + uTime * 2.2 - vWorld.x * 0.6) * 0.035));', // 2-layer animated normals
      ' float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);', // fresnel rim
      ' vec3 base = mix(uShallow, uDeep, smoothstep(0.4, 9.0, vDepth));',
      ' vec3 col = mix(base, uSky, 0.16 + fresnel * 0.68);', // sky reflection
      ' vec3 halfDir = normalize(viewDir + normalize(uSunDir));',
      ' float glitter = pow(max(dot(n, halfDir), 0.0), 260.0);',
      ' float sunPath = pow(max(dot(reflect(-viewDir, n), normalize(uSunDir)), 0.0), 60.0);',
      ' col += uSunColor * (glitter * 2.8 + sunPath * 0.5) * uDay;',
      ' float caustics = causticPattern(vWorld.xz * 0.55, uTime * 1.3)',
      '   * smoothstep(3.2, 0.3, vDepth);', // water caustics in the shallows
      ' col += vec3(0.65, 0.95, 1.0) * caustics * 0.5 * uDay;',
      ' float lace = 0.5 + 0.5 * sin(vWorld.x * 2.3 + uTime * 1.9)',
      '   * sin(vWorld.z * 2.1 - uTime * 1.6);',
      ' float foam = smoothstep(0.6, 0.04, vDepth)',
      '   * (0.4 + 0.6 * lace)',
      '   * (0.6 + 0.4 * sin(uTime * 1.6 + vWorld.x * 0.4 + vWorld.z * 0.35));',
      ' col = mix(col, vec3(0.97), clamp(foam, 0.0, 1.0) * 0.8);',
      ' float alpha = mix(0.72, 0.94, smoothstep(0.2, 6.0, vDepth));',
      ' col *= mix(0.32, 1.0, uDay);',
      ' gl_FragColor = vec4(col, alpha); }',
    ].join('\n'),
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.y = 0.15;
  water.name = 'animatedWaterFresnelCaustics';
  water.renderOrder = 2;
  scene.add(water);
  LL.water = water;
  return water;
};

// Mirrored glow streaks under lit beacons and the lighthouse: a cheap planar
// reflection approximation that reads correctly from the courier camera.
LL.buildBeaconReflectionStreaks = function (scene) {
  LL.reflectionStreaks = [];
  for (const b of LL.BEACONS) {
    const mat = new THREE.MeshBasicMaterial({
      map: LL.glowTexture, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xff9a2e, fog: false,
    });
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(16, 90), mat);
    streak.rotation.x = -Math.PI / 2;
    const dir = Math.atan2(b.z, b.x);
    streak.position.set(b.x + Math.cos(dir) * 46, 0.32, b.z + Math.sin(dir) * 46);
    streak.rotation.z = -dir + Math.PI / 2;
    streak.renderOrder = 3;
    scene.add(streak);
    LL.reflectionStreaks.push(streak);
  }
};

// Expanding ripple rings where the boat hull and jumping fish break the surface.
LL.ripplePool = [];
LL.buildRipplePool = function (scene) {
  for (let i = 0; i < 26; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdff4ff, transparent: true, opacity: 0, depthWrite: false, fog: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 36), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.34;
    ring.renderOrder = 3;
    ring.visible = false;
    scene.add(ring);
    LL.ripplePool.push({ ring, age: 99, maxR: 6 });
  }
};
LL.spawnRipple = function (x, z, maxR) {
  const slot = LL.ripplePool.find((r) => r.age > 2.4) || LL.ripplePool[0];
  if (!slot) return;
  slot.age = 0; slot.maxR = maxR || 6;
  slot.ring.position.x = x; slot.ring.position.z = z;
  slot.ring.visible = true;
};
LL.updateRipples = function (dt) {
  for (const r of LL.ripplePool) {
    if (r.age > 2.4) { r.ring.visible = false; continue; }
    r.age += dt;
    const t = r.age / 2.4;
    const s = 0.6 + t * r.maxR;
    r.ring.scale.set(s, s, 1);
    r.ring.material.opacity = 0.5 * (1 - t);
  }
};

// Dynamic reflection probe: a CubeCamera refreshed periodically; its render
// target becomes the environment map on clearcoat paint and lantern metal.
LL.buildDynamicReflectionProbe = function (scene, renderer) {
  const target = new THREE.WebGLCubeRenderTarget(128, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const probe = new THREE.CubeCamera(2, 900, target);
  probe.position.set(-235, 26, 205);
  scene.add(probe);
  LL.reflectionProbe = probe;
  LL.mat.boatPaint.envMap = target.texture;
  LL.mat.lanternMetal.envMap = target.texture;
  LL.mat.goldTrim.envMap = target.texture;
  // PBR environment lighting: the probe lights every standard material a
  // little, so roofs, stone and cloth pick up sky colour like real surfaces.
  scene.environment = target.texture;
  scene.traverse((obj) => {
    if (obj.material && obj.material.isMeshStandardMaterial) {
      obj.material.envMapIntensity = 0.24;
    }
  });
  LL.refreshDynamicReflection = function (focus) {
    probe.position.set(focus.x, focus.y + 14, focus.z);
    probe.update(renderer, scene);
  };
  return probe;
};

LL.updateWater = function (time, camera) {
  if (!LL.water) return;
  const u = LL.water.material.uniforms;
  u.uTime.value = time;
  u.uSunDir.value.copy(LL.skyState.sunDir);
  u.uCamPos.value.copy(camera.position);
  u.uDay.value = 0.25 + 0.75 * LL.skyState.dayFactor;
  u.uSky.value.copy(LL.skyDome.material.uniforms.horizonColor.value);
};
