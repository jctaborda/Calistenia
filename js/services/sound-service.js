/**
 * SoundService - Beep and vibration feedback for timers
 * Uses Web Audio API for beeps and navigator.vibrate() for haptic feedback.
 */

import { logger } from '../utils/logger.js';

class SoundService {
  constructor() {
    this._audioCtx = null;
    this._timers = [];
  }

  /**
   * Get or create AudioContext (lazy, requires user gesture on first call)
   */
  _getContext() {
    if (!this._audioCtx) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) this._audioCtx = new Ctx();
      } catch (error) {
        logger.warn('Failed to create AudioContext:', error);
        return null;
      }
    }
    return this._audioCtx;
  }

  /**
   * Play a short beep tone
   * @param {number} frequency - Hz (default 880)
   * @param {number} duration - seconds (default 0.15)
   * @param {number} volume - 0-1 (default 0.3)
   */
  async playBeep(frequency = 880, duration = 0.15, volume = 0.3) {
    const ctx = this._getContext();
    if (!ctx) return;

    // Resume context if suspended (autoplay policy) — await so the oscillator
    // is scheduled on a running context
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (error) {
        logger.warn('AudioContext resume failed:', error);
        return;
      }
    }

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;

    gainNode.gain.setValueAtTime(volume, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration);
  }

  /**
   * Play a triple-beep pattern (rising tones) for rest complete
   */
  async playRestComplete() {
    await this.playBeep(660, 0.1, 0.3);
    const timer1 = setTimeout(() => this.playBeep(880, 0.1, 0.3), 120);
    const timer2 = setTimeout(() => this.playBeep(1100, 0.2, 0.3), 240);
    this._timers.push(timer1, timer2);
  }

  /**
   * Trigger device vibration
   * @param {number|number[]} pattern - Vibration duration in ms or pattern array
   */
  vibrate(pattern = 200) {
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  /**
   * Release the AudioContext (call when audio is no longer needed)
   */
  dispose() {
    // Clear any pending timers
    this._timers.forEach((timer) => clearTimeout(timer));
    this._timers = [];

    if (this._audioCtx && typeof this._audioCtx.close === 'function') {
      this._audioCtx.close().catch(() => {});
      this._audioCtx = null;
    }
  }
}

export const soundService = new SoundService();
