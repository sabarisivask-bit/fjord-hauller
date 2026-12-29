(function (FH) {
  'use strict';

  const { PHYSICS, STAGES } = FH.Config;

  /**
   * Manages DOM HUD updates and overlay transitions.
   */
  class HudController {
    constructor(eventBus, input) {
      this.eventBus = eventBus;

      this.el = {
        hud: document.getElementById('hud'),
        controlsBar: document.getElementById('controls-bar'),
        stage: document.getElementById('hud-stage'),
        stageName: document.getElementById('hud-stage-name'),
        distance: document.getElementById('hud-distance'),
        tensionPct: document.getElementById('hud-tension-pct'),
        tensionFill: document.getElementById('hud-tension-fill'),
        tensionTrack: document.getElementById('hud-tension-track'),
        hullPips: document.querySelectorAll('#hud-hull .hull-pip'),
        score: document.getElementById('hud-score'),
        btnMute: document.getElementById('btn-mute'),
        btnPause: document.getElementById('btn-pause'),

        overlayMenu: document.getElementById('overlay-menu'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayStageClear: document.getElementById('overlay-stage-clear'),
        overlayEnd: document.getElementById('overlay-end'),

        clearTitle: document.getElementById('clear-title'),
        clearTime: document.getElementById('clear-time'),
        clearHullBonus: document.getElementById('clear-hull-bonus'),
        clearScore: document.getElementById('clear-score'),

        endEyebrow: document.getElementById('end-eyebrow'),
        endTitle: document.getElementById('end-title'),
        endReason: document.getElementById('end-reason'),
        endStage: document.getElementById('end-stage'),
        endScore: document.getElementById('end-score'),
        endBest: document.getElementById('end-best'),

        touchUp: document.getElementById('touch-up'),
        touchDown: document.getElementById('touch-down'),
        touchHaul: document.getElementById('touch-haul'),
      };

      this._bindButtons(input);
    }

    _bindButtons(input) {
      const bindClick = (id, eventName) => {
        const node = document.getElementById(id);
        if (node) {
          node.addEventListener('click', () => this.eventBus.emit(eventName));
        }
      };

      bindClick('btn-start', 'action:start-game');
      bindClick('btn-resume', 'action:toggle-pause');
      bindClick('btn-restart-pause', 'action:restart-stage');
      bindClick('btn-menu-pause', 'action:return-menu');
      bindClick('btn-next-stage', 'action:next-stage');
      bindClick('btn-retry', 'action:start-game');
      bindClick('btn-menu-end', 'action:return-menu');
      bindClick('btn-mute', 'action:toggle-mute');
      bindClick('btn-pause', 'action:toggle-pause');

      input.bindHoldButton(this.el.touchUp, 'touchUp');
      input.bindHoldButton(this.el.touchDown, 'touchDown');
      input.bindHoldButton(this.el.touchHaul, 'touchHaul');
    }

    sync(state) {
      const stage = STAGES[state.stageIndex] || STAGES[0];
      const showActiveHud = state.mode === 'playing' || state.mode === 'paused';

      this.el.hud.classList.toggle('hidden', !showActiveHud);
      this.el.controlsBar.classList.toggle('hidden', state.mode !== 'playing');

      this.el.overlayMenu.classList.toggle('hidden', state.mode !== 'menu');
      this.el.overlayPause.classList.toggle('hidden', state.mode !== 'paused');
      this.el.overlayStageClear.classList.toggle('hidden', state.mode !== 'stage-clear');
      this.el.overlayEnd.classList.toggle(
        'hidden',
        state.mode !== 'gameover' && state.mode !== 'victory'
      );

      this.el.btnMute.textContent = state.muted ? '🔇' : '🔊';

      // Active HUD values
      this.el.stage.textContent = `${state.stageIndex + 1} / ${STAGES.length}`;
      this.el.stageName.textContent = stage.name;
      this.el.distance.textContent = `${state.distanceMeters} m`;
      this.el.score.textContent = state.score.toLocaleString();

      const pct = Math.round(state.tension);
      this.el.tensionPct.textContent = `${pct}%`;
      this.el.tensionFill.style.width = `${pct}%`;
      this.el.tensionTrack.setAttribute('aria-valuenow', String(pct));
      this.el.tensionFill.classList.toggle('warn', state.tension >= PHYSICS.warningTension && state.tension < PHYSICS.dangerTension);
      this.el.tensionFill.classList.toggle('danger', state.tension >= PHYSICS.dangerTension);

      this.el.hullPips.forEach((pip, idx) => {
        pip.classList.toggle('active', idx < state.hull);
      });

      // Stage clear overlay values
      if (state.mode === 'stage-clear') {
        const summary = state.lastClearSummary;
        this.el.clearTitle.textContent = `${summary.stageName} Cleared`;
        this.el.clearTime.textContent = `${summary.time.toFixed(1)}s`;
        this.el.clearHullBonus.textContent = `+${summary.hullBonus}`;
        this.el.clearScore.textContent = summary.totalScore.toLocaleString();
      }

      // End overlay values
      if (state.mode === 'victory') {
        this.el.endEyebrow.textContent = 'All Routes Complete';
        this.el.endTitle.textContent = 'Master Hauler';
        this.el.endReason.textContent = 'Every cargo barge reached the timber docks intact.';
      } else if (state.mode === 'gameover') {
        this.el.endEyebrow.textContent = 'Voyage Ended';
        this.el.endTitle.textContent = 'Haul Lost';
        this.el.endReason.textContent = state.endReason;
      }

      if (state.mode === 'victory' || state.mode === 'gameover') {
        this.el.endStage.textContent = `${state.stageIndex + 1} / ${STAGES.length}`;
        this.el.endScore.textContent = state.score.toLocaleString();
        this.el.endBest.textContent = state.bestScore.toLocaleString();
      }
    }
  }

  FH.HudController = HudController;
})(window.FjordHauler = window.FjordHauler || {});
