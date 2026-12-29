(function (FH) {
  'use strict';

  const { STAGES, SCORING } = FH.Config;

  function createEmptyLevelRecord() {
    return {
      completed: false,
      bestScore: 0,
      bestTime: null,
      bestStars: 0,
      attempts: 0,
    };
  }

  function createDefaultProgression() {
    const levels = {};
    STAGES.forEach((stage) => {
      levels[stage.id] = createEmptyLevelRecord();
    });

    return {
      unlockedStageIndex: 0,
      bestScore: 0,
      levels,
    };
  }

  function normalize(raw) {
    const defaults = createDefaultProgression();
    if (!raw || typeof raw !== 'object') {
      return defaults;
    }

    const maxIndex = STAGES.length - 1;
    const unlockedRaw = Number.parseInt(raw.unlockedStageIndex, 10);
    defaults.unlockedStageIndex = Number.isFinite(unlockedRaw)
      ? Math.max(0, Math.min(maxIndex, unlockedRaw))
      : 0;

    const bestScoreRaw = Number.parseInt(raw.bestScore, 10);
    defaults.bestScore = Number.isFinite(bestScoreRaw) && bestScoreRaw > 0 ? bestScoreRaw : 0;

    if (raw.levels && typeof raw.levels === 'object') {
      STAGES.forEach((stage) => {
        const entry = raw.levels[stage.id];
        if (!entry || typeof entry !== 'object') return;
        defaults.levels[stage.id] = {
          completed: Boolean(entry.completed),
          bestScore: Number.isFinite(entry.bestScore) ? Math.max(0, entry.bestScore) : 0,
          bestTime: Number.isFinite(entry.bestTime) && entry.bestTime > 0 ? entry.bestTime : null,
          bestStars: Number.isFinite(entry.bestStars)
            ? Math.max(0, Math.min(3, Math.floor(entry.bestStars)))
            : 0,
          attempts: Number.isFinite(entry.attempts) ? Math.max(0, Math.floor(entry.attempts)) : 0,
        };
      });
    }

    return defaults;
  }

  function load() {
    try {
      const raw = window.localStorage.getItem(SCORING.progressionStorageKey);
      if (!raw) return createDefaultProgression();
      return normalize(JSON.parse(raw));
    } catch (_err) {
      return createDefaultProgression();
    }
  }

  function save(progression) {
    try {
      window.localStorage.setItem(SCORING.progressionStorageKey, JSON.stringify(progression));
    } catch (_err) {
      // Storage may be unavailable in restricted contexts.
    }
  }

  function reset() {
    const fresh = createDefaultProgression();
    save(fresh);
    return fresh;
  }

  function getLevelRecord(progression, stageId) {
    if (!progression.levels[stageId]) {
      progression.levels[stageId] = createEmptyLevelRecord();
    }
    return progression.levels[stageId];
  }

  function isStageUnlocked(progression, stageIndex) {
    if (stageIndex < 0 || stageIndex >= STAGES.length) return false;
    if (stageIndex === 0) return true;
    const stage = STAGES[stageIndex];
    if (stageIndex <= progression.unlockedStageIndex) return true;
    if (stage.unlockAfterStageId !== null) {
      return Boolean(getLevelRecord(progression, stage.unlockAfterStageId).completed);
    }
    return false;
  }

  function recordAttempt(progression, stageId) {
    const rec = getLevelRecord(progression, stageId);
    rec.attempts += 1;
    save(progression);
    return rec;
  }

  function recordCompletion(progression, stageIndex, stage, { routeScore, totalScore, time, stars }) {
    const hadNextLocked =
      stageIndex + 1 < STAGES.length && !isStageUnlocked(progression, stageIndex + 1);

    const rec = getLevelRecord(progression, stage.id);
    rec.completed = true;
    rec.bestScore = Math.max(rec.bestScore, routeScore);
    rec.bestStars = Math.max(rec.bestStars, stars);
    if (rec.bestTime === null || time < rec.bestTime) {
      rec.bestTime = time;
    }

    if (stageIndex + 1 < STAGES.length && stageIndex + 1 > progression.unlockedStageIndex) {
      progression.unlockedStageIndex = stageIndex + 1;
    }

    if (totalScore > progression.bestScore) {
      progression.bestScore = totalScore;
    }

    save(progression);

    return {
      record: rec,
      unlockedNewStage: hadNextLocked ? STAGES[stageIndex + 1] : null,
    };
  }

  function getSummary(progression) {
    let completedCount = 0;
    let unlockedCount = 0;
    let totalStars = 0;

    STAGES.forEach((stage, idx) => {
      if (isStageUnlocked(progression, idx)) unlockedCount += 1;
      const rec = getLevelRecord(progression, stage.id);
      if (rec.completed) completedCount += 1;
      totalStars += rec.bestStars;
    });

    const totalStages = STAGES.length;
    const maxStars = totalStages * 3;
    const progressPct = Math.round((completedCount / totalStages) * 100);

    return {
      completedCount,
      unlockedCount,
      totalStages,
      totalStars,
      maxStars,
      progressPct,
    };
  }

  FH.ProgressionSystem = {
    createDefaultProgression,
    load,
    save,
    reset,
    getLevelRecord,
    isStageUnlocked,
    recordAttempt,
    recordCompletion,
    getSummary,
  };
})(window.FjordHauler = window.FjordHauler || {});
