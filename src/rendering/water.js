(function (FH) {
  'use strict';

  const { WORLD } = FH.Config;

  function draw(ctx, state, palette) {
    const channelHeight = WORLD.channelBottom - WORLD.channelTop;

    // Fjord water depth gradient
    const grad = ctx.createLinearGradient(0, WORLD.channelTop, 0, WORLD.channelBottom);
    grad.addColorStop(0, palette.waterDeep);
    grad.addColorStop(0.5, palette.waterMid);
    grad.addColorStop(1, palette.waterDeep);

    ctx.fillStyle = grad;
    ctx.fillRect(0, WORLD.channelTop, WORLD.width, channelHeight);

    // Subtle sunlit center sheen
    const sheen = ctx.createLinearGradient(0, WORLD.channelTop + 60, 0, WORLD.channelBottom - 60);
    sheen.addColorStop(0, 'rgba(72, 148, 174, 0)');
    sheen.addColorStop(0.5, 'rgba(72, 148, 174, 0.16)');
    sheen.addColorStop(1, 'rgba(72, 148, 174, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, WORLD.channelTop, WORLD.width, channelHeight);

    // Animated current streaks moving downstream (right to left)
    const speed = 55 + state.current.gustFactor * 85;
    const streakCount = 28;
    ctx.save();
    ctx.strokeStyle =
      state.current.gustFactor > 0.25
        ? 'rgba(232, 245, 248, 0.28)'
        : 'rgba(196, 228, 236, 0.15)';
    ctx.lineCap = 'round';

    for (let i = 0; i < streakCount; i++) {
      const seed = i * 97.3;
      const len = 34 + (i % 4) * 18 + state.current.gustFactor * 26;
      const rawX = (seed * 13.7 - state.worldTime * speed * (0.8 + (i % 3) * 0.2)) % (WORLD.dockX + 120);
      const x = rawX < -len ? rawX + WORLD.dockX + 120 : rawX;
      const y =
        WORLD.channelTop +
        24 +
        ((i * 53) % (channelHeight - 48)) +
        Math.sin(state.worldTime * 1.4 + i) * 6;

      ctx.lineWidth = i % 3 === 0 ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + state.current.vy * 0.08);
      ctx.stroke();
    }
    ctx.restore();
  }

  FH.WaterRenderer = {
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
