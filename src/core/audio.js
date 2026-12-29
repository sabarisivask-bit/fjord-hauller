(function (FH) {
  'use strict';

  const STORAGE_KEY = 'fjord_hauler_audio_v1';

  /**
   * Procedural Web Audio synthesizer for SFX and Nordic ambient background music,
   * with independent Music & SFX volume buses and localStorage persistence.
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;

      const saved = this._loadPrefs();
      this.muted = saved.muted;
      this.musicVolume = saved.musicVolume;
      this.sfxVolume = saved.sfxVolume;

      this._lastCrankTime = 0;
      this._lastBrakeTime = 0;
      this._musicTimer = null;
      this._musicStep = 0;
      this._droneOscs = [];
    }

    _loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return { muted: false, musicVolume: 0.45, sfxVolume: 0.75 };
        const parsed = JSON.parse(raw);
        return {
          muted: Boolean(parsed.muted),
          musicVolume: Number.isFinite(parsed.musicVolume) ? Math.max(0, Math.min(1, parsed.musicVolume)) : 0.45,
          sfxVolume: Number.isFinite(parsed.sfxVolume) ? Math.max(0, Math.min(1, parsed.sfxVolume)) : 0.75,
        };
      } catch (_err) {
        return { muted: false, musicVolume: 0.45, sfxVolume: 0.75 };
      }
    }

    _savePrefs() {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            muted: this.muted,
            musicVolume: this.musicVolume,
            sfxVolume: this.sfxVolume,
          })
        );
      } catch (_err) {
        // Ignore storage errors
      }
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this._syncGains();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.startMusic();
    }

    _syncGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.35, now, 0.05);
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this._syncGains();
      this._savePrefs();
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    setMusicVolume(val) {
      this.musicVolume = Math.max(0, Math.min(1, Number(val)));
      this._syncGains();
      this._savePrefs();
    }

    setSfxVolume(val) {
      this.sfxVolume = Math.max(0, Math.min(1, Number(val)));
      this._syncGains();
      this._savePrefs();
    }

    startMusic() {
      if (!this.ctx || this._musicTimer) return;

      // Soft Nordic fifths pad drone (D2 + A2)
      const droneFreqs = [73.42, 110.0];
      droneFreqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start();
        this._droneOscs.push({ osc, gain });
      });

      // Gentle D-minor pentatonic Nordic plucked motif
      const scale = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 440.0, 392.0];
      const bass = [146.83, 146.83, 174.61, 164.81];

      this._musicTimer = window.setInterval(() => {
        if (!this.ctx || this.muted || this.musicVolume <= 0.01 || this.ctx.state !== 'running') {
          return;
        }
        const now = this.ctx.currentTime;
        const note = scale[this._musicStep % scale.length];

        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.09, now + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 1.0);

        if (this._musicStep % 2 === 0) {
          const bNote = bass[Math.floor(this._musicStep / 2) % bass.length];
          const bOsc = this.ctx.createOscillator();
          const bEnv = this.ctx.createGain();
          bOsc.type = 'sine';
          bOsc.frequency.setValueAtTime(bNote, now);
          bEnv.gain.setValueAtTime(0.0001, now);
          bEnv.gain.linearRampToValueAtTime(0.07, now + 0.04);
          bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
          bOsc.connect(bEnv);
          bEnv.connect(this.musicGain);
          bOsc.start(now);
          bOsc.stop(now + 1.45);
        }

        this._musicStep += 1;
      }, 680);
    }

    _playTone({ freq, endFreq, duration, type = 'triangle', gain = 0.08 }) {
      if (this.muted || !this.ctx || this.sfxVolume <= 0.01) return;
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
      env.connect(this.sfxGain || this.ctx.destination);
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
