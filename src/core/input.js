(function (FH) {
  'use strict';

  /**
   * Unified keyboard, pointer, and touch input state for capstan,
   * hawser brake, steering rudder, and anchor chain controls.
   */
  class InputManager {
    constructor(canvas, eventBus) {
      this.canvas = canvas;
      this.eventBus = eventBus;

      this.keys = new Set();
      this.pointerHaul = false;
      this.touchHaul = false;
      this.touchBrake = false;
      this.touchUp = false;
      this.touchDown = false;

      this._boundKeyDown = this._onKeyDown.bind(this);
      this._boundKeyUp = this._onKeyUp.bind(this);
      this._boundPointerDown = this._onPointerDown.bind(this);
      this._boundPointerUp = this._onPointerUp.bind(this);
      this._boundContextMenu = this._onContextMenu.bind(this);
      this._boundBlur = this._onBlur.bind(this);
      this._touchCleanup = [];

      this._attach();
    }

    _attach() {
      window.addEventListener('keydown', this._boundKeyDown);
      window.addEventListener('keyup', this._boundKeyUp);
      window.addEventListener('blur', this._boundBlur);
      this.canvas.addEventListener('pointerdown', this._boundPointerDown);
      this.canvas.addEventListener('contextmenu', this._boundContextMenu);
      window.addEventListener('pointerup', this._boundPointerUp);
      window.addEventListener('pointercancel', this._boundPointerUp);
    }

    bindHoldButton(element, flagName) {
      if (!element) return;
      const start = (event) => {
        event.preventDefault();
        this[flagName] = true;
        element.classList.add('pressed');
      };
      const end = () => {
        this[flagName] = false;
        element.classList.remove('pressed');
      };
      element.addEventListener('pointerdown', start);
      element.addEventListener('pointerup', end);
      element.addEventListener('pointerleave', end);
      element.addEventListener('pointercancel', end);

      this._touchCleanup.push(() => {
        element.removeEventListener('pointerdown', start);
        element.removeEventListener('pointerup', end);
        element.removeEventListener('pointerleave', end);
        element.removeEventListener('pointercancel', end);
      });
    }

    _onKeyDown(event) {
      const code = event.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        event.preventDefault();
      }

      if (!event.repeat) {
        if (code === 'KeyP') {
          this.eventBus.emit('action:toggle-pause');
        } else if (code === 'Escape') {
          this.eventBus.emit('action:escape');
        } else if (code === 'KeyM') {
          this.eventBus.emit('action:toggle-mute');
        } else if (code === 'KeyR') {
          this.eventBus.emit('action:restart-stage');
        } else if (code === 'Enter') {
          this.eventBus.emit('action:confirm');
        } else if (code === 'ArrowLeft' || code === 'KeyA') {
          this.eventBus.emit('action:menu-nav', -1);
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          this.eventBus.emit('action:menu-nav', 1);
        } else if (code === 'KeyF' || code === 'KeyC') {
          this.eventBus.emit('action:toggle-anchor');
        } else if (code === 'KeyG') {
          this.eventBus.emit('action:toggle-gear');
        } else if (code === 'Digit1') {
          this.eventBus.emit('action:set-gear', 'low');
        } else if (code === 'Digit2') {
          this.eventBus.emit('action:set-gear', 'high');
        } else if (code === 'KeyQ') {
          this.eventBus.emit('action:set-scope', 'short');
        } else if (code === 'KeyE') {
          this.eventBus.emit('action:set-scope', 'long');
        }
      }

      this.keys.add(code);
    }

    _onKeyUp(event) {
      this.keys.delete(event.code);
    }

    _onPointerDown(event) {
      if (event.button === 0) {
        this.pointerHaul = true;
      } else if (event.button === 2) {
        this.eventBus.emit('action:toggle-anchor');
      }
    }

    _onContextMenu(event) {
      event.preventDefault();
    }

    _onPointerUp() {
      this.pointerHaul = false;
    }

    _onBlur() {
      this.keys.clear();
      this.pointerHaul = false;
      this.touchHaul = false;
      this.touchBrake = false;
      this.touchUp = false;
      this.touchDown = false;
    }

    getSnapshot() {
      const hauling =
        this.keys.has('Space') ||
        this.keys.has('KeyD') ||
        this.keys.has('ArrowRight') ||
        this.pointerHaul ||
        this.touchHaul;

      const braking =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchBrake;

      let steerY = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchUp) {
        steerY -= 1;
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchDown) {
        steerY += 1;
      }

      return { hauling, braking, steerY };
    }

    destroy() {
      window.removeEventListener('keydown', this._boundKeyDown);
      window.removeEventListener('keyup', this._boundKeyUp);
      window.removeEventListener('blur', this._boundBlur);
      this.canvas.removeEventListener('pointerdown', this._boundPointerDown);
      this.canvas.removeEventListener('contextmenu', this._boundContextMenu);
      window.removeEventListener('pointerup', this._boundPointerUp);
      window.removeEventListener('pointercancel', this._boundPointerUp);
      this._touchCleanup.forEach((fn) => fn());
      this._touchCleanup = [];
    }
  }

  FH.InputManager = InputManager;
})(window.FjordHauler = window.FjordHauler || {});
