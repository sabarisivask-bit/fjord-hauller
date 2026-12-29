(function (FH) {
  'use strict';

  const { PHYSICS } = FH.Config;

  function create(x, y) {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: PHYSICS.bargeRadius,
      length: 78,
      width: 42,
      invulnTimer: 0,
      wake: [],
    };
  }

  function getBowAnchor(barge) {
    const offset = barge.length * 0.48;
    return {
      x: barge.x + Math.cos(barge.angle) * offset,
      y: barge.y + Math.sin(barge.angle) * offset,
    };
  }

  function draw(ctx, barge, palette, worldTime) {
    // Draw wake trail in world coordinates
    for (let i = 0; i < barge.wake.length; i++) {
      const p = barge.wake[i];
      const alpha = Math.max(0, p.life / p.maxLife) * 0.34;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220, 240, 244, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    const blink = barge.invulnTimer > 0 && Math.floor(worldTime * 14) % 2 === 0;
    ctx.save();
    ctx.translate(barge.x, barge.y);
    ctx.rotate(barge.angle);
    if (blink) {
      ctx.globalAlpha = 0.55;
    }

    // Soft water shadow
    ctx.fillStyle = 'rgba(4, 14, 20, 0.38)';
    ctx.beginPath();
    ctx.ellipse(-2, 6, 40, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hull shape (timber barge pointing right toward the dock)
    ctx.fillStyle = palette.hullDark;
    ctx.strokeStyle = palette.hullRim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.quadraticCurveTo(34, -20, 14, -21);
    ctx.lineTo(-30, -19);
    ctx.quadraticCurveTo(-39, -15, -39, 0);
    ctx.quadraticCurveTo(-39, 15, -30, 19);
    ctx.lineTo(14, 21);
    ctx.quadraticCurveTo(34, 20, 40, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner timber deck
    ctx.fillStyle = palette.deckWood;
    ctx.beginPath();
    ctx.moveTo(31, 0);
    ctx.quadraticCurveTo(26, -15, 11, -15);
    ctx.lineTo(-27, -14);
    ctx.quadraticCurveTo(-32, -10, -32, 0);
    ctx.quadraticCurveTo(-32, 10, -27, 14);
    ctx.lineTo(11, 15);
    ctx.quadraticCurveTo(26, 15, 31, 0);
    ctx.closePath();
    ctx.fill();

    // Deck plank seams
    ctx.strokeStyle = 'rgba(46, 26, 14, 0.38)';
    ctx.lineWidth = 1;
    for (let px = -24; px <= 20; px += 11) {
      ctx.beginPath();
      ctx.moveTo(px, -13);
      ctx.lineTo(px, 13);
      ctx.stroke();
    }

    // Cargo crates tied midship
    ctx.fillStyle = palette.crateA;
    ctx.fillRect(-16, -11, 18, 12);
    ctx.strokeStyle = palette.ropeDark;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-16, -11, 18, 12);

    ctx.fillStyle = palette.crateB;
    ctx.fillRect(-4, -2, 18, 12);
    ctx.strokeRect(-4, -2, 18, 12);

    // Bow brass bollard
    ctx.fillStyle = palette.brass;
    ctx.beginPath();
    ctx.arc(34, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b2610';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Stern rudder
    ctx.fillStyle = palette.timberDark;
    ctx.fillRect(-44, -3, 7, 6);

    ctx.restore();
  }

  FH.Barge = {
    create,
    getBowAnchor,
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
