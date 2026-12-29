(function (FH) {
  'use strict';

  const { PHYSICS } = FH.Config;

  function create(x, y) {
    return {
      x,
      y,
      angle: 0,
      spinSpeed: 0,
      drumRadius: 24,
    };
  }

  function getRopeAnchor(capstan) {
    return {
      x: capstan.x - capstan.drumRadius + 1,
      y: capstan.y,
    };
  }

  function drawHawser(ctx, start, end, tension, isHauling, worldTime, palette) {
    const ratio = Math.min(1, Math.max(0, tension / PHYSICS.maxTension));
    const midX = (start.x + end.x) * 0.5;
    const midY = (start.y + end.y) * 0.5;

    // Slack droops slightly downward; taut rope pulls straight with micro-vibration
    const slackSag = (1 - ratio) * 28;
    const vibrate =
      ratio > 0.65 ? Math.sin(worldTime * 55) * (ratio - 0.65) * 14 : 0;
    const ctrlX = midX;
    const ctrlY = midY + slackSag + vibrate;

    let ropeColor = palette.rope;
    if (tension >= PHYSICS.dangerTension) {
      ropeColor = palette.danger;
    } else if (tension >= PHYSICS.warningTension) {
      ropeColor = palette.warn;
    }

    // Shadow on icy water
    ctx.save();
    ctx.strokeStyle = 'rgba(4, 14, 20, 0.36)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y + 9);
    ctx.quadraticCurveTo(ctrlX, ctrlY + 13, end.x, end.y + 9);
    ctx.stroke();

    // Main stress aura under high tension
    if (ratio > 0.72) {
      ctx.strokeStyle =
        ratio > 0.82 ? 'rgba(223, 88, 70, 0.32)' : 'rgba(233, 169, 68, 0.24)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
      ctx.stroke();
    }

    // Main braided hawser
    ctx.strokeStyle = ropeColor;
    ctx.lineWidth = isHauling ? 4 : 3.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
    ctx.stroke();

    // Braided twist highlights moving toward capstan while reeling
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = isHauling ? -worldTime * 68 : 0;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, capstan, palette, tension, opts = {}) {
    const ratio = Math.min(1, tension / PHYSICS.maxTension);
    const gear = opts.gear || 'low';
    const isBraking = Boolean(opts.isBraking);
    ctx.save();
    ctx.translate(capstan.x, capstan.y);

    // Subtle stress / brake halo around capstan rig
    if (isBraking) {
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(143, 210, 244, 0.22)';
      ctx.fill();
    } else if (ratio > 0.68) {
      const pulse = 0.24 + 0.16 * Math.sin(performance.now() * 0.018);
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fillStyle =
        ratio > 0.82
          ? `rgba(223, 88, 70, ${pulse})`
          : `rgba(233, 169, 68, ${pulse})`;
      ctx.fill();
    }

    // Structural bolted rig platform on dock
    ctx.fillStyle = 'rgba(5, 11, 16, 0.45)';
    ctx.fillRect(-48, -50, 96, 104);

    ctx.fillStyle = palette.ironDark;
    ctx.strokeStyle = palette.ironLight;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-48, -50, 92, 100, 8);
    ctx.fill();
    ctx.stroke();

    // Cross timber bracing inside platform
    ctx.fillStyle = palette.timberDark;
    ctx.fillRect(-40, -42, 76, 84);
    ctx.strokeStyle = 'rgba(163, 110, 64, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, -38);
    ctx.lineTo(32, 38);
    ctx.moveTo(32, -38);
    ctx.lineTo(-36, 38);
    ctx.stroke();

    // Corner anchor bolts
    [
      [-40, -42],
      [36, -42],
      [-40, 42],
      [36, 42],
    ].forEach(([bx, by]) => {
      ctx.fillStyle = palette.ironLight;
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Twin iron fairlead guide rollers flanking hawser exit
    [-16, 16].forEach((ry) => {
      ctx.fillStyle = palette.ironMid;
      ctx.strokeStyle = palette.ironDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-36, ry, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.brass;
      ctx.beginPath();
      ctx.arc(-36, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Rotating iron ratchet gear ring
    ctx.save();
    ctx.rotate(capstan.angle);
    ctx.fillStyle = palette.ironMid;
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      ctx.rotate((Math.PI * 2) / teeth);
      ctx.fillRect(-3.5, -35, 7, 9);
    }
    ctx.restore();

    // Static ratchet pawl clicking against gear
    ctx.save();
    ctx.fillStyle = palette.brass;
    ctx.strokeStyle = palette.ironDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(32, -16);
    ctx.lineTo(24, -4);
    ctx.lineTo(36, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Base housing ring
    ctx.fillStyle = palette.ironDark;
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.ironLight;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 4 tapered capstan push-bars with iron end-bands
    ctx.save();
    ctx.rotate(capstan.angle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = palette.timberLight;
      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-4.5, -50, 9, 100, 3);
      ctx.fill();
      ctx.stroke();

      // Iron end caps
      ctx.fillStyle = palette.ironMid;
      ctx.fillRect(-4.5, -48, 9, 7);
      ctx.fillRect(-4.5, 41, 9, 7);
    }
    ctx.restore();

    // Coiled hawser drum
    ctx.fillStyle = palette.rope;
    ctx.beginPath();
    ctx.arc(0, 0, capstan.drumRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.ropeDark;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Concentric rope wrap lines
    for (let r = 19; r >= 14; r -= 3.5) {
      ctx.strokeStyle = 'rgba(107, 81, 48, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Gleaming brass hub cap
    ctx.fillStyle = palette.brass;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3e2712';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.brassBright;
    ctx.beginPath();
    ctx.arc(-2.5, -2.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Compact diegetic gear & brake LED pill on rig platform
    ctx.fillStyle = isBraking ? '#8fd2f4' : gear === 'high' ? '#f6d071' : '#7ee3c4';
    ctx.beginPath();
    ctx.arc(28, 34, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.ironDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  FH.Capstan = {
    create,
    getRopeAnchor,
    drawHawser,
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
