(function (FH) {
  'use strict';

  /**
   * Minimal Web Audio synthesizer for tactile feedback without external assets.
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this._lastCrankTime = 0;
    }

    unlock() {
      if (this.ctx || this.muted) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _playTone({ freq, endFreq, duration, type = 'triangle', gain = 0.08 }) {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gain, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playCrankTick(tensionRatio) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const interval = 0.16 - tensionRatio * 0.07;
      if (now - this._lastCrankTime < interval) return;
      this._lastCrankTime = now;

      this._playTone({
        freq: 140 + tensionRatio * 180,
        endFreq: 95 + tensionRatio * 110,
        duration: 0.06,
        type: 'triangle',
        gain: 0.045 + tensionRatio * 0.03,
      });
    }

    playBump() {
      this._playTone({
        freq: 115,
        endFreq: 42,
        duration: 0.24,
        type: 'sawtooth',
        gain: 0.12,
      });
    }

    playSnap() {
      this._playTone({
        freq: 520,
        endFreq: 85,
        duration: 0.34,
        type: 'sawtooth',
        gain: 0.15,
      });
    }

    playDockBell() {
      this._playTone({ freq: 587, endFreq: 587, duration: 0.42, type: 'sine', gain: 0.1 });
      setTimeout(() => {
        this._playTone({ freq: 880, endFreq: 880, duration: 0.52, type: 'sine', gain: 0.09 });
      }, 120);
    }

    playGustHorn() {
      this._playTone({
        freq: 196,
        endFreq: 165,
        duration: 0.55,
        type: 'sine',
        gain: 0.045,
      });
    }
  }

  FH.AudioEngine = AudioEngine;
})(window.FjordHauler = window.FjordHauler || {});
