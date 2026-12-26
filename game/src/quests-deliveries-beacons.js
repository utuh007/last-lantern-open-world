// quests-deliveries-beacons.js — the campaign: 7 beacon relightings + 11 timed
// deliveries (18 quests), 24 discoverable landmarks, 60 star shards, the glowing
// route-memory trail (the hook: travelled roads light up forever), and saving.
'use strict';

LL.LANDMARKS = [
  { name: 'Emberport Harbour', x: -268, z: 228 }, { name: 'Old Ferry Steps', x: -292, z: 238 },
  { name: 'Millbrook Windmill', x: -129, z: 29 }, { name: 'Riverbend Ford', x: -52, z: 96 },
  { name: 'Pinehollow Lantern Grove', x: 74, z: -52 }, { name: 'Mirror Lake', x: -28, z: -96 },
  { name: 'Sunmarket Grand Plaza', x: 145, z: 135 }, { name: 'Amber Arch', x: 110, z: 60 },
  { name: 'Stonewatch Gate', x: 225, z: -85 }, { name: 'Summit of First Light', x: 298, z: -228 },
  { name: 'Frostmere Snowfield', x: 35, z: -255 }, { name: 'Northern Ridge Shrine', x: 70, z: -160 },
  { name: 'Gull Islet', x: 338, z: 248 }, { name: 'West Islet Ruin', x: -392, z: -36 },
  { name: 'East Islet Pines', x: 392, z: 44 }, { name: 'Western Highlands', x: -196, z: -148 },
  { name: 'Southern Downs', x: -60, z: 268 }, { name: 'Pilgrim Shrine of Roads', x: -200, z: 140 },
  { name: 'Wayfarer Shrine', x: -20, z: 8 }, { name: 'Market Road Shrine', x: 180, z: -30 },
  { name: 'Highland Shrine', x: -120, z: -90 }, { name: 'Beacon of Emberport', x: -272, z: 168 },
  { name: 'Beacon of Stonewatch', x: 262, z: -122 }, { name: 'Beacon of Frostmere', x: -2, z: -292 },
];

const V = (i) => LL.VILLAGES[i];
const B = (i) => LL.BEACONS[i];
LL.QUESTS = [
  { kind: 'beacon', beacon: 0, title: 'Relight the Emberport Beacon', x: B(0).x, z: B(0).z, reward: 30,
    desc: 'Climb to the harbour beacon and press E to wake its flame. Roads you travel light up behind you.' },
  { kind: 'delivery', title: 'Deliver: harbour spices to Millbrook', x: V(1).x, z: V(1).z, reward: 26, time: 150,
    desc: 'Take the north-east road. Sprint with Shift; the golden line is your route, the trail is your memory.' },
  { kind: 'beacon', beacon: 1, title: 'Relight the Millbrook Beacon', x: B(1).x, z: B(1).z, reward: 30,
    desc: 'The windmill hill beacon watches the river road. Press E at its door.' },
  { kind: 'delivery', title: 'Deliver: mill flour to Pinehollow', x: V(2).x, z: V(2).z, reward: 30, time: 170,
    desc: 'East through the pines. A glider rack stands by the Pinehollow beacon for the bold.' },
  { kind: 'beacon', beacon: 2, title: 'Relight the Pinehollow Beacon', x: B(2).x, z: B(2).z, reward: 34,
    desc: 'Lanterns under tall pines: wake the third flame.' },
  { kind: 'delivery', title: 'Deliver: pine resin to Sunmarket', x: V(3).x, z: V(3).z, reward: 32, time: 175,
    desc: 'South-east to the great market. Spend coins at the outfitters stall (E).' },
  { kind: 'beacon', beacon: 3, title: 'Relight the Sunmarket Beacon', x: B(3).x, z: B(3).z, reward: 34,
    desc: 'South-east of the plaza, above the amber fields.' },
  { kind: 'delivery', title: 'Deliver: market silk to Stonewatch', x: V(4).x, z: V(4).z, reward: 38, time: 200,
    desc: 'North up the market road, or cut through the hills and light a new trail.' },
  { kind: 'beacon', beacon: 4, title: 'Relight the Stonewatch Beacon', x: B(4).x, z: B(4).z, reward: 40,
    desc: 'The gate of the high passes needs its flame against the mountain dark.' },
  { kind: 'delivery', title: 'Deliver: forge tools to Frostmere', x: V(5).x, z: V(5).z, reward: 44, time: 230,
    desc: 'The long northern road. Glide from the passes if the wind is with you.' },
  { kind: 'beacon', beacon: 5, title: 'Relight the Frostmere Beacon', x: B(5).x, z: B(5).z, reward: 44,
    desc: 'Snow on the northern roofs; the sixth flame waits west of the village.' },
  { kind: 'delivery', title: 'Deliver: frostmere ice-crystal to Emberport', x: V(0).x, z: V(0).z, reward: 50, time: 300,
    desc: 'All the way home. Roads, shortcuts, shrine fast-travel (M) — choose your route.' },
  { kind: 'beacon', beacon: 6, title: 'Sail to Gull Islet and relight its Beacon', x: B(6).x, z: B(6).z, reward: 70,
    desc: 'Board your boat at Emberport dock (F), sail south-east around the coast to Gull Islet.' },
  { kind: 'delivery', title: 'Deliver: islet pearls to Sunmarket', x: V(3).x, z: V(3).z, reward: 46, time: 220,
    desc: 'Sail to the Sunmarket dock, then run the last stretch to the plaza.' },
  { kind: 'delivery', title: 'Deliver: festival lanterns to Pinehollow', x: V(2).x, z: V(2).z, reward: 40, time: 190,
    desc: 'Fragile cargo: no swimming, no crashing the glider. The pines are waiting.' },
  { kind: 'delivery', title: 'Deliver: pine honey to Frostmere', x: V(5).x, z: V(5).z, reward: 48, time: 210,
    desc: 'North again, courier. Your lit trail makes the road shorter than it was.' },
  { kind: 'delivery', title: 'Deliver: the summit offering', x: 298, z: -228, reward: 80, time: 300,
    desc: 'Carry the offering to the Summit of First Light, highest stone of the isles.' },
  { kind: 'finale', title: 'Return to Emberport: the Festival of Roads', x: V(0).x, z: V(0).z, reward: 120,
    desc: 'Seven beacons burn. Come home and see every road you lit shining on the map.' },
];

