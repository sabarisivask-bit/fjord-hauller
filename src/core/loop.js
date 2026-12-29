(function (FH) {
  'use strict';

  /**
   * Fixed-timestep requestAnimationFrame loop.
   * Decouples physics stability from display refresh rate.
   */
  class GameLoop {
    constructor({ fixedDt, maxFrameDt, onUpdate, onRender }) {
      this.fixedDt = fixedDt;
      this.maxFrameDt = maxFrameDt;
      this.onUpdate = onUpdate;
      this.onRender = onRender;

      this._running = false;
      this._rafId = 0;
      this._lastTimestamp = 0;
      this._accumulator = 0;
      this._boundTick = this._tick.bind(this);
    }

    start() {
      if (this._running) return;
      this._running = true;
      this._lastTimestamp = performance.now();
      this._accumulator = 0;
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    stop() {
      this._running = false;
      if (this._rafId) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = 0;
      }
    }

    _tick(timestamp) {
      if (!this._running) return;

      const rawDt = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;
      const clampedDt = Math.min(Math.max(rawDt, 0), this.maxFrameDt);

      this._accumulator += clampedDt;
      while (this._accumulator >= this.fixedDt) {
        this.onUpdate(this.fixedDt);
        this._accumulator -= this.fixedDt;
      }

      const alpha = this._accumulator / this.fixedDt;
      this.onRender(alpha);

      this._rafId = window.requestAnimationFrame(this._boundTick);
    }
  }

  FH.GameLoop = GameLoop;
})(window.FjordHauler = window.FjordHauler || {});
