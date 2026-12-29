(function (FH) {
  'use strict';

  const { WORLD, PHYSICS, STAGES } = FH.Config;

  /**
   * Main Game controller coordinating loop, state transitions, progression, audio, and UI.
   */
  class Game {
    constructor(canvas) {
      this.eventBus = new FH.EventBus();
      this.audio = new FH.AudioEngine();
      this.state = FH.State.createInitialState();
      this.state.muted = this.audio.muted;
      this.state.musicVolume = this.audio.musicVolume;
      this.state.sfxVolume = this.audio.sfxVolume;
      this.input = new FH.InputManager(canvas, this.eventBus);
      this.renderer = new FH.Renderer(canvas);
      this.hud = new FH.HudController(this.eventBus, this.input);

      this.loop = new FH.GameLoop({
        fixedDt: PHYSICS.fixedDt,
        maxFrameDt: PHYSICS.maxFrameDt,
        onUpdate: (dt) => this.update(dt),
        onRender: () => this.render(),
      });

      this._wireEvents();
      this.loadStage(this.state.selectedStageIndex, { preserveScore: false, resetTries: true, recordTry: false });
      this.state.mode = 'landing';
      this.hud.sync(this.state);
    }

    _wireEvents() {
      this.eventBus.on('action:open-landing', () => this.openLanding());
      this.eventBus.on('action:open-routes', () => this.openRoutes());
      this.eventBus.on('action:start-game', () => this.startSelectedStage());
      this.eventBus.on('action:select-stage', (index) => this.selectStage(index));
      this.eventBus.on('action:launch-stage', (index) => this.launchStage(index));
      this.eventBus.on('action:next-stage', () => this.advanceStage());
      this.eventBus.on('action:retry-stage', () => this.retryAfterFailure());
      this.eventBus.on('action:restart-stage', () => this.restartStage());
      this.eventBus.on('action:return-menu', () => this.returnToMenu());
      this.eventBus.on('action:reset-progress', () => this.resetProgress());
      this.eventBus.on('action:toggle-anchor', () => this.toggleAnchor());
      this.eventBus.on('action:toggle-gear', () => this.toggleGear());
      this.eventBus.on('action:set-gear', (gear) => this.setGear(gear));
      this.eventBus.on('action:set-scope', (scope) => this.setAnchorScope(scope));
      this.eventBus.on('action:toggle-scope', () => this.toggleAnchorScope());
      this.eventBus.on('action:toggle-pause', () => this.togglePause());
      this.eventBus.on('action:escape', () => this.handleEscape());
      this.eventBus.on('action:menu-nav', (dir) => this.navigateRoutes(dir));
      this.eventBus.on('action:toggle-mute', () => this.toggleMute());
      this.eventBus.on('action:set-music-volume', (v) => this.setMusicVolume(v));
      this.eventBus.on('action:set-sfx-volume', (v) => this.setSfxVolume(v));
      this.eventBus.on('action:test-audio', () => {
        this.audio.unlock();
        this.audio.playDockBell();
      });
      this.eventBus.on('action:confirm', () => this.handleConfirm());

      this.eventBus.on('stage:complete', () => this.handleStageComplete());
      this.eventBus.on('game:over', ({ reason }) => this.handleGameOver(reason));

      this.eventBus.on('audio:crank', (ratio) => this.audio.playCrankTick(ratio));
      this.eventBus.on('audio:combo', (level) => this.audio.playComboUp(level));
      this.eventBus.on('audio:brake', () => this.audio.playBrakeEase());
      this.eventBus.on('audio:bump', () => this.audio.playBump());
      this.eventBus.on('audio:gust', () => this.audio.playGustHorn());

      this.eventBus.on('combo:gust-survived', () => this.handleGustSurvived());

      this.eventBus.on('fx:splash', ({ x, y, count }) => this.spawnSplash(x, y, count));
      this.eventBus.on('fx:text', ({ x, y, text, color }) => this.spawnFloatingText(x, y, text, color));
    }

    start() {
      this.loop.start();
    }

    selectStage(index) {
      if (!FH.ProgressionSystem.isStageUnlocked(this.state.progression, index)) {
        return;
      }
      this.state.selectedStageIndex = index;
      this.loadStage(index, { preserveScore: false, resetTries: true, recordTry: false });
      this.hud.sync(this.state);
    }

    launchStage(index) {
      if (!FH.ProgressionSystem.isStageUnlocked(this.state.progression, index)) {
        return;
      }
      this.audio.unlock();
      this.state.selectedStageIndex = index;
      this.loadStage(index, { preserveScore: false, resetTries: true, recordTry: true });
      this.state.mode = 'playing';
      this.hud.sync(this.state);
    }

    startSelectedStage() {
      this.launchStage(this.state.selectedStageIndex);
    }

    loadStage(index, { preserveScore, resetTries, recordTry }) {
      const clampedIndex = Math.max(0, Math.min(STAGES.length - 1, index));
      const stage = STAGES[clampedIndex];
      const prevScore = preserveScore ? this.state.score : 0;

      this.state.stageIndex = clampedIndex;
      this.state.stageTime = 0;
      this.state.timeLimit = stage.targetTime + FH.Config.TIMER.baseExtraSeconds;
      this.state.timeRemaining = this.state.timeLimit;
      this.state.timeAddedTotal = 0;
      this.state.timeBonusFlashTimer = 0;
      this.state.lastTimeAdded = 0;
      this.state.score = prevScore;
      this.state.hull = PHYSICS.bargeMaxHull;
      this.state.maxTriesForStage = stage.maxTries;
      if (resetTries) {
        this.state.triesRemaining = stage.maxTries;
      }
      this.state.tension = 0;
      this.state.overTensionTimer = 0;
      this.state.maxTensionReached = 0;
      this.state.combo = 0;
      this.state.comboMultiplier = 1.0;
      this.state.comboTimer = 0;
      this.state.comboProgress = 0;
      this.state.comboPointsEarned = 0;
      this.state.bestCombo = 0;
      this.state.overSweetTimer = 0;
      this.state.comboFlashTimer = 0;
      if (!preserveScore) {
        this.state.routeStreak = 0;
      }
      this.state.isHauling = false;
      this.state.isBraking = false;
      this.state.capstanGear = 'low';
      this.state.anchor = {
        status: 'stowed',
        progress: 0,
        scope: 'short',
        x: WORLD.bargeStartX + 36,
        y: WORLD.height / 2,
        strain: 0,
      };
      this.state.endReason = '';
      this.state.particles = [];
      this.state.floatingTexts = [];
      this.state.shakeIntensity = 0;

      if (recordTry) {
        FH.ProgressionSystem.recordAttempt(this.state.progression, stage.id);
      }

      this.state.current = {
        vx: stage.baseCurrentX,
        vy: 0,
        localVx: 0,
        localVy: 0,
        localTorque: 0,
        localDragBonus: 0,
        gustFactor: 0,
        gustTimer: 0,
        gustActive: false,
      };
      this.state.currentZones = FH.WavesSystem.createZonesFromStage(stage);

      this.state.barge = FH.Barge.create(WORLD.bargeStartX, WORLD.height / 2);
      this.state.capstan = FH.Capstan.create(WORLD.dockX + 54, WORLD.height / 2);

      // Initialize paid-out chain length slightly slack so hauling visibly takes up catenary sag
      const bow = FH.Barge.getBowAnchor(this.state.barge);
      const anchorPt = FH.Capstan.getRopeAnchor(this.state.capstan);
      const initialSpan = Math.hypot(anchorPt.x - bow.x, anchorPt.y - bow.y);
      this.state.chainSpan = initialSpan;
      this.state.chainLength = initialSpan + PHYSICS.chain.startSlack;
      this.state.chainSlack = PHYSICS.chain.startSlack;
      this.state.chainStretch = 0;

      this.state.hazards = stage.hazards.map((def, i) => FH.Hazard.createFromDef(def, i));
      this.state.distanceMeters = Math.max(
        0,
        Math.round((WORLD.bargeDockThresholdX - WORLD.bargeStartX) * WORLD.metersPerPixel)
      );
    }

    advanceStage() {
      this.audio.unlock();
      const nextIndex = this.state.stageIndex + 1;
      if (nextIndex < STAGES.length && FH.ProgressionSystem.isStageUnlocked(this.state.progression, nextIndex)) {
        this.state.selectedStageIndex = nextIndex;
        this.loadStage(nextIndex, { preserveScore: true, resetTries: true, recordTry: true });
        this.state.mode = 'playing';
        this.hud.sync(this.state);
      } else {
        this.state.mode = 'victory';
        this.hud.sync(this.state);
      }
    }

    retryAfterFailure() {
      this.audio.unlock();
      const hasTriesLeft = this.state.triesRemaining > 0;
      this.loadStage(this.state.stageIndex, {
        preserveScore: this.state.stageIndex > 0,
        resetTries: !hasTriesLeft,
        recordTry: true,
      });
      this.state.mode = 'playing';
      this.hud.sync(this.state);
    }

    restartStage() {
      if (this.state.mode === 'menu') return;
      this.audio.unlock();
      this.loadStage(this.state.stageIndex, {
        preserveScore: this.state.stageIndex > 0,
        resetTries: true,
        recordTry: true,
      });
      this.state.mode = 'playing';
      this.hud.sync(this.state);
    }

    openLanding() {
      this.state.mode = 'landing';
      this.hud.sync(this.state);
    }

    openRoutes() {
      this.state.mode = 'menu';
      this.hud.sync(this.state);
    }

    returnToMenu() {
      this.state.selectedStageIndex = Math.min(
        this.state.stageIndex,
        this.state.progression.unlockedStageIndex
      );
      this.loadStage(this.state.selectedStageIndex, {
        preserveScore: false,
        resetTries: true,
        recordTry: false,
      });
      this.state.mode = 'menu';
      this.hud.sync(this.state);
    }

    resetProgress() {
      this.state.progression = FH.ProgressionSystem.reset();
      this.state.bestScore = 0;
      FH.State.saveBestScore(0);
      this.state.selectedStageIndex = 0;
      this.loadStage(0, { preserveScore: false, resetTries: true, recordTry: false });
      this.hud.sync(this.state);
    }

    toggleAnchor() {
      if (this.state.mode !== 'playing') return;
      this.audio.unlock();
      const anchor = this.state.anchor;
      const bow = FH.Barge.getBowAnchor(this.state.barge);

      if (anchor.status === 'stowed' || anchor.status === 'raising') {
        anchor.status = 'dropping';
        if (anchor.progress <= 0.05) {
          anchor.x = bow.x;
          anchor.y = bow.y;
        }
        this.audio.playAnchorDrop();
        this.spawnFloatingText(this.state.barge.x, this.state.barge.y - 36, 'DROPPING', '#8fd2f4');
      } else {
        anchor.status = 'raising';
        this.audio.playAnchorRaise();
        this.spawnFloatingText(this.state.barge.x, this.state.barge.y - 36, 'HEAVING UP', '#e6b36a');
      }
      this.hud.sync(this.state);
    }

    setGear(gearKey) {
      if (this.state.mode !== 'playing') return;
      if (!PHYSICS.gears[gearKey] || this.state.capstanGear === gearKey) return;
      this.audio.unlock();
      this.state.capstanGear = gearKey;
      this.audio.playGearShift(gearKey === 'high');
      this.spawnFloatingText(
        this.state.capstan.x - 10,
        this.state.capstan.y - 60,
        gearKey === 'high' ? 'HIGH GEAR' : 'LOW GEAR',
        gearKey === 'high' ? '#f6d071' : '#7ee3c4'
      );
      this.hud.sync(this.state);
    }

    toggleGear() {
      const next = this.state.capstanGear === 'low' ? 'high' : 'low';
      this.setGear(next);
    }

    setAnchorScope(scopeKey) {
      if (this.state.mode !== 'playing') return;
      if (!PHYSICS.anchor.scopes[scopeKey] || this.state.anchor.scope === scopeKey) return;
      this.audio.unlock();
      this.state.anchor.scope = scopeKey;
      this.audio.playScopeChange();
      this.spawnFloatingText(
        this.state.barge.x,
        this.state.barge.y - 42,
        scopeKey === 'long' ? 'LONG CHAIN' : 'SHORT CHAIN',
        '#c2e6f2'
      );
      this.hud.sync(this.state);
    }

    toggleAnchorScope() {
      const next = this.state.anchor.scope === 'short' ? 'long' : 'short';
      this.setAnchorScope(next);
    }

    togglePause() {
      if (this.state.mode === 'playing') {
        this.state.mode = 'paused';
      } else if (this.state.mode === 'paused') {
        this.state.mode = 'playing';
      }
      this.hud.sync(this.state);
    }

    toggleMute() {
      this.audio.unlock();
      this.state.muted = this.audio.toggleMute();
      this.hud.sync(this.state);
    }

    setMusicVolume(val) {
      this.audio.unlock();
      this.audio.setMusicVolume(val);
      this.state.musicVolume = this.audio.musicVolume;
      this.hud.sync(this.state);
    }

    setSfxVolume(val) {
      this.audio.unlock();
      this.audio.setSfxVolume(val);
      this.state.sfxVolume = this.audio.sfxVolume;
      this.hud.sync(this.state);
    }

    handleEscape() {
      if (this.state.mode === 'menu') {
        this.openLanding();
      } else {
        this.togglePause();
      }
    }

    navigateRoutes(direction) {
      if (this.state.mode !== 'menu') return;
      const unlockedIndexes = [];
      for (let i = 0; i < STAGES.length; i++) {
        if (FH.ProgressionSystem.isStageUnlocked(this.state.progression, i)) {
          unlockedIndexes.push(i);
        }
      }
      if (unlockedIndexes.length <= 1) return;
      const pos = unlockedIndexes.indexOf(this.state.selectedStageIndex);
      const nextPos = (pos + direction + unlockedIndexes.length) % unlockedIndexes.length;
      this.selectStage(unlockedIndexes[nextPos]);
    }

    handleConfirm() {
      if (this.state.mode === 'landing' || this.state.mode === 'menu') {
        this.startSelectedStage();
      } else if (this.state.mode === 'gameover') {
        this.retryAfterFailure();
      } else if (this.state.mode === 'victory') {
        this.returnToMenu();
      } else if (this.state.mode === 'stage-clear') {
        this.advanceStage();
      }
    }

    handleStageComplete() {
      if (this.state.mode !== 'playing') return;
      const stage = STAGES[this.state.stageIndex];
      FH.ScoringSystem.applyStageComplete(this.state, stage);
      this.audio.playDockBell();

      if (this.state.stageIndex + 1 >= STAGES.length) {
        this.state.mode = 'victory';
      } else {
        this.state.mode = 'stage-clear';
      }
      this.hud.sync(this.state);
    }

    handleGustSurvived() {
      if (this.state.mode !== 'playing') return;
      const isAnchored = this.state.anchor.status === 'set';
      if (this.state.tension < PHYSICS.maxTension - 6 && (this.state.isHauling || isAnchored)) {
        FH.ComboSystem.award(
          this.state,
          isAnchored ? 'HELD GUST!' : 'GUST RIDE!',
          FH.Config.COMBO.baseGustPoints,
          this.eventBus
        );
      }
    }

    handleGameOver(reason) {
      if (this.state.mode !== 'playing') return;
      this.state.routeStreak = 0;
      FH.ComboSystem.breakCombo(this.state, '', null);
      this.state.triesRemaining = Math.max(0, this.state.triesRemaining - 1);
      this.state.endReason =
        this.state.triesRemaining > 0
          ? `${reason} (${this.state.triesRemaining} ${this.state.triesRemaining === 1 ? 'try' : 'tries'} left on this route.)`
          : `${reason} All tries used for this route.`;
      this.state.shakeIntensity = 16;
      this.audio.playSnap();

      if (this.state.score > this.state.bestScore) {
        this.state.bestScore = this.state.score;
        this.state.progression.bestScore = this.state.bestScore;
        FH.ProgressionSystem.save(this.state.progression);
        FH.State.saveBestScore(this.state.bestScore);
      }
      this.state.mode = 'gameover';
      this.hud.sync(this.state);
    }

    spawnSplash(x, y, count = 10) {
      const maxParticles = 60;
      const room = Math.max(0, maxParticles - this.state.particles.length);
      const actualCount = Math.min(count, room);
      for (let i = 0; i < actualCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 120;
        const life = 0.35 + Math.random() * 0.35;
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 3.5,
          life,
          maxLife: life,
        });
      }
    }

    spawnFloatingText(x, y, text, color) {
      this.state.floatingTexts.push({
        x,
        y,
        text,
        color: color || '#e8f1f2',
        life: 0.95,
        maxLife: 0.95,
      });
    }

    updateEffects(dt) {
      if (this.state.shakeIntensity > 0) {
        this.state.shakeIntensity = Math.max(0, this.state.shakeIntensity - dt * 32);
      }

      for (let i = this.state.particles.length - 1; i >= 0; i--) {
        const p = this.state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.max(0, 1 - dt * 4);
        p.vy *= Math.max(0, 1 - dt * 4);
        p.life -= dt;
        if (p.life <= 0) {
          this.state.particles.splice(i, 1);
        }
      }

      for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.state.floatingTexts[i];
        ft.y -= dt * 38;
        ft.life -= dt;
        if (ft.life <= 0) {
          this.state.floatingTexts.splice(i, 1);
        }
      }
    }

    update(dt) {
      this.state.worldTime += dt;
      this.updateEffects(dt);

      // Gently animate water & hazards behind landing/menu overlays for atmosphere
      if (this.state.mode === 'landing' || this.state.mode === 'menu') {
        FH.Hazard.update(this.state.hazards, this.state.worldTime, dt);
        return;
      }

      if (this.state.mode !== 'playing') {
        return;
      }

      this.state.stageTime += dt;
      if (this.state.timeBonusFlashTimer > 0) {
        this.state.timeBonusFlashTimer = Math.max(0, this.state.timeBonusFlashTimer - dt);
      }
      this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);
      if (this.state.timeRemaining <= 0) {
        this.handleGameOver('Time Expired! Build clean haul combos to extend the clock.');
        return;
      }

      const stage = STAGES[this.state.stageIndex];
      const inputSnapshot = this.input.getSnapshot();

      FH.WavesSystem.updateCurrent(this.state, stage, dt, this.eventBus);
      FH.Hazard.update(this.state.hazards, this.state.worldTime, dt);
      FH.PhysicsSystem.step(this.state, inputSnapshot, dt, this.eventBus);
      if (this.state.mode === 'playing') {
        FH.ComboSystem.update(this.state, dt, this.eventBus);
        // Subtle fairlead friction sparks when hauling under high tension
        if (this.state.isHauling && this.state.tension > 76 && Math.random() < 0.28) {
          this.spawnSplash(this.state.capstan.x - 34, this.state.capstan.y + (Math.random() - 0.5) * 20, 1);
        }
      }

      this.hud.sync(this.state);
    }

    render() {
      this.renderer.render(this.state);
    }
  }

  FH.Game = Game;
})(window.FjordHauler = window.FjordHauler || {});