LL.newGameState = function () {
  return {
    questIndex: 0, coins: 40, beaconsLit: [], deliveriesDone: 0,
    landmarksFound: [], shardsCollected: [], upgrades: {},
    playerX: -226, playerZ: 196, timeOfDay: 16.65, questTimeLeft: 0,
    trail: [], finished: false,
  };
};
LL.saveGameState = function () {
  try {
    const s = LL.state;
    s.playerX = LL.player.pos.x; s.playerZ = LL.player.pos.z;
    s.timeOfDay = LL.skyState.timeOfDay;
    localStorage.setItem('last-lantern-save-v1', JSON.stringify(s));
  } catch (e) { /* storage unavailable: play on without saving */ }
};
LL.loadGameState = function () {
  try {
    const raw = localStorage.getItem('last-lantern-save-v1');
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (typeof s.questIndex !== 'number') return null;
    return Object.assign(LL.newGameState(), s);
  } catch (e) { return null; }
};

// 60 star shards: along roads, at landmarks, on islets and high places.
LL.buildStarShards = function (scene) {
  LL.shardObjects = [];
  const spots = [];
  LL.LANDMARKS.forEach((l) => spots.push([l.x + 6, l.z + 4]));
  for (let i = 0; i < 24; i++) {
    const road = LL.ROADS[i % LL.ROADS.length];
    const seg = (LL.rand() * (road.length - 1)) | 0;
    const t = LL.rand();
    spots.push([LL.lerp(road[seg][0], road[seg + 1][0], t) + LL.randRange(-9, 9),
      LL.lerp(road[seg][1], road[seg + 1][1], t) + LL.randRange(-9, 9)]);
  }
  spots.push([298, -228], [-392, -36], [392, 44], [338, 238], [-196, -148], [120, -196],
    [-28, -96], [262, -122], [-2, -292], [92, -72], [-272, 168], [188, 172]);
  spots.slice(0, 60).forEach(([x, z], i) => {
    const gy = Math.max(LL.heightAt(x, z), 0.4);
    // crystal seated on a stone plinth: a placed shrine stone, never a floater
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.15, 7), LL.mat.stone);
    plinth.position.set(x, gy + 0.5, z); plinth.castShadow = true;
    scene.add(plinth);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.46), LL.mat.shard);
    shard.position.set(x, gy + 1.62, z);
    scene.add(shard);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: LL.glowTexture, transparent: true, opacity: 0.5, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0x7fe8ff,
    }));
    glow.scale.set(3.1, 3.1, 1);
    glow.position.copy(shard.position);
    scene.add(glow);
    LL.shardObjects.push({ mesh: shard, glow, x, z, y: gy + 1.62, index: i, taken: false });
  });
};

// Route-memory trail: glowing discs + line laid where the courier travels.
LL.buildRouteMemoryTrail = function (scene) {
  LL.trailPoints = [];
  const MAX = 1400;
  const discGeo = new THREE.PlaneGeometry(3.4, 3.4);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    map: LL.smokeTexture, color: 0xffb347, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  LL.trailDiscs = new THREE.InstancedMesh(discGeo, discMat, MAX);
  LL.trailDiscs.count = 0;
  LL.trailDiscs.renderOrder = 2;
  LL.trailDiscs.frustumCulled = false;
  scene.add(LL.trailDiscs);
  LL.trailMax = MAX;
};
LL.recordRouteMemoryPoint = function (x, z, force) {
  const pts = LL.trailPoints;
  const last = pts[pts.length - 1];
  if (!force && last && Math.hypot(x - last[0], z - last[1]) < 5.5) return;
  pts.push([x, z]);
  if (pts.length > LL.trailMax) pts.shift();
  const dummy = new THREE.Object3D();
  pts.forEach(([px, pz], i) => {
    dummy.position.set(px, Math.max(LL.heightAt(px, pz), 0.25) + 0.22, pz);
    dummy.scale.setScalar(0.8 + (i / Math.max(1, pts.length)) * 0.5);
    dummy.updateMatrix();
    LL.trailDiscs.setMatrixAt(i, dummy.matrix);
  });
  LL.trailDiscs.count = pts.length;
  LL.trailDiscs.instanceMatrix.needsUpdate = true;
  if (LL.state) LL.state.trail = pts.slice(-400);
};
LL.restoreRouteMemoryTrail = function (savedTrail) {
  LL.trailPoints = [];
  if (savedTrail) for (const [x, z] of savedTrail) LL.recordRouteMemoryPoint(x, z, true);
};
