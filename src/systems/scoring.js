(function (FH) {
  'use strict';

  const { SCORING, PHYSICS, COMBO } = FH.Config;

  function calculateStars(state, stage) {
    const times = stage.starTimes || { twoStar: stage.targetTime * 1.3, threeStar: stage.targetTime };
    let stars = 1;
    if (state.stageTime <= times.twoStar || state.hull >= PHYSICS.bargeMaxHull - 1) {
      stars = 2;
    }
    if (state.stageTime <= times.threeStar && state.hull === PHYSICS.bargeMaxHull) {
      stars = 3;
    }
    return stars;
  }

  function calculateStageBonus(state, stage) {
    const multiplier = stage.scoreMultiplier || 1.0;
    const timeSaved = Math.max(0, stage.targetTime - state.stageTime);
    const timeBonus = Math.round(timeSaved * SCORING.timeBonusPerSec);
    const hullBonus = state.hull * SCORING.hullBonusEach;
    const tensionBonus = state.maxTensionReached < 92 ? SCORING.perfectTensionBonus : 0;
    const streakBonus = (state.routeStreak || 0) * (COMBO ? COMBO.routeStreakBonusEach : 0);
    const rawTotal = SCORING.stageBase + timeBonus + hullBonus + tensionBonus + streakBonus;
    const total = Math.round(rawTotal * multiplier);
    const stars = calculateStars(state, stage);

    return {
      stageBase: SCORING.stageBase,
      timeBonus,
      hullBonus,
      tensionBonus,
      streakBonus,
      bestCombo: state.bestCombo || 0,
      comboPointsEarned: state.comboPointsEarned || 0,
      multiplier,
      stars,
      rawTotal,
      total,
    };
  }

  function applyStageComplete(state, stage) {
    const breakdown = calculateStageBonus(state, stage);
    state.score += breakdown.total;
    state.routeStreak = (state.routeStreak || 0) + 1;

    const result = FH.ProgressionSystem.recordCompletion(
      state.progression,
      state.stageIndex,
      stage,
      {
        routeScore: breakdown.total,
        totalScore: state.score,
        time: state.stageTime,
        stars: breakdown.stars,
      }
    );

    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      FH.State.saveBestScore(state.bestScore);
    }

    state.lastClearSummary = {
      time: state.stageTime,
      hullBonus: breakdown.hullBonus,
      routeScore: breakdown.total,
      comboPointsEarned: breakdown.comboPointsEarned,
      bestCombo: breakdown.bestCombo,
      streakBonus: breakdown.streakBonus,
      totalScore: state.score,
      stars: breakdown.stars,
      multiplier: breakdown.multiplier,
      stageName: stage.name,
      unlockedStageName: result.unlockedNewStage ? result.unlockedNewStage.name : '',
    };

    return breakdown;
  }

  FH.ScoringSystem = {
    calculateStars,
    calculateStageBonus,
    applyStageComplete,
  };
})(window.FjordHauler = window.FjordHauler || {});
