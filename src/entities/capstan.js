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
      x: capstan.x - capstan.drumRadius + 2,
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

    // Shadow on water
    ctx.save();
    ctx.strokeStyle = 'rgba(4, 14, 20, 0.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y + 8);
    ctx.quadraticCurveTo(ctrlX, ctrlY + 12, end.x, end.y + 8);
    ctx.stroke();

    // Main hawser
    ctx.strokeStyle = ropeColor;
    ctx.lineWidth = isHauling ? 3.8 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
    ctx.stroke();

    // Braided highlight dashes
    ctx.strokeStyle = 'rgba(255, 240, 205, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = isHauling ? worldTime * 60 : 0;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, capstan, palette, tension) {
    const ratio = Math.min(1, tension / PHYSICS.maxTension);
    ctx.save();
    ctx.translate(capstan.x, capstan.y);

    // Subtle stress halo around capstan when tension is high
    if (ratio > 0.68) {
      const pulse = 0.25 + 0.15 * Math.sin(performance.now() * 0.018);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fillStyle =
        ratio > 0.82
          ? `rgba(223, 88, 70, ${pulse})`
          : `rgba(233, 169, 68, ${pulse})`;
      ctx.fill();
    }

    // Timber base ring
    ctx.fillStyle = 'rgba(6, 12, 18, 0.4)';
    ctx.beginPath();
    ctx.arc(2, 4, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.timberDark;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    // Rotating spokes (capstan bars)
    ctx.save();
    ctx.rotate(capstan.angle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = palette.timberLight;
      ctx.fillRect(-4, -46, 8, 92);
      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-4, -46, 8, 92);
    }
    ctx.restore();

    // Coiled rope drum
    ctx.fillStyle = palette.rope;
    ctx.beginPath();
    ctx.arc(0, 0, capstan.drumRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.ropeDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brass center cap
    ctx.fillStyle = palette.brass;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3e2712';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f5d293';
    ctx.beginPath();
    ctx.arc(-2.5, -2.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  FH.Capstan = {
    create,
    getRopeAnchor,
    drawHawser,
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
