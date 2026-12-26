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
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 260);
    }, 2700);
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
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateHUD() {
    const v = ENG.state.village;
    const { goldCap, elixirCap } = ENG.getStorageCaps();
    const th = ENG.getTHLevel();
    const totalStars = Object.values(v.campaignStars || {}).reduce((a, b) => a + b, 0);

    $('hudThLevel').textContent = `Lv ${th}`;
    $('hudTrophies').textContent = v.trophies.toLocaleString();
    $('hudStars').textContent = totalStars;
    $('hudGold').textContent = Math.floor(v.gold).toLocaleString();
    $('hudElixir').textContent = Math.floor(v.elixir).toLocaleString();
    $('goldFill').style.width = `${Math.min(100, (v.gold / Math.max(1, goldCap)) * 100)}%`;
    $('elixirFill').style.width = `${Math.min(100, (v.elixir / Math.max(1, elixirCap)) * 100)}%`;
    $('hudGems').textContent = '∞';

    const used = ENG.getArmyUsed();
    const cap = ENG.getArmyCapacity();
    $('armyBadge').textContent = `${used}/${cap}`;

    // Collect button visibility
    const hasCollectible = v.buildings.some((b) => b.stored >= 25 && (!b.upgradingUntil || b.upgradingUntil <= Date.now()));
    $('btnCollectAll').classList.toggle('hidden', !hasCollectible);

    // Sound icon
    $('btnSound').textContent = SFX.isMuted() ? '🔇' : '🔊';

    updateSelectedPanel();
    if (ENG.state.mode === 'battle') {
      updateBattleHUD();
    }
  }

  function updateSelectedPanel() {
    const panel = $('selectedPanel');
    if (ENG.state.mode !== 'home' || ENG.state.selectedId == null || ENG.state.placement) {
      panel.classList.add('hidden');
      return;
    }
    const b = ENG.state.village.buildings.find((x) => x.id === ENG.state.selectedId);
    if (!b) {
      panel.classList.add('hidden');
      return;
    }
    const def = DATA.BUILDINGS[b.type];
    const maxHp = DATA.getBuildingMaxHp(b.type, b.level);
    const upgrading = b.upgradingUntil && b.upgradingUntil > Date.now();
    $('selIcon').textContent = def.icon;
    $('selTitle').textContent = `${def.name} (Lv ${b.level}/${def.maxLevel})`;
    let sub = `HP ${maxHp}`;
    if (def.damage) sub += ` • DMG ${def.damage[b.level]}`;
    if (def.prodPerHour) sub += ` • ${def.prodPerHour[b.level].toLocaleString()}/hr`;
    if (b.type === 'army_camp') sub += ` • +${def.armyCap[b.level]} troops`;
    if (upgrading) sub = `Upgrading... ${Math.ceil((b.upgradingUntil - Date.now()) / 1000)}s left`;
    $('selSub').textContent = sub;

    const btns = [];
    if (upgrading) {
      btns.push(`<button class="btn btn-small btn-gem" data-sel="finish">💎 Finish Now</button>`);
    } else if (b.level < def.maxLevel) {
      const nextCost = DATA.getBuildingUpgradeCost(b.type, b.level + 1);
      if (b.type === 'gem_shrine') {
        btns.push(`<button class="btn btn-small btn-gem" data-sel="upgrade-gem">💎 Upgrade Free</button>`);
      } else {
        const icon = nextCost.resource === 'gold' ? '🪙' : '🧪';
        btns.push(`<button class="btn btn-small btn-amber" data-sel="upgrade">${icon} ${nextCost.amount.toLocaleString()}</button>`);
        btns.push(`<button class="btn btn-small btn-gem" data-sel="upgrade-gem">💎 Instant</button>`);
      }
    }
    if (b.stored >= 10) {
      btns.push(`<button class="btn btn-small btn-green" data-sel="collect">Collect ${Math.floor(b.stored)}</button>`);
    }
    btns.push(`<button class="btn btn-small btn-blue" data-sel="move">Move</button>`);
    if (b.type === 'barracks' || b.type === 'army_camp') {
      btns.push(`<button class="btn btn-small btn-blue" data-sel="open-army">Train</button>`);
    }
    if (b.type === 'wall') {
      btns.push(`<button class="btn btn-small btn-red" data-sel="remove">Sell</button>`);
    }
    $('selButtons').innerHTML = btns.join('');

    $('selButtons').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.sel;
        if (act === 'upgrade') ENG.upgradeBuilding(b.id, false);
        else if (act === 'upgrade-gem') ENG.upgradeBuilding(b.id, true);
        else if (act === 'finish') ENG.finishBuildingWithGems(b.id);
        else if (act === 'collect') ENG.collectBuilding(b);
        else if (act === 'move') ENG.startMove(b.id);
        else if (act === 'open-army') openArmyModal();
        else if (act === 'remove') ENG.removeWall(b.id);
      });
    });

    panel.classList.remove('hidden');
  }

  function updatePlacementBanner() {
    const p = ENG.state.placement;
    const banner = $('placementBanner');
    if (!p) {
      banner.classList.add('hidden');
      return;
    }
    const def = DATA.BUILDINGS[p.type];
    $('placementName').textContent = p.mode === 'move' ? `Move ${def.name}` : `Place ${def.name}`;
    $('placementHint').textContent = p.mode === 'move'
      ? 'Move cursor & click green grass to place'
      : p.type === 'wall'
      ? 'Click tiles to paint walls (multi-place on!)'
      : 'Click green grass or tap Place';
    $('multiPlaceWrap').classList.toggle('hidden', p.mode !== 'new' || p.type !== 'wall');
    $('btnConfirmPlace').classList.remove('hidden');
    banner.classList.remove('hidden');
  }

  function openShopModal(tab = 'defense') {
    const cats = [
      { id: 'defense', label: '🛡️ Defenses' },
      { id: 'resource', label: '🪙 Resources' },
      { id: 'army', label: '⚔️ Army' },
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
            <h3>UNLIMITED GEMS ACTIVE</h3>
            <p>Your Gem Shrine grants infinite Gems! Fill storages, instant-finish timers, or max out your entire village anytime.</p>
          </div>
        </div>
        <div class="card-grid">
          <div class="shop-card vault-card">
            <div class="sc-icon">🪙</div>
            <div class="sc-title">Fill Gold Storage</div>
            <div class="sc-desc">Top up Gold to 100% capacity immediately.</div>
            <button class="btn btn-gem" data-vault="gold">💎 FREE (∞)</button>
          </div>
          <div class="shop-card vault-card">
            <div class="sc-icon">🧪</div>
            <div class="sc-title">Fill Elixir Storage</div>
            <div class="sc-desc">Top up Elixir to 100% capacity immediately.</div>
            <button class="btn btn-gem" data-vault="elixir">💎 FREE (∞)</button>
          </div>
          <div class="shop-card vault-card">
            <div class="sc-icon">⚡</div>
            <div class="sc-title">Finish All Timers</div>
            <div class="sc-desc">Complete every building & troop training instantly.</div>
            <button class="btn btn-gem" data-vault="finish">💎 FREE (∞)</button>
          </div>
          <div class="shop-card vault-card">
            <div class="sc-icon">👑</div>
            <div class="sc-title">Max Out Entire Base</div>
            <div class="sc-desc">Upgrade ALL buildings, troops & fill army to Level 5!</div>
            <button class="btn btn-gem" data-vault="maxall">💎 MAX ALL</button>
          </div>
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
        const costLabel = cost.resource === 'gems' ? '💎 Free' : `${cost.resource === 'gold' ? '🪙' : '🧪'} ${cost.amount.toLocaleString()}`;
        body += `
          <div class="shop-card ${maxed ? 'disabled' : ''}">
            <div class="sc-top">
              <span class="sc-icon">${def.icon}</span>
              <span class="sc-count">${count}/${limit}</span>
            </div>
            <div class="sc-title">${def.name}</div>
            <div class="sc-desc">${def.description}</div>
            <button class="btn btn-small ${maxed ? 'btn-muted' : 'btn-green'}" data-build="${id}" ${maxed ? 'disabled' : ''}>
              ${maxed ? 'Max Built' : costLabel}
            </button>
          </div>
        `;
      }
      body += `</div>`;
    }

    openModal('shop', 'Village Shop', body);

    $('modalBody').querySelectorAll('.tab-btn').forEach((tb) => {
      tb.addEventListener('click', () => {
        SFX.click();
        openShopModal(tb.dataset.tab);
      });
    });
    $('modalBody').querySelectorAll('[data-build]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal();
        ENG.startPlacement(btn.dataset.build);
      });
    });
    $('modalBody').querySelectorAll('[data-vault]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.vault;
        if (v === 'gold') ENG.fillResourceWithGems('gold');
        else if (v === 'elixir') ENG.fillResourceWithGems('elixir');
        else if (v === 'finish') ENG.finishAllWithGems();
        else if (v === 'maxall') {
          ENG.maxAllVillageWithGems();
          closeModal();
        }
      });
    });
  }

  function openArmyModal() {
    const v = ENG.state.village;
    const used = ENG.getArmyUsed();
    const cap = ENG.getArmyCapacity();
    const maxB = ENG.getMaxBarracksLevel();

    let body = `
      <div class="army-summary">
        <div><strong>Army Camp:</strong> ${used} / ${cap} Housing</div>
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
      const count = v.army[id] || 0;
      const unlocked = maxB >= def.unlockBarracks;
      body += `
        <div class="shop-card ${!unlocked ? 'disabled' : ''}">
          <div class="sc-top">
            <span class="sc-icon">${def.icon}</span>
            <span class="sc-count">Owned: ${count}</span>
          </div>
          <div class="sc-title">${def.name} <span class="lvl-tag">Lv ${lvl}</span></div>
          <div class="sc-stats">HP ${stats.hp} • DPS ${stats.dps} • Space ${def.housing}</div>
          <div class="sc-desc">${def.description}</div>
          <div class="army-btns">
            ${unlocked ? `
              <button class="btn btn-small btn-green" data-train="${id}">+1 (${def.cost}🧪)</button>
              <button class="btn btn-small btn-gem" data-train-gem="${id}">💎 +1</button>
              <button class="btn btn-small btn-gem" data-fill-gem="${id}">💎 Fill</button>
            ` : `<span class="locked-note">Needs Barracks Lv.${def.unlockBarracks}</span>`}
          </div>
          ${lvl < 5 ? `<button class="btn btn-small btn-amber upgrade-troop-btn" data-up-troop="${id}">💎 Upgrade Lv.${lvl + 1} (Free)</button>` : `<div class="max-tag">MAX LEVEL</div>`}
        </div>
      `;
    }
    body += `</div>`;

    openModal('army', 'Army Barracks & Lab', body);

    const fq = $('btnQuickFinishQueue');
    if (fq) fq.addEventListener('click', () => { ENG.finishAllWithGems(); openArmyModal(); });
    const cl = $('btnClearArmy');
    if (cl) cl.addEventListener('click', () => { ENG.clearArmy(); openArmyModal(); });

    $('modalBody').querySelectorAll('[data-train]').forEach((b) => {
      b.addEventListener('click', () => { ENG.trainTroop(b.dataset.train, false); openArmyModal(); });
    });
    $('modalBody').querySelectorAll('[data-train-gem]').forEach((b) => {
      b.addEventListener('click', () => { ENG.trainTroop(b.dataset.trainGem, true); openArmyModal(); });
    });
    $('modalBody').querySelectorAll('[data-fill-gem]').forEach((b) => {
      b.addEventListener('click', () => { ENG.fillArmyWithGems(b.dataset.fillGem); openArmyModal(); });
    });
    $('modalBody').querySelectorAll('[data-up-troop]').forEach((b) => {
      b.addEventListener('click', () => { ENG.upgradeTroop(b.dataset.upTroop); openArmyModal(); });
    });
  }

  function openAttackModal() {
    const v = ENG.state.village;
    const totalTroops = DATA.TROOP_ORDER.reduce((s, id) => s + (v.army[id] || 0), 0);

    let body = `
      <div class="army-summary">
        <div><strong>Ready Troops:</strong> ${totalTroops} units</div>
        <button class="btn btn-small btn-gem" id="btnAttackOpenArmy">Edit / Train Army</button>
      </div>
      <div class="campaign-list">
    `;

    DATA.CAMPAIGN_BASES.forEach((base, i) => {
      const stars = v.campaignStars[base.id] || 0;
      const starsHtml = [1, 2, 3].map((n) => `<span class="m-star ${n <= stars ? 'lit' : ''}">★</span>`).join('');
      body += `
        <div class="campaign-row">
          <div class="cr-num">${i + 1}</div>
          <div class="cr-info">
            <div class="cr-name">${base.name} <span class="diff diff-${base.difficulty.toLowerCase()}">${base.difficulty}</span></div>
            <div class="cr-loot">🪙 ${base.rewardGold.toLocaleString()} • 🧪 ${base.rewardElixir.toLocaleString()} • 🏆 +${base.trophies}</div>
          </div>
          <div class="cr-stars">${starsHtml}</div>
          <button class="btn btn-small btn-red" data-raid="${i}">⚔️ Raid</button>
        </div>
      `;
    });

    body += `
        <div class="campaign-row random-row">
          <div class="cr-num">🎲</div>
          <div class="cr-info">
            <div class="cr-name">Random Enemy Village <span class="diff diff-medium">Dynamic</span></div>
            <div class="cr-loot">Procedurally generated fortress matched to your Town Hall!</div>
          </div>
          <div class="cr-stars"></div>
          <button class="btn btn-small btn-amber" id="btnRaidRandom">🎲 Find Match</button>
        </div>
      </div>
    `;

    openModal('attack', 'Choose Target Base', body);

    $('btnAttackOpenArmy').addEventListener('click', openArmyModal);
    $('modalBody').querySelectorAll('[data-raid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const base = DATA.CAMPAIGN_BASES[Number(btn.dataset.raid)];
        closeModal();
        ENG.startBattle(base);
      });
    });
    $('btnRaidRandom').addEventListener('click', () => {
      const base = DATA.createRandomBase(ENG.getTHLevel());
      closeModal();
      ENG.startBattle(base);
    });
  }

  function openSettingsModal() {
    const body = `
      <div class="settings-list">
        <div class="settings-row">
          <div>
            <strong>Sound Effects</strong>
            <div class="sc-desc">Toggle procedural audio & cannon blasts</div>
          </div>
          <button class="btn btn-small btn-blue" id="setToggleSound">${SFX.isMuted() ? 'Unmute 🔊' : 'Mute 🔇'}</button>
        </div>
        <div class="settings-row">
          <div>
            <strong>Unlimited Gems Mode</strong>
            <div class="sc-desc">Always enabled — instant upgrades, fills & free training!</div>
          </div>
          <span class="inf-tag">ACTIVE ∞</span>
        </div>
        <div class="settings-row">
          <div>
            <strong>Reset Village</strong>
            <div class="sc-desc">Start over with a fresh starter base (keeps unlimited gems)</div>
          </div>
          <button class="btn btn-small btn-red" id="setReset">Reset Base</button>
        </div>
        <div class="settings-row">
          <div>
            <strong>Controls</strong>
            <div class="sc-desc">Drag or WASD/Arrows to pan • Scroll wheel to zoom • Click buildings to manage • Click outside red zone to deploy troops</div>
          </div>
        </div>
      </div>
    `;
    openModal('settings', 'Settings & Help', body);
    $('setToggleSound').addEventListener('click', () => {
      SFX.toggleMute();
      updateHUD();
      openSettingsModal();
    });
    $('setReset').addEventListener('click', () => {
      ENG.resetVillage();
      closeModal();
    });
  }

  function showBattleResult(res) {
    const starsHtml = [1, 2, 3]
      .map((n) => `<span class="res-star ${n <= res.stars ? 'lit' : ''}">★</span>`)
      .join('');
    const body = `
      <div class="result-wrap">
        <div class="res-title ${res.stars > 0 ? 'win' : 'lose'}">${res.stars > 0 ? 'VICTORY!' : 'DEFEAT'}</div>
        <div class="res-stars">${starsHtml}</div>
        <div class="res-sub">${res.baseName} • ${res.destruction}% Destroyed</div>
        <div class="res-loot-grid">
          <div class="rl-box"><span>🪙</span><strong>+${res.gold.toLocaleString()}</strong></div>
          <div class="rl-box"><span>🧪</span><strong>+${res.elixir.toLocaleString()}</strong></div>
          <div class="rl-box"><span>🏆</span><strong>+${res.trophies}</strong></div>
        </div>
        <div class="res-actions">
          <button class="btn btn-gem" id="btnResultRefill">💎 Refill Army & Home</button>
          <button class="btn btn-blue" id="btnResultHome">Return Home</button>
        </div>
      </div>
    `;
    openModal('result', 'Battle Report', body);
    $('btnResultHome').addEventListener('click', () => {
      closeModal();
      ENG.returnHome();
    });
    $('btnResultRefill').addEventListener('click', () => {
      closeModal();
      ENG.returnHome();
      openArmyModal();
    });
  }

  function updateBattleHUD() {
    const bt = ENG.state.battle;
    if (!bt) return;
    $('battleBaseName').textContent = bt.base.name;
    $('battleLootGold').textContent = bt.lootGold.toLocaleString();
    $('battleLootElixir').textContent = bt.lootElixir.toLocaleString();
    $('battleTimer').textContent = formatTime(bt.timeLeft);
    $('battleDestruct').textContent = `${bt.destruction}%`;
    $('btnBattleSpeed').textContent = `${bt.speed}x`;

    document.querySelectorAll('#battleStars .b-star').forEach((el) => {
      el.classList.toggle('lit', Number(el.dataset.star) <= bt.stars);
    });
  }

  function renderBattleTroopCards() {
    const bt = ENG.state.battle;
    if (!bt) return;
    const wrap = $('battleTroopCards');
    const html = DATA.TROOP_ORDER.map((id) => {
      const def = DATA.TROOPS[id];
      const count = bt.remainingTroops[id] || 0;
      const lvl = ENG.state.village.troopLevels[id] || 1;
      const selected = bt.selectedTroop === id;
      return `
        <button class="troop-card ${selected ? 'selected' : ''} ${count === 0 ? 'empty' : ''}" data-pick="${id}" ${count === 0 ? 'disabled' : ''}>
          <span class="tc-lvl">Lv${lvl}</span>
          <span class="tc-count">×${count}</span>
          <span class="tc-icon">${def.icon}</span>
          <span class="tc-name">${def.name}</span>
        </button>
      `;
    }).join('');
    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bt.selectedTroop = btn.dataset.pick;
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
    if (isBattle) {
      renderBattleTroopCards();
      updateBattleHUD();
    } else {
      updateHUD();
    }
  }

  function initUI(camControls) {
    $('btnShop').addEventListener('click', () => { SFX.click(); openShopModal('defense'); });
    $('btnArmy').addEventListener('click', () => { SFX.click(); openArmyModal(); });
    $('btnAttack').addEventListener('click', () => { SFX.click(); openAttackModal(); });
    $('btnInstantAll').addEventListener('click', () => ENG.finishAllWithGems());
    $('btnCollectAll').addEventListener('click', () => ENG.collectAll());
    $('btnSound').addEventListener('click', () => { SFX.toggleMute(); updateHUD(); });
    $('btnSettings').addEventListener('click', () => { SFX.click(); openSettingsModal(); });
    $('gemsResBar').addEventListener('click', () => { SFX.gem(); openShopModal('gems'); });
    $('goldResBar').addEventListener('click', () => ENG.fillResourceWithGems('gold'));
    $('elixirResBar').addEventListener('click', () => ENG.fillResourceWithGems('elixir'));

    $('btnCancelPlace').addEventListener('click', () => ENG.cancelPlacement());
    $('btnConfirmPlace').addEventListener('click', () => {
      ENG.confirmPlacement($('multiPlaceCheck').checked);
    });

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
      } else {
        ENG.returnHome();
      }
    });

    $('btnZoomIn').addEventListener('click', () => camControls.zoomBy(1.2));
    $('btnZoomOut').addEventListener('click', () => camControls.zoomBy(0.82));
    $('btnRecenter').addEventListener('click', () => camControls.recenter());

    $('modalClose').addEventListener('click', () => {
      if (currentModal === 'result') {
        closeModal();
        ENG.returnHome();
      } else {
        closeModal();
      }
    });
    $('modalBackdrop').addEventListener('click', (e) => {
      if (e.target === $('modalBackdrop')) {
        if (currentModal === 'result') return;
        closeModal();
      }
    });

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

  window.BC.UI = {
    initUI,
    updateHUD,
    updateBattleHUD,
    toast,
  };
})();
