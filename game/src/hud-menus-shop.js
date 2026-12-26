// hud-menus-shop.js — quest tracker, compass, toasts, district banners, pause
// panel (journal / upgrades / how to play / settings with the graphics list),
// and the Sunmarket outfitters shop.
'use strict';

LL.currentQuest = function () {
  if (!LL.state || LL.state.questIndex >= LL.QUESTS.length) return null;
  return LL.QUESTS[LL.state.questIndex];
};

LL.UPGRADES = [
  { id: 'boots', name: 'Swift Courier Boots', price: 60, desc: '+18% run speed and +30% stamina. Roads feel shorter.' },
  { id: 'sail', name: 'Amberwind Sail', price: 70, desc: '+35% boat speed. The coast road becomes a highway.' },
  { id: 'glider', name: 'Kitewing Glider', price: 80, desc: 'Glider sinks half as fast and climbs in breeze. Launch from any rack (E) or press F while falling.' },
  { id: 'lantern', name: 'Star Lantern', price: 55, desc: 'Brighter lantern light, wider route-memory trail, shards chime from further away.' },
  { id: 'satchel', name: 'Padded Satchel', price: 45, desc: 'Delivery timers run 25% longer; fragile cargo forgives one crash.' },
];

LL.showToast = function (html, ms) {
  const el = document.getElementById('toast');
  el.innerHTML = html;
  el.classList.remove('hidden');
  clearTimeout(LL._toastTimer);
  LL._toastTimer = setTimeout(() => el.classList.add('hidden'), ms || 4200);
};
LL.showDistrictBanner = function (name, sub) {
  const el = document.getElementById('district-banner');
  document.getElementById('district-name').textContent = name;
  document.getElementById('district-sub').textContent = sub;
  el.classList.remove('hidden');
  clearTimeout(LL._bannerTimer);
  LL._bannerTimer = setTimeout(() => el.classList.add('hidden'), 3400);
};

LL.formatClock = function (t) {
  const h = Math.floor(t) % 24, m = Math.floor((t % 1) * 60);
  const icon = (t > 6 && t < 18) ? '☀' : '☾';
  return icon + ' ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
};

LL.updateHud = function () {
  const s = LL.state, q = LL.currentQuest();
  if (!s) return;
  document.getElementById('coins').textContent = '◉ ' + s.coins;
  document.getElementById('clock').textContent = LL.formatClock(LL.skyState.timeOfDay);
  const w = LL.weather.kind;
  document.getElementById('weather').textContent =
    w === 'rain' ? '🌧 Rain · dirt roads slow' : (w === 'breeze' ? '🍃 Breeze · glider lift' : 'Clear · light wind');
  document.getElementById('stamina-fill').style.width =
    Math.round(LL.player.stamina / LL.player.staminaMax * 100) + '%';
  document.getElementById('quest-progress').textContent =
    'Beacons ' + s.beaconsLit.length + '/7 · Deliveries ' + s.deliveriesDone + '/11 · Landmarks ' +
    s.landmarksFound.length + '/24 · Shards ' + s.shardsCollected.length + '/60';
  if (q) {
    document.getElementById('quest-kind').textContent =
      q.kind === 'beacon' ? 'MAIN QUEST · BEACON ' + (s.beaconsLit.length + 1) + ' OF 7'
        : (q.kind === 'finale' ? 'FINALE' : 'DELIVERY · ' + (s.deliveriesDone + 1) + ' OF 11');
    document.getElementById('quest-title').textContent = q.title;
    document.getElementById('quest-desc').textContent = q.desc;
    const dist = Math.round(Math.hypot(LL.player.pos.x - q.x, LL.player.pos.z - q.z));
    document.getElementById('quest-distance').textContent = '➤ ' + dist + ' m';
    document.getElementById('quest-timer').textContent =
      (q.time && s.questTimeLeft > 0)
        ? '⏱ ' + Math.floor(s.questTimeLeft / 60) + ':' + String(Math.floor(s.questTimeLeft % 60)).padStart(2, '0') + ' for bonus'
        : '';
  } else {
    document.getElementById('quest-kind').textContent = 'THE ISLES ARE LIT';
    document.getElementById('quest-title').textContent = 'Free roam: every road is yours';
    document.getElementById('quest-desc').textContent =
      'All 7 beacons burn. Hunt the last landmarks and star shards, or start a New Journey from pause.';
    document.getElementById('quest-distance').textContent = '';
    document.getElementById('quest-timer').textContent = '';
  }
  // Compass: bearing clockwise from north (north = -z). Camera forward is
  // (sin yaw, cos yaw), so bearing = atan2(sin yaw, -cos yaw). The strip is
  // generated once: 3 repeats of N..NW, each label 72px (1.6px per degree),
  // translated so the current bearing sits under the centre needle — the
  // same convention as the minimap arrow and the full map.
  const strip = document.getElementById('compass-strip');
  if (!strip.dataset.built) {
    const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let html = '';
    for (let r = 0; r < 3; r++) for (const l of labels) {
      html += '<span style="display:inline-block;width:72px;text-align:center">' + l + '</span>';
    }
    strip.innerHTML = html;
    strip.dataset.built = '1';
  }
  const bearing = LL.bearingDeg(Math.sin(LL.cameraYaw), Math.cos(LL.cameraYaw));
  const stripX = (8 + bearing / 45) * 72 + 36; // centre of the bearing label
  strip.style.transform = 'translateX(' + (-stripX) + 'px)';
  // Quest direction arrow in the tracker: up = straight ahead of camera.
  const arrow = document.getElementById('quest-arrow');
  if (arrow) {
    if (q) {
      const targetBearing = LL.bearingDeg(q.x - LL.player.pos.x, q.z - LL.player.pos.z);
      arrow.style.transform = 'rotate(' + (targetBearing - bearing) + 'deg)';
      arrow.style.opacity = '1';
    } else arrow.style.opacity = '0.25';
  }
  const prompt = document.getElementById('interact-prompt');
  if (LL.interactLabel) {
    const key = LL.interactLabel.indexOf('F —') === 0 ? 'F' : 'E';
    prompt.innerHTML = '<b>' + key + '</b>' + LL.interactLabel.replace(/^[EF] — /, '');
    prompt.classList.remove('hidden');
  } else prompt.classList.add('hidden');
};

