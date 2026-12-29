(function (FH) {
  'use strict';

  const { COMBO, PHYSICS } = FH.Config;

  function getTier(count) {
    let active = COMBO.tiers[0];
    for (let i = 0; i < COMBO.tiers.length; i++) {
      if (count >= COMBO.tiers[i].min) {
        active = COMBO.tiers[i];
      }
    }
    return active;
  }

  function getMultiplier(count) {
    return getTier(count).mult;
  }

  function award(state, label, basePoints, eventBus) {
    state.combo += 1;
    if (state.combo > state.bestCombo) {
      state.bestCombo = state.combo;
    }

    const tier = getTier(state.combo);
    state.comboMultiplier = tier.mult;
    state.comboTimer = COMBO.decayWindow;
    state.comboFlashTimer = 0.45;

    const gained = Math.round(basePoints * tier.mult);
    state.score += gained;
    state.comboPointsEarned += gained;

    // Combo-based countdown time extension
    const rawTimeBonus = COMBO.timeBonusBase + Math.floor(state.combo / 2) * COMBO.timeBonusPerTier;
    const timeBonus = Math.min(COMBO.maxTimeBonusPerAward || 3.5, rawTimeBonus);
    let actualAdded = 0;
    if (typeof state.timeRemaining === 'number' && typeof state.timeLimit === 'number') {
      const capBonus = FH.Config.TIMER ? FH.Config.TIMER.maxTimeCapBonus : 15;
      const maxTime = state.timeLimit + capBonus;
      const prevTime = state.timeRemaining;
      state.timeRemaining = Math.min(maxTime, state.timeRemaining + timeBonus);
      actualAdded = state.timeRemaining - prevTime;
      if (actualAdded > 0) {
        state.timeAddedTotal = (state.timeAddedTotal || 0) + actualAdded;
        state.lastTimeAdded = actualAdded;
        state.timeBonusFlashTimer = 0.9;
      }
    }

    if (eventBus) {
      eventBus.emit('audio:combo', state.combo);
      const timeTag = actualAdded > 0.05 ? `, +${actualAdded.toFixed(1)}s` : '';
      eventBus.emit('fx:text', {
        x: state.barge.x,
        y: state.barge.y - 54,
        text: `${label} ${state.combo}× (+${gained}${timeTag})`,
        color: state.combo >= 6 ? '#f8d87a' : state.combo >= 4 ? '#84e6c7' : '#a8e4f5',
      });
    }

    return gained;
  }

  function breakCombo(state, reason, eventBus) {
    if (state.combo >= 2 && eventBus) {
      eventBus.emit('fx:text', {
        x: state.barge.x,
        y: state.barge.y - 58,
        text: reason || 'COMBO LOST',
        color: '#f29587',
      });
    }
    state.combo = 0;
    state.comboMultiplier = 1.0;
    state.comboTimer = 0;
    state.comboProgress = 0;
    state.overSweetTimer = 0;
  }

  function update(state, dt, eventBus) {
    if (state.comboFlashTimer > 0) {
      state.comboFlashTimer = Math.max(0, state.comboFlashTimer - dt);
    }

    const isAnchored = state.anchor.status === 'set' || state.anchor.status === 'dropping';
    const inSweetBand =
      state.isHauling &&
      !isAnchored &&
      state.barge.vx > 18 &&
      state.tension >= COMBO.sweetMinTension &&
      state.tension <= COMBO.sweetMaxTension;

    // Sustained near-snap over-tensioning breaks active streak
    if (state.tension >= PHYSICS.maxTension - 4) {
      state.overSweetTimer += dt;
      if (state.overSweetTimer >= COMBO.overTensionBreakTime) {
        state.comboProgress = 0;
        if (state.combo > 0) {
          breakCombo(state, 'OVER-STRAIN!', eventBus);
        }
      }
    } else {
      state.overSweetTimer = Math.max(0, state.overSweetTimer - dt * 1.5);
    }

    if (inSweetBand) {
      state.comboProgress += dt / COMBO.haulInterval;
      if (state.combo > 0) {
        // Keep combo timer refreshed while performing a clean haul
        state.comboTimer = Math.min(COMBO.decayWindow, state.comboTimer + dt * 1.25);
      }
      if (state.comboProgress >= 1) {
        state.comboProgress -= 1;
        const callout =
          state.combo >= 8
            ? 'MASTER HAUL!'
            : state.combo >= 4
              ? 'STEADY PULL!'
              : 'CLEAN HAUL!';
        award(state, callout, COMBO.baseHaulPoints, eventBus);
      }
    } else if (state.combo > 0) {
      // Gentle decay when slack, braking, or anchored
      const decayScale = state.isBraking ? 0.55 : isAnchored ? 0.45 : 1.0;
      state.comboTimer -= dt * decayScale;
      state.comboProgress = Math.max(0, state.comboProgress - dt * 0.2);

      if (state.comboTimer <= 0) {
        breakCombo(state, 'STREAK FADED', eventBus);
      }
    } else {
      state.comboProgress = Math.max(0, state.comboProgress - dt * 0.35);
    }
  }

  FH.ComboSystem = {
    getTier,
    getMultiplier,
    award,
    breakCombo,
    update,
  };
})(window.FjordHauler = window.FjordHauler || {});
