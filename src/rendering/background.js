(function (FH) {
  'use strict';

  const { WORLD } = FH.Config;

  function drawPine(ctx, x, y, scale, palette) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = palette.pineDark;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.pineMid;
    ctx.beginPath();
    ctx.arc(-2, -2, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 236, 240, 0.25)';
    ctx.beginPath();
    ctx.arc(-4, -5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBanks(ctx, palette) {
    // North cliff bank
    ctx.fillStyle = palette.cliffDark;
    ctx.fillRect(0, 0, WORLD.width, WORLD.channelTop);

    ctx.fillStyle = palette.cliffMid;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelTop - 16);
    for (let x = 0; x <= WORLD.width; x += 64) {
      const y = WORLD.channelTop - 20 + Math.sin(x * 0.015) * 14 + Math.cos(x * 0.04) * 6;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD.width, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle snow ridges along upper edge
    ctx.fillStyle = palette.snow;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, WORLD.width, 28);
    ctx.globalAlpha = 1;

    // Shoreline rim
    ctx.strokeStyle = 'rgba(220, 238, 242, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelTop);
    ctx.lineTo(WORLD.width, WORLD.channelTop);
    ctx.stroke();

    // South cliff bank
    ctx.fillStyle = palette.cliffDark;
    ctx.fillRect(0, WORLD.channelBottom, WORLD.width, WORLD.height - WORLD.channelBottom);

    ctx.fillStyle = palette.cliffMid;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelBottom + 18);
    for (let x = 0; x <= WORLD.width; x += 64) {
      const y = WORLD.channelBottom + 24 + Math.cos(x * 0.018) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD.width, WORLD.height);
    ctx.lineTo(0, WORLD.height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 238, 242, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelBottom);
    ctx.lineTo(WORLD.width, WORLD.channelBottom);
    ctx.stroke();

    // Pine clusters framing the fjord
    const northPines = [80, 170, 260, 410, 520, 680, 770, 910, 1010, 1180];
    northPines.forEach((px, idx) => {
      drawPine(ctx, px, 58 + (idx % 3) * 14, 0.9 + (idx % 2) * 0.25, palette);
    });

    const southPines = [95, 220, 355, 490, 620, 740, 860, 985, 1150];
    southPines.forEach((px, idx) => {
      drawPine(ctx, px, WORLD.channelBottom + 64 + (idx % 2) * 16, 0.95 + (idx % 3) * 0.16, palette);
    });
  }

  function drawDock(ctx, palette) {
    const dockX = WORLD.dockX;
    const dockTop = WORLD.channelTop - 22;
    const dockHeight = WORLD.channelBottom - WORLD.channelTop + 44;

    // Dock drop shadow on water
    ctx.fillStyle = 'rgba(5, 12, 18, 0.45)';
    ctx.fillRect(dockX - 10, dockTop + 6, WORLD.dockWidth + 10, dockHeight);

    // Mooring arrival zone guide
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 179, 106, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(WORLD.bargeDockThresholdX, WORLD.channelTop + 14);
    ctx.lineTo(WORLD.bargeDockThresholdX, WORLD.channelBottom - 14);
    ctx.stroke();
    ctx.restore();

    // Timber pier planks
    ctx.fillStyle = palette.timberMid;
    ctx.fillRect(dockX, dockTop, WORLD.dockWidth, dockHeight);

    ctx.strokeStyle = 'rgba(40, 22, 10, 0.45)';
    ctx.lineWidth = 2;
    for (let y = dockTop; y <= dockTop + dockHeight; y += 18) {
      ctx.beginPath();
      ctx.moveTo(dockX, y);
      ctx.lineTo(WORLD.width, y);
      ctx.stroke();
    }

    // Pier left bumper beam
    ctx.fillStyle = palette.timberDark;
    ctx.fillRect(dockX, dockTop, 14, dockHeight);

    // Corner pilings
    const pilingYs = [
      dockTop + 18,
      WORLD.channelTop + 48,
      WORLD.height / 2 - 90,
      WORLD.height / 2 + 90,
      WORLD.channelBottom - 48,
      dockTop + dockHeight - 18,
    ];
    pilingYs.forEach((py) => {
      ctx.fillStyle = palette.timberDark;
      ctx.beginPath();
      ctx.arc(dockX + 8, py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.timberLight;
      ctx.beginPath();
      ctx.arc(dockX + 7, py - 1, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Dockside lanterns near capstan
    [WORLD.height / 2 - 120, WORLD.height / 2 + 120].forEach((ly) => {
      ctx.fillStyle = 'rgba(245, 198, 105, 0.18)';
      ctx.beginPath();
      ctx.arc(dockX + 34, ly, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5d287';
      ctx.beginPath();
      ctx.arc(dockX + 34, ly, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  FH.BackgroundRenderer = {
    drawBanks,
    drawDock,
  };
})(window.FjordHauler = window.FjordHauler || {});
