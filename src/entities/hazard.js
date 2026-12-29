(function (FH) {
  'use strict';

  function createFromDef(def, index) {
    return {
      id: index,
      type: def.type, // 'rock' | 'ice' | 'log'
      x: def.x,
      y: def.y,
      baseX: def.x,
      baseY: def.y,
      vx: 0,
      vy: 0,
      offsetX: 0,
      offsetY: 0,
      angle: 0,
      radius: def.radius,
      driftX: def.driftX || 0,
      driftY: def.driftY || 0,
      speed: def.speed || 0,
      rotSpeed: def.rotSpeed || 0,
      phase: index * 1.37,
    };
  }

  function update(hazards, worldTime, dt = 1 / 60) {
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      const prevX = h.x;
      const prevY = h.y;

      // Gently damp collision displacement back toward natural drift path
      h.offsetX *= Math.max(0, 1 - dt * 1.6);
      h.offsetY *= Math.max(0, 1 - dt * 1.6);

      const targetX =
        h.baseX +
        (h.driftX > 0 ? Math.cos(worldTime * h.speed * 0.72 + h.phase) * h.driftX : 0) +
        h.offsetX;
      const targetY =
        h.baseY +
        (h.driftY > 0 ? Math.sin(worldTime * h.speed + h.phase) * h.driftY : 0) +
        h.offsetY;

      h.x = targetX;
      h.y = targetY;
      h.vx = dt > 0 ? (h.x - prevX) / dt : 0;
      h.vy = dt > 0 ? (h.y - prevY) / dt : 0;

      if (h.rotSpeed) {
        h.angle += h.rotSpeed * dt;
      }
    }
  }

  function draw(ctx, hazard, palette, worldTime) {
    ctx.save();
    ctx.translate(hazard.x, hazard.y);

    // Subtle icy foam ring lapping around waterline
    const pulse = 1 + 0.06 * Math.sin(worldTime * 2.4 + hazard.phase);
    ctx.beginPath();
    ctx.arc(0, 0, (hazard.radius + 7) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(220, 242, 248, 0.28)';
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

    // Dark submerged rock shelf shadow
    ctx.fillStyle = 'rgba(5, 16, 22, 0.48)';
    ctx.beginPath();
    ctx.arc(3, 5, r * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Faceted granite outcrop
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

    // Shaded rock facet
    ctx.fillStyle = 'rgba(20, 32, 38, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.2);
    ctx.lineTo(r * 0.72, r * 0.12);
    ctx.lineTo(r * 0.2, r * 0.78);
    ctx.lineTo(-r * 0.3, r * 0.35);
    ctx.closePath();
    ctx.fill();

    // Snow-drifted crown
    ctx.fillStyle = palette.snow;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.22, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawIce(ctx, h, palette) {
    const r = h.radius;
    ctx.save();
    ctx.rotate(h.angle || 0);

    // Visible submerged glacial turquoise keel
    ctx.fillStyle = palette.iceKeel;
    ctx.globalAlpha = 0.52;
    ctx.beginPath();
    ctx.arc(3, 4, r * 1.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crystalline polygonal berg body
    const pts = [];
    const sides = 6;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2 + 0.25 + h.phase * 0.15;
      const rad = r * (0.86 + 0.14 * Math.cos(i * 2.1 + h.id));
      pts.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
    }

    ctx.fillStyle = palette.iceEdge;
    ctx.strokeStyle = 'rgba(240, 250, 254, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Beveled shaded face
    ctx.fillStyle = 'rgba(56, 128, 152, 0.38)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.closePath();
    ctx.fill();

    // Bright crystalline snow peak
    ctx.fillStyle = palette.iceTop;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.1);
    ctx.lineTo(-r * 0.1, -r * 0.52);
    ctx.lineTo(r * 0.42, -r * 0.18);
    ctx.lineTo(r * 0.12, r * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLog(ctx, h, palette, worldTime) {
    const wobble = Math.sin(worldTime * 2 + h.phase) * 0.11;
    ctx.rotate(Math.PI / 2 + wobble);
    const len = h.radius * 2.2;
    const thick = h.radius * 0.78;

    ctx.fillStyle = 'rgba(5, 13, 18, 0.42)';
    ctx.fillRect(-len / 2 + 3, -thick / 2 + 5, len, thick);

    ctx.fillStyle = palette.timberDark;
    ctx.strokeStyle = palette.timberLight;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-len / 2, -thick / 2, len, thick, thick / 2);
    ctx.fill();
    ctx.stroke();

    // Bark grain stripes
    ctx.strokeStyle = 'rgba(32, 18, 8, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.3, -thick * 0.2);
    ctx.lineTo(len * 0.22, -thick * 0.12);
    ctx.moveTo(-len * 0.18, thick * 0.22);
    ctx.lineTo(len * 0.28, thick * 0.16);
    ctx.stroke();

    // Iron raft banding
    ctx.fillStyle = palette.ironMid;
    ctx.fillRect(-len * 0.22, -thick / 2, 4, thick);
    ctx.fillRect(len * 0.16, -thick / 2, 4, thick);

    // Light snow streak
    ctx.fillStyle = 'rgba(232, 245, 250, 0.5)';
    ctx.beginPath();
    ctx.roundRect(-len * 0.34, -thick * 0.38, len * 0.48, thick * 0.26, 3);
    ctx.fill();

    // Cut end grain
    ctx.fillStyle = '#c59d6d';
    ctx.beginPath();
    ctx.arc(len / 2 - 4, 0, thick * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  FH.Hazard = {
    createFromDef,
    update,
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
