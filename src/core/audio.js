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
      this._lastBrakeTime = 0;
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

    playBrakeEase() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this._lastBrakeTime < 0.18) return;
      this._lastBrakeTime = now;

      this._playTone({
        freq: 260,
        endFreq: 130,
        duration: 0.09,
        type: 'sine',
        gain: 0.03,
      });
    }

    playGearShift(isHigh) {
      this._playTone({
        freq: isHigh ? 320 : 210,
        endFreq: isHigh ? 480 : 155,
        duration: 0.09,
        type: 'square',
        gain: 0.045,
      });
    }

    playAnchorDrop() {
      this._playTone({ freq: 180, endFreq: 55, duration: 0.28, type: 'sawtooth', gain: 0.09 });
      setTimeout(() => {
        this._playTone({ freq: 290, endFreq: 120, duration: 0.12, type: 'triangle', gain: 0.07 });
      }, 95);
    }

    playAnchorRaise() {
      this._playTone({ freq: 150, endFreq: 260, duration: 0.16, type: 'triangle', gain: 0.07 });
      setTimeout(() => {
        this._playTone({ freq: 220, endFreq: 340, duration: 0.15, type: 'triangle', gain: 0.065 });
      }, 130);
    }

    playScopeChange() {
      this._playTone({ freq: 260, endFreq: 220, duration: 0.08, type: 'triangle', gain: 0.05 });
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

    playComboUp(comboCount) {
      const semitones = Math.min(12, Math.max(0, comboCount - 1));
      const baseFreq = 440 * Math.pow(2, semitones / 12);
      this._playTone({
        freq: baseFreq,
        endFreq: baseFreq * 1.18,
        duration: 0.16,
        type: 'triangle',
        gain: 0.075,
      });
    }
  }

  FH.AudioEngine = AudioEngine;
})(window.FjordHauler = window.FjordHauler || {});
