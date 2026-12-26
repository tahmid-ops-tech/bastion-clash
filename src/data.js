(function () {
  window.BC = window.BC || {};

  const GRID_SIZE = 24;

  // Building definitions inspired by classic base-builder strategy games
  const BUILDINGS = {
    town_hall: {
      id: 'town_hall',
      name: 'Town Hall',
      category: 'core',
      icon: '🏰',
      size: 3,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 0,
      costMult: 2.2,
      baseTime: 10,
      timeMult: 1.9,
      baseHp: 1200,
      hpMult: 1.55,
      description: 'Heart of your village. Upgrade to unlock more buildings and stronger levels.',
      limitsByTH: [0, 1, 1, 1, 1, 1],
    },
    gold_mine: {
      id: 'gold_mine',
      name: 'Gold Mine',
      category: 'resource',
      icon: '⛏️',
      size: 2,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 150,
      costMult: 2.1,
      baseTime: 8,
      timeMult: 1.8,
      baseHp: 380,
      hpMult: 1.35,
      prodPerHour: [0, 1200, 2400, 4200, 7000, 11000],
      cap: [0, 2500, 5000, 9000, 15000, 25000],
      description: 'Continuously excavates gleaming Gold. Click the coin bubble to collect!',
      limitsByTH: [0, 2, 3, 4, 5, 6],
    },
    elixir_collector: {
      id: 'elixir_collector',
      name: 'Elixir Collector',
      category: 'resource',
      icon: '⚗️',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 150,
      costMult: 2.1,
      baseTime: 8,
      timeMult: 1.8,
      baseHp: 380,
      hpMult: 1.35,
      prodPerHour: [0, 1200, 2400, 4200, 7000, 11000],
      cap: [0, 2500, 5000, 9000, 15000, 25000],
      description: 'Pumps shimmering Elixir to train and upgrade your army.',
      limitsByTH: [0, 2, 3, 4, 5, 6],
    },
    gold_storage: {
      id: 'gold_storage',
      name: 'Gold Storage',
      category: 'resource',
      icon: '🏦',
      size: 2,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 300,
      costMult: 2.1,
      baseTime: 10,
      timeMult: 1.8,
      baseHp: 600,
      hpMult: 1.45,
      storageCap: [0, 5000, 12000, 25000, 55000, 120000],
      description: 'Increases the maximum Gold your village can hold.',
      limitsByTH: [0, 1, 2, 2, 3, 3],
    },
    elixir_storage: {
      id: 'elixir_storage',
      name: 'Elixir Storage',
      category: 'resource',
      icon: '🏺',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 300,
      costMult: 2.1,
      baseTime: 10,
      timeMult: 1.8,
      baseHp: 600,
      hpMult: 1.45,
      storageCap: [0, 5000, 12000, 25000, 55000, 120000],
      description: 'Increases the maximum Elixir your village can hold.',
      limitsByTH: [0, 1, 2, 2, 3, 3],
    },
    army_camp: {
      id: 'army_camp',
      name: 'Army Camp',
      category: 'army',
      icon: '⛺',
      size: 3,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 250,
      costMult: 2.2,
      baseTime: 12,
      timeMult: 1.7,
      baseHp: 400,
      hpMult: 1.35,
      armyCap: [0, 20, 30, 42, 56, 75],
      description: 'Houses trained troops ready to raid enemy bases.',
      limitsByTH: [0, 1, 2, 2, 3, 4],
    },
    barracks: {
      id: 'barracks',
      name: 'Barracks',
      category: 'army',
      icon: '🗡️',
      size: 2,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 200,
      costMult: 2.2,
      baseTime: 10,
      timeMult: 1.8,
      baseHp: 420,
      hpMult: 1.35,
      description: 'Trains warriors for battle. Upgrade to unlock stronger troops!',
      limitsByTH: [0, 1, 1, 2, 2, 3],
    },
    gem_shrine: {
      id: 'gem_shrine',
      name: 'Gem Shrine',
      category: 'army',
      icon: '💎',
      size: 2,
      maxLevel: 5,
      resource: 'gems',
      baseCost: 0,
      costMult: 1,
      baseTime: 0,
      timeMult: 1,
      baseHp: 550,
      hpMult: 1.4,
      description: 'Mystical monument radiating infinite gems. Free to build & upgrade!',
      limitsByTH: [0, 1, 1, 2, 2, 3],
    },
    cannon: {
      id: 'cannon',
      name: 'Cannon',
      category: 'defense',
      icon: '💣',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 250,
      costMult: 2.1,
      baseTime: 12,
      timeMult: 1.7,
      baseHp: 460,
      hpMult: 1.38,
      range: 6.2,
      fireRate: 0.9,
      damage: [0, 26, 40, 58, 82, 112],
      splash: 0,
      projectile: 'cannonball',
      description: 'Reliable single-target defense with heavy iron shells.',
      limitsByTH: [0, 2, 3, 4, 5, 6],
    },
    archer_tower: {
      id: 'archer_tower',
      name: 'Archer Tower',
      category: 'defense',
      icon: '🏹',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 400,
      costMult: 2.1,
      baseTime: 15,
      timeMult: 1.7,
      baseHp: 420,
      hpMult: 1.38,
      range: 7.8,
      fireRate: 0.55,
      damage: [0, 18, 28, 41, 58, 80],
      splash: 0,
      projectile: 'arrow',
      description: 'Long-range elevated watchtower firing rapid arrows.',
      limitsByTH: [0, 1, 2, 3, 4, 5],
    },
    mortar: {
      id: 'mortar',
      name: 'Mortar',
      category: 'defense',
      icon: '🔥',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 800,
      costMult: 2.2,
      baseTime: 22,
      timeMult: 1.8,
      baseHp: 500,
      hpMult: 1.38,
      range: 9.2,
      minRange: 2.5,
      fireRate: 2.8,
      damage: [0, 52, 78, 112, 155, 210],
      splash: 1.9,
      projectile: 'mortar',
      description: 'Hurls explosive shells dealing massive splash damage to clusters.',
      limitsByTH: [0, 0, 1, 2, 3, 4],
    },
    wizard_tower: {
      id: 'wizard_tower',
      name: 'Wizard Tower',
      category: 'defense',
      icon: '🔮',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 1200,
      costMult: 2.2,
      baseTime: 26,
      timeMult: 1.8,
      baseHp: 540,
      hpMult: 1.4,
      range: 5.8,
      fireRate: 1.15,
      damage: [0, 38, 56, 80, 112, 152],
      splash: 1.5,
      projectile: 'arcane',
      description: 'Arcane spire that blasts nearby enemies with splash energy.',
      limitsByTH: [0, 0, 0, 1, 2, 3],
    },
    wall: {
      id: 'wall',
      name: 'Wall',
      category: 'defense',
      icon: '🧱',
      size: 1,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 50,
      costMult: 2.4,
      baseTime: 0,
      timeMult: 1,
      baseHp: 320,
      hpMult: 1.65,
      description: 'Fortified barrier that slows attackers and shields key buildings.',
      limitsByTH: [0, 20, 40, 65, 95, 130],
    },
  };

  // Troop definitions
  const TROOPS = {
    barbarian: {
      id: 'barbarian',
      name: 'Barbarian',
      icon: '⚔️',
      color: '#f59e0b',
      housing: 1,
      cost: 25,
      trainTime: 3,
      unlockBarracks: 1,
      baseHp: 110,
      baseDps: 24,
      speed: 2.15,
      range: 0.72,
      attackRate: 0.9,
      targetPref: 'any',
      splash: 0,
      projectile: null,
      description: 'Fearless melee brawler who charges at the nearest target.',
    },
    archer: {
      id: 'archer',
      name: 'Archer',
      icon: '🏹',
      color: '#ec4899',
      housing: 1,
      cost: 40,
      trainTime: 4,
      unlockBarracks: 1,
      baseHp: 62,
      baseDps: 22,
      speed: 2.45,
      range: 3.4,
      attackRate: 0.85,
      targetPref: 'any',
      splash: 0,
      projectile: 'arrow',
      description: 'Nimble marksman who fires arrows over walls from a distance.',
    },
    giant: {
      id: 'giant',
      name: 'Giant',
      icon: '🛡️',
      color: '#38bdf8',
      housing: 5,
      cost: 180,
      trainTime: 10,
      unlockBarracks: 2,
      baseHp: 560,
      baseDps: 34,
      speed: 1.35,
      range: 0.85,
      attackRate: 1.4,
      targetPref: 'defense',
      splash: 0,
      projectile: null,
      description: 'Colossal tank that ignores distractions and crushes Defenses first.',
    },
    goblin: {
      id: 'goblin',
      name: 'Goblin',
      icon: '💰',
      color: '#4ade80',
      housing: 1,
      cost: 30,
      trainTime: 3,
      unlockBarracks: 2,
      baseHp: 58,
      baseDps: 20,
      speed: 3.3,
      range: 0.65,
      attackRate: 0.7,
      targetPref: 'resource',
      resourceBonus: 2,
      splash: 0,
      projectile: null,
      description: 'Lightning-fast raider dealing 2× damage to Gold & Elixir buildings.',
    },
    wizard: {
      id: 'wizard',
      name: 'Wizard',
      icon: '✨',
      color: '#a855f7',
      housing: 4,
      cost: 280,
      trainTime: 12,
      unlockBarracks: 3,
      baseHp: 145,
      baseDps: 68,
      speed: 1.9,
      range: 3.1,
      attackRate: 1.25,
      targetPref: 'any',
      splash: 1.2,
      projectile: 'arcane',
      description: 'Master of arcane fireballs dealing explosive splash damage.',
    },
  };

  const BUILDING_ORDER = [
    'cannon',
    'archer_tower',
    'mortar',
    'wizard_tower',
    'wall',
    'gold_mine',
    'elixir_collector',
    'gold_storage',
    'elixir_storage',
    'army_camp',
    'barracks',
    'gem_shrine',
  ];

  const TROOP_ORDER = ['barbarian', 'archer', 'giant', 'goblin', 'wizard'];

  function getBuildingMaxHp(type, level) {
    const def = BUILDINGS[type];
    return Math.round(def.baseHp * Math.pow(def.hpMult, level - 1));
  }

  function getBuildingUpgradeCost(type, targetLevel) {
    const def = BUILDINGS[type];
    if (type === 'gem_shrine') return { resource: 'gems', amount: 0 };
    if (type === 'town_hall') {
      const thCosts = [0, 0, 1200, 3500, 9000, 22000];
      return { resource: 'gold', amount: thCosts[targetLevel] || 22000 };
    }
    const base = targetLevel === 1 ? def.baseCost : Math.round(def.baseCost * Math.pow(def.costMult, targetLevel - 1));
    return { resource: def.resource, amount: base };
  }

  function getBuildingBuildTime(type, targetLevel) {
    const def = BUILDINGS[type];
    if (def.baseTime === 0) return 0;
    return Math.round(def.baseTime * Math.pow(def.timeMult, targetLevel - 1));
  }

  function getTroopStats(type, level) {
    const def = TROOPS[type];
    const mult = Math.pow(1.28, level - 1);
    return {
      hp: Math.round(def.baseHp * mult),
      dps: Math.round(def.baseDps * mult),
      dmgPerHit: Math.round(def.baseDps * mult * def.attackRate),
      upgradeCost: Math.round(def.cost * 14 * Math.pow(2.0, level - 1)),
    };
  }

  function makeBoxWalls(x1, y1, x2, y2, level, skipList = []) {
    const out = [];
    const skipSet = new Set(skipList.map(([x, y]) => `${x},${y}`));
    for (let x = x1; x <= x2; x++) {
      if (!skipSet.has(`${x},${y1}`)) out.push({ type: 'wall', x, y: y1, level });
      if (!skipSet.has(`${x},${y2}`)) out.push({ type: 'wall', x, y: y2, level });
    }
    for (let y = y1 + 1; y < y2; y++) {
      if (!skipSet.has(`${x1},${y}`)) out.push({ type: 'wall', x: x1, y, level });
      if (!skipSet.has(`${x2},${y}`)) out.push({ type: 'wall', x: x2, y, level });
    }
    return out;
  }

  const CAMPAIGN_BASES = [
    {
      id: 'goblin_outpost',
      name: 'Goblin Outpost',
      difficulty: 'Easy',
      rewardGold: 1800,
      rewardElixir: 1800,
      trophies: 12,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 1 },
        { type: 'cannon', x: 7, y: 10, level: 1 },
        { type: 'cannon', x: 14, y: 11, level: 1 },
        { type: 'gold_mine', x: 9, y: 7, level: 1 },
        { type: 'elixir_collector', x: 12, y: 7, level: 1 },
        { type: 'gold_storage', x: 9, y: 14, level: 1 },
        { type: 'elixir_storage', x: 12, y: 14, level: 1 },
        ...makeBoxWalls(6, 9, 16, 13, 1, [[11, 9], [11, 13], [6, 11], [16, 11]]),
      ],
    },
    {
      id: 'stone_hamlet',
      name: 'Stone Hamlet',
      difficulty: 'Medium',
      rewardGold: 4200,
      rewardElixir: 4200,
      trophies: 20,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 2 },
        { type: 'cannon', x: 7, y: 8, level: 2 },
        { type: 'cannon', x: 14, y: 13, level: 2 },
        { type: 'archer_tower', x: 14, y: 8, level: 2 },
        { type: 'mortar', x: 7, y: 13, level: 1 },
        { type: 'gold_storage', x: 10, y: 7, level: 2 },
        { type: 'elixir_storage', x: 11, y: 14, level: 2 },
        { type: 'gold_mine', x: 4, y: 10, level: 2 },
        { type: 'elixir_collector', x: 17, y: 10, level: 2 },
        { type: 'barracks', x: 10, y: 17, level: 2 },
        ...makeBoxWalls(6, 6, 16, 16, 2, [[11, 16], [6, 11]]),
      ],
    },
    {
      id: 'twin_mortars',
      name: 'Twin Mortars',
      difficulty: 'Hard',
      rewardGold: 9000,
      rewardElixir: 9000,
      trophies: 28,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 3 },
        { type: 'mortar', x: 7, y: 10, level: 2 },
        { type: 'mortar', x: 14, y: 10, level: 2 },
        { type: 'archer_tower', x: 10, y: 6, level: 3 },
        { type: 'archer_tower', x: 10, y: 14, level: 3 },
        { type: 'cannon', x: 7, y: 6, level: 3 },
        { type: 'cannon', x: 14, y: 6, level: 3 },
        { type: 'cannon', x: 7, y: 14, level: 3 },
        { type: 'wizard_tower', x: 14, y: 14, level: 1 },
        { type: 'gold_storage', x: 4, y: 8, level: 3 },
        { type: 'elixir_storage', x: 17, y: 8, level: 3 },
        { type: 'gold_mine', x: 4, y: 13, level: 3 },
        { type: 'elixir_collector', x: 17, y: 13, level: 3 },
        ...makeBoxWalls(6, 5, 16, 16, 3),
        ...makeBoxWalls(9, 9, 13, 13, 2),
      ],
    },
    {
      id: 'iron_keep',
      name: 'Iron Keep',
      difficulty: 'Expert',
      rewardGold: 18500,
      rewardElixir: 18500,
      trophies: 38,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 4 },
        { type: 'wizard_tower', x: 6, y: 6, level: 3 },
        { type: 'wizard_tower', x: 15, y: 15, level: 3 },
        { type: 'mortar', x: 15, y: 6, level: 3 },
        { type: 'mortar', x: 6, y: 15, level: 3 },
        { type: 'archer_tower', x: 10, y: 6, level: 4 },
        { type: 'archer_tower', x: 10, y: 15, level: 4 },
        { type: 'cannon', x: 6, y: 10, level: 4 },
        { type: 'cannon', x: 15, y: 10, level: 4 },
        { type: 'cannon', x: 19, y: 6, level: 3 },
        { type: 'cannon', x: 2, y: 14, level: 3 },
        { type: 'gold_storage', x: 13, y: 14, level: 4 },
        { type: 'elixir_storage', x: 8, y: 6, level: 4 },
        { type: 'gold_mine', x: 2, y: 7, level: 4 },
        { type: 'elixir_collector', x: 19, y: 13, level: 4 },
        { type: 'army_camp', x: 18, y: 18, level: 3 },
        ...makeBoxWalls(5, 5, 17, 17, 4),
        ...makeBoxWalls(9, 9, 13, 13, 3),
      ],
    },
    {
      id: 'citadel_of_doom',
      name: 'Citadel of Doom',
      difficulty: 'Legend',
      rewardGold: 42000,
      rewardElixir: 42000,
      trophies: 52,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 5 },
        { type: 'wizard_tower', x: 6, y: 6, level: 5 },
        { type: 'wizard_tower', x: 15, y: 6, level: 5 },
        { type: 'wizard_tower', x: 6, y: 14, level: 5 },
        { type: 'mortar', x: 15, y: 14, level: 5 },
        { type: 'mortar', x: 10, y: 5, level: 4 },
        { type: 'mortar', x: 10, y: 14, level: 4 },
        { type: 'archer_tower', x: 6, y: 10, level: 5 },
        { type: 'archer_tower', x: 15, y: 10, level: 5 },
        { type: 'archer_tower', x: 2, y: 5, level: 4 },
        { type: 'archer_tower', x: 19, y: 5, level: 4 },
        { type: 'cannon', x: 2, y: 15, level: 5 },
        { type: 'cannon', x: 19, y: 15, level: 5 },
        { type: 'cannon', x: 10, y: 1, level: 4 },
        { type: 'gold_storage', x: 8, y: 14, level: 5 },
        { type: 'elixir_storage', x: 13, y: 6, level: 5 },
        { type: 'gold_mine', x: 2, y: 10, level: 5 },
        { type: 'elixir_collector', x: 19, y: 10, level: 5 },
        { type: 'gem_shrine', x: 10, y: 19, level: 5 },
        ...makeBoxWalls(5, 4, 17, 17, 5),
        ...makeBoxWalls(9, 9, 13, 13, 5),
      ],
    },
  ];

  function createRandomBase(thLevel) {
    const lvl = Math.max(1, Math.min(5, thLevel + (Math.random() > 0.55 ? 1 : 0)));
    const buildings = [];
    const used = new Set();

    function canPlace(x, y, size) {
      if (x < 3 || y < 3 || x + size > GRID_SIZE - 3 || y + size > GRID_SIZE - 3) return false;
      for (let gx = x; gx < x + size; gx++) {
        for (let gy = y; gy < y + size; gy++) {
          if (used.has(`${gx},${gy}`)) return false;
        }
      }
      return true;
    }

    function place(type, x, y, level) {
      const size = BUILDINGS[type].size;
      if (!canPlace(x, y, size)) return false;
      buildings.push({ type, x, y, level });
      for (let gx = x; gx < x + size; gx++) {
        for (let gy = y; gy < y + size; gy++) used.add(`${gx},${gy}`);
      }
      return true;
    }

    place('town_hall', 10, 10, lvl);
    const ringDefs = [
      ['cannon', 'archer_tower', 'mortar', 'wizard_tower', 'gold_storage', 'elixir_storage'],
      ['gold_mine', 'elixir_collector', 'cannon', 'archer_tower', 'barracks'],
    ];

    const coords = [
      [7, 7], [14, 7], [7, 14], [14, 14], [10, 6], [10, 14], [6, 10], [14, 10],
      [4, 8], [17, 8], [4, 13], [17, 13], [7, 4], [14, 4], [7, 17], [14, 17],
    ];
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [coords[i], coords[j]] = [coords[j], coords[i]];
    }

    let cIdx = 0;
    const count = 6 + lvl * 2;
    for (let i = 0; i < count && cIdx < coords.length; i++) {
      const pool = i < 6 ? ringDefs[0] : ringDefs[1];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick === 'wizard_tower' && lvl < 2) {
        place('cannon', coords[cIdx][0], coords[cIdx][1], lvl);
      } else {
        place(pick, coords[cIdx][0], coords[cIdx][1], Math.max(1, lvl - (Math.random() > 0.65 ? 1 : 0)));
      }
      cIdx++;
    }

    // Perimeter walls
    const w = makeBoxWalls(5, 5, 17, 17, Math.min(5, lvl), [[11, 5], [11, 17]]);
    for (const wall of w) {
      if (canPlace(wall.x, wall.y, 1)) buildings.push(wall);
    }

    return {
      id: 'random_' + Date.now(),
      name: `Raider Fort Lv.${lvl}`,
      difficulty: ['Easy', 'Medium', 'Hard', 'Expert', 'Legend'][lvl - 1],
      rewardGold: 2200 * lvl * lvl,
      rewardElixir: 2200 * lvl * lvl,
      trophies: 12 + lvl * 7,
      buildings,
      isRandom: true,
    };
  }

  window.BC.DATA = {
    GRID_SIZE,
    BUILDINGS,
    BUILDING_ORDER,
    TROOPS,
    TROOP_ORDER,
    CAMPAIGN_BASES,
    getBuildingMaxHp,
    getBuildingUpgradeCost,
    getBuildingBuildTime,
    getTroopStats,
    createRandomBase,
  };
})();
