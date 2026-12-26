// map-minimap-route-memory.js — parchment cartography: a pre-rendered island
// silhouette that matches the real terrain, roads, the glowing route-memory
// trail, golden quest route, district/beacon/landmark markers, circular
// minimap and the full map with shrine fast-travel.
'use strict';

LL.WORLD_EXTENT = 470; // world units from centre to map edge

// Render the island once from the true height function, so the map matches.
LL.buildParchmentMapBase = function () {
  const S = 560;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const sea = ctx.createLinearGradient(0, 0, 0, S);
  sea.addColorStop(0, '#1d4a63'); sea.addColorStop(1, '#14334a');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, S, S);
  const cell = 4;
  for (let py = 0; py < S; py += cell) {
    for (let px = 0; px < S; px += cell) {
      const wx = (px / S - 0.5) * LL.WORLD_EXTENT * 2;
      const wz = (py / S - 0.5) * LL.WORLD_EXTENT * 2;
      const h = LL.heightAt(wx, wz);
      if (h < 0.4) continue;
      let col;
      if (h < 3) col = '#d6bd8d';
      else if (h > 112) col = '#eef3f8';
      else if (h > 54) col = '#7d786e';
      else if (Math.hypot(wx - 55, wz + 35) < 160) col = '#425f36';
      else col = h > 20 ? '#6d8a48' : '#5f7f3e';
      ctx.fillStyle = col;
      ctx.fillRect(px, py, cell, cell);
    }
  }
  // roads as pale dirt lines
  ctx.strokeStyle = 'rgba(232,210,160,0.9)';
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const road of LL.ROADS) {
    ctx.beginPath();
    road.forEach(([x, z], i) => {
      const [px, py] = LL.worldToMapBase(x, z, S);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  LL.mapBaseCanvas = cv;
  return cv;
};
LL.worldToMapBase = function (x, z, size) {
  return [(x / (LL.WORLD_EXTENT * 2) + 0.5) * size, (z / (LL.WORLD_EXTENT * 2) + 0.5) * size];
};

// Heading convention (movement + character): forward = (sin h, cos h) in
// world (x, z); north is -z (map up), east is +x (map right). The arrow
// shape points up, so canvas rotation must be PI - h for the arrow to point
// along forward. (v2 used -h: the arrow pointed exactly backwards, so
// following it walked away from the checkpoint.)
LL.headingToMapRotation = function (heading) { return Math.PI - heading; };
// Compass bearing, degrees clockwise from north, for a world direction.
LL.bearingDeg = function (dx, dz) {
  return ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
};

LL.drawMapMarkers = function (ctx, size, opts) {
  const toPx = (x, z) => LL.worldToMapBase(x, z, size);
  // glowing route-memory trail
  if (LL.trailPoints && LL.trailPoints.length > 1) {
    ctx.strokeStyle = 'rgba(255,179,71,0.95)';
    ctx.lineWidth = Math.max(2.6, size / 165);
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 7;
    ctx.beginPath();
    LL.trailPoints.forEach(([x, z], i) => {
      const [px, py] = toPx(x, z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // golden dashed route to the current task
  if (opts.quest && opts.player) {
    const [ax, ay] = toPx(opts.player.x, opts.player.z);
    const [bx, by] = toPx(opts.quest.x, opts.quest.z);
    ctx.strokeStyle = '#ffd24d';
    ctx.lineWidth = Math.max(2.4, size / 190);
    ctx.setLineDash([9, 7]);
    ctx.shadowColor = '#ffd24d'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]); ctx.shadowBlur = 0;
    // pulsing target ring
    const pulse = 9 + Math.sin(performance.now() * 0.005) * 3;
    ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(bx, by, pulse * size / 620, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = '#ffd24d';
    ctx.beginPath(); ctx.arc(bx, by, 4.4 * size / 620, 0, 6.2832); ctx.fill();
  }
  const found = new Set(LL.state ? LL.state.landmarksFound : []);
  ctx.textAlign = 'center';
  LL.LANDMARKS.forEach((l, i) => {
    const [px, py] = toPx(l.x, l.z);
    ctx.fillStyle = found.has(i) ? '#ffe9a8' : 'rgba(220,225,235,0.4)';
    ctx.font = `${Math.max(10, size / 46)}px Georgia`;
    ctx.fillText('✦', px, py + 4);
  });
  LL.shrineObjects.forEach((s) => {
    const [px, py] = toPx(s.x, s.z);
    ctx.fillStyle = s.discovered ? '#7fe8ff' : 'rgba(180,220,235,0.45)';
    ctx.font = `bold ${Math.max(12, size / 38)}px Georgia`;
    ctx.fillText('✧', px, py + 5);
  });
  LL.BEACONS.forEach((b, i) => {
    const [px, py] = toPx(b.x, b.z);
    const lit = LL.state && LL.state.beaconsLit.includes(i);
    ctx.fillStyle = lit ? '#ffb347' : 'rgba(255,220,180,0.55)';
    ctx.font = `bold ${Math.max(14, size / 32)}px Georgia`;
    if (lit) { ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 12; }
    ctx.fillText('◆', px, py + 6);
    ctx.shadowBlur = 0;
  });
  LL.VILLAGES.forEach((v) => {
    const [px, py] = toPx(v.x, v.z);
    ctx.fillStyle = '#fff3da';
    ctx.beginPath(); ctx.arc(px, py, Math.max(3.4, size / 150), 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#6b3d10'; ctx.lineWidth = 1.6; ctx.stroke();
    if (opts.labels) {
      ctx.font = `bold ${Math.max(15, size / 33)}px Georgia`;
      ctx.fillStyle = '#fff8ea';
      ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 5;
      ctx.fillText(v.name, px, py - size / 62);
      ctx.shadowBlur = 0;
    }
  });
  if (opts.player) {
    const [px, py] = toPx(opts.player.x, opts.player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(LL.headingToMapRotation(opts.player.heading));
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#9c4a12'; ctx.lineWidth = 2;
    const s = Math.max(8, size / 52);
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.62, s * 0.8); ctx.lineTo(0, s * 0.4); ctx.lineTo(-s * 0.62, s * 0.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
};

LL.drawFullMap = function () {
  const canvas = document.getElementById('fullmap');
  if (!canvas || !LL.mapBaseCanvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = '#14334a'; ctx.fillRect(0, 0, W, H);
  const size = Math.min(W, H) - 8;
  const ox = (W - size) / 2, oy = (H - size) / 2;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.drawImage(LL.mapBaseCanvas, 0, 0, size, size);
  LL.drawMapMarkers(ctx, size, {
    labels: true,
    quest: LL.currentQuest(),
    player: { x: LL.player.pos.x, z: LL.player.pos.z, heading: LL.player.heading },
  });
  ctx.restore();
  ctx.fillStyle = '#ffe9bd';
  ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('N ↑', 16, 30);
  const q = LL.currentQuest();
  if (q) {
    ctx.font = '17px Georgia';
    ctx.fillText('Task: ' + q.title, 16, H - 16);
  }
  canvas._mapGeom = { ox, oy, size };
};

// Click a discovered shrine on the full map to fast-travel there.
LL.handleFullMapClick = function (ev) {
  const canvas = document.getElementById('fullmap');
  const g = canvas._mapGeom;
  if (!g) return;
  const rect = canvas.getBoundingClientRect();
  const cx = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const cy = (ev.clientY - rect.top) * (canvas.height / rect.height);
  const wx = ((cx - g.ox) / g.size - 0.5) * LL.WORLD_EXTENT * 2;
  const wz = ((cy - g.oy) / g.size - 0.5) * LL.WORLD_EXTENT * 2;
  let best = null, bestD = 46;
  for (const s of LL.shrineObjects) {
    if (!s.discovered) continue;
    const d = Math.hypot(wx - s.x, wz - s.z);
    if (d < bestD) { bestD = d; best = s; }
  }
  if (best && LL.fastTravelToShrine) LL.fastTravelToShrine(best);
};

LL.drawMinimap = function () {
  const canvas = document.getElementById('minimap');
  if (!canvas || !LL.mapBaseCanvas) return;
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, 6.2832); ctx.clip();
  // window of the base map centred on the courier (range ~300 world units)
  const range = 300;
  const baseS = LL.mapBaseCanvas.width;
  const [bx, by] = LL.worldToMapBase(LL.player.pos.x, LL.player.pos.z, baseS);
  const win = (range / (LL.WORLD_EXTENT * 2)) * baseS;
  ctx.drawImage(LL.mapBaseCanvas, bx - win / 2, by - win / 2, win, win, 0, 0, S, S);
  // markers in minimap space
  const toMini = (x, z) => [
    S / 2 + ((x - LL.player.pos.x) / range) * S,
    S / 2 + ((z - LL.player.pos.z) / range) * S,
  ];
  if (LL.trailPoints && LL.trailPoints.length > 1) {
    ctx.strokeStyle = 'rgba(255,179,71,0.95)'; ctx.lineWidth = 2.4;
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 5;
    ctx.beginPath();
    LL.trailPoints.forEach(([x, z], i) => {
      const [px, py] = toMini(x, z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.shadowBlur = 0;
  }
  const q = LL.currentQuest();
  if (q) {
    const [qx, qy] = toMini(q.x, q.z);
    const cx = LL.clamp(qx, 14, S - 14), cy = LL.clamp(qy, 14, S - 14);
    ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.lineTo(cx, cy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd24d';
    ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 8.5 + Math.sin(performance.now() * 0.006) * 2, 0, 6.2832); ctx.stroke();
    // edge arrowhead: when the checkpoint is off-radar, point at it clearly
    if (cx !== qx || cy !== qy) {
      const ang = Math.atan2(qy - S / 2, qx - S / 2);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.fillStyle = '#ffd24d';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(2, -6); ctx.lineTo(2, 6);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    // distance under the radar centre, so approaching visibly counts down
    const distM = Math.round(Math.hypot(q.x - LL.player.pos.x, q.z - LL.player.pos.z));
    ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12,14,24,0.72)';
    ctx.fillRect(S / 2 - 27, S - 27, 54, 17);
    ctx.fillStyle = '#ffd98f';
    ctx.fillText(distM + ' m', S / 2, S - 14);
  }
  LL.VILLAGES.forEach((v) => {
    const [px, py] = toMini(v.x, v.z);
    if (px < 0 || px > S || py < 0 || py > S) return;
    ctx.fillStyle = '#fff3da';
    ctx.beginPath(); ctx.arc(px, py, 3.6, 0, 6.2832); ctx.fill();
  });
  LL.BEACONS.forEach((b, i) => {
    const [px, py] = toMini(b.x, b.z);
    if (px < 0 || px > S || py < 0 || py > S) return;
    ctx.fillStyle = LL.state.beaconsLit.includes(i) ? '#ffb347' : 'rgba(255,220,180,0.6)';
    ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('◆', px, py + 5);
  });
  // courier arrow, rotated to heading (north up)
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(LL.headingToMapRotation(LL.player.heading));
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#9c4a12'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('N', S / 2, 17);
  ctx.restore();
};
