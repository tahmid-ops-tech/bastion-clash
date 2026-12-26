(function () {
  window.BC = window.BC || {};

  const TILE = 44; // World pixels per tile at zoom 1

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function levelColor(level, palette) {
    return palette[Math.min(palette.length - 1, Math.max(0, level - 1))];
  }

  function drawTree(ctx, wx, wy, scale, time, seed) {
    const sway = Math.sin(time * 1.4 + seed) * 1.5;
    // Shadow
    ctx.fillStyle = 'rgba(20, 48, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(wx + 6, wy + 10, 16 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(wx - 4 * scale, wy - 4 * scale, 8 * scale, 14 * scale);

    // Foliage layers
    const layers = [
      { oy: -4, r: 19, c: '#1f5e2c' },
      { oy: -16, r: 15, c: '#2e7d32' },
      { oy: -26, r: 10, c: '#43a047' },
    ];
    layers.forEach((l, i) => {
      ctx.fillStyle = l.c;
      ctx.beginPath();
      ctx.moveTo(wx + sway * (i * 0.4), wy + (l.oy - l.r) * scale);
      ctx.lineTo(wx - l.r * scale + sway * (i * 0.2), wy + (l.oy + 10) * scale);
      ctx.lineTo(wx + l.r * scale + sway * (i * 0.2), wy + (l.oy + 10) * scale);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawBuildingShape(ctx, b, x, y, w, h, time, isEnemy) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const lvl = b.level || 1;
    const pad = 4;

    if (b.destroyed) {
      // Rubble pile
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      roundRect(ctx, x + 4, y + 6, w - 8, h - 8, 8);
      ctx.fill();
      ctx.fillStyle = '#57534e';
      for (let i = 0; i < 6; i++) {
        const rx = cx + Math.cos(i * 1.1 + b.x) * (w * 0.22);
        const ry = cy + Math.sin(i * 1.3 + b.y) * (h * 0.22);
        ctx.beginPath();
        ctx.arc(rx, ry, 5 + (i % 3) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#78716c';
      for (let i = 0; i < 4; i++) {
        const rx = cx + Math.cos(i * 1.8 + 0.7) * (w * 0.16);
        const ry = cy + Math.sin(i * 1.5 + 0.4) * (h * 0.16);
        ctx.fillRect(rx - 4, ry - 3, 8, 6);
      }
      return;
    }

    // Ground contact shadow
    ctx.fillStyle = 'rgba(18, 42, 18, 0.30)';
    roundRect(ctx, x + 3, y + 7, w - 4, h - 4, b.type === 'wall' ? 6 : 12);
    ctx.fill();

    // Base stone pad for multi-tile buildings
    if (b.type !== 'wall' && b.type !== 'army_camp') {
      ctx.fillStyle = isEnemy ? '#8d7b74' : '#c8be9d';
      roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const roofColors = isEnemy
      ? ['#991b1b', '#7f1d1d', '#6b21a8', '#334155', '#0f172a']
      : ['#d97706', '#2563eb', '#7c3aed', '#0d9488', '#e11d48'];

    switch (b.type) {
      case 'town_hall': {
        const roof = levelColor(lvl, roofColors);
        // Stone body
        ctx.fillStyle = '#cbd5e1';
        roundRect(ctx, x + 10, y + 18, w - 20, h - 28, 10);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + 10, y + h - 28, w - 20, 18);

        // Golden entrance door
        ctx.fillStyle = '#451a03';
        roundRect(ctx, cx - 16, y + h - 38, 32, 28, 12);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Corner turrets
        const corners = [
          [x + 12, y + 14],
          [x + w - 34, y + 14],
        ];
        corners.forEach(([tx, ty]) => {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(tx, ty + 8, 22, 34);
          ctx.fillStyle = roof;
          ctx.beginPath();
          ctx.moveTo(tx + 11, ty - 10);
          ctx.lineTo(tx - 4, ty + 14);
          ctx.lineTo(tx + 26, ty + 14);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        // Main pitched roof
        ctx.fillStyle = roof;
        roundRect(ctx, x + 18, y + 16, w - 36, h * 0.45, 10);
        ctx.fill();
        // Ridge gold trim
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x + 22, y + 16 + h * 0.21, w - 44, 6);
        // Crest
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, y + 16 + h * 0.22, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.arc(cx, y + 16 + h * 0.22, 6, 0, Math.PI * 2);
        ctx.fill();

        // Fluttering banner
        const wave = Math.sin(time * 5 + b.x) * 4;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(cx - 2, y - 6, 4, 24);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(cx + 2, y - 5);
        ctx.lineTo(cx + 24, y + 2 + wave * 0.5);
        ctx.lineTo(cx + 2, y + 10);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'gold_mine': {
        // Mine rock mound
        ctx.fillStyle = '#78716c';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, w * 0.4, h * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tunnel mouth
        ctx.fillStyle = '#1c1917';
        roundRect(ctx, cx - 16, cy - 10, 32, 26, 10);
        ctx.fill();
        // Wooden frame
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx - 16, cy - 10, 32, 26);
        // Rails
        ctx.strokeStyle = '#a8a29e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy + 16);
        ctx.lineTo(cx - 10, y + h - 8);
        ctx.moveTo(cx + 6, cy + 16);
        ctx.lineTo(cx + 10, y + h - 8);
        ctx.stroke();
        // Cart with glowing gold
        const bob = Math.sin(time * 2.5 + b.x) * 2;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(cx - 10, cy + 12 + bob, 6 + lvl * 0.5, 0, Math.PI * 2);
        ctx.arc(cx + 8, cy + 10 - bob, 5 + lvl * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx - 11, cy + 10 + bob, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Top spinning pulley
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, y + 18, 9, time * 2, time * 2 + Math.PI * 1.6);
        ctx.stroke();
        break;
      }

      case 'elixir_collector': {
        // Glass cylinder tank
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.ellipse(cx, y + h - 18, w * 0.34, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        // Liquid
        const fillH = 26 + lvl * 4;
        const grad = ctx.createLinearGradient(cx - 18, cy - 20, cx + 18, cy + 20);
        grad.addColorStop(0, '#f472b6');
        grad.addColorStop(1, '#a21caf');
        ctx.fillStyle = grad;
        roundRect(ctx, cx - 22, y + h - 18 - fillH, 44, fillH, 10);
        ctx.fill();
        // Bubble animation
        const by = y + h - 22 - ((time * 18 + b.x * 7) % (fillH - 8));
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(cx - 6, by, 3.5, 0, Math.PI * 2);
        ctx.arc(cx + 8, by + 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Brass top cap
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(cx, y + h - 18 - fillH, 23, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        roundRect(ctx, cx - 22, y + h - 20 - fillH, 44, fillH + 4, 10);
        ctx.stroke();
        break;
      }

      case 'gold_storage': {
        ctx.fillStyle = '#78350f';
        roundRect(ctx, x + 10, y + 18, w - 20, h - 28, 12);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, w * 0.34, h * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
        // Coin shimmer dots
        ctx.fillStyle = '#fef9c3';
        for (let i = 0; i < 6; i++) {
          const ang = i * 1.05;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * 14, cy + 4 + Math.sin(ang) * 8, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 12, y + 20, w - 24, h - 32);
        break;
      }

      case 'elixir_storage': {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(cx, cy + 4, w * 0.36, 0, Math.PI * 2);
        ctx.fill();
        const eg = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy + 4, w * 0.32);
        eg.addColorStop(0, '#f9a8d4');
        eg.addColorStop(0.5, '#d946ef');
        eg.addColorStop(1, '#701a75');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(cx, cy + 4, w * 0.31, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Highlight
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(cx - 10, cy - 6, 8, 4, -0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'army_camp': {
        // Dirt circle clearing
        ctx.fillStyle = '#a1887f';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, w * 0.44, h * 0.39, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Campfire glow
        const flicker = 0.85 + Math.sin(time * 9 + b.x) * 0.15;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 24 * flicker, 0, Math.PI * 2);
        ctx.fill();
        // Logs
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx - 11, cy + 10);
        ctx.lineTo(cx + 11, cy - 2);
        ctx.moveTo(cx - 11, cy - 2);
        ctx.lineTo(cx + 11, cy + 10);
        ctx.stroke();
        // Flame
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 8 * flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 4 * flicker, 0, Math.PI * 2);
        ctx.fill();
        // Little tents around edges
        ctx.fillStyle = isEnemy ? '#b91c1c' : '#2563eb';
        [[cx - 32, cy - 22], [cx + 32, cy - 22]].forEach(([tx, ty]) => {
          ctx.beginPath();
          ctx.moveTo(tx, ty - 14);
          ctx.lineTo(tx - 14, ty + 8);
          ctx.lineTo(tx + 14, ty + 8);
          ctx.closePath();
          ctx.fill();
        });
        break;
      }

      case 'barracks': {
        ctx.fillStyle = '#92400e';
        roundRect(ctx, x + 10, y + 18, w - 20, h - 26, 8);
        ctx.fill();
        // Sloped roof
        ctx.fillStyle = isEnemy ? '#991b1b' : '#b45309';
        roundRect(ctx, x + 8, y + 12, w - 16, h * 0.45, 8);
        ctx.fill();
        // Crossed sword emblem
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 12);
        ctx.lineTo(cx + 14, cy + 8);
        ctx.moveTo(cx + 14, cy - 12);
        ctx.lineTo(cx - 14, cy + 8);
        ctx.stroke();
        // Doorway
        ctx.fillStyle = '#1c1917';
        roundRect(ctx, cx - 10, y + h - 28, 20, 18, 5);
        ctx.fill();
        break;
      }

      case 'gem_shrine': {
        // Radiant marble pool
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(cx, cy + 4, w * 0.38, 0, Math.PI * 2);
        ctx.fill();
        const pulse = 0.88 + Math.sin(time * 4) * 0.12;
        const gg = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.35 * pulse);
        gg.addColorStop(0, '#6ee7b7');
        gg.addColorStop(0.55, '#10b981');
        gg.addColorStop(1, '#047857');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(cx, cy + 4, w * 0.30, 0, Math.PI * 2);
        ctx.fill();
        // Floating giant crystal
        const floatY = Math.sin(time * 3 + b.x) * 4;
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26 + floatY);
        ctx.lineTo(cx + 16, cy - 2 + floatY);
        ctx.lineTo(cx, cy + 16 + floatY);
        ctx.lineTo(cx - 16, cy - 2 + floatY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26 + floatY);
        ctx.lineTo(cx + 8, cy - 2 + floatY);
        ctx.lineTo(cx - 2, cy + 14 + floatY);
        ctx.lineTo(cx - 16, cy - 2 + floatY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }

      case 'cannon': {
        // Wooden carriage
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Rotating barrel
        const ang = b.aimAngle || 0;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        const barrelColor = levelColor(lvl, ['#334155', '#1e293b', '#475569', '#0f172a', '#b91c1c']);
        ctx.fillStyle = barrelColor;
        roundRect(ctx, -14, -10, 38, 20, 7);
        ctx.fill();
        // Gold bands
        ctx.fillStyle = lvl >= 3 ? '#fbbf24' : '#94a3b8';
        ctx.fillRect(-8, -10, 5, 20);
        ctx.fillRect(14, -10, 5, 20);
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(23, 0, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'archer_tower': {
        // Timber legs / stone tower
        ctx.fillStyle = lvl >= 3 ? '#cbd5e1' : '#92400e';
        roundRect(ctx, cx - 22, cy - 8, 44, 34, 6);
        ctx.fill();
        // Elevated platform
        ctx.fillStyle = lvl >= 4 ? '#1e3a8a' : '#b45309';
        roundRect(ctx, cx - 26, y + 6, 52, 34, 6);
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Battlements
        ctx.fillStyle = lvl >= 3 ? '#e2e8f0' : '#d97706';
        for (let i = -2; i <= 2; i += 2) {
          ctx.fillRect(cx + i * 10 - 5, y + 2, 10, 8);
        }
        // Archer figure silhouette
        ctx.fillStyle = isEnemy ? '#ef4444' : '#ec4899';
        ctx.beginPath();
        ctx.arc(cx, y + 22, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(cx, y + 19, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'mortar': {
        // Heavy stone ring
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 27, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.stroke();
        // Dark mortar bowl
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fill();
        // Inner rim glow based on level
        ctx.strokeStyle = lvl >= 4 ? '#fbbf24' : lvl >= 2 ? '#f97316' : '#94a3b8';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // Glowing shell inside
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(cx - 2, cy - 2, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'wizard_tower': {
        // Tall arcane spire base
        ctx.fillStyle = lvl >= 4 ? '#312e81' : '#581c87';
        roundRect(ctx, cx - 22, y + 14, 44, h - 22, 12);
        ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Top arcane platform
        ctx.fillStyle = '#7e22ce';
        ctx.beginPath();
        ctx.arc(cx, y + 24, 22, 0, Math.PI * 2);
        ctx.fill();
        // Spinning crystal orb
        const glow = 0.8 + Math.sin(time * 6 + b.x) * 0.2;
        ctx.fillStyle = `rgba(192, 132, 252, ${0.4 * glow})`;
        ctx.beginPath();
        ctx.arc(cx, y + 12, 18 * glow, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(cx, y + 12, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 3, y + 9, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'wall': {
        const wc = levelColor(lvl, ['#9ca3af', '#78716c', '#475569', '#1e293b', '#b45309']);
        const top = levelColor(lvl, ['#d1d5db', '#a8a29e', '#94a3b8', '#475569', '#fbbf24']);
        ctx.fillStyle = wc;
        roundRect(ctx, x + 2, y + 4, w - 4, h - 4, 6);
        ctx.fill();
        ctx.fillStyle = top;
        roundRect(ctx, x + 4, y + 2, w - 8, h * 0.55, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Highlight rivets for higher levels
        if (lvl >= 3) {
          ctx.fillStyle = lvl === 5 ? '#fef08a' : '#e2e8f0';
          ctx.fillRect(cx - 3, y + 8, 6, 6);
        }
        break;
      }

      default:
        ctx.fillStyle = '#64748b';
        roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 8);
        ctx.fill();
    }

    // Level badge (except wall)
    if (b.type !== 'wall') {
      const bx = x + w - 13;
      const by = y + h - 13;
      ctx.fillStyle = isEnemy ? '#7f1d1d' : '#0f172a';
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(lvl), bx, by + 0.5);
    }
  }

  function drawUnit(ctx, u, time) {
    const ux = u.x * TILE;
    const uy = u.y * TILE;
    const def = window.BC.DATA.TROOPS[u.type];
    const bob = Math.abs(Math.sin(time * 9 + u.id)) * (u.moving ? 4 : 1.5);
    const radius = u.type === 'giant' ? 14 : u.type === 'wizard' ? 11 : 9.5;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ux, uy + 4, radius * 0.9, radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(ux, uy - 5 - bob, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Head / helmet accent
    ctx.fillStyle = u.type === 'goblin' ? '#86efac' : '#fde68a';
    ctx.beginPath();
    ctx.arc(ux, uy - 9 - bob, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Distinctive hat/item
    if (u.type === 'wizard') {
      ctx.fillStyle = '#581c87';
      ctx.beginPath();
      ctx.moveTo(ux, uy - 24 - bob);
      ctx.lineTo(ux - 9, uy - 12 - bob);
      ctx.lineTo(ux + 9, uy - 12 - bob);
      ctx.closePath();
      ctx.fill();
    } else if (u.type === 'barbarian') {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ux + radius * 0.7, uy - 4 - bob);
      ctx.lineTo(ux + radius * 1.4, uy - 13 - bob);
      ctx.stroke();
    } else if (u.type === 'archer') {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ux + 7, uy - 6 - bob, 7, -1.1, 1.1);
      ctx.stroke();
    } else if (u.type === 'giant') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ux - 8, uy - 18 - bob, 16, 4);
    }

    // Attack swing flash
    if (u.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${u.hitFlash * 0.6})`;
      ctx.beginPath();
      ctx.arc(ux, uy - 6 - bob, radius + 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Health bar when damaged
    if (u.hp < u.maxHp) {
      const bw = 26;
      const bh = 4;
      const pct = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(ux - bw / 2, uy - 26 - bob, bw, bh);
      ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(ux - bw / 2, uy - 26 - bob, bw * pct, bh);
    }
  }

  function render(ctx, canvas, state, cam, time) {
    const { GRID_SIZE, BUILDINGS } = window.BC.DATA;
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    const isBattle = state.mode === 'battle';
    const worldSize = GRID_SIZE * TILE;

    // Sky / forest outer background
    const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, Math.max(width, height));
    bgGrad.addColorStop(0, '#2e6f33');
    bgGrad.addColorStop(1, '#183d1c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2 + cam.shakeX, height / 2 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // Meadow border around play grid
    ctx.fillStyle = '#387d32';
    roundRect(ctx, -TILE * 2.2, -TILE * 2.2, worldSize + TILE * 4.4, worldSize + TILE * 4.4, 34);
    ctx.fill();

    // Subtle sunlit checkerboard grass
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const even = (gx + gy) % 2 === 0;
        ctx.fillStyle = even ? '#6ab04c' : '#5fa343';
        ctx.fillRect(gx * TILE, gy * TILE, TILE, TILE);
      }
    }

    // Playfield border frame
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, worldSize, worldSize);

    // Grid overlay while placing/moving
    if (!isBattle && state.placement) {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * TILE, 0);
        ctx.lineTo(i * TILE, worldSize);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * TILE);
        ctx.lineTo(worldSize, i * TILE);
        ctx.stroke();
      }
    }

    // Forest border trees
    for (let i = 0; i < GRID_SIZE; i += 2) {
      drawTree(ctx, i * TILE + 22, -46, 0.95, time, i * 1.1);
      drawTree(ctx, i * TILE + 22, worldSize + 40, 1.0, time, i * 1.7 + 3);
      drawTree(ctx, -44, i * TILE + 22, 0.95, time, i * 1.3 + 7);
      drawTree(ctx, worldSize + 44, i * TILE + 22, 1.0, time, i * 1.9 + 11);
    }

    // During battle: show red no-deploy zone around buildings
    if (isBattle && state.battle) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 2;
      for (const b of state.battle.buildings) {
        if (b.destroyed) continue;
        const size = BUILDINGS[b.type].size;
        const margin = 1;
        ctx.fillRect((b.x - margin) * TILE, (b.y - margin) * TILE, (size + margin * 2) * TILE, (size + margin * 2) * TILE);
      }
    }

    const activeBuildings = isBattle ? state.battle.buildings : state.village.buildings;
    const sorted = [...activeBuildings].sort((a, b) => (a.y + BUILDINGS[a.type].size) - (b.y + BUILDINGS[b.type].size));

    // Selection range ring
    if (!isBattle && state.selectedId != null) {
      const sb = state.village.buildings.find((b) => b.id === state.selectedId);
      if (sb) {
        const def = BUILDINGS[sb.type];
        const sx = sb.x * TILE;
        const sy = sb.y * TILE;
        const sw = def.size * TILE;
        if (def.range) {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(sx + sw / 2, sy + sw / 2, def.range * TILE, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.5;
        roundRect(ctx, sx - 2, sy - 2, sw + 4, sw + 4, 10);
        ctx.stroke();
      }
    }

    // Draw buildings
    for (const b of sorted) {
      const def = BUILDINGS[b.type];
      const bx = b.x * TILE;
      const by = b.y * TILE;
      const bw = def.size * TILE;
      const bh = def.size * TILE;

      drawBuildingShape(ctx, b, bx, by, bw, bh, time, isBattle);

    // Construction progress bar (Home mode)
      if (!isBattle && b.upgradingUntil && b.upgradingUntil > Date.now()) {
        const total = Math.max(1000, b.upgradeDurationMs || 1000);
        const rem = b.upgradingUntil - Date.now();
        const pct = Math.max(0, Math.min(1, 1 - rem / total));

        // Subtle scaffold overlay
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        roundRect(ctx, bx + 2, by + 2, bw - 4, bh - 4, 8);
        ctx.fill();

        const barW = Math.max(54, bw - 10);
        const barX = bx + (bw - barW) / 2;
        const barY = by - 14;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        roundRect(ctx, barX, barY, barW, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        roundRect(ctx, barX + 2, barY + 2, (barW - 4) * pct, 8, 4);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🔨 ${Math.ceil(rem / 1000)}s`, barX + barW / 2, barY - 8);
      }

      // Collector bubbles (Home mode)
      if (!isBattle && b.stored && b.stored >= 25 && (!b.upgradingUntil || b.upgradingUntil <= Date.now())) {
        const floatY = Math.sin(time * 3.5 + b.id) * 4;
        const cx = bx + bw / 2;
        const cy = by - 10 + floatY;
        const isGold = b.type === 'gold_mine';
        ctx.fillStyle = isGold ? '#fef08a' : '#f5d0fe';
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isGold ? '#b45309' : '#a21caf';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = '15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isGold ? '🪙' : '🧪', cx, cy + 1);
      }

      // Battle damage HP bar
      if (isBattle && !b.destroyed && b.hp < b.maxHp) {
        const barW = Math.max(26, bw * 0.72);
        const barX = bx + (bw - barW) / 2;
        const barY = by - 10;
        const pct = Math.max(0, b.hp / b.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(barX, barY, barW, 6);
        ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(barX + 1, barY + 1, (barW - 2) * pct, 4);
      }

      // Hit flash
      if (isBattle && b.hitFlash > 0 && !b.destroyed) {
        ctx.fillStyle = `rgba(255,255,255,${b.hitFlash * 0.45})`;
        roundRect(ctx, bx + 2, by + 2, bw - 4, bh - 4, 8);
        ctx.fill();
      }
    }

    // Placement ghost preview
    if (!isBattle && state.placement && state.placement.gx != null) {
      const p = state.placement;
      const def = BUILDINGS[p.type];
      const px = p.gx * TILE;
      const py = p.gy * TILE;
      const pw = def.size * TILE;
      const ph = def.size * TILE;
      const ok = p.valid;

      if (def.range) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(px + pw / 2, py + ph / 2, def.range * TILE, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = ok ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.42)';
      roundRect(ctx, px, py, pw, ph, 8);
      ctx.fill();
      ctx.strokeStyle = ok ? '#4ade80' : '#f87171';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.82;
      drawBuildingShape(ctx, { type: p.type, level: p.level || 1, x: p.gx, y: p.gy }, px, py, pw, ph, time, false);
      ctx.restore();
    }

    // Battle units
    if (isBattle && state.battle) {
      const units = [...state.battle.units].sort((a, b) => a.y - b.y);
      for (const u of units) {
        drawUnit(ctx, u, time);
      }

      // Projectiles
      for (const pr of state.battle.projectiles) {
        const px = pr.x * TILE;
        const py = pr.y * TILE;
        const arcZ = pr.arcHeight ? Math.sin(pr.t * Math.PI) * pr.arcHeight * TILE : 0;

        if (pr.arcHeight) {
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.ellipse(px, py, 6, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (pr.kind === 'cannonball') {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(px, py - arcZ, 5.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (pr.kind === 'mortar') {
          ctx.fillStyle = '#1c1917';
          ctx.beginPath();
          ctx.arc(px, py - arcZ, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(px - 2, py - arcZ - 2, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (pr.kind === 'arcane') {
          ctx.fillStyle = 'rgba(192, 132, 252, 0.5)';
          ctx.beginPath();
          ctx.arc(px, py - arcZ, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f0abfc';
          ctx.beginPath();
          ctx.arc(px, py - arcZ, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (pr.kind === 'arrow') {
          const ang = Math.atan2(pr.ty - pr.sy, pr.tx - pr.sx);
          ctx.save();
          ctx.translate(px, py - arcZ);
          ctx.rotate(ang);
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(7, 0);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x * TILE, pt.y * TILE, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating texts
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `bold ${ft.size || 15}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(ft.text, ft.x * TILE, ft.y * TILE);
      ctx.fillStyle = ft.color || '#fef08a';
      ctx.fillText(ft.text, ft.x * TILE, ft.y * TILE);
      ctx.restore();
    }

    ctx.restore();
  }

  window.BC.RENDERER = {
    TILE,
    render,
  };
})();
