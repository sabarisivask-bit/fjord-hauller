(function (FH) {
  'use strict';

  const { WORLD, PHYSICS, STAGES, DIFFICULTY_TIERS } = FH.Config;

  const STAR_PATH =
    'M12 2.4l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.28l-5.84 3.08 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z';
  const LOCK_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  function renderSvgStars(count, max = 3) {
    let html = '<span class="svg-stars">';
    for (let i = 1; i <= max; i++) {
      const cls = i <= count ? 'star-on' : 'star-off';
      html += `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${cls}" d="${STAR_PATH}"/></svg>`;
    }
    html += '</span>';
    return html;
  }

  function renderStarsMarkup(count, max = 3) {
    let html = '';
    for (let i = 1; i <= max; i++) {
      html += i <= count ? '<span>★</span>' : '<span class="star-off">★</span>';
    }
    return html;
  }

  /**
   * Builds a miniature SVG schematic of the route's actual fjord hazard layout.
   */
  function buildRoutePreviewSvg(stage) {
    const vbW = 240;
    const vbH = 76;
    const scaleX = vbW / WORLD.width;
    const scaleY = vbH / WORLD.height;
    const dockX = Math.round(WORLD.dockX * scaleX);
    const startX = Math.round(WORLD.bargeStartX * scaleX);
    const midY = Math.round(vbH * 0.5);

    const hazardNodes = stage.hazards
      .map((h) => {
        const cx = (h.x * scaleX).toFixed(1);
        const cy = (h.y * scaleY).toFixed(1);
        const r = Math.max(2.6, h.radius * scaleX * 1.1).toFixed(1);
        if (h.type === 'ice') {
          return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#bfe4f0" opacity="0.9"/>`;
        }
        if (h.type === 'log') {
          return `<rect x="${(cx - 2.2).toFixed(1)}" y="${(cy - r * 1.4).toFixed(1)}" width="4.4" height="${(r * 2.8).toFixed(1)}" rx="2" fill="#9a683c"/>`;
        }
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#364650" stroke="#768b96" stroke-width="0.9"/>`;
      })
      .join('');

    return `
      <svg viewBox="0 0 ${vbW} ${vbH}" preserveAspectRatio="none" aria-hidden="true">
        <line x1="${startX}" y1="${midY}" x2="${dockX}" y2="${midY}" stroke="rgba(226,204,158,0.34)" stroke-width="1.2" stroke-dasharray="4 4"/>
        <rect x="${dockX}" y="9" width="${vbW - dockX}" height="${vbH - 18}" fill="#7d4f2c" opacity="0.9"/>
        ${hazardNodes}
        <circle cx="${startX}" cy="${midY}" r="3.4" fill="#e6b36a"/>
        <circle cx="${dockX + 8}" cy="${midY}" r="3.6" fill="#f5d287"/>
      </svg>
    `;
  }

  /**
   * Manages DOM HUD updates, professional level selection screen, and overlays.
   */
  class HudController {
    constructor(eventBus, input) {
      this.eventBus = eventBus;
      this._resetConfirmTimer = 0;
      this._resetArmed = false;
      this._lockFeedbackTimer = 0;

      this.el = {
        hud: document.getElementById('hud'),
        controlsBar: document.getElementById('controls-bar'),
        stage: document.getElementById('hud-stage'),
        stageName: document.getElementById('hud-stage-name'),
        tier: document.getElementById('hud-tier'),
        distance: document.getElementById('hud-distance'),
        progressPct: document.getElementById('hud-progress-pct'),
        progressTrack: document.getElementById('hud-progress-track'),
        progressFill: document.getElementById('hud-progress-fill'),
        progressMarker: document.getElementById('hud-progress-marker'),
        chainOut: document.getElementById('hud-chain-out'),
        tries: document.getElementById('hud-tries'),
        timerCard: document.getElementById('hud-timer-card'),
        timerVal: document.getElementById('hud-timer'),
        timerBonus: document.getElementById('hud-timer-bonus'),
        tensionPct: document.getElementById('hud-tension-pct'),
        tensionFill: document.getElementById('hud-tension-fill'),
        tensionTrack: document.getElementById('hud-tension-track'),
        gearPill: document.getElementById('hud-gear-pill'),
        anchorPill: document.getElementById('hud-anchor-pill'),
        chainRow: document.getElementById('hud-chain-row'),
        chainFill: document.getElementById('hud-chain-fill'),
        scopeLabel: document.getElementById('hud-scope-label'),
        hullPips: document.querySelectorAll('#hud-hull .hull-pip'),
        comboCard: document.getElementById('hud-combo-card'),
        comboVal: document.getElementById('hud-combo-val'),
        comboMult: document.getElementById('hud-combo-mult'),
        comboFill: document.getElementById('hud-combo-fill'),
        score: document.getElementById('hud-score'),
        btnMute: document.getElementById('btn-mute'),
        btnAudioMenu: document.getElementById('btn-audio-menu'),
        audioPopover: document.getElementById('audio-popover'),
        btnAudioClose: document.getElementById('btn-audio-close'),
        sliderMusic: document.getElementById('slider-music'),
        valMusic: document.getElementById('val-music'),
        sliderSfx: document.getElementById('slider-sfx'),
        valSfx: document.getElementById('val-sfx'),
        btnAudioMuteAll: document.getElementById('btn-audio-mute-all'),
        btnAudioTest: document.getElementById('btn-audio-test'),
        btnPause: document.getElementById('btn-pause'),

        overlayLanding: document.getElementById('overlay-landing'),
        landingProgressText: document.getElementById('landing-progress-text'),
        btnLandingPlay: document.getElementById('btn-landing-play'),
        overlayMenu: document.getElementById('overlay-menu'),
        overlayStats: document.getElementById('overlay-stats'),
        dashBestScore: document.getElementById('dash-best-score'),
        dashCleared: document.getElementById('dash-cleared'),
        dashStars: document.getElementById('dash-stars'),
        dashAttempts: document.getElementById('dash-attempts'),
        dashTableBody: document.getElementById('dash-table-body'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayStageClear: document.getElementById('overlay-stage-clear'),
        overlayEnd: document.getElementById('overlay-end'),

        progCompleted: document.getElementById('prog-completed'),
        progUnlocked: document.getElementById('prog-unlocked'),
        progStars: document.getElementById('prog-stars'),
        progBest: document.getElementById('prog-best'),
        progBarFill: document.getElementById('prog-bar-fill'),
        progPctLabel: document.getElementById('prog-pct-label'),
        routeStepper: document.getElementById('route-stepper'),
        levelGrid: document.getElementById('level-grid'),
        lockFeedback: document.getElementById('lock-feedback'),
        btnStart: document.getElementById('btn-start'),
        btnResetProgress: document.getElementById('btn-reset-progress'),

        inspRouteNum: document.getElementById('insp-route-num'),
        inspTierBadge: document.getElementById('insp-tier-badge'),
        inspTitle: document.getElementById('insp-title'),
        inspDesc: document.getElementById('insp-desc'),
        inspDiffLabel: document.getElementById('insp-diff-label'),
        inspDiffBars: document.getElementById('insp-diff-bars'),
        inspCurrent: document.getElementById('insp-current'),
        inspGust: document.getElementById('insp-gust'),
        inspTension: document.getElementById('insp-tension'),
        inspHazards: document.getElementById('insp-hazards'),
        inspTries: document.getElementById('insp-tries'),
        inspMult: document.getElementById('insp-mult'),
        inspStar2: document.getElementById('insp-star-2'),
        inspStar3: document.getElementById('insp-star-3'),
        inspRecTime: document.getElementById('insp-rec-time'),
        inspRecScore: document.getElementById('insp-rec-score'),
        inspRecAttempts: document.getElementById('insp-rec-attempts'),

        clearTitle: document.getElementById('clear-title'),
        clearGrade: document.getElementById('clear-grade'),
        clearRatingTitle: document.getElementById('clear-rating-title'),
        clearStars: document.getElementById('clear-stars'),
        clearUnlock: document.getElementById('clear-unlock'),
        clearBBase: document.getElementById('clear-b-base'),
        clearBTime: document.getElementById('clear-b-time'),
        clearBHull: document.getElementById('clear-b-hull'),
        clearBTension: document.getElementById('clear-b-tension'),
        clearBGrade: document.getElementById('clear-b-grade'),
        clearBMult: document.getElementById('clear-b-mult'),
        clearTime: document.getElementById('clear-time'),
        clearCombo: document.getElementById('clear-combo'),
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

        btnGear: document.getElementById('btn-gear'),
        btnScope: document.getElementById('btn-scope'),
        btnAnchor: document.getElementById('btn-anchor'),
        touchBrake: document.getElementById('touch-brake'),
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

      const openStats = () => {
        if (this.el.overlayStats && this._lastState) {
          this._renderStatsDashboard(this._lastState);
          this.el.overlayStats.classList.remove('hidden');
        }
      };
      const btnLandingStats = document.getElementById('btn-landing-stats');
      const btnMenuStats = document.getElementById('btn-menu-stats');
      const btnStatsClose = document.getElementById('btn-stats-close');
      if (btnLandingStats) btnLandingStats.addEventListener('click', openStats);
      if (btnMenuStats) btnMenuStats.addEventListener('click', openStats);
      if (btnStatsClose && this.el.overlayStats) {
        btnStatsClose.addEventListener('click', () => this.el.overlayStats.classList.add('hidden'));
      }
      bindClick('btn-start', 'action:start-game');
      bindClick('btn-resume', 'action:toggle-pause');
      bindClick('btn-restart-pause', 'action:restart-stage');
      bindClick('btn-menu-pause', 'action:return-menu');
      bindClick('btn-quit-pause', 'action:open-landing');
      bindClick('btn-next-stage', 'action:next-stage');
      bindClick('btn-menu-clear', 'action:return-menu');
      bindClick('btn-retry', 'action:retry-stage');
      bindClick('btn-menu-end', 'action:return-menu');
      bindClick('btn-mute', 'action:toggle-mute');
      bindClick('btn-audio-mute-all', 'action:toggle-mute');
      bindClick('btn-audio-test', 'action:test-audio');
      bindClick('btn-pause', 'action:toggle-pause');

      if (this.el.btnAudioMenu && this.el.audioPopover) {
        this.el.btnAudioMenu.addEventListener('click', (e) => {
          e.stopPropagation();
          this.el.audioPopover.classList.toggle('hidden');
        });
        document.addEventListener('click', (e) => {
          if (
            !this.el.audioPopover.classList.contains('hidden') &&
            !this.el.audioPopover.contains(e.target) &&
            e.target !== this.el.btnAudioMenu
          ) {
            this.el.audioPopover.classList.add('hidden');
          }
        });
      }
      if (this.el.btnAudioClose && this.el.audioPopover) {
        this.el.btnAudioClose.addEventListener('click', () => {
          this.el.audioPopover.classList.add('hidden');
        });
      }
      if (this.el.sliderMusic) {
        this.el.sliderMusic.addEventListener('input', (e) => {
          this.eventBus.emit('action:set-music-volume', Number(e.target.value) / 100);
        });
      }
      if (this.el.sliderSfx) {
        this.el.sliderSfx.addEventListener('input', (e) => {
          this.eventBus.emit('action:set-sfx-volume', Number(e.target.value) / 100);
        });
      }
      bindClick('btn-gear', 'action:toggle-gear');
      bindClick('btn-scope', 'action:toggle-scope');
      bindClick('btn-anchor', 'action:toggle-anchor');

      if (this.el.btnResetProgress) {
        this.el.btnResetProgress.addEventListener('click', () => this._handleResetClick());
      }

      input.bindHoldButton(this.el.touchBrake, 'touchBrake');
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

    _showLockFeedback(message, cardEl) {
      if (cardEl) {
        cardEl.classList.remove('shake');
        void cardEl.offsetWidth; // trigger reflow to replay shake
        cardEl.classList.add('shake');
      }

      this.el.lockFeedback.textContent = message;
      this.el.lockFeedback.classList.add('visible');
      window.clearTimeout(this._lockFeedbackTimer);
      this._lockFeedbackTimer = window.setTimeout(() => {
        this.el.lockFeedback.classList.remove('visible');
      }, 2800);
    }

    _renderStepper(state, progression, summary) {
      const existingNodes = this.el.routeStepper.querySelectorAll('.stepper-node');
      existingNodes.forEach((n) => n.remove());

      const fillPct =
        summary.totalStages > 1
          ? Math.round(((summary.unlockedCount - 1) / (summary.totalStages - 1)) * 100)
          : 0;
      this.el.progBarFill.style.width = `${Math.max(0, Math.min(100, fillPct))}%`;

      STAGES.forEach((stage, index) => {
        const unlocked = FH.ProgressionSystem.isStageUnlocked(progression, index);
        const rec = FH.ProgressionSystem.getLevelRecord(progression, stage.id);
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'stepper-node';
        node.title = unlocked
          ? `Route ${stage.id}: ${stage.name}`
          : `Locked — Clear Route ${stage.unlockAfterStageId}`;
        node.textContent = rec.completed ? '✓' : String(stage.id);

        if (unlocked) node.classList.add('unlocked');
        if (rec.completed) node.classList.add('completed');
        if (index === state.selectedStageIndex) node.classList.add('selected');

        node.addEventListener('click', () => {
          if (unlocked) {
            this.eventBus.emit('action:select-stage', index);
          } else {
            const prereq = STAGES.find((s) => s.id === stage.unlockAfterStageId);
            this._showLockFeedback(
              `Clear Route ${stage.unlockAfterStageId} (${prereq ? prereq.name : ''}) to unlock ${stage.name}.`,
              null
            );
          }
        });

        this.el.routeStepper.appendChild(node);
      });
    }

    _renderInspector(state) {
      const stage = STAGES[state.selectedStageIndex] || STAGES[0];
      const tier = DIFFICULTY_TIERS[stage.difficulty] || DIFFICULTY_TIERS.calm;
      const rec = FH.ProgressionSystem.getLevelRecord(state.progression, stage.id);

      this.el.inspRouteNum.textContent = `ROUTE ${String(stage.id).padStart(2, '0')} OF ${String(STAGES.length).padStart(2, '0')}`;
      this.el.inspTierBadge.textContent = tier.label;
      this.el.inspTierBadge.className = `tier-badge tier-${tier.key}`;
      this.el.inspTitle.textContent = stage.name;
      this.el.inspDesc.textContent = stage.description;
      this.el.inspDiffLabel.textContent = `Tier ${tier.rank} / 5`;

      let barsHtml = '';
      for (let i = 1; i <= 5; i++) {
        barsHtml += `<span class="${i <= tier.rank ? `on-${tier.key}` : ''}"></span>`;
      }
      this.el.inspDiffBars.innerHTML = barsHtml;

      this.el.inspCurrent.textContent = `${Math.abs(stage.baseCurrentX)} kt`;
      this.el.inspGust.textContent = `${stage.gustStrength} kt`;
      this.el.inspTension.textContent = `${stage.tensionBuildMultiplier.toFixed(2)}×`;
      this.el.inspHazards.textContent = String(stage.hazards.length);
      this.el.inspTries.textContent = `${stage.maxTries} tries`;
      this.el.inspMult.textContent = `${stage.scoreMultiplier.toFixed(2)}×`;

      this.el.inspStar2.textContent = `≤ ${stage.starTimes.twoStar}s`;
      this.el.inspStar3.textContent = `≤ ${stage.starTimes.threeStar}s + Full Hull`;

      this.el.inspRecTime.textContent = rec.bestTime !== null ? `${rec.bestTime.toFixed(1)}s` : '—';
      this.el.inspRecScore.textContent = rec.bestScore.toLocaleString();
      this.el.inspRecAttempts.textContent = String(rec.attempts);

      this.el.btnStart.textContent = rec.completed
        ? `Replay Route ${stage.id}`
        : `Launch Route ${stage.id}`;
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
      this.el.progPctLabel.textContent = `${summary.progressPct}% Complete`;

      this._renderStepper(state, progression, summary);

      this.el.levelGrid.innerHTML = '';

      STAGES.forEach((stage, index) => {
        const unlocked = FH.ProgressionSystem.isStageUnlocked(progression, index);
        const rec = FH.ProgressionSystem.getLevelRecord(progression, stage.id);
        const tier = DIFFICULTY_TIERS[stage.difficulty] || DIFFICULTY_TIERS.calm;
        const selected = index === state.selectedStageIndex;

        const card = document.createElement('button');
        card.type = 'button';
        card.setAttribute('role', 'listitem');
        card.className = 'route-card';
        if (selected) card.classList.add('selected');
        if (rec.completed) card.classList.add('completed');
        if (!unlocked) {
          card.classList.add('locked');
          card.setAttribute('aria-disabled', 'true');
        }

        const numLabel = String(stage.id).padStart(2, '0');
        const statusClass = !unlocked
          ? 'status-locked'
          : rec.completed
            ? 'status-cleared'
            : 'status-unlocked';
        const statusLabel = !unlocked
          ? 'Locked'
          : rec.completed
            ? 'Cleared'
            : 'Unlocked';

        const lockOverlayHtml = !unlocked
          ? `<div class="route-lock-overlay">${LOCK_SVG}<span>Clear Route ${stage.unlockAfterStageId}</span></div>`
          : '';

        const bottomLeft = unlocked
          ? renderSvgStars(rec.bestStars)
          : `<span>${stage.maxTries} tries</span>`;
        const bottomRight = unlocked
          ? rec.bestTime !== null
            ? `Best ${rec.bestTime.toFixed(1)}s`
            : `${stage.maxTries} tries`
          : `${stage.scoreMultiplier.toFixed(1)}× score`;

        card.innerHTML = `
          <div class="route-card-header">
            <div class="route-num-wrap">
              <span class="route-num">${numLabel}</span>
              <span class="status-pill ${statusClass}">${statusLabel}</span>
            </div>
            <span class="tier-badge tier-${tier.key}">${tier.label}</span>
          </div>
          <div class="route-preview">
            ${buildRoutePreviewSvg(stage)}
            ${lockOverlayHtml}
          </div>
          <div class="route-card-body">
            <div class="route-name">${stage.name}</div>
          </div>
          <div class="route-card-stats">
            ${bottomLeft}
            <span>${bottomRight}</span>
          </div>
        `;

        if (unlocked) {
          card.addEventListener('click', () => {
            this.eventBus.emit('action:select-stage', index);
          });
          card.addEventListener('dblclick', () => {
            this.eventBus.emit('action:launch-stage', index);
          });
        } else {
          card.addEventListener('click', () => {
            const prereq = STAGES.find((s) => s.id === stage.unlockAfterStageId);
            this._showLockFeedback(
              `Locked: Clear Route ${stage.unlockAfterStageId} (${prereq ? prereq.name : ''}) to unlock ${stage.name}.`,
              card
            );
          });
        }

        this.el.levelGrid.appendChild(card);
      });

      this._renderInspector(state);
    }

    _renderStatsDashboard(state) {
      const progression = state.progression;
      const summary = FH.ProgressionSystem.getSummary(progression);
      let totalAttempts = 0;

      this.el.dashTableBody.innerHTML = '';

      STAGES.forEach((stage, index) => {
        const unlocked = FH.ProgressionSystem.isStageUnlocked(progression, index);
        const rec = FH.ProgressionSystem.getLevelRecord(progression, stage.id);
        const tier = DIFFICULTY_TIERS[stage.difficulty] || DIFFICULTY_TIERS.calm;
        totalAttempts += rec.attempts || 0;

        const tr = document.createElement('tr');
        if (!unlocked) tr.className = 'row-locked';

        const statusText = !unlocked ? 'Locked' : rec.completed ? 'Cleared' : 'Unlocked';
        const statusCls = !unlocked ? 'status-locked' : rec.completed ? 'status-cleared' : 'status-unlocked';

        tr.innerHTML = `
          <td><strong>${String(stage.id).padStart(2, '0')} · ${stage.name}</strong></td>
          <td><span class="tier-badge tier-${tier.key}">${tier.label}</span></td>
          <td><span class="status-pill ${statusCls}">${statusText}</span></td>
          <td>${unlocked ? renderSvgStars(rec.bestStars) : '—'}</td>
          <td>${rec.bestTime !== null ? `${rec.bestTime.toFixed(1)}s` : '—'}</td>
          <td>${rec.bestScore > 0 ? rec.bestScore.toLocaleString() : '—'}</td>
          <td>${rec.attempts}</td>
        `;
        this.el.dashTableBody.appendChild(tr);
      });

      this.el.dashBestScore.textContent = state.bestScore.toLocaleString();
      this.el.dashCleared.textContent = `${summary.completedCount} / ${summary.totalStages}`;
      this.el.dashStars.textContent = `${summary.totalStars} / ${summary.maxStars}`;
      this.el.dashAttempts.textContent = String(totalAttempts);
    }

    sync(state) {
      this._lastState = state;
      const stage = STAGES[state.stageIndex] || STAGES[0];
      const tier = DIFFICULTY_TIERS[stage.difficulty] || DIFFICULTY_TIERS.calm;
      const showActiveHud = state.mode === 'playing' || state.mode === 'paused';

      this.el.hud.classList.toggle('hidden', !showActiveHud);
      this.el.controlsBar.classList.toggle('hidden', state.mode !== 'playing');

      this.el.overlayLanding.classList.toggle('hidden', state.mode !== 'landing');
      this.el.overlayMenu.classList.toggle('hidden', state.mode !== 'menu');
      this.el.overlayPause.classList.toggle('hidden', state.mode !== 'paused');
      if (this.el.audioPopover && state.mode !== 'playing') {
        this.el.audioPopover.classList.add('hidden');
      }
      this.el.overlayStageClear.classList.toggle('hidden', state.mode !== 'stage-clear');
      this.el.overlayEnd.classList.toggle(
        'hidden',
        state.mode !== 'gameover' && state.mode !== 'victory'
      );
      this.el.overlayEnd.classList.toggle('mode-victory', state.mode === 'victory');
      this.el.overlayEnd.classList.toggle('mode-gameover', state.mode === 'gameover');

      this.el.btnMute.textContent = state.muted ? '🔇' : '🔊';
      if (this.el.sliderMusic && typeof state.musicVolume === 'number') {
        const mPct = Math.round(state.musicVolume * 100);
        this.el.sliderMusic.value = String(mPct);
        this.el.valMusic.textContent = `${mPct}%`;
      }
      if (this.el.sliderSfx && typeof state.sfxVolume === 'number') {
        const sPct = Math.round(state.sfxVolume * 100);
        this.el.sliderSfx.value = String(sPct);
        this.el.valSfx.textContent = `${sPct}%`;
      }
      if (this.el.btnAudioMuteAll) {
        this.el.btnAudioMuteAll.textContent = state.muted ? 'Unmute All (M)' : 'Mute All (M)';
      }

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
      this.el.distance.textContent = `${state.distanceMeters} m to dock`;
      const totalSpan = Math.max(1, FH.Config.WORLD.bargeDockThresholdX - FH.Config.WORLD.bargeStartX);
      const rawProgress = ((state.barge.x - FH.Config.WORLD.bargeStartX) / totalSpan) * 100;
      const progressPct = Math.max(0, Math.min(100, Math.round(rawProgress)));
      this.el.progressPct.textContent = `${progressPct}%`;
      this.el.progressTrack.setAttribute('aria-valuenow', String(progressPct));
      this.el.progressFill.style.width = `${progressPct}%`;
      this.el.progressMarker.style.left = `${progressPct}%`;

      const isTaut = state.chainStretch > 0.5;
      this.el.chainOut.textContent = `${Math.round(state.chainLength)}m ${isTaut ? 'TAUT' : 'SLACK'}`;
      this.el.chainOut.className = `rig-pill ${isTaut ? 'chain-taut' : 'chain-slack'}`;
      this.el.tries.textContent = `${state.triesRemaining} / ${state.maxTriesForStage}`;
      const timeLeft = Math.max(0, state.timeRemaining || 0);
      this.el.timerVal.textContent = `${timeLeft.toFixed(1)}s`;
      const timerCfg = FH.Config.TIMER || { warningThreshold: 10, dangerThreshold: 5 };
      this.el.timerCard.classList.toggle(
        'warn',
        timeLeft <= timerCfg.warningThreshold && timeLeft > timerCfg.dangerThreshold
      );
      this.el.timerCard.classList.toggle('danger', timeLeft <= timerCfg.dangerThreshold);
      if (state.timeBonusFlashTimer > 0 && state.lastTimeAdded > 0.05) {
        this.el.timerBonus.textContent = `+${state.lastTimeAdded.toFixed(1)}s`;
        this.el.timerBonus.classList.remove('hidden');
      } else {
        this.el.timerBonus.classList.add('hidden');
      }
      this.el.score.textContent = state.score.toLocaleString();

      // Combo & multiplier telemetry
      const comboCount = state.combo || 0;
      this.el.comboVal.textContent = `${comboCount}×`;
      this.el.comboMult.textContent = `${(state.comboMultiplier || 1).toFixed(comboCount >= 2 && comboCount < 4 ? 2 : 1)}×`;
      this.el.comboCard.classList.toggle('active', comboCount > 0);
      this.el.comboCard.classList.toggle('flash', state.comboFlashTimer > 0.15);

      const isBuilding = state.comboProgress > 0.04;
      const barPct = isBuilding
        ? Math.round(state.comboProgress * 100)
        : comboCount > 0
          ? Math.round((state.comboTimer / FH.Config.COMBO.decayWindow) * 100)
          : 0;
      this.el.comboFill.style.width = `${Math.max(0, Math.min(100, barPct))}%`;
      this.el.comboFill.classList.toggle('decaying', !isBuilding && comboCount > 0);

      const pct = Math.round(state.tension);
      this.el.tensionPct.textContent = `${pct}%`;
      this.el.tensionFill.style.width = `${pct}%`;
      this.el.tensionTrack.setAttribute('aria-valuenow', String(pct));
      this.el.tensionFill.classList.toggle(
        'warn',
        state.tension >= PHYSICS.warningTension && state.tension < PHYSICS.dangerTension
      );
      this.el.tensionFill.classList.toggle('danger', state.tension >= PHYSICS.dangerTension);

      // Rig controls status (capstan gear, anchor chain & scope)
      const isHighGear = state.capstanGear === 'high';
      this.el.gearPill.textContent = isHighGear ? 'HIGH GEAR' : 'LOW GEAR';
      this.el.gearPill.className = `rig-pill ${isHighGear ? 'gear-high' : 'gear-low'}`;
      this.el.btnGear.textContent = isHighGear ? 'HIGH' : 'LOW';
      this.el.btnGear.classList.toggle('gear-high-active', isHighGear);

      const anchor = state.anchor;
      const anchorActive = anchor.status !== 'stowed';
      if (anchor.status === 'set') {
        this.el.anchorPill.textContent = 'ANCHOR SET';
        this.el.anchorPill.className = 'rig-pill anchor-set';
        this.el.btnAnchor.textContent = 'RAISE';
      } else if (anchor.status === 'dropping') {
        this.el.anchorPill.textContent = 'DROPPING';
        this.el.anchorPill.className = 'rig-pill anchor-moving';
        this.el.btnAnchor.textContent = 'RAISE';
      } else if (anchor.status === 'raising') {
        this.el.anchorPill.textContent = 'HEAVING';
        this.el.anchorPill.className = 'rig-pill anchor-moving';
        this.el.btnAnchor.textContent = 'DROP';
      } else {
        this.el.anchorPill.textContent = 'ANCHOR UP';
        this.el.anchorPill.className = 'rig-pill anchor-stowed';
        this.el.btnAnchor.textContent = 'ANCHOR';
      }
      this.el.btnAnchor.classList.toggle('active', anchor.status === 'set' || anchor.status === 'dropping');

      const scopeLabel = anchor.scope === 'long' ? 'LONG' : 'SHORT';
      this.el.scopeLabel.textContent = scopeLabel;
      this.el.btnScope.textContent = scopeLabel;
      this.el.btnScope.classList.toggle('active', anchor.scope === 'long');

      this.el.chainRow.classList.toggle('hidden', !anchorActive);
      const strainPct = Math.round(anchor.strain);
      this.el.chainFill.style.width = `${strainPct}%`;
      this.el.chainFill.classList.toggle('warn', anchor.strain >= 55 && anchor.strain < 80);
      this.el.chainFill.classList.toggle('danger', anchor.strain >= 80);

      this.el.hullPips.forEach((pip, idx) => {
        pip.classList.toggle('active', idx < state.hull);
      });

      // Stage clear overlay values
      if (state.mode === 'stage-clear') {
        const summary = state.lastClearSummary;
        const rating = summary.rating || { grade: 'C', title: 'Safe Passage', bonus: 0 };
        this.el.clearTitle.textContent = `${summary.stageName} Cleared`;
        this.el.clearGrade.textContent = rating.grade;
        this.el.clearGrade.className = `rating-badge grade-${rating.grade.toLowerCase()}`;
        this.el.clearRatingTitle.textContent = rating.title;
        this.el.clearStars.innerHTML = renderStarsMarkup(summary.stars);

        this.el.clearBBase.textContent = `+${summary.stageBase || 0}`;
        this.el.clearBTime.textContent = `+${summary.timeBonus || 0}`;
        this.el.clearBHull.textContent = `+${summary.hullBonus || 0}`;
        this.el.clearBTension.textContent = `+${summary.tensionBonus || 0}`;
        this.el.clearBGrade.textContent = `+${(summary.gradeBonus || 0) + (summary.streakBonus || 0)}`;
        this.el.clearBMult.textContent = `${(summary.multiplier || 1).toFixed(2)}×`;

        this.el.clearTime.textContent = `${summary.time.toFixed(1)}s`;
        this.el.clearCombo.textContent = `${summary.bestCombo || 0}×`;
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
