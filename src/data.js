(function () {
  window.BC = window.BC || {};

  const GRID_SIZE = 24;

  // League badges matching classic trophy progression
  const LEAGUES = [
    { min: 0, name: 'Bronze III', icon: '🥉', color: '#b45309' },
    { min: 40, name: 'Silver II', icon: '🥈', color: '#94a3b8' },
    { min: 90, name: 'Gold I', icon: '🥇', color: '#eab308' },
    { min: 150, name: 'Crystal', icon: '💠', color: '#38bdf8' },
    { min: 230, name: 'Master', icon: '🔮', color: '#a855f7' },
    { min: 340, name: 'Champion', icon: '🏆', color: '#ef4444' },
    { min: 480, name: 'Legend', icon: '👑', color: '#f59e0b' },
  ];

  function getLeague(trophies) {
    let cur = LEAGUES[0];
    for (const l of LEAGUES) {
      if (trophies >= l.min) cur = l;
    }
    return cur;
  }

  // Building definitions (levels 1-5 with authentic strategic roles)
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
      baseTime: 12,
      timeMult: 1.9,
      baseHp: 1400,
      hpMult: 1.55,
      description: 'Heart of your village. Upgrade to unlock defenses, heroes, spells & higher levels.',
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
      baseHp: 400,
      hpMult: 1.35,
      prodPerHour: [0, 1400, 2800, 4800, 8200, 13000],
      cap: [0, 3000, 6000, 11000, 18000, 30000],
      description: 'Extracts gleaming Gold into the cart. Tap floating coins to collect!',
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
      baseHp: 400,
      hpMult: 1.35,
      prodPerHour: [0, 1400, 2800, 4800, 8200, 13000],
      cap: [0, 3000, 6000, 11000, 18000, 30000],
      description: 'Pumps shimmering pink Elixir to train armies & upgrade troops.',
      limitsByTH: [0, 2, 3, 4, 5, 6],
    },
    dark_drill: {
      id: 'dark_drill',
      name: 'Dark Drill',
      category: 'resource',
      icon: '🛢️',
      size: 2,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 900,
      costMult: 2.2,
      baseTime: 16,
      timeMult: 1.8,
      baseHp: 480,
      hpMult: 1.35,
      prodPerHour: [0, 120, 260, 450, 750, 1200],
      cap: [0, 250, 500, 900, 1600, 2800],
      description: 'Extracts rare Dark Elixir to power up your Champion Hero.',
      limitsByTH: [0, 1, 1, 2, 2, 3],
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
      baseHp: 680,
      hpMult: 1.45,
      storageCap: [0, 6000, 14000, 30000, 65000, 140000],
      description: 'Holds huge piles of Gold coins securely behind thick iron vaults.',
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
      baseHp: 680,
      hpMult: 1.45,
      storageCap: [0, 6000, 14000, 30000, 65000, 140000],
      description: 'Reinforced glass globe storing thousands of gallons of Elixir.',
      limitsByTH: [0, 1, 2, 2, 3, 3],
    },
    dark_storage: {
      id: 'dark_storage',
      name: 'Dark Storage',
      category: 'resource',
      icon: '⬛',
      size: 2,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 750,
      costMult: 2.1,
      baseTime: 14,
      timeMult: 1.7,
      baseHp: 740,
      hpMult: 1.45,
      storageCap: [0, 1000, 2500, 5500, 12000, 25000],
      description: 'Obsidian vault built to contain volatile Dark Elixir.',
      limitsByTH: [0, 1, 1, 1, 1, 1],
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
      baseHp: 420,
      hpMult: 1.35,
      armyCap: [0, 24, 34, 46, 62, 85],
      description: 'Warm campfire where trained warriors wait for battle.',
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
      baseHp: 440,
      hpMult: 1.35,
      description: 'Trains warriors & unlocks stronger units as you upgrade.',
      limitsByTH: [0, 1, 1, 2, 2, 3],
    },
    spell_factory: {
      id: 'spell_factory',
      name: 'Spell Factory',
      category: 'army',
      icon: '🧪',
      size: 2,
      maxLevel: 5,
      resource: 'elixir',
      baseCost: 450,
      costMult: 2.1,
      baseTime: 12,
      timeMult: 1.7,
      baseHp: 460,
      hpMult: 1.35,
      spellCap: [0, 3, 4, 5, 6, 8],
      description: 'Brews Lightning, Heal & Rage spells to swing any raid!',
      limitsByTH: [0, 1, 1, 1, 1, 1],
    },
    hero_altar: {
      id: 'hero_altar',
      name: 'Iron King Altar',
      category: 'army',
      icon: '👑',
      size: 2,
      maxLevel: 5,
      resource: 'dark',
      baseCost: 0,
      costMult: 2.0,
      baseTime: 0,
      timeMult: 1,
      baseHp: 620,
      hpMult: 1.4,
      description: 'Summons your unstoppable Iron King hero with Iron Fist rage ability!',
      limitsByTH: [0, 1, 1, 1, 1, 1],
    },
    clan_castle: {
      id: 'clan_castle',
      name: 'Clan Castle',
      category: 'army',
      icon: '🛡️',
      size: 3,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 0,
      costMult: 2.1,
      baseTime: 0,
      timeMult: 1,
      baseHp: 1100,
      hpMult: 1.5,
      description: 'Houses Clan Banner & backup reinforcement troops for raids!',
      limitsByTH: [0, 1, 1, 1, 1, 1],
    },
    builder_hut: {
      id: 'builder_hut',
      name: 'Builder Hut',
      category: 'army',
      icon: '🔨',
      size: 2,
      maxLevel: 3,
      resource: 'gems',
      baseCost: 0,
      costMult: 1,
      baseTime: 0,
      timeMult: 1,
      baseHp: 320,
      hpMult: 1.3,
      description: 'Adds a hardworking Builder who hammers upgrades around your village.',
      limitsByTH: [0, 5, 5, 5, 5, 5],
    },
    gem_shrine: {
      id: 'gem_shrine',
      name: 'Gem Fountain',
      category: 'army',
      icon: '💎',
      size: 2,
      maxLevel: 5,
      resource: 'gems',
      baseCost: 0,
      costMult: 1,
      baseTime: 0,
      timeMult: 1,
      baseHp: 600,
      hpMult: 1.4,
      description: 'Sacred crystal fountain supplying infinite Gems forever!',
      limitsByTH: [0, 1, 2, 2, 3, 3],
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
      baseTime: 10,
      timeMult: 1.7,
      baseHp: 500,
      hpMult: 1.38,
      range: 6.4,
      fireRate: 0.85,
      damage: [0, 28, 42, 62, 88, 122],
      splash: 0,
      projectile: 'cannonball',
      description: 'Classic iron cannon blasting heavy shells at ground raiders.',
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
      baseTime: 14,
      timeMult: 1.7,
      baseHp: 460,
      hpMult: 1.38,
      range: 8.2,
      fireRate: 0.52,
      damage: [0, 18, 29, 43, 62, 86],
      splash: 0,
      projectile: 'arrow',
      description: 'Tall wooden watchtower with fast long-range arrows.',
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
      baseTime: 20,
      timeMult: 1.8,
      baseHp: 540,
      hpMult: 1.38,
      range: 9.6,
      minRange: 2.4,
      fireRate: 2.7,
      damage: [0, 56, 84, 120, 168, 230],
      splash: 2.0,
      projectile: 'mortar',
      description: 'Hurls arcing explosive shells with massive splash knockback.',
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
      baseTime: 24,
      timeMult: 1.8,
      baseHp: 580,
      hpMult: 1.4,
      range: 6.0,
      fireRate: 1.1,
      damage: [0, 40, 60, 86, 120, 164],
      splash: 1.6,
      projectile: 'arcane',
      description: 'Arcane tower raining glowing splash blasts onto enemy squads.',
      limitsByTH: [0, 0, 0, 1, 2, 3],
    },
    inferno_tower: {
      id: 'inferno_tower',
      name: 'Inferno Spire',
      category: 'defense',
      icon: '🌋',
      size: 2,
      maxLevel: 5,
      resource: 'gold',
      baseCost: 2200,
      costMult: 2.1,
      baseTime: 28,
      timeMult: 1.7,
      baseHp: 820,
      hpMult: 1.42,
      range: 6.8,
      fireRate: 0.25,
      damage: [0, 18, 28, 42, 60, 84],
      splash: 0,
      projectile: 'beam',
      description: 'Volcanic spire firing a searing continuous magma beam!',
      limitsByTH: [0, 0, 1, 1, 2, 2],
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
      baseHp: 340,
      hpMult: 1.65,
      description: 'Auto-connecting stone barrier! Multi-place mode lets you draw fortresses fast.',
      limitsByTH: [0, 24, 48, 72, 100, 140],
    },
  };

  // Troop definitions including Hero (Iron King)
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
      baseHp: 120,
      baseDps: 26,
      speed: 2.2,
      range: 0.72,
      attackRate: 0.85,
      targetPref: 'any',
      splash: 0,
      projectile: null,
      description: 'Fearless melee brawler who charges straight into battle.',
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
      baseHp: 68,
      baseDps: 24,
      speed: 2.5,
      range: 3.5,
      attackRate: 0.82,
      targetPref: 'any',
      splash: 0,
      projectile: 'arrow',
      description: 'Sharp-eyed archer shooting over walls from afar.',
    },
    giant: {
      id: 'giant',
      name: 'Giant',
      icon: '🛡️',
      color: '#38bdf8',
      housing: 5,
      cost: 180,
      trainTime: 10,
      unlockBarracks: 1,
      baseHp: 640,
      baseDps: 38,
      speed: 1.4,
      range: 0.85,
      attackRate: 1.35,
      targetPref: 'defense',
      splash: 0,
      projectile: null,
      description: 'Colossal tank that smashes Defenses first.',
    },
    goblin: {
      id: 'goblin',
      name: 'Goblin',
      icon: '💰',
      color: '#4ade80',
      housing: 1,
      cost: 30,
      trainTime: 3,
      unlockBarracks: 1,
      baseHp: 64,
      baseDps: 22,
      speed: 3.4,
      range: 0.65,
      attackRate: 0.68,
      targetPref: 'resource',
      resourceBonus: 2.2,
      splash: 0,
      projectile: null,
      description: 'Blazing-fast loot hunter dealing 2.2× damage to Gold & Elixir!',
    },
    wizard: {
      id: 'wizard',
      name: 'Wizard',
      icon: '✨',
      color: '#a855f7',
      housing: 4,
      cost: 280,
      trainTime: 12,
      unlockBarracks: 2,
      baseHp: 165,
      baseDps: 76,
      speed: 1.95,
      range: 3.2,
      attackRate: 1.2,
      targetPref: 'any',
      splash: 1.25,
      projectile: 'arcane',
      description: 'Arcane caster hurling explosive fireballs.',
    },
    iron_king: {
      id: 'iron_king',
      name: 'Iron King',
      icon: '👑',
      color: '#facc15',
      housing: 0,
      isHero: true,
      cost: 0,
      trainTime: 0,
      unlockBarracks: 1,
      baseHp: 1850,
      baseDps: 135,
      speed: 1.75,
      range: 1.0,
      attackRate: 1.05,
      targetPref: 'any',
      splash: 0.9,
      projectile: null,
      description: 'Mighty crowned Hero! Activate Iron Fist ability mid-battle to Rage + Heal + summon Barbarians!',
    },
  };

  // Battle spells!
  const SPELLS = {
    lightning: {
      id: 'lightning',
      name: 'Lightning',
      icon: '⚡',
      color: '#38bdf8',
      radius: 2.2,
      damage: 480,
      cost: 300,
      description: 'Calls down a sky bolt dealing massive instant damage to nearby buildings.',
    },
    heal: {
      id: 'heal',
      name: 'Heal',
      icon: '💛',
      color: '#facc15',
      radius: 3.2,
      duration: 6.5,
      healPerSec: 120,
      cost: 350,
      description: 'Creates a golden aura rapidly restoring HP to all troops inside.',
    },
    rage: {
      id: 'rage',
      name: 'Rage',
      icon: '💜',
      color: '#c084fc',
      radius: 3.3,
      duration: 7.5,
      speedMult: 1.65,
      dmgMult: 1.85,
      cost: 400,
      description: 'Creates a violet ring boosting troop speed & damage dramatically!',
    },
  };

  const BUILDING_ORDER = [
    'cannon',
    'archer_tower',
    'mortar',
    'wizard_tower',
    'inferno_tower',
    'wall',
    'gold_mine',
    'elixir_collector',
    'dark_drill',
    'gold_storage',
    'elixir_storage',
    'dark_storage',
    'army_camp',
    'barracks',
    'spell_factory',
    'hero_altar',
    'clan_castle',
    'builder_hut',
    'gem_shrine',
  ];

  const TROOP_ORDER = ['barbarian', 'archer', 'giant', 'goblin', 'wizard'];
  const SPELL_ORDER = ['lightning', 'heal', 'rage'];

  function getBuildingMaxHp(type, level) {
    const def = BUILDINGS[type];
    return Math.round(def.baseHp * Math.pow(def.hpMult, level - 1));
  }

  function getBuildingUpgradeCost(type, targetLevel) {
    const def = BUILDINGS[type];
    if (type === 'gem_shrine' || type === 'builder_hut' || type === 'hero_altar' || type === 'clan_castle') {
      return { resource: 'gems', amount: 0 };
    }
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
      rewardGold: 2400,
      rewardElixir: 2400,
      rewardDark: 120,
      trophies: 14,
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
      rewardGold: 5500,
      rewardElixir: 5500,
      rewardDark: 280,
      trophies: 24,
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
      rewardGold: 12000,
      rewardElixir: 12000,
      rewardDark: 620,
      trophies: 32,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 3 },
        { type: 'mortar', x: 7, y: 10, level: 2 },
        { type: 'mortar', x: 14, y: 10, level: 2 },
        { type: 'archer_tower', x: 10, y: 6, level: 3 },
        { type: 'archer_tower', x: 10, y: 14, level: 3 },
        { type: 'cannon', x: 7, y: 6, level: 3 },
        { type: 'cannon', x: 14, y: 6, level: 3 },
        { type: 'inferno_tower', x: 7, y: 14, level: 1 },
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
      rewardGold: 24000,
      rewardElixir: 24000,
      rewardDark: 1250,
      trophies: 42,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 4 },
        { type: 'wizard_tower', x: 6, y: 6, level: 3 },
        { type: 'wizard_tower', x: 15, y: 15, level: 3 },
        { type: 'mortar', x: 15, y: 6, level: 3 },
        { type: 'mortar', x: 6, y: 15, level: 3 },
        { type: 'archer_tower', x: 10, y: 6, level: 4 },
        { type: 'archer_tower', x: 10, y: 15, level: 4 },
        { type: 'inferno_tower', x: 6, y: 10, level: 3 },
        { type: 'inferno_tower', x: 15, y: 10, level: 3 },
        { type: 'cannon', x: 19, y: 6, level: 3 },
        { type: 'cannon', x: 2, y: 14, level: 3 },
        { type: 'gold_storage', x: 13, y: 14, level: 4 },
        { type: 'elixir_storage', x: 8, y: 6, level: 4 },
        { type: 'gold_mine', x: 2, y: 7, level: 4 },
        { type: 'elixir_collector', x: 19, y: 13, level: 4 },
        { type: 'dark_storage', x: 18, y: 18, level: 3 },
        ...makeBoxWalls(5, 5, 17, 17, 4),
        ...makeBoxWalls(9, 9, 13, 13, 3),
      ],
    },
    {
      id: 'citadel_of_doom',
      name: 'Citadel of Doom',
      difficulty: 'Legend',
      rewardGold: 55000,
      rewardElixir: 55000,
      rewardDark: 2800,
      trophies: 58,
      buildings: [
        { type: 'town_hall', x: 10, y: 10, level: 5 },
        { type: 'wizard_tower', x: 6, y: 6, level: 5 },
        { type: 'wizard_tower', x: 15, y: 6, level: 5 },
        { type: 'wizard_tower', x: 6, y: 14, level: 5 },
        { type: 'mortar', x: 15, y: 14, level: 5 },
        { type: 'mortar', x: 10, y: 5, level: 4 },
        { type: 'mortar', x: 10, y: 14, level: 4 },
        { type: 'inferno_tower', x: 6, y: 10, level: 5 },
        { type: 'inferno_tower', x: 15, y: 10, level: 5 },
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
    const poolInner = ['cannon', 'archer_tower', 'mortar', 'wizard_tower', 'inferno_tower', 'gold_storage', 'elixir_storage'];
    const poolOuter = ['gold_mine', 'elixir_collector', 'cannon', 'archer_tower', 'dark_drill'];
    const coords = [
      [6, 6], [15, 6], [6, 15], [15, 15], [10, 6], [10, 15], [6, 10], [15, 10],
      [2, 8], [19, 8], [2, 13], [19, 13], [7, 2], [14, 2], [7, 19], [14, 19],
    ];
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [coords[i], coords[j]] = [coords[j], coords[i]];
    }

    const count = 8 + lvl * 2;
    for (let i = 0; i < count && i < coords.length; i++) {
      const pool = i < 7 ? poolInner : poolOuter;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      place(pick, coords[i][0], coords[i][1], Math.max(1, lvl - (Math.random() > 0.65 ? 1 : 0)));
    }

    const w = makeBoxWalls(5, 5, 17, 17, Math.min(5, lvl), [[11, 5], [11, 17]]);
    for (const wall of w) {
      if (canPlace(wall.x, wall.y, 1)) buildings.push(wall);
    }

    return {
      id: 'random_' + Date.now(),
      name: `Clan Fort Lv.${lvl}`,
      difficulty: ['Easy', 'Medium', 'Hard', 'Expert', 'Legend'][lvl - 1],
      rewardGold: 2800 * lvl * lvl,
      rewardElixir: 2800 * lvl * lvl,
      rewardDark: 160 * lvl * lvl,
      trophies: 14 + lvl * 8,
      buildings,
      isRandom: true,
    };
  }

  window.BC.DATA = {
    GRID_SIZE,
    LEAGUES,
    getLeague,
    BUILDINGS,
    BUILDING_ORDER,
    TROOPS,
    TROOP_ORDER,
    SPELLS,
    SPELL_ORDER,
    CAMPAIGN_BASES,
    getBuildingMaxHp,
    getBuildingUpgradeCost,
    getBuildingBuildTime,
    getTroopStats,
    createRandomBase,
  };
})();
