(function (FH) {
  'use strict';

  function createZonesFromStage(stage) {
    const defs = stage.currentZones || [];
    return defs.map((def, idx) => ({
      id: idx,
      type: def.type, // 'jet' | 'eddy' | 'icefield'
      baseX: def.x,
      baseY: def.y,
      x: def.x,
      y: def.y,
      width: def.width || 0,
      height: def.height || 0,
      radius: def.radius || 0,
      vx: def.vx || 0,
      vy: def.vy || 0,
      spin: def.spin || 0,
      pull: def.pull || 0,
      dragBonus: def.dragBonus || 0,
      driftX: def.driftX || 0,
      driftY: def.driftY || 0,
      speed: def.speed || 0.5,
      phase: idx * 1.7,
    }));
  }

  /**
   * Computes fjord currents, periodic wind gusts, and moving local current zones.
   */
  function updateCurrent(state, stage, dt, eventBus) {
    const current = state.current;
    current.gustTimer += dt;

    const cycle = stage.gustInterval;
    const phase = current.gustTimer % cycle;
    const gustWindow = 1.65;
    const wasActive = current.gustActive;
    current.gustActive = phase > cycle - gustWindow;

    if (current.gustActive && !wasActive) {
      eventBus.emit('audio:gust');
      eventBus.emit('fx:text', {
        x: state.barge.x,
        y: state.barge.y - 46,
        text: 'GUST!',
        color: '#f2c166',
      });
    } else if (!current.gustActive && wasActive) {
      eventBus.emit('combo:gust-survived');
    }

    const targetGust = current.gustActive ? 1 : 0;
    current.gustFactor += (targetGust - current.gustFactor) * Math.min(1, dt * 4.5);

    const waveY = Math.sin(state.worldTime * stage.crossCurrentFreq) * stage.crossCurrentAmp;
    const gustBoost = current.gustFactor * stage.gustStrength;

    current.vx = stage.baseCurrentX - gustBoost * 0.55;
    current.vy = waveY + gustBoost * 0.35 * Math.cos(state.worldTime * 0.9);

    // Update moving current zones & sample local environmental forces at barge
    let localVx = 0;
    let localVy = 0;
    let localTorque = 0;
    let localDragBonus = 0;

    const zones = state.currentZones || [];
    const bx = state.barge.x;
    const by = state.barge.y;

    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      z.x = z.baseX + Math.sin(state.worldTime * z.speed + z.phase) * z.driftX;
      z.y = z.baseY + Math.cos(state.worldTime * z.speed * 0.85 + z.phase) * z.driftY;

      if (z.type === 'jet') {
        const dx = Math.abs(bx - z.x);
        const dy = Math.abs(by - z.y);
        const hw = z.width * 0.5;
        const hh = z.height * 0.5;
        if (dx < hw && dy < hh) {
          const falloff = (1 - dx / hw) * (1 - dy / hh);
          const strength = Math.min(1, falloff * 1.8);
          localVx += z.vx * strength;
          localVy += z.vy * strength;
        }
      } else if (z.type === 'eddy') {
        const dx = bx - z.x;
        const dy = by - z.y;
        const dist = Math.hypot(dx, dy);
        if (dist < z.radius && dist > 1) {
          const falloff = 1 - dist / z.radius;
          const nx = dx / dist;
          const ny = dy / dist;
          // Tangential swirl + inward pull
          const tx = -ny * Math.sign(z.spin || 1);
          const ty = nx * Math.sign(z.spin || 1);
          localVx += (tx * z.pull - nx * z.pull * 0.35) * falloff;
          localVy += (ty * z.pull - ny * z.pull * 0.35) * falloff;
          localTorque += z.spin * falloff * 0.95;
        }
      } else if (z.type === 'icefield') {
        const dist = Math.hypot(bx - z.x, by - z.y);
        if (dist < z.radius) {
          const falloff = 1 - dist / z.radius;
          localDragBonus += z.dragBonus * Math.min(1, falloff * 1.5);
        }
      }
    }

    current.localVx = localVx;
    current.localVy = localVy;
    current.localTorque = localTorque;
    current.localDragBonus = localDragBonus;
  }

  FH.WavesSystem = {
    createZonesFromStage,
    updateCurrent,
  };
})(window.FjordHauler = window.FjordHauler || {});
