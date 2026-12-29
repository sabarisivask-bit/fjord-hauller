(function (FH) {
  'use strict';

  const { WORLD } = FH.Config;

  function drawPine(ctx, x, y, scale, palette) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = 'rgba(4, 11, 16, 0.42)';
    ctx.beginPath();
    ctx.arc(3, 4, 19, 0, Math.PI * 2);
    ctx.fill();

    // Dark outer boughs
    ctx.fillStyle = palette.pineDark;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    // Mid foliage
    ctx.fillStyle = palette.pineMid;
    ctx.beginPath();
    ctx.arc(-1.5, -2, 12.5, 0, Math.PI * 2);
    ctx.fill();

    // Snow dusting on windward crown
    ctx.fillStyle = 'rgba(232, 245, 249, 0.62)';
    ctx.beginPath();
    ctx.arc(-4.5, -5.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2.5, -3.5, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draws a sculpted glacial ice shelf along the north (side=-1) or south (side=1) bank.
   */
  function drawGlacierShelf(ctx, x, width, side, palette) {
    const bankY = side < 0 ? WORLD.channelTop : WORLD.channelBottom;
    const out = side < 0 ? 1 : -1;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, bankY - out * 68);
    ctx.lineTo(x + width * 0.22, bankY + out * 7);
    ctx.lineTo(x + width * 0.46, bankY + out * 12);
    ctx.lineTo(x + width * 0.72, bankY + out * 8);
    ctx.lineTo(x + width, bankY - out * 58);
    ctx.lineTo(x + width * 0.85, bankY - out * 112);
    ctx.lineTo(x + width * 0.14, bankY - out * 112);
    ctx.closePath();

    const grad = ctx.createLinearGradient(x, bankY - out * 96, x, bankY + out * 12);
    grad.addColorStop(0, palette.glacierHighlight);
    grad.addColorStop(0.45, palette.glacierBright);
    grad.addColorStop(0.78, palette.glacierMid);
    grad.addColorStop(1, palette.glacierDeep);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(235, 249, 252, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glacial facet planes
    ctx.fillStyle = 'rgba(58, 122, 148, 0.34)';
    ctx.beginPath();
    ctx.moveTo(x + width * 0.46, bankY + out * 12);
    ctx.lineTo(x + width * 0.72, bankY + out * 8);
    ctx.lineTo(x + width * 0.64, bankY - out * 64);
    ctx.lineTo(x + width * 0.4, bankY - out * 48);
    ctx.closePath();
    ctx.fill();

    // Crisp crevasse fractures
    ctx.strokeStyle = 'rgba(34, 88, 112, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.28, bankY - out * 72);
    ctx.lineTo(x + width * 0.35, bankY - out * 24);
    ctx.lineTo(x + width * 0.31, bankY + out * 4);
    ctx.moveTo(x + width * 0.62, bankY - out * 82);
    ctx.lineTo(x + width * 0.56, bankY - out * 36);
    ctx.lineTo(x + width * 0.61, bankY + out * 3);
    ctx.stroke();

    // Frosted calving edge sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.22, bankY + out * 7);
    ctx.lineTo(x + width * 0.46, bankY + out * 12);
    ctx.lineTo(x + width * 0.72, bankY + out * 8);
    ctx.stroke();

    ctx.restore();
  }

  function drawBanks(ctx, palette, env = {}) {
    // North granite cliff bank
    ctx.fillStyle = env.cliffDark || palette.cliffDark;
    ctx.fillRect(0, 0, WORLD.width, WORLD.channelTop);

    ctx.fillStyle = env.cliffMid || palette.cliffMid;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelTop - 10);
    for (let x = 0; x <= WORLD.width; x += 56) {
      const y = WORLD.channelTop - 18 + Math.sin(x * 0.016) * 12 + Math.cos(x * 0.044) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD.width, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Secondary rocky stratum
    ctx.fillStyle = palette.cliffLight;
    ctx.beginPath();
    ctx.moveTo(0, 56);
    for (let x = 0; x <= WORLD.width; x += 64) {
      ctx.lineTo(x, 48 + Math.cos(x * 0.021) * 10);
    }
    ctx.lineTo(WORLD.width, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // North snowpack blanket
    ctx.fillStyle = palette.snow;
    ctx.globalAlpha = env.snowAlpha !== undefined ? env.snowAlpha : 0.34;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    for (let x = 0; x <= WORLD.width; x += 48) {
      ctx.lineTo(x, 30 + Math.sin(x * 0.03) * 8);
    }
    ctx.lineTo(WORLD.width, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // South granite cliff bank
    ctx.fillStyle = env.cliffDark || palette.cliffDark;
    ctx.fillRect(0, WORLD.channelBottom, WORLD.width, WORLD.height - WORLD.channelBottom);

    ctx.fillStyle = env.cliffMid || palette.cliffMid;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelBottom + 12);
    for (let x = 0; x <= WORLD.width; x += 56) {
      const y = WORLD.channelBottom + 20 + Math.cos(x * 0.019) * 11;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD.width, WORLD.height);
    ctx.lineTo(0, WORLD.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.cliffLight;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.height - 52);
    for (let x = 0; x <= WORLD.width; x += 64) {
      ctx.lineTo(x, WORLD.height - 46 + Math.sin(x * 0.022) * 10);
    }
    ctx.lineTo(WORLD.width, WORLD.height);
    ctx.lineTo(0, WORLD.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.snow;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(0, WORLD.height - 26, WORLD.width, 26);
    ctx.globalAlpha = 1;

    // Frosty shoreline ledges
    ctx.strokeStyle = 'rgba(220, 244, 250, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.channelTop);
    ctx.lineTo(WORLD.width, WORLD.channelTop);
    ctx.moveTo(0, WORLD.channelBottom);
    ctx.lineTo(WORLD.width, WORLD.channelBottom);
    ctx.stroke();

    // Sculpted glacier shelves jutting from north and south fjord walls
    drawGlacierShelf(ctx, 180, 215, -1, palette);
    drawGlacierShelf(ctx, 790, 175, -1, palette);
    drawGlacierShelf(ctx, 595, 225, 1, palette);
    drawGlacierShelf(ctx, 88, 165, 1, palette);

    // Snow-dusted pine clusters framing cliffs away from glacier faces
    const northPines = [58, 122, 438, 502, 560, 668, 725, 1005, 1148, 1225];
    northPines.forEach((px, idx) => {
      drawPine(ctx, px, 56 + (idx % 3) * 14, 0.88 + (idx % 2) * 0.24, palette);
    });

    const southPines = [44, 305, 368, 465, 535, 868, 938, 1010, 1145, 1222];
    southPines.forEach((px, idx) => {
      drawPine(ctx, px, WORLD.channelBottom + 66 + (idx % 2) * 16, 0.92 + (idx % 3) * 0.16, palette);
    });
  }

  function drawCoiledRope(ctx, x, y, radius, palette) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = palette.ropeDark;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    for (let r = radius; r >= 4; r -= 4.2) {
      ctx.strokeStyle = r % 2 === 0 ? palette.rope : '#c5a16e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDockPallet(ctx, x, y, w, h, palette) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 22, 0.35)';
    ctx.fillRect(x + 3, y + 4, w, h);

    ctx.fillStyle = palette.crateA;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = palette.timberDark;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, h);

    // Cross bracing
    ctx.strokeStyle = 'rgba(74, 44, 23, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();

    // Light frost corner
    ctx.fillStyle = 'rgba(236, 248, 252, 0.45)';
    ctx.fillRect(x, y, w * 0.42, h * 0.25);
    ctx.restore();
  }

  function drawAuxiliaryRig(ctx, x, y, palette) {
    // Secondary dockside mooring winch/bollard supporting the main capstan rig
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(4, 12, 18, 0.42)';
    ctx.fillRect(-14, -18, 30, 40);

    ctx.fillStyle = palette.ironDark;
    ctx.strokeStyle = palette.ironLight;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-16, -20, 32, 40);
    ctx.strokeRect(-16, -20, 32, 40);

    // Twin iron bollards
    [-9, 9].forEach((by) => {
      ctx.fillStyle = palette.ironMid;
      ctx.beginPath();
      ctx.arc(0, by, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.brass;
      ctx.beginPath();
      ctx.arc(0, by, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawDock(ctx, state, palette) {
    const dockX = WORLD.dockX;
    const dockTop = WORLD.channelTop - 26;
    const dockHeight = WORLD.channelBottom - WORLD.channelTop + 52;
    const worldTime = state ? state.worldTime : 0;

    // Dock drop shadow on icy water
    ctx.fillStyle = 'rgba(4, 12, 18, 0.48)';
    ctx.fillRect(dockX - 12, dockTop + 8, WORLD.dockWidth + 12, dockHeight);

    // Subtle mooring arrival zone highlight + dashed guideline
    const zoneGrad = ctx.createLinearGradient(WORLD.bargeDockThresholdX, 0, dockX, 0);
    zoneGrad.addColorStop(0, 'rgba(230, 179, 106, 0.0)');
    zoneGrad.addColorStop(1, 'rgba(230, 179, 106, 0.14)');
    ctx.fillStyle = zoneGrad;
    ctx.fillRect(WORLD.bargeDockThresholdX, WORLD.channelTop + 10, dockX - WORLD.bargeDockThresholdX, WORLD.channelBottom - WORLD.channelTop - 20);

    ctx.save();
    ctx.strokeStyle = 'rgba(238, 194, 118, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(WORLD.bargeDockThresholdX, WORLD.channelTop + 16);
    ctx.lineTo(WORLD.bargeDockThresholdX, WORLD.channelBottom - 16);
    ctx.stroke();
    ctx.restore();

    // Bobbing channel marker buoys framing arrival lane
    [WORLD.channelTop + 34, WORLD.channelBottom - 34].forEach((by, idx) => {
      const bob = Math.sin(worldTime * 2.1 + idx * 1.9) * 3;
      ctx.save();
      ctx.translate(WORLD.bargeDockThresholdX, by + bob);
      ctx.fillStyle = 'rgba(220, 240, 246, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.danger;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.snow;
      ctx.beginPath();
      ctx.arc(-1.5, -1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Timber pier decking
    ctx.fillStyle = palette.timberMid;
    ctx.fillRect(dockX, dockTop, WORLD.dockWidth, dockHeight);

    ctx.strokeStyle = 'rgba(38, 22, 10, 0.48)';
    ctx.lineWidth = 1.8;
    for (let y = dockTop; y <= dockTop + dockHeight; y += 16) {
      ctx.beginPath();
      ctx.moveTo(dockX, y);
      ctx.lineTo(WORLD.width, y);
      ctx.stroke();
    }

    // Iron longitudinal structural rails
    ctx.fillStyle = 'rgba(38, 47, 53, 0.55)';
    ctx.fillRect(dockX + 94, dockTop + 12, 8, dockHeight - 24);
    ctx.fillRect(dockX + 150, dockTop + 12, 8, dockHeight - 24);

    // Subtle snowdrifts dusted along upper/lower dock corners
    ctx.fillStyle = 'rgba(232, 244, 248, 0.32)';
    ctx.beginPath();
    ctx.ellipse(dockX + 92, dockTop + 26, 70, 22, 0.1, 0, Math.PI * 2);
    ctx.ellipse(dockX + 115, dockTop + dockHeight - 26, 65, 20, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Heavy left timber bumper beam + iron brackets
    ctx.fillStyle = palette.timberDark;
    ctx.fillRect(dockX, dockTop, 16, dockHeight);

    ctx.fillStyle = palette.ironMid;
    for (let y = dockTop + 34; y < dockTop + dockHeight - 20; y += 72) {
      ctx.fillRect(dockX - 2, y, 20, 8);
    }

    // Corner & fender pilings
    const pilingYs = [
      dockTop + 18,
      WORLD.channelTop + 44,
      WORLD.height / 2 - 96,
      WORLD.height / 2 + 96,
      WORLD.channelBottom - 44,
      dockTop + dockHeight - 18,
    ];
    pilingYs.forEach((py) => {
      ctx.fillStyle = palette.timberDark;
      ctx.beginPath();
      ctx.arc(dockX + 8, py, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.timberLight;
      ctx.beginPath();
      ctx.arc(dockX + 7, py - 1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(236, 248, 252, 0.45)';
      ctx.beginPath();
      ctx.arc(dockX + 5.5, py - 2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Secondary mooring rigs north and south of main capstan
    drawAuxiliaryRig(ctx, dockX + 54, WORLD.height / 2 - 118, palette);
    drawAuxiliaryRig(ctx, dockX + 54, WORLD.height / 2 + 118, palette);

    // Stay cables linking secondary mooring rigs to main capstan platform
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 108, 118, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(dockX + 54, WORLD.height / 2 - 98);
    ctx.lineTo(dockX + 54, WORLD.height / 2 - 48);
    ctx.moveTo(dockX + 54, WORLD.height / 2 + 98);
    ctx.lineTo(dockX + 54, WORLD.height / 2 + 48);
    ctx.stroke();
    ctx.restore();

    // Stacked cargo pallets & coiled spare hawsers on pier
    drawDockPallet(ctx, dockX + 112, WORLD.height / 2 - 166, 32, 26, palette);
    drawDockPallet(ctx, dockX + 122, WORLD.height / 2 - 134, 28, 22, palette);
    drawDockPallet(ctx, dockX + 114, WORLD.height / 2 + 126, 34, 28, palette);
    drawCoiledRope(ctx, dockX + 124, WORLD.height / 2 + 56, 15, palette);
    drawCoiledRope(ctx, dockX + 128, WORLD.height / 2 - 64, 13, palette);

    // Warm dockside lantern posts casting pools of amber light over icy water
    [WORLD.height / 2 - 178, WORLD.height / 2 + 178].forEach((ly, idx) => {
      const flicker = 0.92 + 0.08 * Math.sin(worldTime * 5.2 + idx * 2.1);
      const glow = ctx.createRadialGradient(dockX + 28, ly, 4, dockX + 28, ly, 44 * flicker);
      glow.addColorStop(0, 'rgba(255, 224, 146, 0.42)');
      glow.addColorStop(0.5, 'rgba(245, 188, 92, 0.14)');
      glow.addColorStop(1, 'rgba(245, 188, 92, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dockX + 28, ly, 44 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.ironDark;
      ctx.beginPath();
      ctx.arc(dockX + 28, ly, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.lanternCore;
      ctx.beginPath();
      ctx.arc(dockX + 28, ly, 4.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  FH.BackgroundRenderer = {
    drawBanks,
    drawDock,
  };
})(window.FjordHauler = window.FjordHauler || {});
