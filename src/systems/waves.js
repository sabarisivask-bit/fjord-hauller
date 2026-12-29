(function (FH) {
  'use strict';

  /**
   * Computes fjord currents and periodic cross-wind gusts.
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
  }

  FH.WavesSystem = {
    updateCurrent,
  };
})(window.FjordHauler = window.FjordHauler || {});
