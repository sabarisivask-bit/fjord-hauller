(function (FH) {
  'use strict';

  const { WORLD } = FH.Config;

  function drawBrashIce(ctx, state, palette) {
    const channelHeight = WORLD.channelBottom - WORLD.channelTop;
    const speed = 18 + state.current.gustFactor * 28;
    const count = 22;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const seed = i * 131.7;
      const span = WORLD.dockX + 80;
      const rawX = (seed * 9.3 - state.worldTime * speed * (0.65 + (i % 4) * 0.16)) % span;
      const x = rawX < -24 ? rawX + span : rawX;
      const y =
        WORLD.channelTop +
        18 +
        ((i * 71) % (channelHeight - 36)) +
        Math.sin(state.worldTime * 0.9 + i * 1.3) * 5;
      const r = 4 + (i % 5) * 2.1;
      const rot = state.worldTime * (i % 2 === 0 ? 0.14 : -0.11) + i;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      ctx.fillStyle = palette.brashIceEdge;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.35);
      ctx.lineTo(0, -r * 0.85);
      ctx.lineTo(r * 0.95, -r * 0.15);
      ctx.lineTo(r * 0.55, r * 0.72);
      ctx.lineTo(-r * 0.7, r * 0.58);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palette.brashIce;
      ctx.beginPath();
      ctx.arc(-r * 0.12, -r * 0.14, r * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  function drawShoreIceFoam(ctx, state) {
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 245, 250, 0.28)';
    ctx.lineWidth = 2.2;

    // North lapping foam
    ctx.beginPath();
    for (let x = 0; x <= WORLD.dockX; x += 28) {
      const wave =
        Math.sin(x * 0.045 + state.worldTime * 2.2) * 3.5 +
        Math.cos(x * 0.09 - state.worldTime * 1.4) * 2;
      const y = WORLD.channelTop + 6 + wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // South lapping foam
    ctx.beginPath();
    for (let x = 0; x <= WORLD.dockX; x += 28) {
      const wave =
        Math.sin(x * 0.042 - state.worldTime * 2.0) * 3.5 +
        Math.cos(x * 0.08 + state.worldTime * 1.5) * 2;
      const y = WORLD.channelBottom - 6 + wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCurrentZones(ctx, state, palette) {
    const zones = state.currentZones || [];
    const t = state.worldTime;

    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      ctx.save();
      ctx.translate(z.x, z.y);

      if (z.type === 'jet') {
        const hw = z.width * 0.5;
        const hh = z.height * 0.5;
        const ang = Math.atan2(z.vy, z.vx);

        // Soft directional current ribbon
        ctx.fillStyle = 'rgba(130, 214, 236, 0.1)';
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
        ctx.fill();

        // Animated flow chevrons
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(210, 244, 252, 0.34)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let c = -2; c <= 2; c++) {
          const offset = ((c * 34 + t * 58) % (z.width * 0.72)) - z.width * 0.36;
          ctx.beginPath();
          ctx.moveTo(offset - 8, -10);
          ctx.lineTo(offset + 4, 0);
          ctx.lineTo(offset - 8, 10);
          ctx.stroke();
        }
      } else if (z.type === 'eddy') {
        const dir = Math.sign(z.spin || 1);
        ctx.fillStyle = 'rgba(14, 42, 58, 0.32)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();

        // Rotating concentric swirl arcs
        for (let r = 18; r <= z.radius - 8; r += 16) {
          const rot = t * dir * (1.8 - r / (z.radius * 1.4)) + r;
          ctx.strokeStyle = 'rgba(196, 236, 246, 0.34)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, r, rot, rot + Math.PI * 1.15);
          ctx.stroke();
        }
      } else if (z.type === 'icefield') {
        // Frosted brash-ice slush patch that slows the hull
        ctx.fillStyle = 'rgba(202, 236, 246, 0.16)';
        ctx.strokeStyle = 'rgba(224, 246, 252, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = palette.brashIce;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + t * 0.12;
          const dist = z.radius * (0.35 + (k % 3) * 0.2);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 4 + (k % 3) * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  function draw(ctx, state, palette, env = {}) {
    const channelHeight = WORLD.channelBottom - WORLD.channelTop;

    // Deep glacial fjord water gradient (themed per route)
    const grad = ctx.createLinearGradient(0, WORLD.channelTop, 0, WORLD.channelBottom);
    grad.addColorStop(0, env.waterAbyss || palette.waterAbyss);
    grad.addColorStop(0.14, env.waterDeep || palette.waterDeep);
    grad.addColorStop(0.45, env.waterMid || palette.waterMid);
    grad.addColorStop(0.55, env.waterGlacial || palette.waterGlacial);
    grad.addColorStop(0.86, env.waterDeep || palette.waterDeep);
    grad.addColorStop(1, env.waterAbyss || palette.waterAbyss);

    ctx.fillStyle = grad;
    ctx.fillRect(0, WORLD.channelTop, WORLD.width, channelHeight);

    // Subtle submerged glacial shelf glow along north/south glacier tongues
    const northGlow = ctx.createRadialGradient(290, WORLD.channelTop + 10, 12, 290, WORLD.channelTop + 18, 175);
    northGlow.addColorStop(0, 'rgba(128, 208, 232, 0.24)');
    northGlow.addColorStop(1, 'rgba(128, 208, 232, 0)');
    ctx.fillStyle = northGlow;
    ctx.fillRect(100, WORLD.channelTop, 380, 180);

    const southGlow = ctx.createRadialGradient(710, WORLD.channelBottom - 10, 12, 710, WORLD.channelBottom - 18, 195);
    southGlow.addColorStop(0, 'rgba(128, 208, 232, 0.24)');
    southGlow.addColorStop(1, 'rgba(128, 208, 232, 0)');
    ctx.fillStyle = southGlow;
    ctx.fillRect(500, WORLD.channelBottom - 180, 420, 180);

    // Soft caustic glacial light ribbons drifting downstream
    ctx.save();
    ctx.strokeStyle = palette.waterCaustic;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const yBase = WORLD.channelTop + 66 + i * 68;
      ctx.beginPath();
      for (let x = 0; x <= WORLD.dockX; x += 48) {
        const y =
          yBase +
          Math.sin(x * 0.011 + state.worldTime * 0.75 + i * 1.4) * 14 +
          Math.cos(x * 0.023 - state.worldTime * 0.45 + i) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Animated current streaks moving downstream (right to left)
    const speed = 58 + state.current.gustFactor * 92;
    const streakCount = 34;
    ctx.save();
    ctx.strokeStyle =
      state.current.gustFactor > 0.25
        ? 'rgba(232, 248, 252, 0.34)'
        : 'rgba(198, 232, 242, 0.17)';
    ctx.lineCap = 'round';

    for (let i = 0; i < streakCount; i++) {
      const seed = i * 97.3;
      const len = 36 + (i % 4) * 20 + state.current.gustFactor * 30;
      const rawX = (seed * 13.7 - state.worldTime * speed * (0.78 + (i % 3) * 0.22)) % (WORLD.dockX + 120);
      const x = rawX < -len ? rawX + WORLD.dockX + 120 : rawX;
      const y =
        WORLD.channelTop +
        20 +
        ((i * 53) % (channelHeight - 40)) +
        Math.sin(state.worldTime * 1.4 + i) * 6;

      ctx.lineWidth = i % 3 === 0 ? 2.1 : 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + state.current.vy * 0.08);
      ctx.stroke();
    }
    ctx.restore();

    // Moving current jets, swirling eddies & brash-ice slush patches
    drawCurrentZones(ctx, state, palette);

    // Passive drifting brash ice chips & pancake floes
    drawBrashIce(ctx, state, palette);

    // Lapping shoreline ice foam
    drawShoreIceFoam(ctx, state);
  }

  FH.WaterRenderer = {
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
