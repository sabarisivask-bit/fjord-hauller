(function (FH) {
  'use strict';

  /**
   * Logical world coordinate space. The renderer scales this smoothly
   * to fill any viewport while preserving proportions.
   */
  const WORLD = {
    width: 1280,
    height: 720,
    channelTop: 128,
    channelBottom: 592,
    dockX: 1090,
    dockWidth: 190,
    bargeStartX: 150,
    bargeDockThresholdX: 1018,
    metersPerPixel: 1.0,
  };

  /**
   * Core physics and tension tuning constants.
   */
  const PHYSICS = {
    fixedDt: 1 / 60,
    maxFrameDt: 0.05,
    haulForce: 290,
    steerForce: 540,
    waterDragX: 2.15,
    waterDragY: 3.1,
    slackDriftFactor: 0.55,
    maxTension: 100,
    tensionBuildRate: 26,
    tensionCoolRate: 34,
    tensionGustMultiplier: 0.32,
    tensionSnapGrace: 0.25,
    warningTension: 72,
    dangerTension: 82,
    hitInvulnDuration: 1.15,
    bargeMaxHull: 3,
    bargeRadius: 28,
    maxSpeedX: 230,
    maxSpeedY: 220,
  };

  /**
   * Progressive fjord routes.
   * Hazard x/y values are authored in logical world coordinates.
   */
  const STAGES = [
    {
      id: 1,
      name: 'Quiet Inlet',
      baseCurrentX: -38,
      crossCurrentAmp: 22,
      crossCurrentFreq: 0.55,
      gustInterval: 6.5,
      gustStrength: 34,
      targetTime: 18,
      hazards: [
        { type: 'rock', x: 420, y: 230, radius: 34 },
        { type: 'rock', x: 560, y: 470, radius: 38 },
        { type: 'rock', x: 760, y: 310, radius: 30 },
        { type: 'ice', x: 640, y: 205, radius: 26, driftY: 34, speed: 0.9 },
      ],
    },
    {
      id: 2,
      name: 'Pine Narrows',
      baseCurrentX: -56,
      crossCurrentAmp: 40,
      crossCurrentFreq: 0.78,
      gustInterval: 5.0,
      gustStrength: 52,
      targetTime: 22,
      hazards: [
        { type: 'rock', x: 380, y: 195, radius: 36 },
        { type: 'rock', x: 390, y: 505, radius: 36 },
        { type: 'ice', x: 540, y: 355, radius: 28, driftY: 90, speed: 1.1 },
        { type: 'rock', x: 700, y: 240, radius: 32 },
        { type: 'log', x: 790, y: 465, radius: 26, driftY: 55, speed: 1.25 },
        { type: 'ice', x: 890, y: 265, radius: 24, driftY: 60, speed: 1.0 },
      ],
    },
    {
      id: 3,
      name: 'Storm Sound',
      baseCurrentX: -72,
      crossCurrentAmp: 58,
      crossCurrentFreq: 1.0,
      gustInterval: 4.1,
      gustStrength: 68,
      targetTime: 25,
      hazards: [
        { type: 'rock', x: 340, y: 345, radius: 34 },
        { type: 'ice', x: 470, y: 220, radius: 26, driftY: 75, speed: 1.3 },
        { type: 'rock', x: 520, y: 515, radius: 38 },
        { type: 'log', x: 645, y: 380, radius: 26, driftY: 95, speed: 1.35 },
        { type: 'rock', x: 745, y: 210, radius: 34 },
        { type: 'ice', x: 830, y: 460, radius: 28, driftY: 85, speed: 1.2 },
        { type: 'rock', x: 915, y: 330, radius: 30 },
      ],
    },
  ];

  const SCORING = {
    stageBase: 500,
    hullBonusEach: 150,
    timeBonusPerSec: 25,
    perfectTensionBonus: 120,
    bestScoreStorageKey: 'fjord_hauler_best_score',
  };

  FH.Config = {
    WORLD,
    PHYSICS,
    STAGES,
    SCORING,
  };
})(window.FjordHauler = window.FjordHauler || {});
