(function (FH) {
  'use strict';

  const { WORLD, PHYSICS, SCORING } = FH.Config;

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
    return {
      mode: 'menu', // 'menu' | 'playing' | 'paused' | 'stage-clear' | 'victory' | 'gameover'
      stageIndex: 0,
      stageTime: 0,
      worldTime: 0,
      score: 0,
      bestScore: loadBestScore(),
      maxTensionReached: 0,
      endReason: '',
      lastClearSummary: {
        time: 0,
        hullBonus: 0,
        totalScore: 0,
        stageName: '',
      },
      muted: false,
      shakeIntensity: 0,
      particles: [],
      floatingTexts: [],
      current: {
        vx: 0,
        vy: 0,
        gustFactor: 0,
        gustTimer: 0,
        gustActive: false,
      },
      barge: FH.Barge.create(WORLD.bargeStartX, WORLD.height / 2),
      capstan: FH.Capstan.create(WORLD.dockX + 54, WORLD.height / 2),
      hazards: [],
      tension: 0,
      overTensionTimer: 0,
      isHauling: false,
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
