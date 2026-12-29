(function (FH) {
  'use strict';

  function createFromDef(def, index) {
    return {
      id: index,
      type: def.type, // 'rock' | 'ice' | 'log'
      x: def.x,
      y: def.y,
      baseY: def.y,
      radius: def.radius,
      driftY: def.driftY || 0,
      speed: def.speed || 0,
      phase: index * 1.37,
    };
  }

  function update(hazards, worldTime) {
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h.driftY > 0) {
        h.y = h.baseY + Math.sin(worldTime * h.speed + h.phase) * h.driftY;
      }
    }
  }

  function draw(ctx, hazard, palette, worldTime) {
    ctx.save();
    ctx.translate(hazard.x, hazard.y);

    // Subtle foam ring around waterline
    const pulse = 1 + 0.05 * Math.sin(worldTime * 2.4 + hazard.phase);
    ctx.beginPath();
    ctx.arc(0, 0, (hazard.radius + 7) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(218, 238, 244, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (hazard.type === 'rock') {
      drawRock(ctx, hazard, palette);
    } else if (hazard.type === 'ice') {
      drawIce(ctx, hazard, palette);
    } else {
      drawLog(ctx, hazard, palette, worldTime);
    }

    ctx.restore();
  }

  function drawRock(ctx, h, palette) {
    const r = h.radius;
    ctx.fillStyle = 'rgba(5, 13, 18, 0.42)';
    ctx.beginPath();
    ctx.arc(3, 5, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.rockBase;
    ctx.strokeStyle = palette.rockEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sides = 7;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2 + h.phase * 0.4;
      const rad = r * (0.84 + 0.16 * Math.sin(i * 2.7 + h.id));
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Snow/lichen highlight cap
    ctx.fillStyle = palette.rockHighlight;
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.2, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawIce(ctx, h, palette) {
    const r = h.radius;
    ctx.fillStyle = palette.iceEdge;
    ctx.beginPath();
    const sides = 6;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2 + 0.25;
      const rad = r * (0.85 + 0.15 * Math.cos(i * 2.1 + h.id));
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.iceTop;
    ctx.beginPath();
    ctx.arc(-r * 0.12, -r * 0.12, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLog(ctx, h, palette, worldTime) {
    const wobble = Math.sin(worldTime * 2 + h.phase) * 0.12;
    ctx.rotate(Math.PI / 2 + wobble);
    const len = h.radius * 2.15;
    const thick = h.radius * 0.78;

    ctx.fillStyle = 'rgba(5, 13, 18, 0.35)';
    ctx.fillRect(-len / 2 + 3, -thick / 2 + 4, len, thick);

    ctx.fillStyle = palette.timberDark;
    ctx.strokeStyle = palette.timberLight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-len / 2, -thick / 2, len, thick, thick / 2);
    ctx.fill();
    ctx.stroke();

    // End grain ring
    ctx.fillStyle = '#c59d6d';
    ctx.beginPath();
    ctx.arc(len / 2 - 4, 0, thick * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  FH.Hazard = {
    createFromDef,
    update,
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
