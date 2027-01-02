/**
 * VoiceCuesService - Provides voice announcements during workouts using Web Speech API
 */

import { getLocale, t } from '../i18n.js';
import { getState, updateState } from './state.js';
import { logger } from '../utils/logger.js';

export class VoiceCuesService {
  constructor(synth = undefined) {
    // Accept speechSynthesis as dependency for testability, or use global
    // (undefined => lazily resolve window.speechSynthesis; null => explicitly none)
    this._synth = synth;
    this.isInitialized = false;
    this.isSpeaking = false;
    this.voiceEnabled = false;
    this.voiceRate = 1;
    this.voicePitch = 1;
    this.voiceVolume = 1;
  }

  /**
   * Get speechSynthesis instance (lazy access for testability)
   * @returns {SpeechSynthesis|null}
   */
  get synth() {
    // If explicitly set to null (no synth), return null
    if (this._synth === null) {
      return null;
    }
    // If not set, try to get from window
    if (this._synth === undefined) {
      this._synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    }
    return this._synth;
  }

  /**
   * Initialize voice cues service
   * @returns {boolean} Whether voice synthesis is supported
   */
  initialize() {
    // Check if synth is available
    if (!this.synth) {
      this.isInitialized = false;
      return false;
    }

    this.isInitialized = true;

    // Sync voiceEnabled with the persisted state setting.
    // getState() applies defaults, so voice cues default to enabled.
    try {
      const state = getState();
      this.voiceEnabled = state.settings?.voiceCues?.enabled !== false;
    } catch {
      this.voiceEnabled = true;
    }

    // Load available voices
    this.loadVoices();

    return true;
  }

  /**
   * Load available voices (may be async in some browsers)
   */
  loadVoices() {
    const synth = this.synth;
    if (!synth) {
      this.voices = [];
      return;
    }
    if (synth.onvoiceschanged !== undefined) {
      synth.onvoiceschanged = () => {
        this.voices = synth.getVoices?.() || [];
      };
    }
    this.voices = synth.getVoices?.() || [];
  }

  /**
   * Enable voice cues and persist to state
   */
  enable() {
    this.voiceEnabled = true;
    // M14 FIX: Persist preference to state
    try {
      const state = getState();
      updateState({
        settings: {
          ...state.settings,
          voiceCues: {
            ...state.settings?.voiceCues,
            enabled: true,
          },
        },
      });
    } catch (error) {
      logger.warn('Failed to persist voice cues enabled state:', error);
    }
  }

  /**
   * Disable voice cues and persist to state
   */
  disable() {
    this.voiceEnabled = false;
    this.stop();
    // M14 FIX: Persist preference to state
    try {
      const state = getState();
      updateState({
        settings: {
          ...state.settings,
          voiceCues: {
            ...state.settings?.voiceCues,
            enabled: false,
          },
        },
      });
    } catch (error) {
      logger.warn('Failed to persist voice cues disabled state:', error);
    }
  }

  /**
   * Check if voice cues are enabled
   * @returns {boolean}
   */
  isEnabled() {
    return this.voiceEnabled && this.isInitialized;
  }

  /**
   * Speak text using Web Speech API
   * @param {string} text - Text to speak
   * @param {object} options - Speech options
   * @param {Function} options.onStart - Callback when speech starts
   * @param {Function} options.onEnd - Callback when speech ends
   * @param {Function} options.onError - Callback on error
   */
  speak(text, options = {}) {
    if (!this.voiceEnabled) {
      return;
    }

    if (!this.isInitialized && !this.initialize()) {
      return;
    }

    // Guard: speech synthesis may have become unavailable since init
    const synth = this.synth;
    if (!synth) {
      return;
    }

    // Cancel any ongoing speech
    synth.cancel();

    if (typeof SpeechSynthesisUtterance === 'undefined') {
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);

    // Set voice properties
    utterance.rate = this.voiceRate;
    utterance.pitch = this.voicePitch;
    utterance.volume = this.voiceVolume;

    // Select voice based on current locale
    const locale = getLocale();
    const langPrefix = locale === 'es' ? 'es' : 'en';
    utterance.lang = locale === 'es' ? 'es-ES' : 'en-US';
    const voices = Array.isArray(this.voices) ? this.voices : [];
    const localeVoice = voices.find(
      (v) => v && typeof v.lang === 'string' && v.lang.startsWith(langPrefix),
    );
    if (localeVoice) {
      utterance.voice = localeVoice;
    }

    // Event handlers
    utterance.onstart = () => {
      this.isSpeaking = true;
      if (options.onStart) options.onStart();
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      if (options.onEnd) options.onEnd();
    };

    utterance.onerror = (event) => {
      this.isSpeaking = false;
      logger.error('Speech synthesis error:', event);
      if (options.onError) options.onError(event);
    };

    synth.speak(utterance);
  }

  /**
   * Stop speaking
   */
  stop() {
    if (this.synth) {
      this.synth.cancel();
      this.isSpeaking = false;
    }
  }

  /**
   * Get current speaking state
   * @returns {boolean}
   */
  isCurrentlySpeaking() {
    const synth = this.synth;
    return Boolean(this.isSpeaking && synth && synth.speaking);
  }

  /**
   * Announce rest complete
   */
  announceRestComplete() {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.rest_complete'));
    }
  }

  /**
   * Announce next exercise
   * @param {string} exerciseName - Name of the next exercise
   */
  announceNextExercise(exerciseName) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.next_exercise', { name: exerciseName }));
    }
  }

  /**
   * Announce workout start
   * @param {string} routineName - Name of the routine
   */
  announceWorkoutStart(routineName) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.workout_start', { name: routineName }));
    }
  }

  /**
   * Announce workout complete
   * @param {string} routineName - Name of the routine
   */
  announceWorkoutComplete(routineName) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.workout_complete', { name: routineName }));
    }
  }

  /**
   * Announce set reminder
   * @param {number} setNumber - Current set number
   * @param {number} totalSets - Total sets for exercise
   */
  announceSetReminder(setNumber, totalSets) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.set_reminder', { current: setNumber, total: totalSets }));
    }
  }

  /**
   * Announce HIIT work phase
   * @param {number} seconds - Duration of work phase
   */
  announceHIITWork(seconds) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.hiit_work', { seconds }));
    }
  }

  /**
   * Announce HIIT rest phase
   * @param {number} seconds - Duration of rest phase
   */
  announceHIITRest(seconds) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.hiit_rest', { seconds }));
    }
  }

  /**
   * Announce rest timer start
   * @param {number} seconds - Rest duration
   */
  announceRestStart(seconds) {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.rest_start', { seconds }));
    }
  }

  /**
   * Announce cooldown start
   */
  announceCooldownStart() {
    if (this.isEnabled()) {
      this.speak(t('voice_cue.cooldown_start'));
    }
  }
}

// Export singleton instance
export const voiceCuesService = new VoiceCuesService();
