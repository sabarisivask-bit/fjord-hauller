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
    steerForce: 520,
    waterDragX: 1.65,
    waterDragY: 4.15,
    hullMass: 1.45,
    rudderTorque: 5.8,
    bowAlignTorque: 0.0085,
    angularDrag: 4.2,
    slackDriftFactor: 0.35,
    maxTension: 100,
    tensionBuildRate: 26,
    tensionCoolRate: 34,
    tensionGustMultiplier: 0.32,
    tensionSnapGrace: 0.32,
    warningTension: 72,
    dangerTension: 84,
    brakeCoolRate: 78,
    brakeDriftFactor: 0.55,
    hitInvulnDuration: 1.15,
    bargeMaxHull: 3,
    bargeRadius: 28,
    maxSpeedX: 230,
    maxSpeedY: 220,
    chain: {
      stiffness: 21,
      damping: 3.1,
      snapAccel: 560,
      minLength: 38,
      startSlack: 10,
      maxExtraSlack: 85,
      payOutSpeed: 155,
      sagMultiplier: 1.45,
      maxSag: 58,
      catenaryWeightPull: 16,
    },
    gears: {
      low: { key: 'low', label: 'LOW', haulMult: 0.92, reelSpeed: 92, tensionMult: 0.88, spinSpeed: 3.8 },
      high: { key: 'high', label: 'HIGH', haulMult: 1.34, reelSpeed: 138, tensionMult: 1.12, spinSpeed: 7.2 },
    },
    anchor: {
      raiseDuration: 0.55,
      dropDuration: 0.28,
      holdDragBonus: 7.5,
      chainHaulTensionMult: 1.75,
      chainStrainBuild: 44,
      chainStrainCool: 36,
      scopes: {
        short: { key: 'short', label: 'SHORT', radius: 22, springK: 14, strainMult: 1.25 },
        long: { key: 'long', label: 'LONG', radius: 62, springK: 7.5, strainMult: 0.78 },
      },
    },
  };

  /**
   * Difficulty tier metadata used by HUD badges and route cards.
   */
  const DIFFICULTY_TIERS = {
    calm: { key: 'calm', label: 'Calm', rank: 1 },
    steady: { key: 'steady', label: 'Steady', rank: 2 },
    brisk: { key: 'brisk', label: 'Brisk', rank: 3 },
    rough: { key: 'rough', label: 'Rough', rank: 4 },
    tempest: { key: 'tempest', label: 'Tempest', rank: 5 },
  };

  /**
   * 5 progressive fjord routes with difficulty tiers, tries allowance,
   * unlock requirements, physics scaling, and curated hazard layouts.
   * Channel usable Y range for barge center is roughly [164, 556].
   */
  const STAGES = [
    {
      id: 1,
      name: 'Quiet Inlet',
      description: 'Sheltered morning waters with wide rock clearances.',
      difficulty: 'calm',
      maxTries: 5,
      scoreMultiplier: 1.0,
      tensionBuildMultiplier: 0.88,
      baseCurrentX: -36,
      crossCurrentAmp: 20,
      crossCurrentFreq: 0.52,
      gustInterval: 6.8,
      gustStrength: 30,
      targetTime: 18,
      starTimes: { twoStar: 24, threeStar: 17 },
      unlockAfterStageId: null,
      currentZones: [
        { type: 'jet', x: 520, y: 310, width: 210, height: 110, vx: -42, vy: 28, driftX: 45, driftY: 35, speed: 0.45 },
      ],
      hazards: [
        { type: 'rock', x: 420, y: 230, radius: 34 },
        { type: 'rock', x: 560, y: 475, radius: 36 },
        { type: 'rock', x: 760, y: 315, radius: 30 },
        { type: 'ice', x: 640, y: 205, radius: 24, driftX: 28, driftY: 38, speed: 0.85, rotSpeed: 0.35 },
      ],
    },
    {
      id: 2,
      name: 'Pine Narrows',
      description: 'Steady currents weave between shoals and drifting ice.',
      difficulty: 'steady',
      maxTries: 4,
      scoreMultiplier: 1.2,
      tensionBuildMultiplier: 1.0,
      baseCurrentX: -50,
      crossCurrentAmp: 34,
      crossCurrentFreq: 0.72,
      gustInterval: 5.5,
      gustStrength: 44,
      targetTime: 21,
      starTimes: { twoStar: 27, threeStar: 20 },
      unlockAfterStageId: 1,
      currentZones: [
        { type: 'jet', x: 460, y: 260, width: 220, height: 105, vx: -55, vy: 42, driftX: 60, driftY: 45, speed: 0.55 },
        { type: 'eddy', x: 760, y: 400, radius: 68, spin: 1.2, pull: 34, driftX: 35, driftY: 50, speed: 0.6 },
      ],
      hazards: [
        { type: 'rock', x: 370, y: 200, radius: 34 },
        { type: 'rock', x: 385, y: 505, radius: 34 },
        { type: 'ice', x: 540, y: 355, radius: 26, driftX: 42, driftY: 82, speed: 1.05, rotSpeed: -0.45 },
        { type: 'rock', x: 705, y: 245, radius: 32 },
        { type: 'log', x: 800, y: 465, radius: 24, driftY: 48, speed: 1.15 },
      ],
    },
    {
      id: 3,
      name: 'Glacier Bend',
      description: 'Active pack ice shifts across brisk cross-winds.',
      difficulty: 'brisk',
      maxTries: 4,
      scoreMultiplier: 1.45,
      tensionBuildMultiplier: 1.1,
      baseCurrentX: -62,
      crossCurrentAmp: 46,
      crossCurrentFreq: 0.88,
      gustInterval: 4.8,
      gustStrength: 56,
      targetTime: 23,
      starTimes: { twoStar: 30, threeStar: 22 },
      unlockAfterStageId: 2,
      currentZones: [
        { type: 'jet', x: 420, y: 390, width: 230, height: 110, vx: -65, vy: -48, driftX: 70, driftY: 55, speed: 0.65 },
        { type: 'eddy', x: 640, y: 250, radius: 74, spin: -1.4, pull: 44, driftX: 45, driftY: 60, speed: 0.7 },
        { type: 'icefield', x: 820, y: 380, radius: 80, dragBonus: 2.2, driftX: 30, driftY: 45, speed: 0.4 },
      ],
      hazards: [
        { type: 'ice', x: 355, y: 305, radius: 26, driftX: 38, driftY: 92, speed: 1.15, rotSpeed: 0.42 },
        { type: 'rock', x: 475, y: 495, radius: 34 },
        { type: 'rock', x: 565, y: 205, radius: 34 },
        { type: 'ice', x: 675, y: 360, radius: 28, driftX: 48, driftY: 88, speed: 1.25, rotSpeed: -0.52 },
        { type: 'log', x: 790, y: 235, radius: 25, driftY: 54, speed: 1.2 },
        { type: 'ice', x: 900, y: 455, radius: 26, driftX: 34, driftY: 62, speed: 1.1, rotSpeed: 0.38 },
      ],
    },
    {
      id: 4,
      name: 'Storm Sound',
      description: 'Heavy gusts spike hawser tension through tight timber lanes.',
      difficulty: 'rough',
      maxTries: 3,
      scoreMultiplier: 1.7,
      tensionBuildMultiplier: 1.2,
      baseCurrentX: -72,
      crossCurrentAmp: 56,
      crossCurrentFreq: 1.0,
      gustInterval: 4.1,
      gustStrength: 68,
      targetTime: 25,
      starTimes: { twoStar: 32, threeStar: 24 },
      unlockAfterStageId: 3,
      currentZones: [
        { type: 'jet', x: 390, y: 250, width: 240, height: 115, vx: -78, vy: 56, driftX: 80, driftY: 65, speed: 0.75 },
        { type: 'eddy', x: 620, y: 430, radius: 80, spin: 1.6, pull: 52, driftX: 55, driftY: 65, speed: 0.8 },
        { type: 'icefield', x: 810, y: 290, radius: 85, dragBonus: 2.6, driftX: 40, driftY: 55, speed: 0.5 },
      ],
      hazards: [
        { type: 'rock', x: 335, y: 350, radius: 34 },
        { type: 'ice', x: 465, y: 215, radius: 26, driftX: 45, driftY: 70, speed: 1.3, rotSpeed: 0.55 },
        { type: 'rock', x: 515, y: 515, radius: 36 },
        { type: 'log', x: 640, y: 375, radius: 26, driftY: 90, speed: 1.35 },
        { type: 'rock', x: 745, y: 210, radius: 32 },
        { type: 'ice', x: 830, y: 465, radius: 26, driftX: 52, driftY: 78, speed: 1.25, rotSpeed: -0.6 },
        { type: 'rock', x: 915, y: 325, radius: 28 },
      ],
    },
    {
      id: 5,
      name: 'Iron Maelstrom',
      description: 'Relentless gale currents and converging hazards test master crews.',
      difficulty: 'tempest',
      maxTries: 3,
      scoreMultiplier: 2.0,
      tensionBuildMultiplier: 1.3,
      baseCurrentX: -82,
      crossCurrentAmp: 66,
      crossCurrentFreq: 1.14,
      gustInterval: 3.5,
      gustStrength: 78,
      targetTime: 28,
      starTimes: { twoStar: 36, threeStar: 26 },
      unlockAfterStageId: 4,
      currentZones: [
        { type: 'jet', x: 360, y: 350, width: 250, height: 120, vx: -92, vy: -64, driftX: 90, driftY: 75, speed: 0.85 },
        { type: 'eddy', x: 590, y: 240, radius: 84, spin: -1.8, pull: 60, driftX: 65, driftY: 70, speed: 0.9 },
        { type: 'eddy', x: 780, y: 450, radius: 82, spin: 1.8, pull: 58, driftX: 60, driftY: 65, speed: 0.85 },
        { type: 'icefield', x: 690, y: 345, radius: 90, dragBonus: 3.0, driftX: 45, driftY: 60, speed: 0.55 },
      ],
      hazards: [
        { type: 'rock', x: 325, y: 215, radius: 32 },
        { type: 'rock', x: 335, y: 495, radius: 32 },
        { type: 'ice', x: 450, y: 355, radius: 26, driftX: 58, driftY: 95, speed: 1.45, rotSpeed: 0.65 },
        { type: 'log', x: 565, y: 245, radius: 25, driftY: 74, speed: 1.4 },
        { type: 'rock', x: 655, y: 485, radius: 34 },
        { type: 'ice', x: 745, y: 335, radius: 26, driftX: 62, driftY: 92, speed: 1.5, rotSpeed: -0.7 },
        { type: 'log', x: 840, y: 220, radius: 24, driftY: 60, speed: 1.45 },
        { type: 'rock', x: 920, y: 430, radius: 28 },
      ],
    },
  ];

  const SCORING = {
    stageBase: 500,
    hullBonusEach: 150,
    timeBonusPerSec: 25,
    perfectTensionBonus: 120,
    bestScoreStorageKey: 'fjord_hauler_best_score',
    progressionStorageKey: 'fjord_hauler_progression_v1',
  };

  const TIMER = {
    baseExtraSeconds: 12,
    warningThreshold: 10,
    dangerThreshold: 5,
    maxTimeCapBonus: 15,
  };

  const COMBO = {
    haulInterval: 2.0, // seconds of clean taut hauling per +1 combo
    decayWindow: 4.5, // seconds before idle combo expires
    sweetMinTension: 18,
    sweetMaxTension: 88,
    overTensionBreakTime: 0.45,
    baseHaulPoints: 40,
    baseGustPoints: 65,
    routeStreakBonusEach: 120,
    timeBonusBase: 1.5,
    timeBonusPerTier: 0.5,
    maxTimeBonusPerAward: 3.5,
    tiers: [
      { min: 0, mult: 1.0, label: '1.0×' },
      { min: 2, mult: 1.25, label: '1.25×' },
      { min: 4, mult: 1.5, label: '1.5×' },
      { min: 6, mult: 2.0, label: '2.0×' },
      { min: 9, mult: 2.5, label: '2.5×' },
    ],
  };

  FH.Config = {
    WORLD,
    PHYSICS,
    DIFFICULTY_TIERS,
    STAGES,
    SCORING,
    TIMER,
    COMBO,
  };
})(window.FjordHauler = window.FjordHauler || {});
