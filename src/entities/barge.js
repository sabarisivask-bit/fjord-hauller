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
      angularVel: 0,
      rudderAngle: 0,
      roll: 0,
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

  function draw(ctx, barge, palette, worldTime, hull = PHYSICS.bargeMaxHull) {
    // Draw stern wake trail in world coordinates
    for (let i = 0; i < barge.wake.length; i++) {
      const p = barge.wake[i];
      const alpha = Math.max(0, p.life / p.maxLife) * 0.36;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(224, 244, 250, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    const blink = barge.invulnTimer > 0 && Math.floor(worldTime * 14) % 2 === 0;
    const speed = Math.hypot(barge.vx, barge.vy);

    ctx.save();
    ctx.translate(barge.x, barge.y);
    ctx.rotate(barge.angle);
    // Subtle displacement roll foreshortening from turning & gust swell
    const rollScaleY = 1 - Math.min(0.08, Math.abs(barge.roll || 0) * 0.45);
    ctx.scale(1, rollScaleY);
    if (blink) {
      ctx.globalAlpha = 0.55;
    }

    // Dynamic bow V-wave foam when moving through icy water
    if (speed > 14) {
      const foamAlpha = Math.min(0.5, speed / 260);
      ctx.save();
      ctx.strokeStyle = `rgba(228, 247, 252, ${foamAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(41, 0);
      ctx.quadraticCurveTo(22, -24, -18, -32);
      ctx.moveTo(41, 0);
      ctx.quadraticCurveTo(22, 24, -18, 32);
      ctx.stroke();
      ctx.restore();
    }

    // Soft water reflection shadow
    ctx.fillStyle = 'rgba(4, 14, 20, 0.44)';
    ctx.beginPath();
    ctx.ellipse(-2, 7, 42, 23, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated stern rudder driven by physical rudder deflection
    const rudderAngle = barge.rudderAngle !== undefined ? -barge.rudderAngle : Math.max(-0.55, Math.min(0.55, -barge.vy * 0.0045));
    ctx.save();
    ctx.translate(-39, 0);
    ctx.rotate(rudderAngle);
    ctx.fillStyle = palette.timberDark;
    ctx.strokeStyle = palette.ironDark;
    ctx.lineWidth = 1;
    ctx.fillRect(-10, -2.5, 11, 5);
    ctx.strokeRect(-10, -2.5, 11, 5);
    ctx.restore();

    // Outer oak hull
    ctx.fillStyle = palette.hullDark;
    ctx.strokeStyle = palette.ironDark;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.quadraticCurveTo(35, -21, 14, -22);
    ctx.lineTo(-31, -20);
    ctx.quadraticCurveTo(-40, -16, -40, 0);
    ctx.quadraticCurveTo(-40, 16, -31, 20);
    ctx.lineTo(14, 22);
    ctx.quadraticCurveTo(35, 21, 42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Timber gunwale rim highlight
    ctx.strokeStyle = palette.hullRim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, 0);
    ctx.quadraticCurveTo(32, -18.5, 13, -19);
    ctx.lineTo(-29, -17.5);
    ctx.quadraticCurveTo(-36, -13, -36, 0);
    ctx.quadraticCurveTo(-36, 13, -29, 17.5);
    ctx.lineTo(13, 19);
    ctx.quadraticCurveTo(32, 18.5, 38, 0);
    ctx.closePath();
    ctx.stroke();

    // Inner planked deck
    ctx.fillStyle = palette.deckWood;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.quadraticCurveTo(27, -15, 11, -15.5);
    ctx.lineTo(-27, -14.5);
    ctx.quadraticCurveTo(-33, -10.5, -33, 0);
    ctx.quadraticCurveTo(-33, 10.5, -27, 14.5);
    ctx.lineTo(11, 15.5);
    ctx.quadraticCurveTo(27, 15, 32, 0);
    ctx.closePath();
    ctx.fill();

    // Deck plank seams
    ctx.strokeStyle = 'rgba(42, 24, 12, 0.42)';
    ctx.lineWidth = 1;
    for (let px = -24; px <= 22; px += 9) {
      ctx.beginPath();
      ctx.moveTo(px, -13.5);
      ctx.lineTo(px, 13.5);
      ctx.stroke();
    }

    // Light frost dusting along north gunwale edge
    ctx.strokeStyle = 'rgba(232, 246, 250, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-24, -18);
    ctx.lineTo(12, -19);
    ctx.stroke();

    // Tarp-covered heavy cargo bundle aft
    ctx.fillStyle = palette.tarp;
    ctx.strokeStyle = palette.tarpEdge;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-27, -11, 20, 22, 3);
    ctx.fill();
    ctx.stroke();

    // Cross lashings on tarp
    ctx.strokeStyle = palette.rope;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-27, -6);
    ctx.lineTo(-7, 6);
    ctx.moveTo(-27, 6);
    ctx.lineTo(-7, -6);
    ctx.stroke();

    // Wooden cargo crate midship
    ctx.fillStyle = palette.crateA;
    ctx.fillRect(-3, -11, 17, 12);
    ctx.strokeStyle = palette.timberDark;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-3, -11, 17, 12);

    // Pair of iron-hooped supply barrels starboard
    [2, 11].forEach((bx) => {
      ctx.fillStyle = palette.crateB;
      ctx.beginPath();
      ctx.arc(bx, 7.5, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.ironDark;
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Subtle hull wear marks when damaged
    if (hull < PHYSICS.bargeMaxHull) {
      ctx.strokeStyle = 'rgba(20, 12, 8, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, -19);
      ctx.lineTo(5, -10);
      ctx.lineTo(10, -6);
      ctx.stroke();
      if (hull <= 1) {
        ctx.beginPath();
        ctx.moveTo(-12, 19);
        ctx.lineTo(-9, 11);
        ctx.lineTo(-14, 7);
        ctx.stroke();
      }
    }

    // Warm bow lantern glow casting ahead onto icy water
    const lanternFlicker = 0.92 + 0.08 * Math.sin(worldTime * 6.5);
    const lanternGrad = ctx.createRadialGradient(27, 0, 2, 34, 0, 40 * lanternFlicker);
    lanternGrad.addColorStop(0, 'rgba(255, 224, 148, 0.42)');
    lanternGrad.addColorStop(0.55, 'rgba(246, 188, 92, 0.12)');
    lanternGrad.addColorStop(1, 'rgba(246, 188, 92, 0)');
    ctx.fillStyle = lanternGrad;
    ctx.beginPath();
    ctx.arc(32, 0, 40 * lanternFlicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.lanternCore;
    ctx.beginPath();
    ctx.arc(24, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Brass bow bollard (hawser tie point)
    ctx.fillStyle = palette.brass;
    ctx.beginPath();
    ctx.arc(35, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b2610';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws the seabed fluke anchor, scope holding circle, and iron link chain
   * whenever the anchor is deployed or being raised.
   */
  function drawAnchorChain(ctx, barge, anchor, palette, worldTime) {
    if (!anchor || anchor.status === 'stowed' || anchor.progress <= 0.01) {
      return;
    }

    const scopeDef = PHYSICS.anchor.scopes[anchor.scope] || PHYSICS.anchor.scopes.short;
    const bow = getBowAnchor(barge);
    const strainRatio = Math.min(1, anchor.strain / 100);

    const endX = bow.x + (anchor.x - bow.x) * anchor.progress;
    const endY = bow.y + (anchor.y - bow.y) * anchor.progress;

    ctx.save();

    // Subtle translucent holding-scope ring around seabed anchor
    if (anchor.status === 'set') {
      ctx.strokeStyle =
        strainRatio > 0.65
          ? 'rgba(233, 169, 68, 0.36)'
          : 'rgba(143, 210, 244, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, scopeDef.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Seabed anchor fluke silhouette visible beneath icy water
    ctx.save();
    ctx.translate(endX, endY);
    const wobble = anchor.status === 'set' ? 0 : Math.sin(worldTime * 16) * 0.14;
    ctx.rotate(wobble);

    // Water disturbance ring
    ctx.strokeStyle = 'rgba(218, 242, 248, 0.3)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + Math.sin(worldTime * 3) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Iron fluke anchor icon
    ctx.strokeStyle = strainRatio > 0.7 ? palette.warn : palette.ironLight;
    ctx.fillStyle = palette.ironDark;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    // Shank & stock
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 9);
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, -6);
    ctx.stroke();
    // Flukes
    ctx.beginPath();
    ctx.arc(0, 1, 9, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    // Ring eye
    ctx.beginPath();
    ctx.arc(0, -10, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Heavy iron-link chain from bow hawsepipe to seabed anchor
    const dx = endX - bow.x;
    const dy = endY - bow.y;
    const dist = Math.hypot(dx, dy);
    const links = Math.max(3, Math.floor(dist / 7));
    const chainColor =
      strainRatio > 0.75
        ? palette.danger
        : strainRatio > 0.45
          ? palette.warn
          : '#9db4be';

    for (let i = 0; i <= links; i++) {
      const t = i / links;
      const lx = bow.x + dx * t;
      const ly = bow.y + dy * t + Math.sin(t * Math.PI) * (1 - strainRatio) * 6;
      const ang = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.strokeStyle = i % 2 === 0 ? chainColor : palette.ironMid;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 2.1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  FH.Barge = {
    create,
    getBowAnchor,
    drawAnchorChain,
    draw,
  };
})(window.FjordHauler = window.FjordHauler || {});
