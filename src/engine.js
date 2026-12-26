(function () {
  window.BC = window.BC || {};

  const SAVE_KEY = 'bastion_clash_save_v2';
  const {
    GRID_SIZE,
    BUILDINGS,
    TROOPS,
    TROOP_ORDER,
    SPELLS,
    SPELL_ORDER,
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
      stored: type === 'gold_mine' || type === 'elixir_collector' ? 180 : type === 'dark_drill' ? 40 : 0,
      upgradingUntil: null,
      upgradeDurationMs: 0,
    });

    return {
      nextId,
      gold: 4000,
      elixir: 4000,
      dark: 600,
      gems: 999999999,
      unlimitedGems: true,
      trophies: 0,
      campaignStars: {},
      troopLevels: {
        barbarian: 1,
        archer: 1,
        giant: 1,
        goblin: 1,
        wizard: 1,
        iron_king: 1,
      },
      army: {
        barbarian: 10,
        archer: 10,
        giant: 2,
        goblin: 0,
        wizard: 0,
      },
      spells: {
        lightning: 2,
        heal: 1,
        rage: 1,
      },
      trainingQueue: [],
      lastTick: Date.now(),
      buildings: [
        makeB('town_hall', 10, 10, 1),
        makeB('clan_castle', 10, 14, 1),
        makeB('hero_altar', 7, 13, 1),
        makeB('gold_mine', 6, 8, 1),
        makeB('elixir_collector', 15, 8, 1),
        makeB('dark_drill', 14, 14, 1),
        makeB('gold_storage', 6, 16, 1),
        makeB('elixir_storage', 15, 16, 1),
        makeB('army_camp', 10, 18, 1),
        makeB('barracks', 10, 6, 1),
        makeB('spell_factory', 14, 5, 1),
        makeB('cannon', 8, 10, 1),
        makeB('archer_tower', 14, 10, 1),
        makeB('builder_hut', 5, 5, 1),
        makeB('gem_shrine', 17, 12, 1),
        makeB('wall', 8, 9, 1),
        makeB('wall', 9, 9, 1),
        makeB('wall', 10, 9, 1),
        makeB('wall', 11, 9, 1),
        makeB('wall', 12, 9, 1),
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
      parsed.dark = typeof parsed.dark === 'number' ? parsed.dark : 600;
      parsed.campaignStars = parsed.campaignStars || {};
      parsed.troopLevels = Object.assign({ barbarian: 1, archer: 1, giant: 1, goblin: 1, wizard: 1, iron_king: 1 }, parsed.troopLevels || {});
      parsed.army = Object.assign({ barbarian: 0, archer: 0, giant: 0, goblin: 0, wizard: 0 }, parsed.army || {});
      parsed.spells = Object.assign({ lightning: 2, heal: 1, rage: 1 }, parsed.spells || {});
      parsed.trainingQueue = Array.isArray(parsed.trainingQueue) ? parsed.trainingQueue : [];
      return parsed;
    } catch {
      return createStarterVillage();
    }
  }

  const state = {
    mode: 'home',
    village: loadVillage(),
    selectedId: null,
    placement: null,
    battle: null,
    particles: [],
    floatingTexts: [],
    shake: 0,
    saveTimer: 0,
  };

  state.village.nextId = Math.max(
    state.village.nextId || 1,
    state.village.buildings.reduce((m, b) => Math.max(m, (b.id || 0) + 1), 1)
  );

  function save() {
    try {
      state.village.lastTick = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state.village));
    } catch {}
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
    let goldCap = 6000;
    let elixirCap = 6000;
    let darkCap = 1200;
    for (const b of state.village.buildings) {
      if (b.type === 'gold_storage') goldCap += BUILDINGS.gold_storage.storageCap[b.level] || 0;
      if (b.type === 'elixir_storage') elixirCap += BUILDINGS.elixir_storage.storageCap[b.level] || 0;
      if (b.type === 'dark_storage') darkCap += BUILDINGS.dark_storage.storageCap[b.level] || 0;
      if (b.type === 'town_hall') {
        goldCap += b.level * 2500;
        elixirCap += b.level * 2500;
        darkCap += b.level * 400;
      }
    }
    return { goldCap, elixirCap, darkCap };
  }

  function getArmyCapacity() {
    let cap = 0;
    for (const b of state.village.buildings) {
      if (b.type === 'army_camp') cap += BUILDINGS.army_camp.armyCap[b.level] || 24;
    }
    return Math.max(24, cap);
  }

  function getSpellCapacity() {
    let cap = 0;
    for (const b of state.village.buildings) {
      if (b.type === 'spell_factory') cap += BUILDINGS.spell_factory.spellCap[b.level] || 3;
    }
    return Math.max(4, cap);
  }

  function getSpellUsed() {
    return SPELL_ORDER.reduce((sum, id) => sum + (state.village.spells[id] || 0), 0);
  }

  function getArmyUsed() {
    let used = 0;
    for (const id of TROOP_ORDER) {
      used += (state.village.army[id] || 0) * TROOPS[id].housing;
    }
    for (const q of state.village.trainingQueue) used += TROOPS[q.type].housing;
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
        x, y,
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
      if (gx < b.x + bs && gx + size > b.x && gy < b.y + bs && gy + size > b.y) return false;
    }
    return true;
  }

  function spendGems() {
    state.village.gems = 999999999;
    return true;
  }

  function fillResourceWithGems(res) {
    const { goldCap, elixirCap, darkCap } = getStorageCaps();
    spendGems();
    if (res === 'gold') {
      state.village.gold = goldCap;
      SFX.gem();
      emit('toast', { text: `Gold filled to ${goldCap.toLocaleString()}! (Free ∞ Gems)`, type: 'gem' });
    } else if (res === 'dark') {
      state.village.dark = darkCap;
      SFX.gem();
      emit('toast', { text: `Dark Elixir filled to ${darkCap.toLocaleString()}! (Free ∞ Gems)`, type: 'gem' });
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
    if (cost.resource === 'gold' && state.village.gold < cost.amount) fillResourceWithGems('gold');
    else if (cost.resource === 'elixir' && state.village.elixir < cost.amount) fillResourceWithGems('elixir');
    else if (cost.resource === 'dark' && state.village.dark < cost.amount) fillResourceWithGems('dark');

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
    state.placement = { mode: 'move', type: b.type, buildingId: b.id, level: b.level, gx: b.x, gy: b.y, valid: true };
    state.selectedId = null;
    SFX.click();
    emit('placementChanged');
  }

  function updatePlacementCursor(gx, gy) {
    if (!state.placement) return;
    const size = BUILDINGS[state.placement.type].size;
    const cx = Math.max(0, Math.min(GRID_SIZE - size, gx));
    const cy = Math.max(0, Math.min(GRID_SIZE - size, gy));
    state.placement.gx = cx;
    state.placement.gy = cy;
    state.placement.valid = canPlaceBuilding(
      state.placement.type, cx, cy,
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
        b.x = p.gx; b.y = p.gy;
        SFX.place();
        spawnParticles(p.gx + BUILDINGS[b.type].size / 2, p.gy + BUILDINGS[b.type].size / 2, '#d9f99d', 8);
      }
      state.placement = null;
      save();
      emit('placementChanged');
      emit('stateChanged');
      return true;
    }

    if (getBuildingCount(p.type) >= getBuildingLimit(p.type)) {
      emit('toast', { text: `Max ${BUILDINGS[p.type].name}s built for this TH!`, type: 'error' });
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
    } else if (cost.resource === 'dark') {
      if (state.village.dark < cost.amount) fillResourceWithGems('dark');
      state.village.dark = Math.max(0, state.village.dark - cost.amount);
    }

    const durSec = getBuildingBuildTime(p.type, 1);
    state.village.buildings.push({
      id: state.village.nextId++,
      type: p.type,
      x: p.gx,
      y: p.gy,
      level: 1,
      stored: 0,
      upgradingUntil: durSec > 0 ? Date.now() + durSec * 1000 : null,
      upgradeDurationMs: durSec * 1000,
    });
    SFX.place();
    const s = BUILDINGS[p.type].size;
    spawnParticles(p.gx + s / 2, p.gy + s / 2, '#fef08a', 10);
    addFloatingText(p.gx + s / 2, p.gy, `+${BUILDINGS[p.type].name}`, '#fff', 13);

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
    if (b.level >= def.maxLevel) return;
    const targetLevel = b.level + 1;

    if (instantWithGems) {
      spendGems();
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
      if (b.upgradingUntil) return;
      const cost = getBuildingUpgradeCost(b.type, targetLevel);
      if (cost.resource === 'gold' && state.village.gold < cost.amount) {
        emit('toast', { text: `Need ${cost.amount.toLocaleString()} Gold! Click + or Instant 💎`, type: 'error' });
        SFX.error(); return;
      }
      if (cost.resource === 'elixir' && state.village.elixir < cost.amount) {
        emit('toast', { text: `Need ${cost.amount.toLocaleString()} Elixir! Click + or Instant 💎`, type: 'error' });
        SFX.error(); return;
      }
      if (cost.resource === 'dark' && state.village.dark < cost.amount) {
        emit('toast', { text: `Need ${cost.amount.toLocaleString()} Dark Elixir!`, type: 'error' });
        SFX.error(); return;
      }
      if (cost.resource === 'gold') state.village.gold -= cost.amount;
      if (cost.resource === 'elixir') state.village.elixir -= cost.amount;
      if (cost.resource === 'dark') state.village.dark -= cost.amount;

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
    }
    save();
    emit('stateChanged');
  }

  function finishBuildingWithGems(buildingId) {
    const b = state.village.buildings.find((x) => x.id === buildingId);
    if (!b || !b.upgradingUntil) return;
    spendGems();
    if (b.pendingLevel) { b.level = b.pendingLevel; delete b.pendingLevel; }
    b.upgradingUntil = null;
    b.upgradeDurationMs = 0;
    SFX.gem();
    spawnParticles(b.x + BUILDINGS[b.type].size / 2, b.y + BUILDINGS[b.type].size / 2, '#6ee7b7', 14);
    addFloatingText(b.x + BUILDINGS[b.type].size / 2, b.y, 'DONE! 💎', '#6ee7b7', 16);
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
        if (b.pendingLevel) { b.level = b.pendingLevel; delete b.pendingLevel; }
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
      emit('toast', { text: 'All timers complete! Use Gem Vault to Max All Base.', type: 'info' });
      return;
    }
    spendGems();
    SFX.gem();
    emit('toast', { text: `Instant-finished ${did} task(s) with ∞ Gems!`, type: 'gem' });
    save();
    emit('stateChanged');
  }

  function maxAllVillageWithGems() {
    spendGems();
    for (const b of state.village.buildings) {
      b.level = BUILDINGS[b.type].maxLevel;
      b.upgradingUntil = null;
      b.upgradeDurationMs = 0;
      delete b.pendingLevel;
    }
    for (const id of [...TROOP_ORDER, 'iron_king']) {
      state.village.troopLevels[id] = 5;
    }
    const { goldCap, elixirCap, darkCap } = getStorageCaps();
    state.village.gold = goldCap;
    state.village.elixir = elixirCap;
    state.village.dark = darkCap;
    const cap = getArmyCapacity();
    state.village.army = { barbarian: 0, archer: 0, giant: 0, goblin: 0, wizard: 0 };
    state.village.trainingQueue = [];
    const wiz = Math.min(8, Math.floor((cap * 0.4) / 4));
    const gnt = Math.min(5, Math.floor((cap * 0.35) / 5));
    state.village.army.wizard = wiz;
    state.village.army.giant = gnt;
    const rem = Math.max(0, cap - wiz * 4 - gnt * 5);
    state.village.army.archer = Math.floor(rem / 2);
    state.village.army.barbarian = rem - state.village.army.archer;

    state.village.spells = { lightning: 2, heal: 2, rage: 2 };
    SFX.victory();
    emit('toast', { text: 'Base, Iron King, Spells & Army MAXED! 👑💎', type: 'gem' });
    save();
    emit('stateChanged');
  }

  function collectBuilding(b) {
    if (!b || !b.stored || b.stored < 1) return 0;
    const { goldCap, elixirCap, darkCap } = getStorageCaps();
    const amount = Math.floor(b.stored);
    if (b.type === 'gold_mine') {
      state.village.gold = Math.min(goldCap, state.village.gold + amount);
      b.stored = 0; SFX.collectGold();
      addFloatingText(b.x + 1, b.y, `+${amount.toLocaleString()} 🪙`, '#fde047', 15);
      spawnParticles(b.x + 1, b.y + 0.5, '#fbbf24', 7);
    } else if (b.type === 'elixir_collector') {
      state.village.elixir = Math.min(elixirCap, state.village.elixir + amount);
      b.stored = 0; SFX.collectElixir();
      addFloatingText(b.x + 1, b.y, `+${amount.toLocaleString()} 🧪`, '#f0abfc', 15);
      spawnParticles(b.x + 1, b.y + 0.5, '#e879f9', 7);
    } else if (b.type === 'dark_drill') {
      state.village.dark = Math.min(darkCap, state.village.dark + amount);
      b.stored = 0; SFX.collectElixir();
      addFloatingText(b.x + 1, b.y, `+${amount.toLocaleString()} 🛢️`, '#c084fc', 15);
      spawnParticles(b.x + 1, b.y + 0.5, '#a855f7', 7);
    }
    emit('stateChanged');
    return amount;
  }

  function collectAll() {
    let total = 0;
    for (const b of state.village.buildings) {
      if (b.stored >= 15) total += collectBuilding(b);
    }
    if (total > 0) save();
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
      emit('toast', { text: `Upgrade Barracks to Lv.${def.unlockBarracks} first!`, type: 'error' });
      SFX.error(); return;
    }
    if (getArmyUsed() + def.housing > getArmyCapacity()) {
      emit('toast', { text: 'Army Camp is full!', type: 'error' });
      SFX.error(); return;
    }
    if (instantWithGems) {
      spendGems();
      state.village.army[type] = (state.village.army[type] || 0) + 1;
      SFX.gem();
    } else {
      if (state.village.elixir < def.cost) fillResourceWithGems('elixir');
      state.village.elixir = Math.max(0, state.village.elixir - def.cost);
      const lastEnd = state.village.trainingQueue.length > 0
        ? state.village.trainingQueue[state.village.trainingQueue.length - 1].finishAt
        : Date.now();
      state.village.trainingQueue.push({ type, durationMs: def.trainTime * 1000, finishAt: lastEnd + def.trainTime * 1000 });
      SFX.click();
    }
    save();
    emit('stateChanged');
  }

  function fillArmyWithGems(type) {
    const def = TROOPS[type];
    const room = getArmyCapacity() - getArmyUsed();
    const qty = Math.floor(room / def.housing);
    if (qty <= 0) return emit('toast', { text: 'Army Camp is full!', type: 'info' });
    spendGems();
    state.village.army[type] = (state.village.army[type] || 0) + qty;
    SFX.gem();
    emit('toast', { text: `Instant-trained ${qty}× ${def.name}!`, type: 'gem' });
    save();
    emit('stateChanged');
  }

  function brewSpell(type) {
    if (getSpellUsed() >= getSpellCapacity()) {
      return emit('toast', { text: 'Spell Factory is full! Upgrade it for more slots.', type: 'info' });
    }
    spendGems();
    state.village.spells[type] = (state.village.spells[type] || 0) + 1;
    SFX.gem();
    emit('toast', { text: `Instant-brewed ${SPELLS[type].name} Spell!`, type: 'gem' });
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
    spendGems();
    state.village.troopLevels[type] = cur + 1;
    SFX.gem();
    emit('toast', { text: `${TROOPS[type].name} upgraded to Lv.${cur + 1}! 💎`, type: 'gem' });
    save();
    emit('stateChanged');
  }

  // ===== BATTLE ENGINE =====
  function startBattle(baseData) {
    const totalTroops = TROOP_ORDER.reduce((s, id) => s + (state.village.army[id] || 0), 0);
    if (totalTroops <= 0) {
      // Auto-help user enjoy instantly? No, remind clearly
      emit('toast', { text: 'Train troops in Army first before attacking!', type: 'error' });
      SFX.error();
      return false;
    }

    const buildings = baseData.buildings.map((b, idx) => ({
      id: idx + 1,
      type: b.type,
      x: b.x, y: b.y,
      level: b.level,
      hp: getBuildingMaxHp(b.type, b.level),
      maxHp: getBuildingMaxHp(b.type, b.level),
      destroyed: false,
      hitFlash: 0,
      cooldown: Math.random() * 0.5,
      aimAngle: 0,
    }));

    const counts = {};
    for (const id of TROOP_ORDER) counts[id] = state.village.army[id] || 0;
    const spells = {};
    for (const id of SPELL_ORDER) spells[id] = state.village.spells[id] || 0;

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
      spellsActive: [],
      bolts: [],
      remainingTroops: counts,
      remainingSpells: spells,
      heroAvailable: true,
      heroDeployed: false,
      heroAbilityUsed: false,
      selectedCard: 'troop:' + (TROOP_ORDER.find((id) => counts[id] > 0) || 'barbarian'),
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
      lootDark: baseData.rewardDark || 0,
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
      if (wx >= b.x - 1 && wx <= b.x + s + 1 && wy >= b.y - 1 && wy <= b.y + s + 1) return false;
    }
    return true;
  }

  function castSpell(type, wx, wy) {
    const bt = state.battle;
    if (!bt || bt.ended || (bt.remainingSpells[type] || 0) <= 0) return false;
    const def = SPELLS[type];
    bt.remainingSpells[type]--;
    bt.startedCombat = true;

    if (type === 'lightning') {
      SFX.thunder();
      state.shake = Math.min(12, state.shake + 10);
      bt.bolts.push({ x: wx, y: wy, life: 0.35 });
      spawnParticles(wx, wy, '#7dd3fc', 20, 4.0);
      for (const b of bt.buildings) {
        if (b.destroyed) continue;
        const s = BUILDINGS[b.type].size;
        if (Math.hypot(b.x + s / 2 - wx, b.y + s / 2 - wy) <= def.radius + s * 0.35) {
          damageBuilding(b, def.damage);
        }
      }
      addFloatingText(wx, wy - 0.5, 'ZAP! ⚡', '#7dd3fc', 18);
    } else if (type === 'heal') {
      SFX.heal();
      bt.spellsActive.push({ type: 'heal', x: wx, y: wy, radius: def.radius, life: def.duration, healPerSec: def.healPerSec });
      addFloatingText(wx, wy - 0.5, 'HEAL! 💛', '#fde047', 16);
    } else if (type === 'rage') {
      SFX.rage();
      bt.spellsActive.push({ type: 'rage', x: wx, y: wy, radius: def.radius, life: def.duration, speedMult: def.speedMult, dmgMult: def.dmgMult });
      addFloatingText(wx, wy - 0.5, 'RAGE! 💜', '#e879f9', 16);
    }
    emit('battleTroopsChanged');
    return true;
  }

  function activateHeroAbility() {
    const bt = state.battle;
    if (!bt || bt.ended || !bt.heroDeployed || bt.heroAbilityUsed) return;
    const king = bt.units.find((u) => u.type === 'iron_king');
    if (!king) return;
    bt.heroAbilityUsed = true;
    SFX.rage();
    state.shake = 7;
    king.hp = Math.min(king.maxHp, king.hp + king.maxHp * 0.45);
    king.raged = 8;
    spawnParticles(king.x, king.y, '#facc15', 22, 3.8);
    addFloatingText(king.x, king.y - 1, 'IRON FIST! 👑', '#fde047', 18, 1.4);
    // Summon 4 angry royal Barbarians!
    const bStats = getTroopStats('barbarian', state.village.troopLevels.barbarian || 1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      bt.units.push({
        id: bt.nextUnitId++,
        type: 'barbarian',
        x: king.x + Math.cos(a) * 0.7,
        y: king.y + Math.sin(a) * 0.7,
        hp: bStats.hp,
        maxHp: bStats.hp,
        dmg: bStats.dmgPerHit,
        cooldown: 0,
        moving: true,
        hitFlash: 0,
        raged: 6,
      });
    }
    emit('battleTroopsChanged');
  }

  function deployCard(wx, wy) {
    const bt = state.battle;
    if (!bt || bt.ended) return false;
    const card = bt.selectedCard || '';
    if (card.startsWith('spell:')) {
      return castSpell(card.slice(6), wx, wy);
    }
    if (card === 'hero:iron_king') {
      if (!bt.heroAvailable || bt.heroDeployed) return false;
      if (!canDeployAt(wx, wy)) {
        SFX.error(); addFloatingText(wx, wy, 'Blocked!', '#f87171', 12, 0.7); return false;
      }
      const lvl = state.village.troopLevels.iron_king || 1;
      const stats = getTroopStats('iron_king', lvl);
      bt.heroDeployed = true;
      bt.startedCombat = true;
      bt.units.push({
        id: bt.nextUnitId++,
        type: 'iron_king',
        level: lvl,
        x: wx, y: wy,
        hp: stats.hp, maxHp: stats.hp, dmg: stats.dmgPerHit,
        cooldown: 0, moving: true, hitFlash: 0, raged: 0,
      });
      SFX.victory();
      spawnParticles(wx, wy, '#facc15', 16, 3.2);
      addFloatingText(wx, wy - 0.6, 'IRON KING! 👑', '#fde047', 16);
      emit('battleTroopsChanged');
      return true;
    }

    let type = card.startsWith('troop:') ? card.slice(6) : null;
    if (!type || bt.remainingTroops[type] <= 0) {
      const next = TROOP_ORDER.find((id) => bt.remainingTroops[id] > 0);
      if (!next) return false;
      type = next;
      bt.selectedCard = 'troop:' + next;
    }
    if (!canDeployAt(wx, wy)) {
      SFX.error(); addFloatingText(wx, wy, 'Blocked!', '#f87171', 12, 0.7); return false;
    }
    const lvl = state.village.troopLevels[type] || 1;
    const stats = getTroopStats(type, lvl);
    bt.remainingTroops[type]--;
    bt.startedCombat = true;
    bt.units.push({
      id: bt.nextUnitId++,
      type, level: lvl,
      x: wx, y: wy,
      hp: stats.hp, maxHp: stats.hp, dmg: stats.dmgPerHit,
      cooldown: 0, moving: true, hitFlash: 0, raged: 0,
    });
    SFX.deploy();
    spawnParticles(wx, wy, TROOPS[type].color, 5, 1.7);
    if (bt.remainingTroops[type] <= 0) {
      const next = TROOP_ORDER.find((id) => bt.remainingTroops[id] > 0);
      if (next) bt.selectedCard = 'troop:' + next;
    }
    emit('battleTroopsChanged');
    return true;
  }

  function findTargetBuilding(unit, buildings) {
    const def = TROOPS[unit.type];
    const alive = buildings.filter((b) => !b.destroyed && b.type !== 'wall');
    if (alive.length === 0) return null;
    let pool = alive;
    if (def.targetPref === 'defense') {
      const d = alive.filter((b) => BUILDINGS[b.type].category === 'defense');
      if (d.length > 0) pool = d;
    } else if (def.targetPref === 'resource') {
      const r = alive.filter((b) => ['gold_mine', 'elixir_collector', 'dark_drill', 'gold_storage', 'elixir_storage', 'dark_storage', 'town_hall'].includes(b.type));
      if (r.length > 0) pool = r;
    }
    let best = null, bestD = Infinity;
    for (const b of pool) {
      const s = BUILDINGS[b.type].size;
      const d = Math.hypot(b.x + s / 2 - unit.x, b.y + s / 2 - unit.y);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  function damageBuilding(b, dmg) {
    if (b.destroyed) return;
    b.hp -= dmg;
    b.hitFlash = 1;
    if (b.hp <= 0) {
      b.hp = 0; b.destroyed = true;
      const s = BUILDINGS[b.type].size;
      const cx = b.x + s / 2, cy = b.y + s / 2;
      SFX.destroy();
      state.shake = Math.min(11, state.shake + (b.type === 'town_hall' ? 10 : 4));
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
    if (bt.destruction >= 100 && !bt.ended) finishBattle();
  }

  function finishBattle() {
    const bt = state.battle;
    if (!bt || bt.ended) return;
    bt.ended = true;
    recalcDestruction();

    const lf = Math.max(bt.stars > 0 ? 0.55 : bt.destruction / 100, bt.destruction / 100);
    const gainedGold = Math.round(bt.lootGold * lf);
    const gainedElixir = Math.round(bt.lootElixir * lf);
    const gainedDark = Math.round(bt.lootDark * lf);
    const trophyDelta = bt.stars > 0 ? Math.round((bt.base.trophies * bt.stars) / 3) : 0;

    const { goldCap, elixirCap, darkCap } = getStorageCaps();
    state.village.gold = Math.min(goldCap, state.village.gold + gainedGold);
    state.village.elixir = Math.min(elixirCap, state.village.elixir + gainedElixir);
    state.village.dark = Math.min(darkCap, state.village.dark + gainedDark);
    state.village.trophies += trophyDelta;

    if (!bt.base.isRandom) {
      const prev = state.village.campaignStars[bt.base.id] || 0;
      if (bt.stars > prev) state.village.campaignStars[bt.base.id] = bt.stars;
    }

    for (const id of TROOP_ORDER) state.village.army[id] = bt.remainingTroops[id] || 0;
    for (const id of SPELL_ORDER) state.village.spells[id] = bt.remainingSpells[id] || 0;

    if (bt.stars > 0) SFX.victory();
    save();
    emit('battleEnded', {
      baseName: bt.base.name, stars: bt.stars, destruction: bt.destruction,
      gold: gainedGold, elixir: gainedElixir, dark: gainedDark, trophies: trophyDelta,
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
      if (bt.timeLeft <= 0) return finishBattle();
    }

    // Active lightning bolt fade
    for (let i = bt.bolts.length - 1; i >= 0; i--) {
      bt.bolts[i].life -= dt;
      if (bt.bolts[i].life <= 0) bt.bolts.splice(i, 1);
    }

    // Active spell rings (Heal & Rage)
    for (let i = bt.spellsActive.length - 1; i >= 0; i--) {
      const sp = bt.spellsActive[i];
      sp.life -= dt;
      for (const u of bt.units) {
        if (Math.hypot(u.x - sp.x, u.y - sp.y) <= sp.radius) {
          if (sp.type === 'heal') u.hp = Math.min(u.maxHp, u.hp + sp.healPerSec * dt);
          if (sp.type === 'rage') u.raged = Math.max(u.raged || 0, 0.35);
        }
      }
      if (sp.life <= 0) bt.spellsActive.splice(i, 1);
    }

    // Clear instant beams each tick before re-adding
    for (let i = bt.projectiles.length - 1; i >= 0; i--) {
      if (bt.projectiles[i].kind === 'beam') bt.projectiles.splice(i, 1);
    }

    // Defenses fire
    for (const b of bt.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      if (b.destroyed) continue;
      const def = BUILDINGS[b.type];
      if (def.category !== 'defense' || !def.range) continue;
      b.cooldown -= dt;
      const cx = b.x + def.size / 2, cy = b.y + def.size / 2;
      let target = null, minD = def.range;
      for (const u of bt.units) {
        const d = Math.hypot(u.x - cx, u.y - cy);
        if (d >= (def.minRange || 0) && d <= minD) { minD = d; target = u; }
      }
      if (!target) continue;
      b.aimAngle = Math.atan2(target.y - cy, target.x - cx);
      if (def.projectile === 'beam') {
        bt.projectiles.push({ kind: 'beam', sx: cx, sy: cy, tx: target.x, ty: target.y });
      }
      if (b.cooldown <= 0) {
        b.cooldown = def.fireRate;
        const dmg = def.damage[b.level] || def.damage[1];
        if (def.projectile === 'beam') {
          target.hp -= dmg; target.hitFlash = 1;
        } else {
          const spd = def.projectile === 'mortar' ? 5.2 : def.projectile === 'arrow' ? 14 : def.projectile === 'arcane' ? 8.5 : 10.5;
          bt.projectiles.push({
            from: 'enemy', kind: def.projectile,
            sx: cx, sy: cy, x: cx, y: cy, tx: target.x, ty: target.y,
            t: 0, duration: Math.max(0.12, minD / spd),
            arcHeight: def.projectile === 'mortar' ? 2.6 : def.projectile === 'arrow' ? 0.5 : 0.2,
            dmg, splash: def.splash || 0, targetUnitId: target.id,
          });
          if (def.projectile === 'cannonball') SFX.cannon();
          else if (def.projectile === 'arrow') SFX.arrow();
          else if (def.projectile === 'mortar') SFX.mortar();
          else if (def.projectile === 'arcane') SFX.arcane();
        }
      }
    }

    // Units act
    for (const u of bt.units) {
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 4);
      if (u.raged > 0) u.raged = Math.max(0, u.raged - dt);
      u.cooldown = Math.max(0, u.cooldown - dt);

      const target = findTargetBuilding(u, bt.buildings);
      if (!target) { u.moving = false; continue; }

      const def = TROOPS[u.type];
      const ts = BUILDINGS[target.type].size;
      const tcx = target.x + ts / 2, tcy = target.y + ts / 2;
      const distEdge = Math.hypot(
        Math.max(target.x - u.x, 0, u.x - (target.x + ts)),
        Math.max(target.y - u.y, 0, u.y - (target.y + ts))
      );

      const spdMult = u.raged > 0 ? 1.65 : 1;
      const dmgMult = u.raged > 0 ? 1.85 : 1;

      if (distEdge <= def.range) {
        u.moving = false;
        if (u.cooldown <= 0) {
          u.cooldown = def.attackRate / spdMult;
          let hitDmg = u.dmg * dmgMult;
          if (def.resourceBonus && ['gold_mine', 'elixir_collector', 'dark_drill', 'gold_storage', 'elixir_storage', 'dark_storage'].includes(target.type)) {
            hitDmg *= def.resourceBonus;
          }
          if (def.projectile) {
            const spd = def.projectile === 'arrow' ? 12 : 8;
            bt.projectiles.push({
              from: 'ally', kind: def.projectile,
              sx: u.x, sy: u.y, x: u.x, y: u.y, tx: tcx, ty: tcy,
              t: 0, duration: Math.max(0.12, Math.hypot(tcx - u.x, tcy - u.y) / spd),
              arcHeight: def.projectile === 'arrow' ? 0.35 : 0.25,
              dmg: hitDmg, splash: def.splash || 0, targetBuildingId: target.id,
            });
          } else {
            damageBuilding(target, hitDmg);
            spawnParticles(tcx, tcy, '#fef08a', 3, 1.4);
          }
        }
      } else {
        u.moving = true;
        const dx = tcx - u.x, dy = tcy - u.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = Math.min(dist, def.speed * spdMult * dt);
        const nx = u.x + (dx / dist) * step;
        const ny = u.y + (dy / dist) * step;
        const wall = bt.buildings.find((b) => !b.destroyed && b.type === 'wall' && nx >= b.x - 0.15 && nx <= b.x + 1.15 && ny >= b.y - 0.15 && ny <= b.y + 1.15);
        if (wall && !def.projectile) {
          u.moving = false;
          if (u.cooldown <= 0) {
            u.cooldown = def.attackRate / spdMult;
            damageBuilding(wall, u.dmg * dmgMult);
            spawnParticles(wall.x + 0.5, wall.y + 0.5, '#d6d3d1', 3, 1.3);
          }
        } else {
          u.x = nx; u.y = ny;
        }
      }
    }

    // Update projectiles
    for (let i = bt.projectiles.length - 1; i >= 0; i--) {
      const pr = bt.projectiles[i];
      if (pr.kind === 'beam') continue;
      pr.t += dt / pr.duration;
      const cT = Math.min(1, pr.t);
      pr.x = pr.sx + (pr.tx - pr.sx) * cT;
      pr.y = pr.sy + (pr.ty - pr.sy) * cT;
      if (pr.t >= 1) {
        if (pr.from === 'enemy') {
          if (pr.splash > 0) {
            for (const u of bt.units) {
              if (Math.hypot(u.x - pr.tx, u.y - pr.ty) <= pr.splash) { u.hp -= pr.dmg; u.hitFlash = 1; }
            }
            spawnParticles(pr.tx, pr.ty, pr.kind === 'arcane' ? '#e879f9' : '#fb923c', 10, 2.8);
          } else {
            const u = bt.units.find((x) => x.id === pr.targetUnitId);
            if (u && Math.hypot(u.x - pr.tx, u.y - pr.ty) < 1.5) { u.hp -= pr.dmg; u.hitFlash = 1; }
          }
        } else {
          const b = bt.buildings.find((x) => x.id === pr.targetBuildingId);
          if (pr.splash > 0) {
            for (const ob of bt.buildings) {
              if (ob.destroyed) continue;
              const s = BUILDINGS[ob.type].size;
              if (Math.hypot(ob.x + s / 2 - pr.tx, ob.y + s / 2 - pr.ty) <= pr.splash + s * 0.4) damageBuilding(ob, pr.dmg);
            }
            spawnParticles(pr.tx, pr.ty, '#f0abfc', 10, 2.6);
          } else if (b) damageBuilding(b, pr.dmg);
        }
        bt.projectiles.splice(i, 1);
      }
    }

    for (let i = bt.units.length - 1; i >= 0; i--) {
      if (bt.units[i].hp <= 0) {
        spawnParticles(bt.units[i].x, bt.units[i].y, TROOPS[bt.units[i].type].color, 8, 2.0);
        bt.units.splice(i, 1);
      }
    }

    const anyTroopsLeft = TROOP_ORDER.some((id) => bt.remainingTroops[id] > 0) || (bt.heroAvailable && !bt.heroDeployed);
    if (bt.startedCombat && !anyTroopsLeft && bt.units.length === 0 && !bt.ended) finishBattle();
  }

  function update(dt) {
    const now = Date.now();
    state.village.gems = 999999999;

    if (state.mode === 'home') {
      let dirty = false;
      for (const b of state.village.buildings) {
        if (b.upgradingUntil && b.upgradingUntil <= now) {
          b.upgradingUntil = null; b.upgradeDurationMs = 0;
          if (b.pendingLevel) { b.level = b.pendingLevel; delete b.pendingLevel; }
          spawnParticles(b.x + BUILDINGS[b.type].size / 2, b.y + BUILDINGS[b.type].size / 2, '#fde047', 12);
          dirty = true;
        }
        const def = BUILDINGS[b.type];
        if ((b.type === 'gold_mine' || b.type === 'elixir_collector' || b.type === 'dark_drill') && !b.upgradingUntil) {
          const perSec = (def.prodPerHour[b.level] || 1200) / 3600;
          b.stored = Math.min(def.cap[b.level] || 2500, (b.stored || 0) + perSec * dt * 3);
        }
      }
      while (state.village.trainingQueue.length > 0 && state.village.trainingQueue[0].finishAt <= now) {
        const done = state.village.trainingQueue.shift();
        state.village.army[done.type] = (state.village.army[done.type] || 0) + 1;
        dirty = true;
      }
      if (dirty) { save(); emit('stateChanged'); }
    } else if (state.mode === 'battle') {
      stepBattle(dt);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 4.5 * dt; p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 0.9 * dt; ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
    state.shake = Math.max(0, state.shake - dt * 22);
    state.saveTimer += dt;
    if (state.saveTimer > 8) { state.saveTimer = 0; save(); }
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
    emit('toast', { text: 'Fresh isometric village created! 💎', type: 'info' });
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
    getSpellCapacity,
    getSpellUsed,
    getBuildingCount,
    getBuildingLimit,
    fillResourceWithGems,
    startPlacement,
    startMove,
    updatePlacementCursor,
    confirmPlacement,
    cancelPlacement,
    upgradeBuilding,
    finishBuildingWithGems,
    finishAllWithGems,
    maxAllVillageWithGems,
    collectBuilding,
    collectAll,
    removeWall,
    trainTroop,
    fillArmyWithGems,
    brewSpell,
    clearArmy,
    upgradeTroop,
    startBattle,
    deployCard,
    activateHeroAbility,
    finishBattle,
    returnHome,
    resetVillage,
    update,
  };
})();
