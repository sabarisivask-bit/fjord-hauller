(function (FH) {
  'use strict';

  const { PHYSICS, STAGES, DIFFICULTY_TIERS } = FH.Config;

  function renderStarsMarkup(count, max = 3) {
    let html = '';
    for (let i = 1; i <= max; i++) {
      html += i <= count ? '<span>★</span>' : '<span class="star-off">★</span>';
    }
    return html;
  }

  /**
   * Manages DOM HUD updates, 5-level route selector, and overlay transitions.
   */
  class HudController {
    constructor(eventBus, input) {
      this.eventBus = eventBus;
      this._resetConfirmTimer = 0;
      this._resetArmed = false;

      this.el = {
        hud: document.getElementById('hud'),
        controlsBar: document.getElementById('controls-bar'),
        stage: document.getElementById('hud-stage'),
        stageName: document.getElementById('hud-stage-name'),
        tier: document.getElementById('hud-tier'),
        distance: document.getElementById('hud-distance'),
        tries: document.getElementById('hud-tries'),
        tensionPct: document.getElementById('hud-tension-pct'),
        tensionFill: document.getElementById('hud-tension-fill'),
        tensionTrack: document.getElementById('hud-tension-track'),
        hullPips: document.querySelectorAll('#hud-hull .hull-pip'),
        score: document.getElementById('hud-score'),
        btnMute: document.getElementById('btn-mute'),
        btnPause: document.getElementById('btn-pause'),

        overlayLanding: document.getElementById('overlay-landing'),
        landingProgressText: document.getElementById('landing-progress-text'),
        btnLandingPlay: document.getElementById('btn-landing-play'),
        overlayMenu: document.getElementById('overlay-menu'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayStageClear: document.getElementById('overlay-stage-clear'),
        overlayEnd: document.getElementById('overlay-end'),

        progCompleted: document.getElementById('prog-completed'),
        progUnlocked: document.getElementById('prog-unlocked'),
        progStars: document.getElementById('prog-stars'),
        progBest: document.getElementById('prog-best'),
        progBarFill: document.getElementById('prog-bar-fill'),
        levelGrid: document.getElementById('level-grid'),
        selectedDesc: document.getElementById('selected-route-desc'),
        btnStart: document.getElementById('btn-start'),
        btnResetProgress: document.getElementById('btn-reset-progress'),

        clearTitle: document.getElementById('clear-title'),
        clearStars: document.getElementById('clear-stars'),
        clearUnlock: document.getElementById('clear-unlock'),
        clearTime: document.getElementById('clear-time'),
        clearRouteScore: document.getElementById('clear-route-score'),
        clearScore: document.getElementById('clear-score'),

        endEyebrow: document.getElementById('end-eyebrow'),
        endTitle: document.getElementById('end-title'),
        endStars: document.getElementById('end-stars'),
        endReason: document.getElementById('end-reason'),
        endStage: document.getElementById('end-stage'),
        endThirdLabel: document.getElementById('end-third-label'),
        endTries: document.getElementById('end-tries'),
        endBest: document.getElementById('end-best'),
        btnRetry: document.getElementById('btn-retry'),

        touchUp: document.getElementById('touch-up'),
        touchDown: document.getElementById('touch-down'),
        touchHaul: document.getElementById('touch-haul'),
      };

      this._lastMenuSignature = '';
      this._bindButtons(input);
    }

    _bindButtons(input) {
      const bindClick = (id, eventName) => {
        const node = document.getElementById(id);
        if (node) {
          node.addEventListener('click', () => this.eventBus.emit(eventName));
        }
      };

      bindClick('btn-landing-play', 'action:start-game');
      bindClick('btn-landing-routes', 'action:open-routes');
      bindClick('btn-menu-home', 'action:open-landing');
      bindClick('btn-start', 'action:start-game');
      bindClick('btn-resume', 'action:toggle-pause');
      bindClick('btn-restart-pause', 'action:restart-stage');
      bindClick('btn-menu-pause', 'action:return-menu');
      bindClick('btn-next-stage', 'action:next-stage');
      bindClick('btn-menu-clear', 'action:return-menu');
      bindClick('btn-retry', 'action:retry-stage');
      bindClick('btn-menu-end', 'action:return-menu');
      bindClick('btn-mute', 'action:toggle-mute');
      bindClick('btn-pause', 'action:toggle-pause');

      if (this.el.btnResetProgress) {
        this.el.btnResetProgress.addEventListener('click', () => this._handleResetClick());
      }

      input.bindHoldButton(this.el.touchUp, 'touchUp');
      input.bindHoldButton(this.el.touchDown, 'touchDown');
      input.bindHoldButton(this.el.touchHaul, 'touchHaul');
    }

    _handleResetClick() {
      if (!this._resetArmed) {
        this._resetArmed = true;
        this.el.btnResetProgress.textContent = 'Confirm Reset';
        window.clearTimeout(this._resetConfirmTimer);
        this._resetConfirmTimer = window.setTimeout(() => {
          this._resetArmed = false;
          this.el.btnResetProgress.textContent = 'Reset Progress';
        }, 3000);
        return;
      }

      this._resetArmed = false;
      window.clearTimeout(this._resetConfirmTimer);
      this.el.btnResetProgress.textContent = 'Reset Progress';
      this.eventBus.emit('action:reset-progress');
    }

    _renderMenu(state) {
      const progression = state.progression;
      const summary = FH.ProgressionSystem.getSummary(progression);
      const signature = JSON.stringify({
        selected: state.selectedStageIndex,
        best: state.bestScore,
        unlocked: progression.unlockedStageIndex,
        levels: progression.levels,
      });

      if (signature === this._lastMenuSignature) return;
      this._lastMenuSignature = signature;

      this.el.progCompleted.textContent = `${summary.completedCount} / ${summary.totalStages}`;
      this.el.progUnlocked.textContent = `${summary.unlockedCount} / ${summary.totalStages}`;
      this.el.progStars.textContent = `${summary.totalStars} / ${summary.maxStars}`;
      this.el.progBest.textContent = state.bestScore.toLocaleString();
      this.el.progBarFill.style.width = `${summary.progressPct}%`;

      this.el.levelGrid.innerHTML = '';

      STAGES.forEach((stage, index) => {
        const unlocked = FH.ProgressionSystem.isStageUnlocked(progression, index);
        const rec = FH.ProgressionSystem.getLevelRecord(progression, stage.id);
        const tier = DIFFICULTY_TIERS[stage.difficulty] || DIFFICULTY_TIERS.calm;
        const selected = index === state.selectedStageIndex;

        const card = document.createElement('button');
        card.type = 'button';
        card.setAttribute('role', 'listitem');
        card.className = 'level-card';
        if (selected) card.classList.add('selected');
        if (rec.completed) card.classList.add('completed');
        if (!unlocked) {
          card.classList.add('locked');
          card.disabled = true;
        }

        const numLabel = String(stage.id).padStart(2, '0');
        const starsHtml = unlocked
          ? `<div class="level-stars" aria-label="${rec.bestStars} of 3 stars">${renderStarsMarkup(rec.bestStars)}</div>`
          : `<div class="level-lock-note">🔒 Clear Route ${stage.unlockAfterStageId}</div>`;

        const metaHtml = unlocked
          ? `<span>${stage.maxTries} tries · ${stage.scoreMultiplier.toFixed(1)}× score</span>
             <span>${rec.bestTime !== null ? `Best ${rec.bestTime.toFixed(1)}s` : `${rec.attempts} attempts`}</span>`
          : `<span>${stage.maxTries} tries · ${stage.scoreMultiplier.toFixed(1)}× score</span>`;

        card.innerHTML = `
          <div>
            <div class="level-card-top">
              <span class="level-num">ROUTE ${numLabel}</span>
              <span class="tier-badge tier-${tier.key}">${tier.label}</span>
            </div>
            <div class="level-name" style="margin-top:6px;">${stage.name}</div>
          </div>
          <div class="level-meta">
            ${starsHtml}
            ${metaHtml}
          </div>
        `;

        if (unlocked) {
          card.addEventListener('click', () => {
            if (state.selectedStageIndex === index) {
              this.eventBus.emit('action:launch-stage', index);
            } else {
              this.eventBus.emit('action:select-stage', index);
            }
          });
        }

        this.el.levelGrid.appendChild(card);
      });

      const activeStage = STAGES[state.selectedStageIndex] || STAGES[0];
      const activeTier = DIFFICULTY_TIERS[activeStage.difficulty] || DIFFICULTY_TIERS.calm;
      this.el.selectedDesc.textContent = `${activeStage.name} (${activeTier.label}) — ${activeStage.description} Click again or press Launch.`;
      this.el.btnStart.textContent = `Launch Route ${activeStage.id}`;
    }

    sync(state) {
      const stage = STAGES[state.stageIndex] || STAGES[0];
      const tier = DIFFICULTY_TIERS[stage.difficulty] || DIFFICULTY_TIERS.calm;
      const showActiveHud = state.mode === 'playing' || state.mode === 'paused';

      this.el.hud.classList.toggle('hidden', !showActiveHud);
      this.el.controlsBar.classList.toggle('hidden', state.mode !== 'playing');

      this.el.overlayLanding.classList.toggle('hidden', state.mode !== 'landing');
      this.el.overlayMenu.classList.toggle('hidden', state.mode !== 'menu');
      this.el.overlayPause.classList.toggle('hidden', state.mode !== 'paused');
      this.el.overlayStageClear.classList.toggle('hidden', state.mode !== 'stage-clear');
      this.el.overlayEnd.classList.toggle(
        'hidden',
        state.mode !== 'gameover' && state.mode !== 'victory'
      );

      this.el.btnMute.textContent = state.muted ? '🔇' : '🔊';

      if (state.mode === 'landing') {
        const summary = FH.ProgressionSystem.getSummary(state.progression);
        if (summary.completedCount > 0) {
          this.el.landingProgressText.textContent = `${summary.completedCount}/${summary.totalStages} Routes Cleared · ${summary.totalStars}/${summary.maxStars} ★ · Best ${state.bestScore.toLocaleString()}`;
          this.el.btnLandingPlay.textContent = 'Continue Voyage';
        } else {
          this.el.landingProgressText.textContent = `5 Fjord Routes · ${STAGES[0].name} to ${STAGES[STAGES.length - 1].name}`;
          this.el.btnLandingPlay.textContent = 'Begin Voyage';
        }
      }

      if (state.mode === 'menu') {
        this._renderMenu(state);
      }

      // Active HUD values
      this.el.stage.textContent = `${state.stageIndex + 1} / ${STAGES.length}`;
      this.el.stageName.textContent = stage.name;
      this.el.tier.textContent = tier.label;
      this.el.tier.className = `tier-badge tier-${tier.key}`;
      this.el.distance.textContent = `${state.distanceMeters} m`;
      this.el.tries.textContent = `${state.triesRemaining} / ${state.maxTriesForStage}`;
      this.el.score.textContent = state.score.toLocaleString();

      const pct = Math.round(state.tension);
      this.el.tensionPct.textContent = `${pct}%`;
      this.el.tensionFill.style.width = `${pct}%`;
      this.el.tensionTrack.setAttribute('aria-valuenow', String(pct));
      this.el.tensionFill.classList.toggle(
        'warn',
        state.tension >= PHYSICS.warningTension && state.tension < PHYSICS.dangerTension
      );
      this.el.tensionFill.classList.toggle('danger', state.tension >= PHYSICS.dangerTension);

      this.el.hullPips.forEach((pip, idx) => {
        pip.classList.toggle('active', idx < state.hull);
      });

      // Stage clear overlay values
      if (state.mode === 'stage-clear') {
        const summary = state.lastClearSummary;
        this.el.clearTitle.textContent = `${summary.stageName} Cleared`;
        this.el.clearStars.innerHTML = renderStarsMarkup(summary.stars);
        this.el.clearTime.textContent = `${summary.time.toFixed(1)}s`;
        this.el.clearRouteScore.textContent = `+${summary.routeScore}`;
        this.el.clearScore.textContent = summary.totalScore.toLocaleString();

        if (summary.unlockedStageName) {
          this.el.clearUnlock.textContent = `Unlocked: ${summary.unlockedStageName}`;
          this.el.clearUnlock.classList.remove('hidden');
        } else {
          this.el.clearUnlock.classList.add('hidden');
        }
      }

      // End overlay values
      if (state.mode === 'victory') {
        const progSummary = FH.ProgressionSystem.getSummary(state.progression);
        this.el.endEyebrow.textContent = 'All 5 Routes Complete';
        this.el.endTitle.textContent = 'Master Hauler';
        this.el.endStars.innerHTML = renderStarsMarkup(state.lastClearSummary.stars);
        this.el.endStars.classList.remove('hidden');
        this.el.endReason.textContent = `Every fjord crossing cleared! Campaign Stars: ${progSummary.totalStars} / ${progSummary.maxStars}.`;
        this.el.endStage.textContent = `${STAGES.length} / ${STAGES.length}`;
        this.el.endThirdLabel.textContent = 'Total Score';
        this.el.endTries.textContent = state.score.toLocaleString();
        this.el.endBest.textContent = state.bestScore.toLocaleString();
        this.el.btnRetry.textContent = 'Replay Route 5';
      } else if (state.mode === 'gameover') {
        this.el.endEyebrow.textContent =
          state.triesRemaining > 0 ? 'Attempt Failed' : 'Out of Tries';
        this.el.endTitle.textContent =
          state.triesRemaining > 0 ? 'Haul Lost' : 'Route Failed';
        this.el.endStars.classList.add('hidden');
        this.el.endReason.textContent = state.endReason;
        this.el.endStage.textContent = `${state.stageIndex + 1} / ${STAGES.length}`;
        this.el.endThirdLabel.textContent = 'Tries Left';
        this.el.endTries.textContent = `${state.triesRemaining} / ${state.maxTriesForStage}`;
        this.el.endBest.textContent = state.bestScore.toLocaleString();
        this.el.btnRetry.textContent =
          state.triesRemaining > 0
            ? `Try Again (${state.triesRemaining} left)`
            : 'Restart Route';
      }
    }
  }

  FH.HudController = HudController;
})(window.FjordHauler = window.FjordHauler || {});
