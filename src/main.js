(function () {
  const { GRID_SIZE, BUILDINGS } = window.BC.DATA;
  const { gridToIso, isoToGrid, render } = window.BC.RENDERER;
  const ENG = window.BC.ENGINE;
  const UI = window.BC.UI;
  const SFX = window.BC.SFX;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const centerIso = gridToIso(GRID_SIZE / 2, GRID_SIZE / 2);
  const cam = { x: centerIso.x, y: centerIso.y - 20, zoom: 0.78, shakeX: 0, shakeY: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function screenToGrid(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ix = (clientX - rect.left - rect.width / 2) / cam.zoom + cam.x;
    const iy = (clientY - rect.top - rect.height / 2) / cam.zoom + cam.y;
    return isoToGrid(ix, iy);
  }

  function clampCam() {
    cam.x = Math.max(-680, Math.min(680, cam.x));
    cam.y = Math.max(-100, Math.min(720, cam.y));
    cam.zoom = Math.max(0.42, Math.min(2.0, cam.zoom));
  }

  const camControls = {
    zoomBy(f) { cam.zoom *= f; clampCam(); },
    recenter() {
      cam.x = centerIso.x;
      cam.y = centerIso.y - 20;
      const fitX = window.innerWidth / (GRID_SIZE * 56);
      const fitY = window.innerHeight / (GRID_SIZE * 32);
      cam.zoom = Math.max(0.48, Math.min(1.05, Math.min(fitX, fitY)));
      clampCam();
    },
  };

  // Multi-touch pinch zoom + pan + hold-to-deploy!
  const pointers = new Map();
  let lastPinchDist = null;
  let dragging = false, moved = false;
  let startX = 0, startY = 0, camStartX = 0, camStartY = 0;
  let holdTimer = null, holdPos = null;
  const keys = new Set();

  function stopHold() {
    if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
    holdPos = null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      stopHold();
      const [p1, p2] = Array.from(pointers.values());
      lastPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      return;
    }
    dragging = true; moved = false;
    startX = e.clientX; startY = e.clientY;
    camStartX = cam.x; camStartY = cam.y;
    canvas.setPointerCapture(e.pointerId);

    // Hold-to-spam troop deploy during battle
    if (ENG.state.mode === 'battle' && ENG.state.battle && ENG.state.battle.selectedCard.startsWith('troop:')) {
      holdPos = { x: e.clientX, y: e.clientY };
      setTimeout(() => {
        if (!holdPos || moved || pointers.size > 1) return;
        holdTimer = setInterval(() => {
          if (!holdPos || moved || ENG.state.mode !== 'battle') return stopHold();
          const { gx, gy } = screenToGrid(holdPos.x, holdPos.y);
          ENG.deployCard(gx, gy);
        }, 125);
      }, 240);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [p1, p2] = Array.from(pointers.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (lastPinchDist && dist > 10) {
        cam.zoom *= dist / lastPinchDist;
        clampCam();
      }
      lastPinchDist = dist;
      return;
    }

    const { gx, gy } = screenToGrid(e.clientX, e.clientY);
    if (ENG.state.mode === 'home' && ENG.state.placement) {
      const s = BUILDINGS[ENG.state.placement.type].size;
      ENG.updatePlacementCursor(Math.floor(gx - s / 2 + 0.5), Math.floor(gy - s / 2 + 0.5));
    }

    if (!dragging) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (Math.hypot(dx, dy) > 7) { moved = true; stopHold(); }
    if (moved) {
      cam.x = camStartX - dx / cam.zoom;
      cam.y = camStartY - dy / cam.zoom;
      clampCam();
    }
  });

  function onPointerEnd(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = null;
    stopHold();
    if (!dragging) return;
    dragging = false;
    if (moved) return;

    const { gx, gy } = screenToGrid(e.clientX, e.clientY);
    if (ENG.state.mode === 'battle') {
      ENG.deployCard(gx, gy);
      return;
    }
    if (ENG.state.placement) {
      const s = BUILDINGS[ENG.state.placement.type].size;
      ENG.updatePlacementCursor(Math.floor(gx - s / 2 + 0.5), Math.floor(gy - s / 2 + 0.5));
      ENG.confirmPlacement(document.getElementById('multiPlaceCheck').checked);
      return;
    }

    // Isometric building pick (front-to-back matching render depth)
    const clicked = [...ENG.state.village.buildings]
      .sort((a, b) => (b.x + b.y + BUILDINGS[b.type].size) - (a.x + a.y + BUILDINGS[a.type].size))
      .find((b) => {
        const s = BUILDINGS[b.type].size;
        return gx >= b.x - 0.15 && gx <= b.x + s + 0.15 && gy >= b.y - 0.35 && gy <= b.y + s + 0.15;
      });

    if (clicked) {
      if (clicked.stored >= 25 && (!clicked.upgradingUntil || clicked.upgradingUntil <= Date.now())) {
        ENG.collectBuilding(clicked);
      } else SFX.click();
      ENG.state.selectedId = clicked.id;
    } else {
      ENG.state.selectedId = null;
    }
    UI.updateHUD();
  }

  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom *= e.deltaY < 0 ? 1.12 : 0.89;
    clampCam();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) keys.add(k);
    if (e.key === 'Escape' && ENG.state.placement) ENG.cancelPlacement();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('resize', resize);

  resize();
  camControls.recenter();
  UI.initUI(camControls);
  setTimeout(() => UI.toast('🏰 Isometric v2! Unlimited Gems, Spells & Iron King ready!', 'gem'), 450);

  let lastTs = performance.now(), uiAccum = 0;
  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    const spd = 480 / cam.zoom;
    if (keys.has('w') || keys.has('arrowup')) cam.y -= spd * dt;
    if (keys.has('s') || keys.has('arrowdown')) cam.y += spd * dt;
    if (keys.has('a') || keys.has('arrowleft')) cam.x -= spd * dt;
    if (keys.has('d') || keys.has('arrowright')) cam.x += spd * dt;
    clampCam();

    ENG.update(dt);
    if (ENG.state.shake > 0.1) {
      cam.shakeX = (Math.random() - 0.5) * ENG.state.shake * 2;
      cam.shakeY = (Math.random() - 0.5) * ENG.state.shake * 2;
    } else { cam.shakeX = 0; cam.shakeY = 0; }

    render(ctx, canvas, ENG.state, cam, ts / 1000);

    uiAccum += dt;
    if (uiAccum >= 0.25) {
      uiAccum = 0;
      if (ENG.state.mode === 'battle') UI.updateBattleHUD();
      else UI.updateHUD();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
