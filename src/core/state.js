(function (FH) {
  'use strict';

  const { WORLD, PHYSICS, STAGES, SCORING } = FH.Config;

  function loadBestScore() {
    try {
      const raw = window.localStorage.getItem(SCORING.bestScoreStorageKey);
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch (_err) {
      return 0;
    }
  }

  function saveBestScore(score) {
    try {
      window.localStorage.setItem(SCORING.bestScoreStorageKey, String(Math.floor(score)));
    } catch (_err) {
      // Storage may be unavailable in restricted contexts.
    }
  }

  /**
   * Creates a fresh central state object for the game session.
   */
  function createInitialState() {
    const progression = FH.ProgressionSystem.load();
    const legacyBest = loadBestScore();
    const bestScore = Math.max(progression.bestScore, legacyBest);
    progression.bestScore = bestScore;

    const firstStage = STAGES[0];

    return {
      mode: 'landing', // 'landing' | 'menu' | 'playing' | 'paused' | 'stage-clear' | 'victory' | 'gameover'
      progression,
      selectedStageIndex: Math.min(progression.unlockedStageIndex, STAGES.length - 1),
      stageIndex: 0,
      stageTime: 0,
      worldTime: 0,
      score: 0,
      bestScore,
      combo: 0,
      comboMultiplier: 1.0,
      comboTimer: 0,
      comboProgress: 0, // 0..1 toward next clean-haul reward
      comboPointsEarned: 0,
      bestCombo: 0,
      routeStreak: 0,
      overSweetTimer: 0,
      comboFlashTimer: 0,
      timeLimit: firstStage.targetTime + FH.Config.TIMER.baseExtraSeconds,
      timeRemaining: firstStage.targetTime + FH.Config.TIMER.baseExtraSeconds,
      timeAddedTotal: 0,
      timeBonusFlashTimer: 0,
      lastTimeAdded: 0,
      triesRemaining: firstStage.maxTries,
      maxTriesForStage: firstStage.maxTries,
      maxTensionReached: 0,
      endReason: '',
      lastClearSummary: {
        time: 0,
        hullBonus: 0,
        routeScore: 0,
        totalScore: 0,
        stars: 1,
        multiplier: 1,
        stageName: '',
        unlockedStageName: '',
      },
      muted: false,
      shakeIntensity: 0,
      particles: [],
      floatingTexts: [],
      current: {
        vx: 0,
        vy: 0,
        localVx: 0,
        localVy: 0,
        localTorque: 0,
        localDragBonus: 0,
        gustFactor: 0,
        gustTimer: 0,
        gustActive: false,
      },
      currentZones: [],
      barge: FH.Barge.create(WORLD.bargeStartX, WORLD.height / 2),
      capstan: FH.Capstan.create(WORLD.dockX + 54, WORLD.height / 2),
      hazards: [],
      tension: 0,
      overTensionTimer: 0,
      chainLength: 944,
      chainSpan: 934,
      chainSlack: 10,
      chainStretch: 0,
      isHauling: false,
      isBraking: false,
      capstanGear: 'low', // 'low' | 'high'
      anchor: {
        status: 'stowed', // 'stowed' | 'dropping' | 'set' | 'raising'
        progress: 0, // 0 = stowed, 1 = fully dropped on fjord bed
        scope: 'short', // 'short' | 'long'
        x: WORLD.bargeStartX + 22,
        y: WORLD.height / 2,
        strain: 0, // 0..100
      },
      distanceMeters: Math.max(
        0,
        Math.round((WORLD.bargeDockThresholdX - WORLD.bargeStartX) * WORLD.metersPerPixel)
      ),
      hull: PHYSICS.bargeMaxHull,
    };
  }

  FH.State = {
    createInitialState,
    loadBestScore,
    saveBestScore,
  };
})(window.FjordHauler = window.FjordHauler || {});
