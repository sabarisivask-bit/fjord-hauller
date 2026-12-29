(function (FH) {
  'use strict';

  const { SCORING } = FH.Config;

  function calculateStageBonus(state, stage) {
    const timeSaved = Math.max(0, stage.targetTime - state.stageTime);
    const timeBonus = Math.round(timeSaved * SCORING.timeBonusPerSec);
    const hullBonus = state.hull * SCORING.hullBonusEach;
    const tensionBonus = state.maxTensionReached < 92 ? SCORING.perfectTensionBonus : 0;

    return {
      stageBase: SCORING.stageBase,
      timeBonus,
      hullBonus,
      tensionBonus,
      total: SCORING.stageBase + timeBonus + hullBonus + tensionBonus,
    };
  }

  function applyStageComplete(state, stage) {
    const breakdown = calculateStageBonus(state, stage);
    state.score += breakdown.total;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      FH.State.saveBestScore(state.bestScore);
    }

    state.lastClearSummary = {
      time: state.stageTime,
      hullBonus: breakdown.hullBonus,
      totalScore: state.score,
      stageName: stage.name,
    };
    return breakdown;
  }

  FH.ScoringSystem = {
    calculateStageBonus,
    applyStageComplete,
  };
})(window.FjordHauler = window.FjordHauler || {});
