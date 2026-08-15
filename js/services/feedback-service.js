/**
 * FeedbackService - Single coordinator for rest-complete feedback.
 * Centralizes sound, vibration and voice cues so the active-workout view
 * doesn't wire each channel directly. Each channel still respects its own
 * user setting (settings.timerFeedback.sound / .vibration and
 * settings.voiceCues.enabled).
 */

import { soundService } from './sound-service.js';
import { voiceCuesService } from './voice-cues-service.js';
import { getState } from './state.js';

class FeedbackService {
  /**
   * Play the full "rest complete" feedback respecting user settings
   */
  playRestComplete() {
    const settings = getState().settings || {};
    const timerFeedback = settings.timerFeedback || {};

    if (timerFeedback.sound !== false) {
      soundService.playRestComplete();
    }
    if (timerFeedback.vibration !== false) {
      soundService.vibrate([100, 50, 100]);
    }
    if (voiceCuesService.isEnabled()) {
      voiceCuesService.announceRestComplete();
    }
  }
}

// Export singleton instance
export const feedbackService = new FeedbackService();
