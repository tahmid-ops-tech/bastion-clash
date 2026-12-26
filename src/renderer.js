(function () {
  window.BC = window.BC || {};

  const ISO_W = 54;
  const ISO_H = 27;
  const HW = ISO_W / 2;
  const HH = ISO_H / 2;

  function gridToIso(gx, gy) {
    return {
      x: (gx - gy) * HW,
      y: (gx + gy) * HH,
    };
  }

  function isoToGrid(ix, iy) {
    const a = ix / HW;
    const b = iy / HH;
    return {
      gx: (a + b) / 2,
      gy: (b - a) / 2,
    };
  }

  function drawIsoDiamond(ctx, gx, gy, w, d, z = 0) {
    const p0 = gridToIso(gx, gy);
    const p1 = gridToIso(gx + w, gy);
    const p2 = gridToIso(gx + w, gy + d);
    const p3 = gridToIso(gx, gy + d);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - z);
    ctx.lineTo(p1.x, p1.y - z);
    ctx.lineTo(p2.x, p2.y - z);
    ctx.lineTo(p3.x, p3.y - z);
    ctx.closePath();
  }

  function drawIsoBox(ctx, gx, gy, w, d, h, topCol, leftCol, rightCol, z = 0, strokeCol = null) {
    const p0 = gridToIso(gx, gy);
    const p1 = gridToIso(gx + w, gy);
    const p2 = gridToIso(gx + w, gy + d);
    const p3 = gridToIso(gx, gy + d);

    // Left (south-west) face: p3 -> p2
    ctx.fillStyle = leftCol;
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y - z - h);
    ctx.lineTo(p2.x, p2.y - z - h);
    ctx.lineTo(p2.x, p2.y - z);
    ctx.lineTo(p3.x, p3.y - z);
    ctx.closePath();
    ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 1; ctx.stroke(); }

    // Right (south-east) face: p2 -> p1
    ctx.fillStyle = rightCol;
    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y - z - h);
    ctx.lineTo(p1.x, p1.y - z - h);
    ctx.lineTo(p1.x, p1.y - z);
    ctx.lineTo(p2.x, p2.y - z);
    ctx.closePath();
    ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 1; ctx.stroke(); }

    // Top face
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - z - h);
    ctx.lineTo(p1.x, p1.y - z - h);
    ctx.lineTo(p2.x, p2.y - z - h);
    ctx.lineTo(p3.x, p3.y - z - h);
    ctx.closePath();
    ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function drawIsoRoofPyramid(ctx, gx, gy, w, d, baseZ, roofH, colLeft, colRight) {
    const p0 = gridToIso(gx, gy);
    const p1 = gridToIso(gx + w, gy);
    const p2 = gridToIso(gx + w, gy + d);
    const p3 = gridToIso(gx, gy + d);
    const apex = gridToIso(gx + w / 2, gy + d / 2);

    // Back faces subtle
    ctx.fillStyle = colLeft;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - baseZ);
    ctx.lineTo(p3.x, p3.y - baseZ);
    ctx.lineTo(apex.x, apex.y - baseZ - roofH);
    ctx.closePath();
    ctx.fill();

    // Front-left face
    ctx.fillStyle = colLeft;
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y - baseZ);
    ctx.lineTo(p2.x, p2.y - baseZ);
    ctx.lineTo(apex.x, apex.y - baseZ - roofH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Front-right face
    ctx.fillStyle = colRight;
    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y - baseZ);
    ctx.lineTo(p1.x, p1.y - baseZ);
    ctx.lineTo(apex.x, apex.y - baseZ - roofH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function lvlPick(level, arr) {
    return arr[Math.min(arr.length - 1, Math.max(0, (level || 1) - 1))];
  }

  function drawPineTree(ctx, gx, gy, scale, time, seed) {
    const p = gridToIso(gx, gy);
    const sway = Math.sin(time * 1.4 + seed) * 1.6;
    ctx.fillStyle = 'rgba(15, 42, 18, 0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x + 5, p.y + 4, 15 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(p.x - 3 * scale, p.y - 10 * scale, 6 * scale, 12 * scale);

    const tiers = [
      { y: -8, w: 18, h: 18, c: '#1b5e20' },
      { y: -20, w: 14, h: 16, c: '#2e7d32' },
      { y: -31, w: 10, h: 14, c: '#43a047' },
    ];
    tiers.forEach((t, i) => {
      ctx.fillStyle = t.c;
      ctx.beginPath();
      ctx.moveTo(p.x + sway * (i * 0.45), p.y + (t.y - t.h) * scale);
      ctx.lineTo(p.x - t.w * scale + sway * (i * 0.2), p.y + t.y * scale);
      ctx.lineTo(p.x + t.w * scale + sway * (i * 0.2), p.y + t.y * scale);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawLevelBadge(ctx, cx, cy, lvl, isEnemy) {
    ctx.fillStyle = isEnemy ? '#7f1d1d' : '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(lvl), cx, cy + 0.5);
  }

  function drawBuildingIso(ctx, b, time, isEnemy, wallSet) {
    const def = window.BC.DATA.BUILDINGS[b.type];
    const s = def.size;
    const gx = b.x;
    const gy = b.y;
    const lvl = b.level || 1;
    const baseC = gridToIso(gx + s / 2, gy + s / 2);

    if (b.destroyed) {
      // Scorch mark + isometric rubble pile
      drawIsoDiamond(ctx, gx + 0.08, gy + 0.08, s - 0.16, s - 0.16);
      ctx.fillStyle = 'rgba(28, 25, 23, 0.65)';
      ctx.fill();
      ctx.fillStyle = '#57534e';
      for (let i = 0; i < 6; i++) {
        const ang = i * 1.05 + b.x;
        const rx = baseC.x + Math.cos(ang) * s * 10;
        const ry = baseC.y + Math.sin(ang) * s * 5;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 7 + (i % 2) * 3, 4.5 + (i % 2) * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(baseC.x - 4, baseC.y - 2, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Soft ground contact shadow
    drawIsoDiamond(ctx, gx + 0.06, gy + 0.12, s, s);
    ctx.fillStyle = 'rgba(15, 42, 18, 0.30)';
    ctx.fill();

    // Stone foundation pad (skip for walls & army camp)
    if (b.type !== 'wall' && b.type !== 'army_camp') {
      drawIsoBox(
        ctx,
        gx + 0.04, gy + 0.04, s - 0.08, s - 0.08, 4,
        isEnemy ? '#a8968b' : '#dcd2b3',
        isEnemy ? '#7f6c61' : '#b7aa86',
        isEnemy ? '#64544c' : '#9c8f6c',
        0
      );
    }

    const thPal = isEnemy
      ? {
          l: ['#b91c1c', '#991b1b', '#6b21a8', '#334155', '#0f172a'],
          r: ['#7f1d1d', '#631515', '#4c1d95', '#1e293b', '#020617'],
        }
      : {
          l: ['#ea580c', '#dc2626', '#2563eb', '#7c3aed', '#0d9488'],
          r: ['#b45309', '#991b1b', '#1d4ed8', '#5b21b6', '#0f766e'],
        };

    switch (b.type) {
      case 'town_hall': {
        // Main fortress stone keep
        drawIsoBox(ctx, gx + 0.35, gy + 0.35, 2.3, 2.3, 38, '#e2e8f0', '#cbd5e1', '#94a3b8', 4, 'rgba(0,0,0,0.2)');
        // Gabled / pyramid roof
        drawIsoRoofPyramid(
          ctx, gx + 0.22, gy + 0.22, 2.56, 2.56, 42, 34,
          lvlPick(lvl, thPal.l), lvlPick(lvl, thPal.r)
        );
        // Gold ridge trim emblem
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 54, 8, 0, Math.PI * 2);
        ctx.fill();
        // Corner mini turrets
        const corners = [
          [gx + 0.18, gy + 0.18],
          [gx + 2.15, gy + 0.18],
          [gx + 0.18, gy + 2.15],
        ];
        corners.forEach(([tx, ty]) => {
          drawIsoBox(ctx, tx, ty, 0.65, 0.65, 44, '#f1f5f9', '#cbd5e1', '#94a3b8', 4);
          drawIsoRoofPyramid(ctx, tx - 0.08, ty - 0.08, 0.81, 0.81, 48, 18, lvlPick(lvl, thPal.l), lvlPick(lvl, thPal.r));
        });
        // Arched wooden front gate
        const doorP = gridToIso(gx + 1.5, gy + 2.65);
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.ellipse(doorP.x, doorP.y - 11, 10, 13, 0, Math.PI, 0);
        ctx.lineTo(doorP.x + 10, doorP.y - 1);
        ctx.lineTo(doorP.x - 10, doorP.y - 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Fluttering crest flag at peak
        const wave = Math.sin(time * 5 + gx) * 4;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(baseC.x - 1.5, baseC.y - 98, 3, 24);
        ctx.fillStyle = isEnemy ? '#ef4444' : '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(baseC.x + 1.5, baseC.y - 97);
        ctx.lineTo(baseC.x + 22, baseC.y - 90 + wave * 0.5);
        ctx.lineTo(baseC.x + 1.5, baseC.y - 83);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'clan_castle': {
        drawIsoBox(ctx, gx + 0.4, gy + 0.4, 2.2, 2.2, 34, '#e2e8f0', '#94a3b8', '#64748b', 4, 'rgba(0,0,0,0.25)');
        // Crenellations
        for (let i = 0; i < 3; i++) {
          drawIsoBox(ctx, gx + 0.42 + i * 0.72, gy + 2.35, 0.35, 0.32, 9, '#f1f5f9', '#cbd5e1', '#94a3b8', 38);
          drawIsoBox(ctx, gx + 2.35, gy + 0.42 + i * 0.72, 0.32, 0.35, 9, '#f1f5f9', '#cbd5e1', '#94a3b8', 38);
        }
        // Banner shield painted on front roof
        ctx.fillStyle = isEnemy ? '#991b1b' : '#2563eb';
        ctx.beginPath();
        ctx.moveTo(baseC.x, baseC.y - 54);
        ctx.lineTo(baseC.x + 14, baseC.y - 48);
        ctx.lineTo(baseC.x + 12, baseC.y - 32);
        ctx.lineTo(baseC.x, baseC.y - 24);
        ctx.lineTo(baseC.x - 12, baseC.y - 32);
        ctx.lineTo(baseC.x - 14, baseC.y - 48);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Star crest
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', baseC.x, baseC.y - 40);
        break;
      }

      case 'gold_mine': {
        drawIsoBox(ctx, gx + 0.25, gy + 0.25, 1.5, 1.5, 22, '#a8a29e', '#78716c', '#57534e', 4, 'rgba(0,0,0,0.2)');
        // Wooden roof overhang
        drawIsoRoofPyramid(ctx, gx + 0.15, gy + 0.15, 1.7, 1.7, 26, 16, '#b45309', '#78350f');
        // Glowing gold cart
        const bob = Math.sin(time * 2.5 + gx) * 1.5;
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.arc(baseC.x - 4, baseC.y - 12, 9, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(baseC.x + 8, baseC.y - 6 + bob, 6.5, 0, Math.PI * 2);
        ctx.arc(baseC.x + 15, baseC.y - 4 - bob, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(baseC.x + 7, baseC.y - 8 + bob, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'elixir_collector': {
        // Glass tank cylinder
        const tankH = 26 + lvl * 3;
        const grad = ctx.createLinearGradient(baseC.x - 16, baseC.y - tankH, baseC.x + 16, baseC.y);
        grad.addColorStop(0, '#f472b6');
        grad.addColorStop(1, '#9333ea');
        ctx.fillStyle = grad;
        ctx.fillRect(baseC.x - 16, baseC.y - tankH - 8, 32, tankH);
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 8, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Animated bubbles
        const by = baseC.y - 12 - ((time * 18 + gx * 9) % (tankH - 6));
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(baseC.x - 5, by, 3, 0, Math.PI * 2);
        ctx.arc(baseC.x + 6, by + 3, 2.2, 0, Math.PI * 2);
        ctx.fill();
        // Brass top & outline
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - tankH - 8, 17, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(baseC.x - 16, baseC.y - tankH - 8, 32, tankH);
        break;
      }

      case 'dark_drill': {
        drawIsoBox(ctx, gx + 0.35, gy + 0.35, 1.3, 1.3, 18, '#334155', '#1e293b', '#0f172a', 4);
        // Pumping derrick arm
        const pump = Math.sin(time * 4 + gx) * 5;
        ctx.fillStyle = '#020617';
        ctx.fillRect(baseC.x - 6, baseC.y - 44 + pump, 12, 26);
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 46 + pump, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(baseC.x - 16, baseC.y - 16);
        ctx.lineTo(baseC.x, baseC.y - 48);
        ctx.lineTo(baseC.x + 16, baseC.y - 16);
        ctx.stroke();
        break;
      }

      case 'gold_storage': {
        drawIsoBox(ctx, gx + 0.25, gy + 0.25, 1.5, 1.5, 22, '#f59e0b', '#92400e', '#78350f', 4, '#fbbf24');
        // Huge glittering gold mound
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 24, 18, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(baseC.x + Math.cos(i * 1.1) * 10, baseC.y - 24 + Math.sin(i * 1.1) * 5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'elixir_storage': {
        const eg = ctx.createRadialGradient(baseC.x - 7, baseC.y - 30, 3, baseC.x, baseC.y - 22, 24);
        eg.addColorStop(0, '#fbcfe8');
        eg.addColorStop(0.5, '#d946ef');
        eg.addColorStop(1, '#581c87');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 22, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.ellipse(baseC.x - 7, baseC.y - 30, 6, 3.5, -0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'dark_storage': {
        drawIsoBox(ctx, gx + 0.25, gy + 0.25, 1.5, 1.5, 28, '#1e1b4b', '#0f172a', '#020617', 4, '#64748b');
        ctx.fillStyle = '#9333ea';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 32, 13, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }

      case 'army_camp': {
        drawIsoDiamond(ctx, gx + 0.15, gy + 0.15, 2.7, 2.7);
        ctx.fillStyle = '#9c7c5a';
        ctx.fill();
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Warm crackling campfire
        const fl = 0.86 + Math.sin(time * 9 + gx) * 0.14;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y, 24 * fl, 12 * fl, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 6, 8 * fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 6, 4 * fl, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'barracks': {
        drawIsoBox(ctx, gx + 0.25, gy + 0.25, 1.5, 1.5, 22, '#b45309', '#92400e', '#78350f', 4, 'rgba(0,0,0,0.2)');
        drawIsoRoofPyramid(ctx, gx + 0.15, gy + 0.15, 1.7, 1.7, 26, 20, '#d97706', '#92400e');
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(baseC.x - 10, baseC.y - 26);
        ctx.lineTo(baseC.x + 10, baseC.y - 12);
        ctx.moveTo(baseC.x + 10, baseC.y - 26);
        ctx.lineTo(baseC.x - 10, baseC.y - 12);
        ctx.stroke();
        break;
      }

      case 'spell_factory': {
        drawIsoBox(ctx, gx + 0.28, gy + 0.28, 1.44, 1.44, 20, '#6b21a8', '#4c1d95', '#3b0764', 4);
        // Bubbling cauldron
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 26, 16, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        const glow = 0.8 + Math.sin(time * 5 + gx) * 0.2;
        ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 27, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rising sparkle
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(baseC.x + Math.sin(time * 4) * 5, baseC.y - 36 - ((time * 16) % 14), 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'hero_altar': {
        drawIsoBox(ctx, gx + 0.2, gy + 0.2, 1.6, 1.6, 12, '#fbbf24', '#b45309', '#78350f', 4);
        // Floating golden crown symbol
        const floatY = Math.sin(time * 3) * 4;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 16, 20, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', baseC.x, baseC.y - 28 + floatY);
        break;
      }

      case 'builder_hut': {
        drawIsoBox(ctx, gx + 0.35, gy + 0.35, 1.3, 1.3, 18, '#fde68a', '#d97706', '#b45309', 4);
        drawIsoRoofPyramid(ctx, gx + 0.2, gy + 0.2, 1.6, 1.6, 22, 18, '#b45309', '#78350f');
        ctx.font = '14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔨', baseC.x, baseC.y - 10);
        break;
      }

      case 'gem_shrine': {
        drawIsoBox(ctx, gx + 0.2, gy + 0.2, 1.6, 1.6, 10, '#a7f3d0', '#059669', '#065f46', 4);
        const fy = Math.sin(time * 3 + gx) * 4.5;
        ctx.fillStyle = 'rgba(52, 211, 153, 0.40)';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 28 + fy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.moveTo(baseC.x, baseC.y - 52 + fy);
        ctx.lineTo(baseC.x + 15, baseC.y - 28 + fy);
        ctx.lineTo(baseC.x, baseC.y - 10 + fy);
        ctx.lineTo(baseC.x - 15, baseC.y - 28 + fy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d1fae5';
        ctx.beginPath();
        ctx.moveTo(baseC.x, baseC.y - 52 + fy);
        ctx.lineTo(baseC.x + 6, baseC.y - 28 + fy);
        ctx.lineTo(baseC.x - 15, baseC.y - 28 + fy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        break;
      }

      case 'cannon': {
        // Wooden wheel pedestal
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 8, 19, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        const ang = b.aimAngle || 0.4;
        ctx.save();
        ctx.translate(baseC.x, baseC.y - 14);
        ctx.rotate(ang);
        ctx.fillStyle = lvlPick(lvl, ['#334155', '#1e293b', '#475569', '#0f172a', '#991b1b']);
        ctx.fillRect(-12, -8, 30, 16);
        ctx.fillStyle = lvl >= 3 ? '#fbbf24' : '#94a3b8';
        ctx.fillRect(-6, -8, 4, 16);
        ctx.fillRect(10, -8, 4, 16);
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(18, 0, 4, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'archer_tower': {
        // Tall timber / stone watchtower
        drawIsoBox(
          ctx, gx + 0.42, gy + 0.42, 1.16, 1.16, 46,
          lvl >= 3 ? '#e2e8f0' : '#d97706',
          lvl >= 3 ? '#cbd5e1' : '#92400e',
          lvl >= 3 ? '#94a3b8' : '#78350f',
          4, 'rgba(0,0,0,0.22)'
        );
        drawIsoBox(ctx, gx + 0.28, gy + 0.28, 1.44, 1.44, 8, '#fde68a', '#b45309', '#78350f', 50);
        // Archer on top
        ctx.fillStyle = isEnemy ? '#ef4444' : '#ec4899';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 62, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 66, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'mortar': {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 10, 22, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 18, 16, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = lvl >= 4 ? '#fbbf24' : '#f97316';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 20, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'wizard_tower': {
        drawIsoBox(ctx, gx + 0.4, gy + 0.4, 1.2, 1.2, 48, '#a855f7', '#6b21a8', '#4c1d95', 4, '#d8b4fe');
        const g = 0.8 + Math.sin(time * 6 + gx) * 0.2;
        ctx.fillStyle = `rgba(216, 180, 254, ${0.42 * g})`;
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 62, 16 * g, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 62, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(baseC.x - 2.5, baseC.y - 64.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'inferno_tower': {
        drawIsoBox(ctx, gx + 0.45, gy + 0.45, 1.1, 1.1, 56, '#1e293b', '#450a0a', '#1c1917', 4, '#f97316');
        const p = 0.85 + Math.sin(time * 10 + gx) * 0.15;
        ctx.fillStyle = `rgba(249, 115, 22, ${0.48 * p})`;
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 66, 18 * p, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(baseC.x, baseC.y - 66, 8 * p, 0, Math.PI * 2);
        ctx.fill();
        // Glowing lava ring
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(baseC.x, baseC.y - 66, 14, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'wall': {
        // Auto-connecting extruded stone/gold ramparts!
        const hasR = wallSet && wallSet.has(`${gx + 1},${gy}`);
        const hasL = wallSet && wallSet.has(`${gx - 1},${gy}`);
        const hasD = wallSet && wallSet.has(`${gx},${gy + 1}`);
        const hasU = wallSet && wallSet.has(`${gx},${gy - 1}`);
        const padX1 = hasL ? 0 : 0.16;
        const padX2 = hasR ? 0 : 0.16;
        const padY1 = hasU ? 0 : 0.16;
        const padY2 = hasD ? 0 : 0.16;
        const topC = lvlPick(lvl, ['#d6d3d1', '#a8a29e', '#94a3b8', '#475569', '#fbbf24']);
        const leftC = lvlPick(lvl, ['#a8a29e', '#78716c', '#64748b', '#1e293b', '#d97706']);
        const rightC = lvlPick(lvl, ['#78716c', '#57534e', '#475569', '#0f172a', '#92400e']);
        drawIsoBox(
          ctx,
          gx + padX1, gy + padY1,
          1 - padX1 - padX2, 1 - padY1 - padY2,
          20 + lvl * 2,
          topC, leftC, rightC, 0, 'rgba(0,0,0,0.22)'
        );
        // Glowing lava/gold seam for max wall
        if (lvl >= 5) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(baseC.x, baseC.y - 30, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }

    if (b.type !== 'wall') {
      drawLevelBadge(ctx, baseC.x + s * 11, baseC.y + 4, lvl, isEnemy);
    }
  }

  function drawUnitIso(ctx, u, time) {
    const p = gridToIso(u.x, u.y);
    const def = window.BC.DATA.TROOPS[u.type];
    const bob = Math.abs(Math.sin(time * 9 + u.id)) * (u.moving ? 4 : 1.5);
    const r = u.type === 'iron_king' ? 15 : u.type === 'giant' ? 13 : u.type === 'wizard' ? 10 : 8.5;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, r * 0.95, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rage aura ring under unit
    if (u.raged > 0) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1, r * 1.4, r * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Body
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6 - bob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = u.type === 'iron_king' ? '#fef08a' : '#0f172a';
    ctx.lineWidth = u.type === 'iron_king' ? 2.5 : 1.8;
    ctx.stroke();

    // Face/head
    ctx.fillStyle = u.type === 'goblin' ? '#86efac' : '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 11 - bob, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Distinct accessory
    if (u.type === 'iron_king') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(p.x - 9, p.y - 22 - bob);
      ctx.lineTo(p.x - 6, p.y - 31 - bob);
      ctx.lineTo(p.x, p.y - 25 - bob);
      ctx.lineTo(p.x + 6, p.y - 31 - bob);
      ctx.lineTo(p.x + 9, p.y - 22 - bob);
      ctx.closePath();
      ctx.fill();
    } else if (u.type === 'wizard') {
      ctx.fillStyle = '#581c87';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26 - bob);
      ctx.lineTo(p.x - 8, p.y - 13 - bob);
      ctx.lineTo(p.x + 8, p.y - 13 - bob);
      ctx.closePath();
      ctx.fill();
    } else if (u.type === 'barbarian') {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.x + r * 0.65, p.y - 5 - bob);
      ctx.lineTo(p.x + r * 1.4, p.y - 14 - bob);
      ctx.stroke();
    }

    if (u.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${u.hitFlash * 0.6})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8 - bob, r + 3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (u.hp < u.maxHp || u.type === 'iron_king') {
      const bw = u.type === 'iron_king' ? 34 : 24;
      const pct = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(p.x - bw / 2, p.y - r * 2.5 - 12 - bob, bw, 4);
      ctx.fillStyle = u.type === 'iron_king' ? '#facc15' : pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(p.x - bw / 2, p.y - r * 2.5 - 12 - bob, bw * pct, 4);
    }
  }

  function render(ctx, canvas, state, cam, time) {
    const { GRID_SIZE, BUILDINGS } = window.BC.DATA;
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    const isBattle = state.mode === 'battle';

    // Sky/ocean deep backdrop matching CoC island vibe
    const sky = ctx.createRadialGradient(width / 2, height / 2, 120, width / 2, height / 2, Math.max(width, height));
    sky.addColorStop(0, '#2a7b38');
    sky.addColorStop(0.7, '#1b5729');
    sky.addColorStop(1, '#0f381b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2 + cam.shakeX, height / 2 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // Outer stepped stone plateau cliff
    drawIsoBox(ctx, -2.2, -2.2, GRID_SIZE + 4.4, GRID_SIZE + 4.4, 22, '#3d8b37', '#5a6354', '#40483b', -22);

    // Lush sunlit isometric grass checkerboard
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        drawIsoDiamond(ctx, gx, gy, 1, 1);
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#74b84d' : '#68aa42';
        ctx.fill();
      }
    }

    // Subtle meadow grid frame
    drawIsoDiamond(ctx, 0, 0, GRID_SIZE, GRID_SIZE);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Grid overlay while placing/moving
    if (!isBattle && state.placement) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID_SIZE; i++) {
        const a = gridToIso(i, 0);
        const b = gridToIso(i, GRID_SIZE);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        const c = gridToIso(0, i);
        const d = gridToIso(GRID_SIZE, i);
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
      }
    }

    // Sparkling coastal water strip on bottom-right edge
    const w0 = gridToIso(GRID_SIZE + 2.2, -2.2);
    const w1 = gridToIso(GRID_SIZE + 4.2, -2.2);
    const w2 = gridToIso(GRID_SIZE + 4.2, GRID_SIZE + 2.2);
    const w3 = gridToIso(GRID_SIZE + 2.2, GRID_SIZE + 2.2);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(w0.x, w0.y); ctx.lineTo(w1.x, w1.y); ctx.lineTo(w2.x, w2.y); ctx.lineTo(w3.x, w3.y); ctx.closePath();
    ctx.fill();

    // Forest pine border (back edges)
    for (let i = -1; i <= GRID_SIZE; i += 2) {
      drawPineTree(ctx, i, -1.3, 0.95, time, i * 1.1);
      drawPineTree(ctx, -1.3, i, 0.95, time, i * 1.7 + 3);
    }

    // Red no-deploy zone around enemy buildings during battle
    if (isBattle && state.battle) {
      for (const b of state.battle.buildings) {
        if (b.destroyed) continue;
        const s = BUILDINGS[b.type].size;
        drawIsoDiamond(ctx, b.x - 1, b.y - 1, s + 2, s + 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Active spell rings (Heal & Rage!)
    if (isBattle && state.battle && state.battle.spellsActive) {
      for (const sp of state.battle.spellsActive) {
        const c = gridToIso(sp.x, sp.y);
        const pulse = 0.88 + Math.sin(time * 8) * 0.12;
        ctx.save();
        ctx.globalAlpha = Math.min(0.65, sp.life / 1.5);
        ctx.fillStyle = sp.type === 'heal' ? 'rgba(250, 204, 21, 0.28)' : 'rgba(192, 132, 252, 0.30)';
        ctx.strokeStyle = sp.type === 'heal' ? '#fde047' : '#d8b4fe';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, sp.radius * HW * pulse, sp.radius * HH * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Selected building range ring (home mode)
    if (!isBattle && state.selectedId != null) {
      const sb = state.village.buildings.find((b) => b.id === state.selectedId);
      if (sb) {
        const def = BUILDINGS[sb.type];
        const c = gridToIso(sb.x + def.size / 2, sb.y + def.size / 2);
        if (def.range) {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, def.range * HW, def.range * HH, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }
        drawIsoDiamond(ctx, sb.x - 0.08, sb.y - 0.08, def.size + 0.16, def.size + 0.16);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
    }

    const activeBuildings = isBattle ? state.battle.buildings : state.village.buildings;
    const wallSet = new Set(activeBuildings.filter((b) => b.type === 'wall' && !b.destroyed).map((b) => `${b.x},${b.y}`));

    // Depth sort buildings + units cleanly by isometric (gx + gy)
    const drawList = [];
    for (const b of activeBuildings) {
      const s = BUILDINGS[b.type].size;
      drawList.push({ depth: b.x + b.y + s, kind: 'building', obj: b });
    }
    if (isBattle && state.battle) {
      for (const u of state.battle.units) {
        drawList.push({ depth: u.x + u.y + 0.5, kind: 'unit', obj: u });
      }
    }
    // Home wandering builders
    if (!isBattle) {
      const upgrading = state.village.buildings.filter((b) => b.upgradingUntil && b.upgradingUntil > Date.now());
      upgrading.forEach((b, idx) => {
        drawList.push({
          depth: b.x + b.y + BUILDINGS[b.type].size + 0.1,
          kind: 'builder',
          obj: { x: b.x + 0.4, y: b.y + BUILDINGS[b.type].size + 0.1, id: idx },
        });
      });
    }
    drawList.sort((a, b) => a.depth - b.depth);

    for (const item of drawList) {
      if (item.kind === 'building') {
        const b = item.obj;
        drawBuildingIso(ctx, b, time, isBattle, wallSet);

        const def = BUILDINGS[b.type];
        const topP = gridToIso(b.x + def.size / 2, b.y + def.size / 2);

        // Construction progress bar
        if (!isBattle && b.upgradingUntil && b.upgradingUntil > Date.now()) {
          const total = Math.max(1000, b.upgradeDurationMs || 1000);
          const rem = b.upgradingUntil - Date.now();
          const pct = Math.max(0, Math.min(1, 1 - rem / total));
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(topP.x - 28, topP.y - 76, 56, 10);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(topP.x - 26, topP.y - 74, 52 * pct, 6);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🔨 ${Math.ceil(rem / 1000)}s`, topP.x, topP.y - 82);
        }

        // Collectible resource bubble
        if (!isBattle && b.stored >= 25 && (!b.upgradingUntil || b.upgradingUntil <= Date.now())) {
          const fy = Math.sin(time * 3.5 + b.id) * 4;
          const isGold = b.type === 'gold_mine';
          const isDark = b.type === 'dark_drill';
          ctx.fillStyle = isGold ? '#fef08a' : isDark ? '#c084fc' : '#f5d0fe';
          ctx.beginPath();
          ctx.arc(topP.x, topP.y - 62 + fy, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isGold ? '#b45309' : isDark ? '#4c1d95' : '#a21caf';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.font = '15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isGold ? '🪙' : isDark ? '🛢️' : '🧪', topP.x, topP.y - 61 + fy);
        }

        // Battle HP bar
        if (isBattle && !b.destroyed && b.hp < b.maxHp) {
          const bw = Math.max(26, def.size * 18);
          const pct = Math.max(0, b.hp / b.maxHp);
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(topP.x - bw / 2, topP.y - 66, bw, 5);
          ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
          ctx.fillRect(topP.x - bw / 2 + 1, topP.y - 65, (bw - 2) * pct, 3);
        }
      } else if (item.kind === 'unit') {
        drawUnitIso(ctx, item.obj, time);
      } else if (item.kind === 'builder') {
        const bp = gridToIso(item.obj.x, item.obj.y);
        const hop = Math.abs(Math.sin(time * 8 + item.obj.id)) * 4;
        ctx.font = '18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👷', bp.x, bp.y - 8 - hop);
      }
    }

    // Placement ghost preview
    if (!isBattle && state.placement && state.placement.gx != null) {
      const p = state.placement;
      const def = BUILDINGS[p.type];
      drawIsoDiamond(ctx, p.gx, p.gy, def.size, def.size);
      ctx.fillStyle = p.valid ? 'rgba(34, 197, 94, 0.40)' : 'rgba(239, 68, 68, 0.45)';
      ctx.fill();
      ctx.strokeStyle = p.valid ? '#4ade80' : '#f87171';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.85;
      drawBuildingIso(ctx, { type: p.type, level: p.level || 1, x: p.gx, y: p.gy }, time, false, wallSet);
      ctx.restore();
    }

    // Active projectiles & Inferno beams
    if (isBattle && state.battle) {
      for (const pr of state.battle.projectiles) {
        if (pr.kind === 'beam') {
          const sp = gridToIso(pr.sx, pr.sy);
          const tp = gridToIso(pr.tx, pr.ty);
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y - 64);
          ctx.lineTo(tp.x, tp.y - 8);
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
          continue;
        }
        const pp = gridToIso(pr.x, pr.y);
        const arcZ = pr.arcHeight ? Math.sin(pr.t * Math.PI) * pr.arcHeight * 42 : 10;
        if (pr.kind === 'cannonball') {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(pp.x, pp.y - arcZ, 5, 0, Math.PI * 2); ctx.fill();
        } else if (pr.kind === 'mortar') {
          ctx.fillStyle = '#1c1917';
          ctx.beginPath(); ctx.arc(pp.x, pp.y - arcZ, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath(); ctx.arc(pp.x - 2, pp.y - arcZ - 2, 3, 0, Math.PI * 2); ctx.fill();
        } else if (pr.kind === 'arcane') {
          ctx.fillStyle = 'rgba(216,180,254,0.55)';
          ctx.beginPath(); ctx.arc(pp.x, pp.y - arcZ, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f0abfc';
          ctx.beginPath(); ctx.arc(pp.x, pp.y - arcZ, 4.5, 0, Math.PI * 2); ctx.fill();
        } else if (pr.kind === 'arrow') {
          const s = gridToIso(pr.sx, pr.sy);
          const t = gridToIso(pr.tx, pr.ty);
          const a = Math.atan2(t.y - s.y, t.x - s.x);
          ctx.save();
          ctx.translate(pp.x, pp.y - arcZ);
          ctx.rotate(a);
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
          ctx.restore();
        }
      }

      // Lightning bolts!
      if (state.battle.bolts) {
        for (const bl of state.battle.bolts) {
          const tp = gridToIso(bl.x, bl.y);
          ctx.save();
          ctx.globalAlpha = bl.life / 0.35;
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(tp.x + 12, tp.y - 260);
          ctx.lineTo(tp.x - 16, tp.y - 160);
          ctx.lineTo(tp.x + 14, tp.y - 90);
          ctx.lineTo(tp.x, tp.y);
          ctx.stroke();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 12;
          ctx.globalAlpha *= 0.45;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Front forest pines
    for (let i = 1; i <= GRID_SIZE; i += 2) {
      drawPineTree(ctx, i, GRID_SIZE + 1.1, 0.9, time, i * 1.4 + 5);
    }

    // Ambient drifting cloud shadow
    const cloudX = ((time * 22) % 1400) - 700;
    ctx.fillStyle = 'rgba(0, 20, 0, 0.07)';
    ctx.beginPath();
    ctx.ellipse(cloudX, 240, 220, 80, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Particles
    for (const pt of state.particles) {
      const pp = gridToIso(pt.x, pt.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y - 14, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating combat / loot numbers
    for (const ft of state.floatingTexts) {
      const pp = gridToIso(ft.x, ft.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `bold ${ft.size || 15}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.78)';
      ctx.strokeText(ft.text, pp.x, pp.y - 38);
      ctx.fillStyle = ft.color || '#fef08a';
      ctx.fillText(ft.text, pp.x, pp.y - 38);
      ctx.restore();
    }

    ctx.restore();
  }

  window.BC.RENDERER = {
    ISO_W,
    ISO_H,
    gridToIso,
    isoToGrid,
    render,
  };
})();