// ---------- Pause panel ----------
LL.panelTab = 'journal';
LL.renderPanel = function () {
  const body = document.getElementById('panel-body');
  document.querySelectorAll('#panel-tabs .tab[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === LL.panelTab);
  });
  const s = LL.state;
  if (LL.panelTab === 'journal') {
    const rows = LL.QUESTS.map((q, i) => {
      const cls = i < s.questIndex ? 'done' : (i === s.questIndex ? 'current' : '');
      const mark = i < s.questIndex ? '✓' : (i === s.questIndex ? '➤' : '·');
      return '<div class="' + cls + '">' + mark + ' ' + q.title + '</div>';
    }).join('');
    body.innerHTML =
      '<h2>Courier Journal</h2>' +
      '<div class="big-stats">' +
      '<div><b>' + s.beaconsLit.length + '/7</b><span>BEACONS LIT</span></div>' +
      '<div><b>' + s.deliveriesDone + '/11</b><span>DELIVERIES</span></div>' +
      '<div><b>' + s.landmarksFound.length + '/24</b><span>LANDMARKS</span></div>' +
      '<div><b>' + s.shardsCollected.length + '/60</b><span>STAR SHARDS</span></div>' +
      '<div><b>◉ ' + s.coins + '</b><span>COINS</span></div></div>' +
      '<p>Every road you travel lights up behind you — in the world and on your map (M). ' +
      'Six districts, seven beacons, one lantern. Discover shrines to fast-travel between them.</p>' +
      '<h3>The 18 tasks</h3><div class="cols">' + rows + '</div>';
  } else if (LL.panelTab === 'upgrades') {
    body.innerHTML = '<h2>Upgrades</h2><p>Buy at the Sunmarket outfitters stall (press E beside it), ' +
      'or right here for the same price. Coins: <b>◉ ' + s.coins + '</b></p>' +
      LL.UPGRADES.map((u) => {
        const owned = !!s.upgrades[u.id];
        return '<h3>' + u.name + (owned ? ' — owned ✓' : ' — ◉ ' + u.price) + '</h3><p>' + u.desc +
          (owned ? '' : ' <button class="buy-upgrade" data-id="' + u.id + '">Buy</button>') + '</p>';
      }).join('');
    body.querySelectorAll('.buy-upgrade').forEach((btn) => {
      btn.addEventListener('click', () => { LL.buyUpgrade(btn.dataset.id); LL.renderPanel(); });
    });
  } else if (LL.panelTab === 'how') {
    body.innerHTML = '<h2>How to Play</h2>' +
      '<p>You are the last lantern courier of the Amber Isles. Relight <b>7 beacons</b>, run ' +
      '<b>11 deliveries</b>, discover <b>24 landmarks</b> and gather <b>60 star shards</b> across ' +
      '<b>6 districts</b>. Travelled roads glow forever — your route becomes the map.</p>' +
      '<table>' +
      '<tr><td>W A S D</td><td>Move (camera-relative)</td><td>Shift</td><td>Sprint (stamina)</td></tr>' +
      '<tr><td>Space</td><td>Jump</td><td>Mouse drag</td><td>Orbit camera · scroll = zoom</td></tr>' +
      '<tr><td>E</td><td>Talk / light beacon / shop / glider rack</td><td>F</td><td>Board &amp; leave boat · deploy glider in air</td></tr>' +
      '<tr><td>M</td><td>Full map (click discovered shrine = fast travel)</td><td>Esc</td><td>Pause</td></tr>' +
      '<tr><td>Boat</td><td>W/S sail, A/D steer</td><td>Glider</td><td>Mouse steers, W dives, S climbs</td></tr>' +
      '</table>' +
      '<h3>Route craft</h3><p>Roads are safe and lit by lanterns. Shortcuts over hills, a boat ' +
      'around the coast, or a glider off the passes can beat the delivery timer — rain slows dirt, ' +
      'breeze lifts the glider. Night is beautiful and your lantern is bright, but beacons are ' +
      'easiest to spot at dusk.</p>';
  } else if (LL.panelTab === 'settings') {
    body.innerHTML = '<h2>Settings &amp; Graphics</h2>' +
      '<div class="quality-row"><b>Quality:</b> ' +
      ['low', 'medium', 'high'].map((q) =>
        '<button data-quality="' + q + '" class="' + (LL.quality === q ? 'active' : '') + '">' +
        q[0].toUpperCase() + q.slice(1) + '</button>').join('') +
      ' <button id="btn-mute">' + (LL.audio.muted ? 'Unmute sound' : 'Mute sound') + '</button></div>' +
      '<h3>Rendering features in this world</h3>' +
      '<div class="cols">' +
      '<div>• Ridged-noise displaced mountains, snow caps, smooth normals</div>' +
      '<div>• 512px procedural rock strata / moss / snow / road / grass / sand / wood</div>' +
      '<div>• Alpha-cut leaf-card foliage + shore reeds</div>' +
      '<div>• GPU instancing (trees, grass, rocks, reeds, lanterns)</div>' +
      '<div>• PBR environment lighting from a dynamic reflection probe</div>' +
      '<div>• PCF soft directional shadows, two-range cascade approximation</div>' +
      '<div>• Leaf &amp; cloth translucency (subsurface approximation)</div>' +
      '<div>• Water: animated normals, fresnel rim, caustics, ripples</div>' +
      '<div>• Mirrored beacon reflections + CubeCamera dynamic reflection</div>' +
      '<div>• Layered volumetric valley fog, god-ray shafts, chimney smoke</div>' +
      '<div>• Emissive beacons with additive glow (bloom approximation)</div>' +
      '<div>• Clearcoat-flake boat paint &amp; lantern metal</div>' +
      '<div>• Generated normal maps &amp; roughness maps, bump parallax approximation</div>' +
      '<div>• Vertex ambient occlusion + contact shadows</div>' +
      '<div>• Fresnel rim light on the courier</div>' +
      '<div>• Speed trails + FOV kick (motion-blur approximation)</div>' +
      '<div>• ACES filmic tone mapping, sRGB output</div>' +
      '</div>' +
      '<p style="margin-top:10px">High-detail procedural rock and wood stand in for photoscanned ' +
      'assets, so the whole game ships as static files with no downloads.</p>';
    body.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => { LL.setQuality(btn.dataset.quality); LL.renderPanel(); });
    });
    const mute = document.getElementById('btn-mute');
    if (mute) mute.addEventListener('click', () => {
      LL.audio.muted = !LL.audio.muted;
      if (LL.audio.master) LL.audio.master.gain.value = LL.audio.muted ? 0 : 0.5;
      LL.renderPanel();
    });
  }
};

