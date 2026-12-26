(function () {
  window.BC = window.BC || {};

  const DATA = window.BC.DATA;
  const ENG = window.BC.ENGINE;
  const SFX = window.BC.SFX;
  const $ = (id) => document.getElementById(id);

  let currentModal = null;

  function toast(text, type = 'info') {
    const wrap = $('toastContainer');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(() => el.classList.add('show'), 10);
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 260); }, 2700);
  }

  function openModal(id, title, bodyHtml) {
    currentModal = id;
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHtml;
    $('modalBackdrop').classList.remove('hidden');
  }

  function closeModal() {
    currentModal = null;
    $('modalBackdrop').classList.add('hidden');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function updateHUD() {
    const v = ENG.state.village;
    const { goldCap, elixirCap, darkCap } = ENG.getStorageCaps();
    const th = ENG.getTHLevel();
    const league = DATA.getLeague(v.trophies);
    const totalStars = Object.values(v.campaignStars || {}).reduce((a, b) => a + b, 0);

    $('hudThLevel').textContent = `Lv ${th}`;
    $('hudLeagueIcon').textContent = league.icon;
    $('hudLeagueName').textContent = league.name;
    $('hudTrophies').textContent = v.trophies.toLocaleString();
    $('hudStars').textContent = totalStars;
    $('hudGold').textContent = Math.floor(v.gold).toLocaleString();
    $('hudElixir').textContent = Math.floor(v.elixir).toLocaleString();
    $('hudDark').textContent = Math.floor(v.dark || 0).toLocaleString();
    $('goldFill').style.width = `${Math.min(100, (v.gold / Math.max(1, goldCap)) * 100)}%`;
    $('elixirFill').style.width = `${Math.min(100, (v.elixir / Math.max(1, elixirCap)) * 100)}%`;
    $('darkFill').style.width = `${Math.min(100, ((v.dark || 0) / Math.max(1, darkCap)) * 100)}%`;
    $('hudGems').textContent = '∞';
    $('armyBadge').textContent = `${ENG.getArmyUsed()}/${ENG.getArmyCapacity()}`;

    const hasCollectible = v.buildings.some((b) => b.stored >= 25 && (!b.upgradingUntil || b.upgradingUntil <= Date.now()));
    $('btnCollectAll').classList.toggle('hidden', !hasCollectible);
    $('btnSound').textContent = SFX.isMuted() ? '🔇' : '🔊';

    updateSelectedPanel();
    if (ENG.state.mode === 'battle') updateBattleHUD();
  }

  function updateSelectedPanel() {
    const panel = $('selectedPanel');
    if (ENG.state.mode !== 'home' || ENG.state.selectedId == null || ENG.state.placement) {
      panel.classList.add('hidden');
      return;
    }
    const b = ENG.state.village.buildings.find((x) => x.id === ENG.state.selectedId);
    if (!b) { panel.classList.add('hidden'); return; }
    const def = DATA.BUILDINGS[b.type];
    const upgrading = b.upgradingUntil && b.upgradingUntil > Date.now();
    $('selIcon').textContent = def.icon;
    $('selTitle').textContent = `${def.name} (Lv ${b.level}/${def.maxLevel})`;
    let sub = `HP ${DATA.getBuildingMaxHp(b.type, b.level)}`;
    if (def.damage) sub += ` • DMG ${def.damage[b.level]}`;
    if (def.prodPerHour) sub += ` • ${def.prodPerHour[b.level].toLocaleString()}/hr`;
    if (upgrading) sub = `Upgrading... ${Math.ceil((b.upgradingUntil - Date.now()) / 1000)}s left`;
    $('selSub').textContent = sub;

    const btns = [];
    if (upgrading) {
      btns.push(`<button class="btn btn-small btn-gem" data-sel="finish">💎 Finish Now</button>`);
    } else if (b.level < def.maxLevel) {
      const nextCost = DATA.getBuildingUpgradeCost(b.type, b.level + 1);
      if (nextCost.resource === 'gems') {
        btns.push(`<button class="btn btn-small btn-gem" data-sel="upgrade-gem">💎 Upgrade Free</button>`);
      } else {
        const icon = nextCost.resource === 'gold' ? '🪙' : nextCost.resource === 'dark' ? '🛢️' : '🧪';
        btns.push(`<button class="btn btn-small btn-amber" data-sel="upgrade">${icon} ${nextCost.amount.toLocaleString()}</button>`);
        btns.push(`<button class="btn btn-small btn-gem" data-sel="upgrade-gem">💎 Instant</button>`);
      }
    }
    if (b.stored >= 10) btns.push(`<button class="btn btn-small btn-green" data-sel="collect">Collect ${Math.floor(b.stored)}</button>`);
    btns.push(`<button class="btn btn-small btn-blue" data-sel="move">Move</button>`);
    if (['barracks', 'army_camp', 'spell_factory', 'hero_altar'].includes(b.type)) {
      btns.push(`<button class="btn btn-small btn-blue" data-sel="open-army">Army & Spells</button>`);
    }
    if (b.type === 'wall') btns.push(`<button class="btn btn-small btn-red" data-sel="remove">Sell</button>`);
    $('selButtons').innerHTML = btns.join('');

    $('selButtons').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.sel;
        if (a === 'upgrade') ENG.upgradeBuilding(b.id, false);
        else if (a === 'upgrade-gem') ENG.upgradeBuilding(b.id, true);
        else if (a === 'finish') ENG.finishBuildingWithGems(b.id);
        else if (a === 'collect') ENG.collectBuilding(b);
        else if (a === 'move') ENG.startMove(b.id);
        else if (a === 'open-army') openArmyModal();
        else if (a === 'remove') ENG.removeWall(b.id);
      });
    });
    panel.classList.remove('hidden');
  }

  function updatePlacementBanner() {
    const p = ENG.state.placement;
    const banner = $('placementBanner');
    if (!p) { banner.classList.add('hidden'); return; }
    const def = DATA.BUILDINGS[p.type];
    $('placementName').textContent = p.mode === 'move' ? `Move ${def.name}` : `Place ${def.name}`;
    $('placementHint').textContent = p.type === 'wall' ? 'Tap tiles to draw connected walls!' : 'Tap green tile or Place button';
    $('multiPlaceWrap').classList.toggle('hidden', p.mode !== 'new' || p.type !== 'wall');
    $('btnConfirmPlace').classList.remove('hidden');
    banner.classList.remove('hidden');
  }

  function openShopModal(tab = 'defense') {
    const cats = [
      { id: 'defense', label: '🛡️ Defenses' },
      { id: 'resource', label: '🪙 Resources' },
      { id: 'army', label: '⚔️ Army & Hero' },
      { id: 'gems', label: '💎 Gem Vault' },
    ];
    let body = `<div class="modal-tabs">` +
      cats.map((c) => `<button class="tab-btn ${tab === c.id ? 'active' : ''}" data-tab="${c.id}">${c.label}</button>`).join('') +
      `</div>`;

    if (tab === 'gems') {
      body += `
        <div class="gem-vault-banner">
          <div class="vault-gem">💎</div>
          <div>
            <h3>UNLIMITED GEMS ACTIVE (∞)</h3>
            <p>Fill Gold, Elixir & Dark Elixir, finish timers, or max out your entire isometric kingdom & Iron King instantly!</p>
          </div>
        </div>
        <div class="card-grid">
          <div class="shop-card vault-card"><div class="sc-icon">🪙</div><div class="sc-title">Fill Gold</div><button class="btn btn-gem" data-vault="gold">💎 FREE (∞)</button></div>
          <div class="shop-card vault-card"><div class="sc-icon">🧪</div><div class="sc-title">Fill Elixir</div><button class="btn btn-gem" data-vault="elixir">💎 FREE (∞)</button></div>
          <div class="shop-card vault-card"><div class="sc-icon">🛢️</div><div class="sc-title">Fill Dark Elixir</div><button class="btn btn-gem" data-vault="dark">💎 FREE (∞)</button></div>
          <div class="shop-card vault-card"><div class="sc-icon">⚡</div><div class="sc-title">Finish All Timers</div><button class="btn btn-gem" data-vault="finish">💎 FREE (∞)</button></div>
          <div class="shop-card vault-card"><div class="sc-icon">👑</div><div class="sc-title">MAX ALL VILLAGE</div><div class="sc-desc">Lv 5 Buildings, Iron King, Spells & Full Army!</div><button class="btn btn-gem" data-vault="maxall">💎 MAX ALL</button></div>
        </div>
      `;
    } else {
      const items = DATA.BUILDING_ORDER.filter((id) => DATA.BUILDINGS[id].category === tab);
      body += `<div class="card-grid">`;
      for (const id of items) {
        const def = DATA.BUILDINGS[id];
        const count = ENG.getBuildingCount(id);
        const limit = ENG.getBuildingLimit(id);
        const cost = DATA.getBuildingUpgradeCost(id, 1);
        const maxed = count >= limit;
        const icon = cost.resource === 'gold' ? '🪙' : cost.resource === 'dark' ? '🛢️' : cost.resource === 'elixir' ? '🧪' : '💎';
        const costLabel = cost.resource === 'gems' ? '💎 Free' : `${icon} ${cost.amount.toLocaleString()}`;
        body += `
          <div class="shop-card ${maxed ? 'disabled' : ''}">
            <div class="sc-top"><span class="sc-icon">${def.icon}</span><span class="sc-count">${count}/${limit}</span></div>
            <div class="sc-title">${def.name}</div>
            <div class="sc-desc">${def.description}</div>
            <button class="btn btn-small ${maxed ? 'btn-muted' : 'btn-green'}" data-build="${id}" ${maxed ? 'disabled' : ''}>${maxed ? 'Max Built' : costLabel}</button>
          </div>
        `;
      }
      body += `</div>`;
    }

    openModal('shop', 'Village Shop', body);
    $('modalBody').querySelectorAll('.tab-btn').forEach((tb) => tb.addEventListener('click', () => { SFX.click(); openShopModal(tb.dataset.tab); }));
    $('modalBody').querySelectorAll('[data-build]').forEach((btn) => btn.addEventListener('click', () => { closeModal(); ENG.startPlacement(btn.dataset.build); }));
    $('modalBody').querySelectorAll('[data-vault]').forEach((btn) => btn.addEventListener('click', () => {
      const v = btn.dataset.vault;
      if (v === 'gold' || v === 'elixir' || v === 'dark') ENG.fillResourceWithGems(v);
      else if (v === 'finish') ENG.finishAllWithGems();
      else if (v === 'maxall') { ENG.maxAllVillageWithGems(); closeModal(); }
    }));
  }

  function openArmyModal(tab = 'troops') {
    const v = ENG.state.village;
    let body = `
      <div class="modal-tabs">
        <button class="tab-btn ${tab === 'troops' ? 'active' : ''}" data-atab="troops">⚔️ Troops (${ENG.getArmyUsed()}/${ENG.getArmyCapacity()})</button>
        <button class="tab-btn ${tab === 'spells' ? 'active' : ''}" data-atab="spells">⚡ Spells (${ENG.getSpellUsed()}/${ENG.getSpellCapacity()})</button>
        <button class="tab-btn ${tab === 'hero' ? 'active' : ''}" data-atab="hero">👑 Iron King</button>
      </div>
    `;

    if (tab === 'spells') {
      body += `<div class="card-grid army-grid">`;
      for (const id of DATA.SPELL_ORDER) {
        const sp = DATA.SPELLS[id];
        body += `
          <div class="shop-card">
            <div class="sc-top"><span class="sc-icon">${sp.icon}</span><span class="sc-count">Owned: ${v.spells[id] || 0}</span></div>
            <div class="sc-title">${sp.name} Spell</div>
            <div class="sc-desc">${sp.description}</div>
            <button class="btn btn-small btn-gem" data-brew="${id}">💎 Instant Brew</button>
          </div>
        `;
      }
      body += `</div>`;
    } else if (tab === 'hero') {
      const lvl = v.troopLevels.iron_king || 1;
      const stats = DATA.getTroopStats('iron_king', lvl);
      body += `
        <div class="shop-card vault-card">
          <div class="sc-top"><span class="sc-icon">👑</span><span class="sc-count">Level ${lvl}/5</span></div>
          <div class="sc-title">Iron King — Royal Champion</div>
          <div class="sc-stats">HP ${stats.hp} • DPS ${stats.dps} • Ability: Iron Fist</div>
          <div class="sc-desc">Deploy once per raid! Click his card again mid-battle to trigger Iron Fist (Heals 45%, Rages & summons 4 Barbarians!).</div>
          ${lvl < 5 ? `<button class="btn btn-gem" data-up-troop="iron_king">💎 Upgrade to Lv.${lvl + 1} (Free)</button>` : `<div class="max-tag">MAX LEVEL HERO</div>`}
        </div>
      `;
    } else {
      body += `
        <div class="army-summary">
          <div><strong>Army Camp:</strong> ${ENG.getArmyUsed()} / ${ENG.getArmyCapacity()}</div>
          <div class="army-summary-actions">
            <button class="btn btn-small btn-gem" id="btnQuickFinishQueue">💎 Finish Queue (${v.trainingQueue.length})</button>
            <button class="btn btn-small btn-red" id="btnClearArmy">Clear</button>
          </div>
        </div>
        <div class="card-grid army-grid">
      `;
      for (const id of DATA.TROOP_ORDER) {
        const def = DATA.TROOPS[id];
        const lvl = v.troopLevels[id] || 1;
        const stats = DATA.getTroopStats(id, lvl);
        body += `
          <div class="shop-card">
            <div class="sc-top"><span class="sc-icon">${def.icon}</span><span class="sc-count">Owned: ${v.army[id] || 0}</span></div>
            <div class="sc-title">${def.name} <span class="lvl-tag">Lv ${lvl}</span></div>
            <div class="sc-stats">HP ${stats.hp} • DPS ${stats.dps} • Space ${def.housing}</div>
            <div class="sc-desc">${def.description}</div>
            <div class="army-btns">
              <button class="btn btn-small btn-green" data-train="${id}">+1</button>
              <button class="btn btn-small btn-gem" data-train-gem="${id}">💎 +1</button>
              <button class="btn btn-small btn-gem" data-fill-gem="${id}">💎 Fill</button>
            </div>
            ${lvl < 5 ? `<button class="btn btn-small btn-amber upgrade-troop-btn" data-up-troop="${id}">💎 Upgrade Lv.${lvl + 1}</button>` : `<div class="max-tag">MAX LEVEL</div>`}
          </div>
        `;
      }
      body += `</div>`;
    }

    openModal('army', 'Army, Spells & Hero', body);
    $('modalBody').querySelectorAll('[data-atab]').forEach((b) => b.addEventListener('click', () => { SFX.click(); openArmyModal(b.dataset.atab); }));
    const fq = $('btnQuickFinishQueue'); if (fq) fq.addEventListener('click', () => { ENG.finishAllWithGems(); openArmyModal(tab); });
    const cl = $('btnClearArmy'); if (cl) cl.addEventListener('click', () => { ENG.clearArmy(); openArmyModal(tab); });
    $('modalBody').querySelectorAll('[data-train]').forEach((b) => b.addEventListener('click', () => { ENG.trainTroop(b.dataset.train, false); openArmyModal(tab); }));
    $('modalBody').querySelectorAll('[data-train-gem]').forEach((b) => b.addEventListener('click', () => { ENG.trainTroop(b.dataset.trainGem, true); openArmyModal(tab); }));
    $('modalBody').querySelectorAll('[data-fill-gem]').forEach((b) => b.addEventListener('click', () => { ENG.fillArmyWithGems(b.dataset.fillGem); openArmyModal(tab); }));
    $('modalBody').querySelectorAll('[data-brew]').forEach((b) => b.addEventListener('click', () => { ENG.brewSpell(b.dataset.brew); openArmyModal('spells'); }));
    $('modalBody').querySelectorAll('[data-up-troop]').forEach((b) => b.addEventListener('click', () => { ENG.upgradeTroop(b.dataset.upTroop); openArmyModal(tab); }));
  }

  function openAttackModal() {
    const v = ENG.state.village;
    const totalTroops = DATA.TROOP_ORDER.reduce((s, id) => s + (v.army[id] || 0), 0);
    let body = `
      <div class="army-summary">
        <div><strong>Ready:</strong> ${totalTroops} troops • ${ENG.getSpellUsed()} spells • 👑 Iron King</div>
        <button class="btn btn-small btn-gem" id="btnAttackOpenArmy">Edit Army</button>
      </div>
      <div class="campaign-list">
    `;
    DATA.CAMPAIGN_BASES.forEach((base, i) => {
      const stars = v.campaignStars[base.id] || 0;
      const sh = [1, 2, 3].map((n) => `<span class="m-star ${n <= stars ? 'lit' : ''}">★</span>`).join('');
      body += `
        <div class="campaign-row">
          <div class="cr-num">${i + 1}</div>
          <div class="cr-info">
            <div class="cr-name">${base.name} <span class="diff diff-${base.difficulty.toLowerCase()}">${base.difficulty}</span></div>
            <div class="cr-loot">🪙 ${base.rewardGold.toLocaleString()} • 🧪 ${base.rewardElixir.toLocaleString()} • 🛢️ ${base.rewardDark || 0} • 🏆 +${base.trophies}</div>
          </div>
          <div class="cr-stars">${sh}</div>
          <button class="btn btn-small btn-red" data-raid="${i}">⚔️ Raid</button>
        </div>
      `;
    });
    body += `
        <div class="campaign-row random-row">
          <div class="cr-num">🎲</div>
          <div class="cr-info"><div class="cr-name">Find Multiplayer Match</div><div class="cr-loot">Generates a fortified enemy clan village!</div></div>
          <button class="btn btn-small btn-amber" id="btnRaidRandom">🎲 Find Match</button>
        </div>
      </div>
    `;
    openModal('attack', 'Choose Target Village', body);
    $('btnAttackOpenArmy').addEventListener('click', () => openArmyModal('troops'));
    $('modalBody').querySelectorAll('[data-raid]').forEach((btn) => btn.addEventListener('click', () => { closeModal(); ENG.startBattle(DATA.CAMPAIGN_BASES[Number(btn.dataset.raid)]); }));
    $('btnRaidRandom').addEventListener('click', () => { closeModal(); ENG.startBattle(DATA.createRandomBase(ENG.getTHLevel())); });
  }

  function openSettingsModal() {
    openModal('settings', 'Settings & Help', `
      <div class="settings-list">
        <div class="settings-row"><div><strong>Sound Effects</strong></div><button class="btn btn-small btn-blue" id="setToggleSound">${SFX.isMuted() ? 'Unmute 🔊' : 'Mute 🔇'}</button></div>
        <div class="settings-row"><div><strong>Unlimited Gems</strong></div><span class="inf-tag">ACTIVE ∞</span></div>
        <div class="settings-row"><div><strong>Reset Village</strong><div class="sc-desc">Start over with fresh isometric base</div></div><button class="btn btn-small btn-red" id="setReset">Reset</button></div>
        <div class="settings-row"><div class="sc-desc"><strong>Controls:</strong> Drag to pan • Pinch / Scroll to zoom • Hold to spam-deploy troops • Tap Iron King card again for Iron Fist ability • Cast Lightning/Heal/Rage anywhere!</div></div>
      </div>
    `);
    $('setToggleSound').addEventListener('click', () => { SFX.toggleMute(); updateHUD(); openSettingsModal(); });
    $('setReset').addEventListener('click', () => { ENG.resetVillage(); closeModal(); });
  }

  function showBattleResult(res) {
    const sh = [1, 2, 3].map((n) => `<span class="res-star ${n <= res.stars ? 'lit' : ''}">★</span>`).join('');
    openModal('result', 'Battle Report', `
      <div class="result-wrap">
        <div class="res-title ${res.stars > 0 ? 'win' : 'lose'}">${res.stars > 0 ? 'VICTORY!' : 'DEFEAT'}</div>
        <div class="res-stars">${sh}</div>
        <div class="res-sub">${res.baseName} • ${res.destruction}% Destroyed</div>
        <div class="res-loot-grid">
          <div class="rl-box"><span>🪙</span><strong>+${res.gold.toLocaleString()}</strong></div>
          <div class="rl-box"><span>🧪</span><strong>+${res.elixir.toLocaleString()}</strong></div>
          <div class="rl-box"><span>🛢️</span><strong>+${res.dark.toLocaleString()}</strong></div>
          <div class="rl-box"><span>🏆</span><strong>+${res.trophies}</strong></div>
        </div>
        <div class="res-actions">
          <button class="btn btn-gem" id="btnResultRefill">💎 Refill Army & Spells</button>
          <button class="btn btn-blue" id="btnResultHome">Return Home</button>
        </div>
      </div>
    `);
    $('btnResultHome').addEventListener('click', () => { closeModal(); ENG.returnHome(); });
    $('btnResultRefill').addEventListener('click', () => { closeModal(); ENG.returnHome(); openArmyModal('troops'); });
  }

  function updateBattleHUD() {
    const bt = ENG.state.battle;
    if (!bt) return;
    $('battleBaseName').textContent = bt.base.name;
    $('battleLootGold').textContent = bt.lootGold.toLocaleString();
    $('battleLootElixir').textContent = bt.lootElixir.toLocaleString();
    $('battleLootDark').textContent = (bt.lootDark || 0).toLocaleString();
    $('battleTimer').textContent = formatTime(bt.timeLeft);
    $('battleDestruct').textContent = `${bt.destruction}%`;
    $('btnBattleSpeed').textContent = `${bt.speed}x`;
    document.querySelectorAll('#battleStars .b-star').forEach((el) => el.classList.toggle('lit', Number(el.dataset.star) <= bt.stars));
  }

  function renderBattleTroopCards() {
    const bt = ENG.state.battle;
    if (!bt) return;
    const cards = [];

    // Troops
    for (const id of DATA.TROOP_ORDER) {
      const def = DATA.TROOPS[id];
      const cnt = bt.remainingTroops[id] || 0;
      const sel = bt.selectedCard === 'troop:' + id;
      cards.push(`
        <button class="troop-card ${sel ? 'selected' : ''} ${cnt === 0 ? 'empty' : ''}" data-card="troop:${id}" ${cnt === 0 ? 'disabled' : ''}>
          <span class="tc-lvl">Lv${ENG.state.village.troopLevels[id] || 1}</span>
          <span class="tc-count">×${cnt}</span>
          <span class="tc-icon">${def.icon}</span>
          <span class="tc-name">${def.name}</span>
        </button>
      `);
    }

    // Iron King Hero card (transforms into Iron Fist Ability button once deployed!)
    const heroSel = bt.selectedCard === 'hero:iron_king';
    const heroAbility = bt.heroDeployed && !bt.heroAbilityUsed;
    const heroDone = bt.heroDeployed && bt.heroAbilityUsed;
    cards.push(`
      <button class="troop-card hero-card ${heroSel && !bt.heroDeployed ? 'selected' : ''} ${heroAbility ? 'ability-ready' : ''} ${heroDone ? 'empty' : ''}" data-card="hero:iron_king" ${heroDone ? 'disabled' : ''}>
        <span class="tc-lvl">Lv${ENG.state.village.troopLevels.iron_king || 1}</span>
        <span class="tc-count">${heroAbility ? '⚡' : heroDone ? '✓' : '1'}</span>
        <span class="tc-icon">👑</span>
        <span class="tc-name">${heroAbility ? 'FIST!' : 'Iron King'}</span>
      </button>
    `);

    // Spells
    for (const id of DATA.SPELL_ORDER) {
      const sp = DATA.SPELLS[id];
      const cnt = bt.remainingSpells[id] || 0;
      const sel = bt.selectedCard === 'spell:' + id;
      cards.push(`
        <button class="troop-card spell-card ${sel ? 'selected' : ''} ${cnt === 0 ? 'empty' : ''}" data-card="spell:${id}" ${cnt === 0 ? 'disabled' : ''}>
          <span class="tc-count">×${cnt}</span>
          <span class="tc-icon">${sp.icon}</span>
          <span class="tc-name">${sp.name}</span>
        </button>
      `);
    }

    const wrap = $('battleTroopCards');
    wrap.innerHTML = cards.join('');
    wrap.querySelectorAll('[data-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.card;
        if (key === 'hero:iron_king' && bt.heroDeployed && !bt.heroAbilityUsed) {
          ENG.activateHeroAbility();
          return;
        }
        bt.selectedCard = key;
        SFX.click();
        renderBattleTroopCards();
      });
    });
  }

  function syncModeUI(mode) {
    const isBattle = mode === 'battle';
    $('topHud').classList.toggle('hidden', isBattle);
    $('homeBottomBar').classList.toggle('hidden', isBattle);
    $('battleHudTop').classList.toggle('hidden', !isBattle);
    $('battleTroopBar').classList.toggle('hidden', !isBattle);
    if (isBattle) { renderBattleTroopCards(); updateBattleHUD(); }
    else updateHUD();
  }

  function initUI(camControls) {
    $('btnShop').addEventListener('click', () => { SFX.click(); openShopModal('defense'); });
    $('btnArmy').addEventListener('click', () => { SFX.click(); openArmyModal('troops'); });
    $('btnAttack').addEventListener('click', () => { SFX.click(); openAttackModal(); });
    $('btnInstantAll').addEventListener('click', () => ENG.finishAllWithGems());
    $('btnCollectAll').addEventListener('click', () => ENG.collectAll());
    $('btnSound').addEventListener('click', () => { SFX.toggleMute(); updateHUD(); });
    $('btnSettings').addEventListener('click', () => { SFX.click(); openSettingsModal(); });
    $('gemsResBar').addEventListener('click', () => { SFX.gem(); openShopModal('gems'); });
    $('goldResBar').addEventListener('click', () => ENG.fillResourceWithGems('gold'));
    $('elixirResBar').addEventListener('click', () => ENG.fillResourceWithGems('elixir'));
    $('darkResBar').addEventListener('click', () => ENG.fillResourceWithGems('dark'));
    $('btnCancelPlace').addEventListener('click', () => ENG.cancelPlacement());
    $('btnConfirmPlace').addEventListener('click', () => ENG.confirmPlacement($('multiPlaceCheck').checked));
    $('btnBattleSpeed').addEventListener('click', () => {
      const bt = ENG.state.battle;
      if (!bt) return;
      bt.speed = bt.speed === 1 ? 2 : bt.speed === 2 ? 4 : 1;
      SFX.click();
      updateBattleHUD();
    });
    $('btnEndBattle').addEventListener('click', () => {
      if (ENG.state.battle && !ENG.state.battle.ended) {
        if (!ENG.state.battle.startedCombat) ENG.returnHome();
        else ENG.finishBattle();
      } else ENG.returnHome();
    });
    $('btnZoomIn').addEventListener('click', () => camControls.zoomBy(1.2));
    $('btnZoomOut').addEventListener('click', () => camControls.zoomBy(0.82));
    $('btnRecenter').addEventListener('click', () => camControls.recenter());
    $('modalClose').addEventListener('click', () => { if (currentModal === 'result') { closeModal(); ENG.returnHome(); } else closeModal(); });
    $('modalBackdrop').addEventListener('click', (e) => { if (e.target === $('modalBackdrop') && currentModal !== 'result') closeModal(); });

    ENG.on((event, payload) => {
      if (event === 'stateChanged') updateHUD();
      else if (event === 'placementChanged') updatePlacementBanner();
      else if (event === 'modeChanged') syncModeUI(payload);
      else if (event === 'battleTroopsChanged') renderBattleTroopCards();
      else if (event === 'battleEnded') showBattleResult(payload);
      else if (event === 'toast') toast(payload.text, payload.type);
    });
    updateHUD();
  }

  window.BC.UI = { initUI, updateHUD, updateBattleHUD, toast };
})();
