(function () {
  const { GRID_SIZE, BUILDINGS } = window.BC.DATA;
  const { TILE, render } = window.BC.RENDERER;
  const ENG = window.BC.ENGINE;
  const UI = window.BC.UI;
  const SFX = window.BC.SFX;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const worldCenter = (GRID_SIZE * TILE) / 2;
  const cam = {
    x: worldCenter,
    y: worldCenter,
    zoom: 0.92,
    shakeX: 0,
    shakeY: 0,
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - rect.width / 2) / cam.zoom + cam.x;
    const wy = (sy - rect.height / 2) / cam.zoom + cam.y;
    return { wx: wx / TILE, wy: wy / TILE };
  }

  function clampCam() {
    const limit = GRID_SIZE * TILE;
    cam.x = Math.max(TILE * 2, Math.min(limit - TILE * 2, cam.x));
    cam.y = Math.max(TILE * 2, Math.min(limit - TILE * 2, cam.y));
    cam.zoom = Math.max(0.45, Math.min(2.1, cam.zoom));
  }

  const camControls = {
    zoomBy(factor) {
      cam.zoom *= factor;
      clampCam();
    },
    recenter() {
      cam.x = worldCenter;
      cam.y = worldCenter;
      const fit = Math.min(window.innerWidth, window.innerHeight) / (GRID_SIZE * TILE * 0.96);
      cam.zoom = Math.max(0.55, Math.min(1.05, fit));
      clampCam();
    },
  };

  // Input handling (pan, click/tap, hover placement, wheel zoom, WASD)
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let camStartX = 0;
  let camStartY = 0;
  const keys = new Set();

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    camStartX = cam.x;
    camStartY = cam.y;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    if (ENG.state.mode === 'home' && ENG.state.placement) {
      const size = BUILDINGS[ENG.state.placement.type].size;
      ENG.updatePlacementCursor(Math.floor(wx - size / 2 + 0.5), Math.floor(wy - size / 2 + 0.5));
    }

    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.hypot(dx, dy) > 6) moved = true;
    if (moved) {
      cam.x = camStartX - dx / cam.zoom;
      cam.y = camStartY - dy / cam.zoom;
      clampCam();
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved) return;

    const { wx, wy } = screenToWorld(e.clientX, e.clientY);

    if (ENG.state.mode === 'battle') {
      ENG.deployTroop(wx, wy);
      return;
    }

    // Home placement click
    if (ENG.state.placement) {
      const size = BUILDINGS[ENG.state.placement.type].size;
      ENG.updatePlacementCursor(Math.floor(wx - size / 2 + 0.5), Math.floor(wy - size / 2 + 0.5));
      const multi = document.getElementById('multiPlaceCheck').checked;
      ENG.confirmPlacement(multi);
      return;
    }

    // Home building click (collect if bubble ready, else select)
    const clicked = [...ENG.state.village.buildings]
      .reverse()
      .find((b) => {
        const s = BUILDINGS[b.type].size;
        return wx >= b.x && wx <= b.x + s && wy >= b.y - 0.55 && wy <= b.y + s;
      });

    if (clicked) {
      if (clicked.stored >= 25 && (!clicked.upgradingUntil || clicked.upgradingUntil <= Date.now())) {
        ENG.collectBuilding(clicked);
      } else {
        SFX.click();
      }
      ENG.state.selectedId = clicked.id;
      UI.updateHUD();
    } else {
      ENG.state.selectedId = null;
      UI.updateHUD();
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    cam.zoom *= factor;
    clampCam();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
      keys.add(e.key.toLowerCase());
    }
    if (e.key === 'Escape' && ENG.state.placement) {
      ENG.cancelPlacement();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });

  window.addEventListener('resize', resize);

  resize();
  camControls.recenter();
  UI.initUI(camControls);

  // Welcome toast
  setTimeout(() => {
    UI.toast('💎 Unlimited Gems active! Build, upgrade & raid freely.', 'gem');
  }, 450);

  let lastTs = performance.now();
  let uiAccum = 0;

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    // Keyboard pan
    const panSpd = 460 / cam.zoom;
    if (keys.has('w') || keys.has('arrowup')) cam.y -= panSpd * dt;
    if (keys.has('s') || keys.has('arrowdown')) cam.y += panSpd * dt;
    if (keys.has('a') || keys.has('arrowleft')) cam.x -= panSpd * dt;
    if (keys.has('d') || keys.has('arrowright')) cam.x += panSpd * dt;
    clampCam();

    ENG.update(dt);

    if (ENG.state.shake > 0.1) {
      cam.shakeX = (Math.random() - 0.5) * ENG.state.shake * 2;
      cam.shakeY = (Math.random() - 0.5) * ENG.state.shake * 2;
    } else {
      cam.shakeX = 0;
      cam.shakeY = 0;
    }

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