LL.buyUpgrade = function (id) {
  const u = LL.UPGRADES.find((x) => x.id === id);
  if (!u || LL.state.upgrades[id]) return false;
  if (LL.state.coins < u.price) {
    LL.showToast('Not enough coins for ' + u.name + '<small>Deliver parcels and gather shards to earn more.</small>');
    return false;
  }
  LL.state.coins -= u.price;
  LL.state.upgrades[id] = true;
  LL.playCoinSound();
  LL.showToast('✦ ' + u.name + ' acquired<small>' + u.desc + '</small>');
  LL.applyUpgradeEffects();
  LL.saveGameState();
  LL.renderShop();
  return true;
};
LL.applyUpgradeEffects = function () {
  const u = LL.state.upgrades;
  LL.player.staminaMax = u.boots ? 135 : 100;
  LL.player.runSpeed = u.boots ? 11.4 : 9.6;
  LL.boatSpeedFactor = u.sail ? 1.35 : 1;
  LL.gliderSinkFactor = u.glider ? 0.5 : 1;
  if (LL.courier) {
    LL.courier.userData.lanternLight.distance = u.lantern ? 46 : 30;
  }
};

// ---------- Shop ----------
LL.renderShop = function () {
  const wrap = document.getElementById('shop-items');
  if (!wrap) return;
  document.getElementById('shop-coins').textContent = '◉ ' + LL.state.coins;
  wrap.innerHTML = LL.UPGRADES.map((u) => {
    const owned = !!LL.state.upgrades[u.id];
    const afford = LL.state.coins >= u.price;
    return '<div class="shop-item"><h3>' + u.name + '</h3><p>' + u.desc + '</p>' +
      (owned ? '<button disabled>Owned ✓</button>'
        : '<button data-buy="' + u.id + '"' + (afford ? '' : ' disabled') + '>Buy · ◉ ' + u.price + '</button>') +
      '</div>';
  }).join('');
  wrap.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => LL.buyUpgrade(btn.dataset.buy));
  });
};
