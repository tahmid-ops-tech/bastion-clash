(function () {
  window.BC = window.BC || {};

  const SAVE_KEY = 'bastion_clash_save_v1';
  const {
    GRID_SIZE,
    BUILDINGS,
    TROOPS,
    TROOP_ORDER,
    getBuildingMaxHp,
    getBuildingUpgradeCost,
    getBuildingBuildTime,
    getTroopStats,
  } = window.BC.DATA;
  const SFX = window.BC.SFX;

  let listeners = [];
  function emit(event, payload) {
    listeners.forEach((fn) => fn(event, payload));
  }

  function createStarterVillage() {
    let nextId = 1;
    const makeB = (type, x, y, level = 1) => ({
      id: nextId++,
      type,
      x,
      y,
      level,
      stored: type === 'gold_mine' || type === 'elixir_collector' ? 120 : 0,
      upgradingUntil: null,
      upgradeDurationMs: 0,
    });

    return {
      nextId,
      gold: 2500,
      elixir: 2500,
      gems: 999999999, // Infinite gems mode!
      unlimitedGems: true,
      trophies: 0,
      campaignStars: {},
      troopLevels: {
        barbarian: 1,
        archer: 1,
        giant: 1,
        goblin: 1,
        wizard: 1,
      },
      army: {
        barbarian: 10,
        archer: 10,
        giant: 0,
        goblin: 0,
        wizard: 0,
      },
      trainingQueue: [], // { type, finishAt, durationMs }
      lastTick: Date.now(),
      buildings: [
        makeB('town_hall', 10, 10, 1),
        makeB('gold_mine', 6, 8, 1),
        makeB('elixir_collector', 15, 8, 1),
        makeB('gold_storage', 6, 13, 1),
        makeB('elixir_storage', 15, 13, 1),
        makeB('army_camp', 9, 15, 1),
        makeB('barracks', 10, 6, 1),
        makeB('cannon', 8, 11, 1),
        makeB('archer_tower', 14, 11, 1),
        makeB('gem_shrine', 13, 15, 1),
        // Starter wall strip
        makeB('wall', 8, 9, 1),
        makeB('wall', 9, 9, 1),
        makeB('wall', 13, 9, 1),
        makeB('wall', 14, 9, 1),
      ],
    };
  }

  function loadVillage() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createStarterVillage();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.buildings)) return createStarterVillage();
      parsed.gems = 999999999;
      parsed.unlimitedGems = true;
      parsed.campaignStars = parsed.campaignStars || {};
      parsed.troopLevels = Object.assign({ barbarian: 1, archer: 1, giant: 1, goblin: 1, wizard: 1 }, parsed.troopLevels || {});
      parsed.army = Object.assign({ barbarian: 0, archer: 0, giant: 0, goblin: 0, wizard: 0 }, parsed.army || {});
      parsed.trainingQueue = Array.isArray(parsed.trainingQueue) ? parsed.trainingQueue : [];
      return parsed;
    } catch {
      return createStarterVillage();
    }
  }

  const state = {
    mode: 'home', // 'home' | 'battle'
    village: loadVillage(),
    selectedId: null,
    placement: null, // { mode: 'new'|'move', type, buildingId?, gx, gy, valid, level }
    battle: null,
    particles: [],
    floatingTexts: [],
    shake: 0,
    saveTimer: 0,
  };

  // Fix nextId if needed
  state.village.nextId = Math.max(
    state.village.nextId || 1,
    state.village.buildings.reduce((m, b) => Math.max(m, (b.id || 0) + 1), 1)
  );

  function save() {
    try {
      state.village.lastTick = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state.village));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getTHLevel() {
    const th = state.village.buildings.find((b) => b.type === 'town_hall');
    return th ? th.level : 1;
  }

  function getMaxBarracksLevel() {
    let max = 1;
    for (const b of state.village.buildings) {
      if (b.type === 'barracks') max = Math.max(max, b.level);
    }
    return max;
  }

  function getStorageCaps() {
    let goldCap = 4000;
    let elixirCap = 4000;
    for (const b of state.village.buildings) {
      if (b.type === 'gold_storage') goldCap += BUILDINGS.gold_storage.storageCap[b.level] || 0;
      if (b.type === 'elixir_storage') elixirCap += BUILDINGS.elixir_storage.storageCap[b.level] || 0;
      if (b.type === 'town_hall') {
        goldCap += b.level * 2000;
        elixirCap += b.level * 2000;
      }
    }
    return { goldCap, elixirCap };
  }

  function getArmyCapacity() {
    let cap = 0;
    for (const b of state.village.buildings) {
      if (b.type === 'army_camp') cap += BUILDINGS.army_camp.armyCap[b.level] || 20;
    }
    return Math.max(20, cap);
  }

  function getArmyUsed() {
    let used = 0;
    for (const id of TROOP_ORDER) {
      used += (state.village.army[id] || 0) * TROOPS[id].housing;
    }
    for (const q of state.village.trainingQueue) {
      used += TROOPS[q.type].housing;
    }
    return used;
  }

  function getBuildingCount(type) {
    return state.village.buildings.filter((b) => b.type === type).length;
  }

  function getBuildingLimit(type) {
    const th = getTHLevel();
    return BUILDINGS[type].limitsByTH[Math.min(5, th)] || 0;
  }

  function addFloatingText(x, y, text, color = '#fef08a', size = 15, life = 1.1) {
    state.floatingTexts.push({ x, y, text, color, size, life, maxLife: life });
  }

  function spawnParticles(x, y, color, count = 8, speed = 2.4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        color,
        size: 2.5 + Math.random() * 3.5,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function canPlaceBuilding(type, gx, gy, ignoreId = null) {
    const size = BUILDINGS[type].size;
    if (gx < 0 || gy < 0 || gx + size > GRID_SIZE || gy + size > GRID_SIZE) return false;
    for (const b of state.village.buildings) {
      if (b.id === ignoreId) continue;
      const bs = BUILDINGS[b.type].size;
      const overlap = gx < b.x + bs && gx + size > b.x && gy < b.y + bs && gy + size > b.y;
      if (overlap) return false;
    }
    return true;
  }

  function spendGems(amount) {
    // Unlimited Gems! Always stays infinite/full.
    state.village.gems = 999999999;
    return true;
  }

  function fillResourceWithGems(res) {
    const { goldCap, elixirCap } = getStorageCaps();
    spendGems(10);
    if (res === 'gold') {
      state.village.gold = goldCap;
      SFX.gem();
      emit('toast', { text: `Gold filled to ${goldCap.toLocaleString()}! (Free ∞ Gems)`, type: 'gem' });
    } else {
      state.village.elixir = elixirCap;
      SFX.gem();
      emit('toast', { text: `Elixir filled to ${elixirCap.toLocaleString()}! (Free ∞ Gems)`, type: 'gem' });
    }
    save();
    emit('stateChanged');
  }

  function startPlacement(type) {
    if (getBuildingCount(type) >= getBuildingLimit(type)) {
      SFX.error();
      emit('toast', { text: `Upgrade Town Hall to place more ${BUILDINGS[type].name}s!`, type: 'error' });
      return false;
    }
    const cost = getBuildingUpgradeCost(type, 1);
    if (cost.resource === 'gold' && state.village.gold < cost.amount) {
      // Friendly hint: can fill gold with unlimited gems
      fillResourceWithGems('gold');
    } else if (cost.resource === 'elixir' && state.village.elixir < cost.amount) {
      fillResourceWithGems('elixir');
    }
    state.selectedId = null;
    state.placement = {
      mode: 'new',
      type,
      level: 1,
      gx: Math.floor(GRID_SIZE / 2) - 1,
      gy: Math.floor(GRID_SIZE / 2) - 1,
      valid: false,
    };
    state.placement.valid = canPlaceBuilding(type, state.placement.gx, state.placement.gy);
    SFX.click();
    emit('placementChanged');
    return true;
  }

  function startMove(buildingId) {
    const b = state.village.buildings.find((x) => x.id === buildingId);
    if (!b) return;
    state.placement = {
      mode: 'move',
      type: b.type,
      buildingId: b.id,
      level: b.level,
      gx: b.x,
      gy: b.y,
      valid: true,
    };
    state.selectedId = null;
    SFX.click();
    emit('placementChanged');
  }

  function updatePlacementCursor(gx, gy) {
    if (!state.placement) return;
    const size = BUILDINGS[state.placement.type].size;
    const clampedX = Math.max(0, Math.min(GRID_SIZE - size, gx));
    const clampedY = Math.max(0, Math.min(GRID_SIZE - size, gy));
    state.placement.gx = clampedX;
    state.placement.gy = clampedY;
    state.placement.valid = canPlaceBuilding(
      state.placement.type,
      clampedX,
      clampedY,
      state.placement.mode === 'move' ? state.placement.buildingId : null
    );
  }

  function confirmPlacement(multiPlace = false) {
    const p = state.placement;
    if (!p || !p.valid) {
      SFX.error();
      return false;
    }
    if (p.mode === 'move') {
      const b = state.village.buildings.find((x) => x.id === p.buildingId);
      if (b) {
        b.x = p.gx;
        b.y = p.gy;
        SFX.place();
        spawnParticles(p.gx + BUILDINGS[b.type].size / 2, p.gy + BUILDINGS[b.type].size / 2, '#d9f99d', 8);
      }
      state.placement = null;
      save();
      emit('placementChanged');
      emit('stateChanged');
      return true;
    }

    // New building placement
    if (getBuildingCount(p.type) >= getBuildingLimit(p.type)) {
      emit('toast', { text: `Maximum ${BUILDINGS[p.type].name}s placed for this TH level!`, type: 'error' });
      state.placement = null;
      emit('placementChanged');
      return false;
    }
    const cost = getBuildingUpgradeCost(p.type, 1);
    if (cost.resource === 'gold') {
      if (state.village.gold < cost.amount) fillResourceWithGems('gold');
      state.village.gold = Math.max(0, state.village.gold - cost.amount);
    } else if (cost.resource === 'elixir') {
      if (state.village.elixir < cost.amount) fillResourceWithGems('elixir');
      state.village.elixir = Math.max(0, state.village.elixir - cost.amount);
    }

    const durSec = getBuildingBuildTime(p.type, 1);
    const nb = {
      id: state.village.nextId++,
      type: p.type,
      x: p.gx,
      y: p.gy,
      level: 1,
      stored: 0,
      upgradingUntil: durSec > 0 ? Date.now() + durSec * 1000 : null,
      upgradeDurationMs: durSec * 1000,
    };
    state.village.buildings.push(nb);
    SFX.place();
    const s = BUILDINGS[p.type].size;
    spawnParticles(p.gx + s / 2, p.gy + s / 2, '#fef08a', 10);
    addFloatingText(p.gx + s / 2, p.gy, `+${BUILDINGS[p.type].name}`, '#ffffff', 13);

    if (p.type === 'wall' && multiPlace && getBuildingCount('wall') < getBuildingLimit('wall')) {
      p.valid = canPlaceBuilding('wall', p.gx, p.gy);
    } else {
      state.placement = null;
    }
    save();
    emit('placementChanged');
    emit('stateChanged');
    return true;
  }

  function cancelPlacement() {
    state.placement = null;
    SFX.click();
    emit('placementChanged');
  }

  function upgradeBuilding(buildingId, instantWithGems = false) {
    const b = state.village.buildings.find((x) => x.id === buildingId);
    if (!b) return;
    const def = BUILDINGS[b.type];
    if (b.level >= def.maxLevel) {
      emit('toast', { text: `${def.name} is already max level!`, type: 'info' });
      return;
    }
    const targetLevel = b.level + 1;
    const cost = getBuildingUpgradeCost(b.type, targetLevel);

    if (instantWithGems) {
      spendGems(50);
      b.level = targetLevel;
      b.upgradingUntil = null;
      b.upgradeDurationMs = 0;
      delete b.pendingLevel;
      SFX.gem();
      const s = def.size;
      spawnParticles(b.x + s / 2, b.y + s / 2, '#6ee7b7', 16, 3.2);
      addFloatingText(b.x + s / 2, b.y, `LV ${targetLevel}! 💎`, '#6ee7b7', 17, 1.3);
      emit('toast', { text: `${def.name} upgraded to Lv.${targetLevel} with Unlimited Gems!`, type: 'gem' });
    } else {
      if (cost.resource === 'gold' && state.village.gold < cost.amount) {
        emit('toast', { text: `Not enough Gold! Click + or use Instant Gem Upgrade.`, type: 'error' });
        SFX.error();
        return;
      }
      if (cost.resource === 'elixir' && state.village.elixir < cost.amount) {
        emit('toast', { text: `Not enough Elixir! Click + or use Instant Gem Upgrade.`, type: 'error' });
        SFX.error();
        return;
      }
      if (cost.resource === 'gold') state.village.gold -= cost.amount;
      if (cost.resource === 'elixir') state.village.elixir -= cost.amount;
      const durSec = getBuildingBuildTime(b.type, targetLevel);
      if (durSec <= 0) {
        b.level = targetLevel;
        SFX.place();
        addFloatingText(b.x + def.size / 2, b.y, `LV ${targetLevel}!`, '#fde047', 15);
      } else {
        b.upgradingUntil = Date.now() + durSec * 1000;
        b.upgradeDurationMs = durSec * 1000;
        SFX.place();
      }
    }
    save();
    emit('stateChanged');
  }

  function finishBuildingWithGems(buildingId) {
    const b = state.village.buildings.find((x) => x.id === buildingId);
    if (!b || !b.upgradingUntil) return;
    spendGems(20);
    if (b.upgradingUntil > Date.now()) {
      // If it was upgrading from an existing level (lvl >= 1) and duration > 0, check if lvl1 new build vs upgrade
      // New builds start at lvl 1 and keep lvl 1; upgrades increment level on completion
      if (b.pendingLevel) {
        b.level = b.pendingLevel;
        delete b.pendingLevel;
      }
      b.upgradingUntil = null;
      b.upgradeDurationMs = 0;
    }
    SFX.gem();
    const s = BUILDINGS[b.type].size;
    spawnParticles(b.x + s / 2, b.y + s / 2, '#6ee7b7', 14);
    addFloatingText(b.x + s / 2, b.y, 'DONE! 💎', '#6ee7b7', 16);
    save();
    emit('stateChanged');
  }

  function finishAllWithGems() {
    let did = 0;
    const now = Date.now();
    for (const b of state.village.buildings) {
      if (b.upgradingUntil && b.upgradingUntil > now) {
        b.upgradingUntil = null;
        b.upgradeDurationMs = 0;
        if (b.pendingLevel) {
          b.level = b.pendingLevel;
          delete b.pendingLevel;
        }
        did++;
        spawnParticles(b.x + BUILDINGS[b.type].size / 2, b.y + BUILDINGS[b.type].size / 2, '#6ee7b7', 10);
      }
    }
    if (state.village.trainingQueue.length > 0) {
      for (const q of state.village.trainingQueue) {
        state.village.army[q.type] = (state.village.army[q.type] || 0) + 1;
        did++;
      }
      state.village.trainingQueue = [];
    }
    if (did === 0) {
      emit('toast', { text: 'Everything is already complete! Try Instant Gem Upgrade on any building.', type: 'info' });
      SFX.click();
      return;
    }
    spendGems(did * 10);
    SFX.gem();
    emit('toast', { text: `Instant-finished ${did} task(s) with Unlimited Gems!`, type: 'gem' });
    save();
    emit('stateChanged');
  }

  function maxAllVillageWithGems() {
    spendGems(9999);
    for (const b of state.village.buildings) {
      b.level = BUILDINGS[b.type].maxLevel;
      b.upgradingUntil = null;
      b.upgradeDurationMs = 0;
      delete b.pendingLevel;
    }
    for (const id of TROOP_ORDER) {
      state.village.troopLevels[id] = 5;
    }
    const { goldCap, elixirCap } = getStorageCaps();
    state.village.gold = goldCap;
    state.village.elixir = elixirCap;
    // Fill army with a fun balanced max squad
    const cap = getArmyCapacity();
    state.village.army = {
      barbarian: 0,
      archer: 0,
      giant: 0,
      goblin: 0,
      wizard: 0,
    };
    state.village.trainingQueue = [];
    const wizCount = Math.min(8, Math.floor((cap * 0.4) / TROOPS.wizard.housing));
    const giantCount = Math.min(5, Math.floor((cap * 0.35) / TROOPS.giant.housing));
    state.village.army.wizard = wizCount;
    state.village.army.giant = giantCount;
    const rem = Math.max(0, cap - wizCount * 4 - giantCount * 5);
    state.village.army.archer = Math.floor(rem / 2);
    state.village.army.barbarian = rem - state.village.army.archer;

    SFX.victory();
    emit('toast', { text: 'Village, Troops & Storages MAXED with Unlimited Gems! 💎', type: 'gem' });
    save();
    emit('stateChanged');
  }

  function collectBuilding(b) {
    if (!b || !b.stored || b.stored < 1) return 0;
    const { goldCap, elixirCap } = getStorageCaps();
    const amount = Math.floor(b.stored);
    if (b.type === 'gold_mine') {
      const gained = Math.min(amount, Math.max(0, goldCap - state.village.gold));
      state.village.gold = Math.min(goldCap, state.village.gold + amount);
      b.stored = 0;
      SFX.collectGold();
      addFloatingText(b.x + 1, b.y, `+${amount.toLocaleString()} 🪙`, '#fde047', 15);
      spawnParticles(b.x + 1, b.y + 0.5, '#fbbf24', 7);
      emit('stateChanged');
      return gained || amount;
    }
    if (b.type === 'elixir_collector') {
      const gained = Math.min(amount, Math.max(0, elixirCap - state.village.elixir));
      state.village.elixir = Math.min(elixirCap, state.village.elixir + amount);
      b.stored = 0;
      SFX.collectElixir();
      addFloatingText(b.x + 1, b.y, `+${amount.toLocaleString()} 🧪`, '#f0abfc', 15);
      spawnParticles(b.x + 1, b.y + 0.5, '#e879f9', 7);
      emit('stateChanged');
      return gained || amount;
    }
    return 0;
  }

  function collectAll() {
    let total = 0;
    for (const b of state.village.buildings) {
      if (b.stored >= 15) total += collectBuilding(b);
    }
    if (total > 0) {
      save();
      emit('stateChanged');
    }
    return total;
  }

  function removeWall(buildingId) {
    const idx = state.village.buildings.findIndex((b) => b.id === buildingId && b.type === 'wall');
    if (idx === -1) return;
    state.village.buildings.splice(idx, 1);
    state.selectedId = null;
    SFX.click();
    save();
    emit('stateChanged');
  }

  function trainTroop(type, instantWithGems = false) {
    const def = TROOPS[type];
    if (!def) return;
    if (getMaxBarracksLevel() < def.unlockBarracks) {
      emit('toast', { text: `Upgrade Barracks to Lv.${def.unlockBarracks} to unlock ${def.name}!`, type: 'error' });
      SFX.error();
      return;
    }
    const cap = getArmyCapacity();
    if (getArmyUsed() + def.housing > cap) {
      emit('toast', { text: 'Army Camp is full! Upgrade or build another Army Camp.', type: 'error' });
      SFX.error();
      return;
    }
    if (instantWithGems) {
      spendGems(5);
      state.village.army[type] = (state.village.army[type] || 0) + 1;
      SFX.gem();
    } else {
      if (state.village.elixir < def.cost) fillResourceWithGems('elixir');
      state.village.elixir = Math.max(0, state.village.elixir - def.cost);
      const lastEnd = state.village.trainingQueue.length > 0
        ? state.village.trainingQueue[state.village.trainingQueue.length - 1].finishAt
        : Date.now();
      state.village.trainingQueue.push({
        type,
        durationMs: def.trainTime * 1000,
        finishAt: lastEnd + def.trainTime * 1000,
      });
      SFX.click();
    }
    save();
    emit('stateChanged');
  }

  function fillArmyWithGems(type) {
    const def = TROOPS[type];
    if (getMaxBarracksLevel() < def.unlockBarracks) {
      emit('toast', { text: `Upgrade Barracks to Lv.${def.unlockBarracks} first!`, type: 'error' });
      return;
    }
    const cap = getArmyCapacity();
    const room = cap - getArmyUsed();
    const qty = Math.floor(room / def.housing);
    if (qty <= 0) {
      emit('toast', { text: 'Army Camp is full!', type: 'info' });
      return;
    }
    spendGems(qty * 5);
    state.village.army[type] = (state.village.army[type] || 0) + qty;
    SFX.gem();
    emit('toast', { text: `Instant-trained ${qty}× ${def.name}!`, type: 'gem' });
    save();
    emit('stateChanged');
  }

  function clearArmy() {
    for (const id of TROOP_ORDER) state.village.army[id] = 0;
    state.village.trainingQueue = [];
    SFX.click();
    save();
    emit('stateChanged');
  }

  function upgradeTroop(type) {
    const cur = state.village.troopLevels[type] || 1;
    if (cur >= 5) return;
    spendGems(80);
    state.village.troopLevels[type] = cur + 1;
    SFX.gem();
    emit('toast', { text: `${TROOPS[type].name} upgraded to Lv.${cur + 1} with Unlimited Gems!`, type: 'gem' });
    save();
    emit('stateChanged');
  }

  // ===== BATTLE ENGINE =====
  function startBattle(baseData) {
    const totalTroops = TROOP_ORDER.reduce((s, id) => s + (state.village.army[id] || 0), 0);
    if (totalTroops <= 0) {
      emit('toast', { text: 'Train troops in Army first before attacking!', type: 'error' });
      SFX.error();
      return false;
    }

    const buildings = baseData.buildings.map((b, idx) => ({
      id: idx + 1,
      type: b.type,
      x: b.x,
      y: b.y,
      level: b.level,
      hp: getBuildingMaxHp(b.type, b.level),
      maxHp: getBuildingMaxHp(b.type, b.level),
      destroyed: false,
      hitFlash: 0,
      cooldown: Math.random() * 0.6,
      aimAngle: 0,
    }));

    const counts = {};
    for (const id of TROOP_ORDER) counts[id] = state.village.army[id] || 0;
    const firstAvail = TROOP_ORDER.find((id) => counts[id] > 0) || 'barbarian';

    state.mode = 'battle';
    state.selectedId = null;
    state.placement = null;
    state.particles = [];
    state.floatingTexts = [];
    state.battle = {
      base: baseData,
      buildings,
      units: [],
      projectiles: [],
      remainingTroops: counts,
      selectedTroop: firstAvail,
      timeLeft: 180,
      speed: 1,
      nextUnitId: 1,
      destruction: 0,
      stars: 0,
      thDestroyed: false,
      ended: false,
      startedCombat: false,
      lootGold: baseData.rewardGold,
      lootElixir: baseData.rewardElixir,
    };

    SFX.click();
    emit('modeChanged', 'battle');
    emit('stateChanged');
    return true;
  }

  function canDeployAt(wx, wy) {
    if (!state.battle || state.battle.ended) return false;
    if (wx < -1.5 || wy < -1.5 || wx > GRID_SIZE + 1.5 || wy > GRID_SIZE + 1.5) return false;
    for (const b of state.battle.buildings) {
      if (b.destroyed) continue;
      const s = BUILDINGS[b.type].size;
      const m = 1;
      if (wx >= b.x - m && wx <= b.x + s + m && wy >= b.y - m && wy <= b.y + s + m) {
        return false;
      }
    }
    return true;
  }

  function deployTroop(wx, wy) {
    const bt = state.battle;
    if (!bt || bt.ended) return false;
    let type = bt.selectedTroop;
    if (!type || bt.remainingTroops[type] <= 0) {
      const next = TROOP_ORDER.find((id) => bt.remainingTroops[id] > 0);
      if (!next) return false;
      type = next;
      bt.selectedTroop = next;
    }
    if (!canDeployAt(wx, wy)) {
      SFX.error();
      addFloatingText(wx, wy, 'Blocked!', '#f87171', 12, 0.7);
      return false;
    }

    const lvl = state.village.troopLevels[type] || 1;
    const stats = getTroopStats(type, lvl);
    bt.remainingTroops[type]--;
    bt.startedCombat = true;
    bt.units.push({
      id: bt.nextUnitId++,
      type,
      level: lvl,
      x: wx,
      y: wy,
      hp: stats.hp,
      maxHp: stats.hp,
      dmg: stats.dmgPerHit,
      cooldown: 0,
      moving: true,
      hitFlash: 0,
    });
    SFX.deploy();
    spawnParticles(wx, wy, TROOPS[type].color, 6, 1.8);
    if (bt.remainingTroops[type] <= 0) {
      const next = TROOP_ORDER.find((id) => bt.remainingTroops[id] > 0);
      if (next) bt.selectedTroop = next;
    }
    emit('battleTroopsChanged');
    return true;
  }

  function findTargetBuilding(unit, buildings) {
    const def = TROOPS[unit.type];
    const aliveNonWall = buildings.filter((b) => !b.destroyed && b.type !== 'wall');
    if (aliveNonWall.length === 0) return null;

    let pool = aliveNonWall;
    if (def.targetPref === 'defense') {
      const defs = aliveNonWall.filter((b) => BUILDINGS[b.type].category === 'defense');
      if (defs.length > 0) pool = defs;
    } else if (def.targetPref === 'resource') {
      const res = aliveNonWall.filter((b) =>
        ['gold_mine', 'elixir_collector', 'gold_storage', 'elixir_storage', 'town_hall'].includes(b.type)
      );
      if (res.length > 0) pool = res;
    }

    let best = null;
    let bestDist = Infinity;
    for (const b of pool) {
      const s = BUILDINGS[b.type].size;
      const cx = b.x + s / 2;
      const cy = b.y + s / 2;
      const d = Math.hypot(cx - unit.x, cy - unit.y);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  function damageBuilding(b, dmg) {
    if (b.destroyed) return;
    b.hp -= dmg;
    b.hitFlash = 1;
    if (b.hp <= 0) {
      b.hp = 0;
      b.destroyed = true;
      const s = BUILDINGS[b.type].size;
      const cx = b.x + s / 2;
      const cy = b.y + s / 2;
      SFX.destroy();
      state.shake = Math.min(10, state.shake + (b.type === 'town_hall' ? 9 : 4));
      spawnParticles(cx, cy, b.type === 'town_hall' ? '#fbbf24' : '#a8a29e', b.type === 'town_hall' ? 24 : 12, 3.6);
      if (b.type === 'town_hall') {
        state.battle.thDestroyed = true;
        addFloatingText(cx, cy - 0.5, 'TOWN HALL! ★', '#fde047', 18, 1.4);
      }
      recalcDestruction();
    }
  }

  function recalcDestruction() {
    const bt = state.battle;
    if (!bt) return;
    const nonWalls = bt.buildings.filter((b) => b.type !== 'wall');
    const destroyed = nonWalls.filter((b) => b.destroyed).length;
    bt.destruction = nonWalls.length === 0 ? 100 : Math.floor((destroyed / nonWalls.length) * 100);
    let stars = 0;
    if (bt.destruction >= 50) stars++;
    if (bt.thDestroyed) stars++;
    if (bt.destruction >= 100) stars = 3;
    bt.stars = stars;
    if (bt.destruction >= 100 && !bt.ended) {
      finishBattle();
    }
  }

  function finishBattle() {
    const bt = state.battle;
    if (!bt || bt.ended) return;
    bt.ended = true;
    recalcDestruction();

    const lootFactor = bt.destruction / 100;
    const gainedGold = Math.round(bt.lootGold * Math.max(bt.stars > 0 ? 0.55 : lootFactor, lootFactor));
    const gainedElixir = Math.round(bt.lootElixir * Math.max(bt.stars > 0 ? 0.55 : lootFactor, lootFactor));
    const trophyDelta = bt.stars > 0 ? Math.round((bt.base.trophies * bt.stars) / 3) : 0;

    const { goldCap, elixirCap } = getStorageCaps();
    state.village.gold = Math.min(goldCap, state.village.gold + gainedGold);
    state.village.elixir = Math.min(elixirCap, state.village.elixir + gainedElixir);
    state.village.trophies += trophyDelta;

    if (!bt.base.isRandom) {
      const prev = state.village.campaignStars[bt.base.id] || 0;
      if (bt.stars > prev) state.village.campaignStars[bt.base.id] = bt.stars;
    }

    // Consume deployed troops? Since unlimited gems mode is fun, keep remaining + optional refill button!
    for (const id of TROOP_ORDER) {
      state.village.army[id] = bt.remainingTroops[id] || 0;
    }

    if (bt.stars > 0) SFX.victory();
    save();
    emit('battleEnded', {
      baseName: bt.base.name,
      stars: bt.stars,
      destruction: bt.destruction,
      gold: gainedGold,
      elixir: gainedElixir,
      trophies: trophyDelta,
    });
    emit('stateChanged');
  }

  function returnHome() {
    state.mode = 'home';
    state.battle = null;
    state.particles = [];
    state.floatingTexts = [];
    emit('modeChanged', 'home');
    emit('stateChanged');
  }

  function stepBattle(dtRaw) {
    const bt = state.battle;
    if (!bt || bt.ended) return;
    const dt = dtRaw * bt.speed;

    if (bt.startedCombat) {
      bt.timeLeft = Math.max(0, bt.timeLeft - dt);
      if (bt.timeLeft <= 0) {
        finishBattle();
        return;
      }
    }

    // Update buildings hitFlash & defense firing
    for (const b of bt.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      if (b.destroyed) continue;
      const def = BUILDINGS[b.type];
      if (def.category !== 'defense' || !def.range) continue;

      b.cooldown -= dt;
      if (b.cooldown <= 0 && bt.units.length > 0) {
        const cx = b.x + def.size / 2;
        const cy = b.y + def.size / 2;
        let target = null;
        let minD = def.range;
        const minR = def.minRange || 0;
        for (const u of bt.units) {
          const d = Math.hypot(u.x - cx, u.y - cy);
          if (d >= minR && d <= minD) {
            minD = d;
            target = u;
          }
        }
        if (target) {
          b.aimAngle = Math.atan2(target.y - cy, target.x - cx);
          b.cooldown = def.fireRate;
          const dmg = def.damage[b.level] || def.damage[1];
          const speed = def.projectile === 'mortar' ? 5.2 : def.projectile === 'arrow' ? 14 : def.projectile === 'arcane' ? 8.5 : 10.5;
          const travelTime = Math.max(0.12, Math.hypot(target.x - cx, target.y - cy) / speed);
          bt.projectiles.push({
            from: 'enemy',
            kind: def.projectile,
            sx: cx,
            sy: cy,
            x: cx,
            y: cy,
            tx: target.x,
            ty: target.y,
            t: 0,
            duration: travelTime,
            arcHeight: def.projectile === 'mortar' ? 2.6 : def.projectile === 'arrow' ? 0.5 : 0.2,
            dmg,
            splash: def.splash || 0,
            targetUnitId: target.id,
          });
          if (def.projectile === 'cannonball') SFX.cannon();
          else if (def.projectile === 'arrow') SFX.arrow();
          else if (def.projectile === 'mortar') SFX.mortar();
          else if (def.projectile === 'arcane') SFX.arcane();
        }
      }
    }

    // Update units
    for (const u of bt.units) {
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 4);
      u.cooldown = Math.max(0, u.cooldown - dt);

      const target = findTargetBuilding(u, bt.buildings);
      if (!target) {
        u.moving = false;
        continue;
      }

      const def = TROOPS[u.type];
      const ts = BUILDINGS[target.type].size;
      const tcx = target.x + ts / 2;
      const tcy = target.y + ts / 2;
      const dx = tcx - u.x;
      const dy = tcy - u.y;
      const distEdge = Math.hypot(
        Math.max(target.x - u.x, 0, u.x - (target.x + ts)),
        Math.max(target.y - u.y, 0, u.y - (target.y + ts))
      );

      if (distEdge <= def.range) {
        u.moving = false;
        if (u.cooldown <= 0) {
          u.cooldown = def.attackRate;
          let hitDmg = u.dmg;
          if (def.resourceBonus && ['gold_mine', 'elixir_collector', 'gold_storage', 'elixir_storage'].includes(target.type)) {
            hitDmg *= def.resourceBonus;
          }
          if (def.projectile) {
            const spd = def.projectile === 'arrow' ? 12 : 8;
            bt.projectiles.push({
              from: 'ally',
              kind: def.projectile,
              sx: u.x,
              sy: u.y,
              x: u.x,
              y: u.y,
              tx: tcx,
              ty: tcy,
              t: 0,
              duration: Math.max(0.12, Math.hypot(dx, dy) / spd),
              arcHeight: def.projectile === 'arrow' ? 0.35 : 0.25,
              dmg: hitDmg,
              splash: def.splash || 0,
              targetBuildingId: target.id,
            });
          } else {
            damageBuilding(target, hitDmg);
            spawnParticles(tcx, tcy, '#fef08a', 3, 1.4);
          }
        }
      } else {
        u.moving = true;
        const dist = Math.hypot(dx, dy) || 1;
        const step = Math.min(dist, def.speed * dt);
        const nx = u.x + (dx / dist) * step;
        const ny = u.y + (dy / dist) * step;

        // Check if blocked by a wall
        const blockingWall = bt.buildings.find(
          (b) => !b.destroyed && b.type === 'wall' && nx >= b.x - 0.15 && nx <= b.x + 1.15 && ny >= b.y - 0.15 && ny <= b.y + 1.15
        );
        if (blockingWall && !def.projectile) {
          u.moving = false;
          if (u.cooldown <= 0) {
            u.cooldown = def.attackRate;
            damageBuilding(blockingWall, u.dmg);
            spawnParticles(blockingWall.x + 0.5, blockingWall.y + 0.5, '#d6d3d1', 3, 1.3);
          }
        } else {
          u.x = nx;
          u.y = ny;
        }
      }
    }

    // Update projectiles
    for (let i = bt.projectiles.length - 1; i >= 0; i--) {
      const pr = bt.projectiles[i];
      pr.t += dt / pr.duration;
      const clampedT = Math.min(1, pr.t);
      pr.x = pr.sx + (pr.tx - pr.sx) * clampedT;
      pr.y = pr.sy + (pr.ty - pr.sy) * clampedT;

      if (pr.t >= 1) {
        if (pr.from === 'enemy') {
          if (pr.splash > 0) {
            for (const u of bt.units) {
              if (Math.hypot(u.x - pr.tx, u.y - pr.ty) <= pr.splash) {
                u.hp -= pr.dmg;
                u.hitFlash = 1;
              }
            }
            spawnParticles(pr.tx, pr.ty, pr.kind === 'arcane' ? '#e879f9' : '#fb923c', 12, 3.0);
          } else {
            const u = bt.units.find((x) => x.id === pr.targetUnitId);
            if (u && Math.hypot(u.x - pr.tx, u.y - pr.ty) < 1.5) {
              u.hp -= pr.dmg;
              u.hitFlash = 1;
            }
            spawnParticles(pr.tx, pr.ty, '#e2e8f0', 4, 1.5);
          }
        } else {
          const b = bt.buildings.find((x) => x.id === pr.targetBuildingId);
          if (pr.splash > 0) {
            for (const ob of bt.buildings) {
              if (ob.destroyed) continue;
              const s = BUILDINGS[ob.type].size;
              if (Math.hypot(ob.x + s / 2 - pr.tx, ob.y + s / 2 - pr.ty) <= pr.splash + s * 0.4) {
                damageBuilding(ob, pr.dmg);
              }
            }
            spawnParticles(pr.tx, pr.ty, '#f0abfc', 10, 2.8);
          } else if (b) {
            damageBuilding(b, pr.dmg);
          }
        }
        bt.projectiles.splice(i, 1);
      }
    }

    // Remove dead units
    for (let i = bt.units.length - 1; i >= 0; i--) {
      if (bt.units[i].hp <= 0) {
        spawnParticles(bt.units[i].x, bt.units[i].y, TROOPS[bt.units[i].type].color, 8, 2.0);
        bt.units.splice(i, 1);
      }
    }

    // Auto-end if all troops deployed and all dead
    const anyLeftToDeploy = TROOP_ORDER.some((id) => bt.remainingTroops[id] > 0);
    if (bt.startedCombat && !anyLeftToDeploy && bt.units.length === 0 && !bt.ended) {
      finishBattle();
    }
  }

  function update(dt) {
    const now = Date.now();
    // Always keep gems infinite
    state.village.gems = 999999999;

    // Home ticks
    if (state.mode === 'home') {
      let dirty = false;
      for (const b of state.village.buildings) {
        if (b.upgradingUntil && b.upgradingUntil <= now) {
          b.upgradingUntil = null;
          b.upgradeDurationMs = 0;
          if (b.pendingLevel) {
            b.level = b.pendingLevel;
            delete b.pendingLevel;
          }
          spawnParticles(b.x + BUILDINGS[b.type].size / 2, b.y + BUILDINGS[b.type].size / 2, '#fde047', 12);
          dirty = true;
        }
        const def = BUILDINGS[b.type];
        if ((b.type === 'gold_mine' || b.type === 'elixir_collector') && !b.upgradingUntil) {
          const perSec = (def.prodPerHour[b.level] || 1200) / 3600;
          const cap = def.cap[b.level] || 2500;
          b.stored = Math.min(cap, (b.stored || 0) + perSec * dt * 3); // brisk 3x live feel
        }
      }

      // Training queue completion
      while (state.village.trainingQueue.length > 0 && state.village.trainingQueue[0].finishAt <= now) {
        const done = state.village.trainingQueue.shift();
        state.village.army[done.type] = (state.village.army[done.type] || 0) + 1;
        dirty = true;
      }

      if (dirty) {
        save();
        emit('stateChanged');
      }
    } else if (state.mode === 'battle') {
      stepBattle(dt);
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 4.5 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Floating texts
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 1.0 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    // Shake decay
    state.shake = Math.max(0, state.shake - dt * 22);

    // Periodic save
    state.saveTimer += dt;
    if (state.saveTimer > 8) {
      state.saveTimer = 0;
      save();
    }
  }

  function resetVillage() {
    state.village = createStarterVillage();
    state.selectedId = null;
    state.placement = null;
    state.mode = 'home';
    state.battle = null;
    save();
    emit('modeChanged', 'home');
    emit('stateChanged');
    emit('toast', { text: 'Fresh village created with Unlimited Gems!', type: 'info' });
  }

  // Upgrade with timer needs pendingLevel support
  const origUpgrade = upgradeBuilding;
  function upgradeBuildingWithPending(buildingId, instantWithGems = false) {
    const b = state.village.buildings.find((x) => x.id === buildingId);
    if (!b) return;
    if (instantWithGems) return origUpgrade(buildingId, true);
    const def = BUILDINGS[b.type];
    if (b.level >= def.maxLevel || b.upgradingUntil) return;
    const targetLevel = b.level + 1;
    const cost = getBuildingUpgradeCost(b.type, targetLevel);
    if (cost.resource === 'gold' && state.village.gold < cost.amount) {
      emit('toast', { text: `Need ${cost.amount.toLocaleString()} Gold! Click + or use Instant Gem Upgrade.`, type: 'error' });
      SFX.error();
      return;
    }
    if (cost.resource === 'elixir' && state.village.elixir < cost.amount) {
      emit('toast', { text: `Need ${cost.amount.toLocaleString()} Elixir! Click + or use Instant Gem Upgrade.`, type: 'error' });
      SFX.error();
      return;
    }
    if (cost.resource === 'gold') state.village.gold -= cost.amount;
    if (cost.resource === 'elixir') state.village.elixir -= cost.amount;
    const durSec = getBuildingBuildTime(b.type, targetLevel);
    if (durSec <= 0) {
      b.level = targetLevel;
      SFX.place();
      addFloatingText(b.x + def.size / 2, b.y, `LV ${targetLevel}!`, '#fde047', 15);
    } else {
      b.pendingLevel = targetLevel;
      b.upgradingUntil = Date.now() + durSec * 1000;
      b.upgradeDurationMs = durSec * 1000;
      SFX.place();
    }
    save();
    emit('stateChanged');
  }

  window.BC.ENGINE = {
    state,
    on: (fn) => listeners.push(fn),
    save,
    getTHLevel,
    getMaxBarracksLevel,
    getStorageCaps,
    getArmyCapacity,
    getArmyUsed,
    getBuildingCount,
    getBuildingLimit,
    fillResourceWithGems,
    startPlacement,
    startMove,
    updatePlacementCursor,
    confirmPlacement,
    cancelPlacement,
    upgradeBuilding: upgradeBuildingWithPending,
    finishBuildingWithGems,
    finishAllWithGems,
    maxAllVillageWithGems,
    collectBuilding,
    collectAll,
    removeWall,
    trainTroop,
    fillArmyWithGems,
    clearArmy,
    upgradeTroop,
    startBattle,
    deployTroop,
    finishBattle,
    returnHome,
    resetVillage,
    update,
  };
})();
