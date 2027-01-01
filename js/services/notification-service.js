/**
 * NotificationService - Handles all notification functionality for the app
 * Includes: rest timer notifications, streak reminders, and scheduled workout reminders
 */

import { t, getLocale } from '../i18n.js';
import { logger } from '../utils/logger.js';
import { getState } from './state.js';

function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return null;
  }
  const permission = window.Notification.permission;
  return permission === 'granted' || permission === 'denied' || permission === 'default'
    ? permission
    : 'default';
}

export class NotificationService {
  constructor() {
    this.permission = getBrowserNotificationPermission();
    this.restTimerNotification = null;
    this.scheduledWorkoutNotification = null;
  }

  /**
   * Request notification permission and store it.
   * Must be called from a user gesture (settings toggle / scheduling action).
   */
  async requestPermission() {
    if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
      logger.warn('Notifications not supported in this browser');
      this.permission = 'not_supported';
      return 'not_supported';
    }

    // M-12: Always sync from the browser first: permission may have been changed
    // outside the app, and 'default' means we still need to ask the user.
    const current = getBrowserNotificationPermission();
    if (current !== 'default') {
      this.permission = current;
      return this.permission;
    }

    try {
      const result = await window.Notification.requestPermission();
      this.permission =
        result === 'granted' || result === 'denied' || result === 'default' ? result : 'default';
      logger.info(`Notification permission: ${this.permission}`);
    } catch (error) {
      logger.error('Error requesting notification permission:', error);
      this.permission = 'denied';
    }
    return this.permission;
  }

  /**
   * Check if notifications are supported and permitted
   */
  areNotificationsEnabled() {
    this.permission = getBrowserNotificationPermission();
    return this.permission === 'granted';
  }

  /**
   * M13 FIX: Close and clear notification references when timers/schedules stop
   */
  clearRestTimerNotification() {
    if (this.restTimerNotification) {
      this.restTimerNotification.close();
      this.restTimerNotification = null;
    }
  }

  /**
   * M13 FIX: Close and clear scheduled workout notification references
   */
  clearScheduledWorkoutNotification() {
    if (this.scheduledWorkoutNotification) {
      this.scheduledWorkoutNotification.close();
      this.scheduledWorkoutNotification = null;
    }
  }

  /**
   * Check if notifications are enabled in app settings
   * @returns {boolean}
   */
  areWorkoutRemindersEnabled() {
    try {
      const state = getState();
      return state.settings?.notifications?.workoutReminders !== false;
    } catch {
      // H5 FIX: Return false on error instead of true
      return false;
    }
  }

  /**
   * Send a rest timer notification (for backgrounded app)
   * @param {Object} workoutData - Current workout/rest information
   */
  sendRestTimerNotification(workoutData) {
    if (!this.areNotificationsEnabled()) return;

    const { exerciseName, restTime, elapsed } = workoutData;

    // Only notify when rest time is complete (elapsed >= restTime)
    if (elapsed >= restTime) {
      try {
        const notification = new Notification(t('notification.rest_complete'), {
          body: t('notification.time_to_start', { name: exerciseName }),
          icon: 'assets/icons/favicon-192x192.png',
          badge: 'assets/icons/favicon-32x32.png',
          // Static tag so a new rest-complete notification replaces the previous one
          tag: 'rest-timer',
          requireInteraction: false,
          silent: false,
        });

        notification.onclick = () => {
          window.focus();
          window.location.hash = '#active-workout';
          notification.close();
        };

        this.restTimerNotification = notification;
      } catch (error) {
        // F8 FIX: Guard against Notification constructor throwing
        logger.error('Failed to create rest timer notification:', error);
      }
    }
  }

  /**
   * Send a scheduled workout reminder
   * @param {Object} routineData - Routine information
   * @param {Date} scheduledDate - When the workout was scheduled for
   */
  sendScheduledWorkoutReminder(routineData, scheduledDate) {
    if (!this.areNotificationsEnabled()) return false;
    if (typeof window === 'undefined' || typeof window.Notification === 'undefined') return false;

    const normalizedDate = scheduledDate instanceof Date ? scheduledDate : new Date(scheduledDate);
    if (Number.isNaN(normalizedDate.getTime())) return false;

    try {
      const notification = new window.Notification(t('notification.workout_time'), {
        body: t('notification.time_for', { name: routineData.name }),
        icon: 'assets/icons/favicon-192x192.png',
        badge: 'assets/icons/favicon-32x32.png',
        tag: `scheduled-workout-${normalizedDate.getTime()}`,
        requireInteraction: false,
        data: { type: 'scheduled-workout', routineId: routineData.id },
      });

      notification.onclick = () => {
        window.focus();
        window.location.hash = `#routine-details/routine/${routineData.id}`;
        notification.close();
      };

      this.scheduledWorkoutNotification = notification;
      return true;
    } catch (error) {
      // F8 FIX: Guard against Notification constructor throwing
      logger.error('Failed to create scheduled workout notification:', error);
      return false;
    }
  }

  /**
   * Schedule a rest timer notification using Service Worker
   * This works even when the app is backgrounded
   * @param {number} delaySeconds - When to send the notification (in seconds from now)
   * @param {Object} workoutData - Workout/rest information
   */
  scheduleRestTimerNotification(delaySeconds, workoutData) {
    this._schedule('rest-timer', delaySeconds, { workoutData });
  }

  /**
   * Schedule a routine reminder notification
   * @param {number} delaySeconds - When to send the notification
   * @param {Object} routineData - Routine information
   */
  scheduleRoutineReminder(delaySeconds, routineData) {
    this._schedule('routine-reminder', delaySeconds, { routineData });
  }

  /**
   * Shared implementation for scheduling a notification via the Service Worker.
   * The SW uses a NotificationTrigger when supported (survives SW termination)
   * and falls back to an in-SW timer otherwise.
   * @param {string} type - Notification type ('rest-timer' | 'routine-reminder')
   * @param {number} delaySeconds - When to send the notification (in seconds from now)
   * @param {Object} payload - Type-specific data (workoutData, streakData or routineData)
   */
  _schedule(type, delaySeconds, payload) {
    if (!('serviceWorker' in navigator)) {
      logger.warn('Service Worker not supported');
      return;
    }

    const { workoutData, routineData } = payload || {};
    const title =
      type === 'routine-reminder'
        ? t('notification.workout_time')
        : t('notification.rest_complete');
    const body =
      type === 'routine-reminder'
        ? t('notification.time_for', {
            name: routineData?.name || t('notification.scheduled_workout'),
          })
        : t('notification.time_to_start', {
            name: workoutData?.exerciseName || t('notification.next_exercise'),
          });

    navigator.serviceWorker.ready
      .then((registration) => {
        // Check that registration.active exists before posting
        if (!registration.active) {
          logger.warn('Service Worker registration not active, cannot schedule notification');
          return;
        }

        // Use per-schedule tag for routine reminders to avoid collisions
        const tag =
          type === 'routine-reminder' && routineData?.id
            ? `routine-reminder-${routineData.id}`
            : type;

        registration.active.postMessage({
          type: 'SCHEDULE_NOTIFICATION',
          delaySeconds: delaySeconds,
          notificationType: type,
          title: title,
          body: body,
          locale: getLocale(),
          tag: tag,
          ...payload,
        });
      })
      .catch((error) => {
        logger.error('Failed to send message to Service Worker:', error);
      });
  }

  /**
   * Cancel a previously scheduled notification (matches by notification type)
   * @param {string} type - Notification type ('rest-timer' | 'routine-reminder')
   */
  cancelScheduledNotification(type) {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.ready
      .then((registration) => {
        registration.active.postMessage({
          type: 'CANCEL_SCHEDULED_NOTIFICATIONS',
          tag: type,
        });
      })
      .catch((error) => {
        logger.error('Failed to send message to Service Worker:', error);
      });
  }

  /**
   * Cancel all scheduled notifications
   */
  cancelAllNotifications() {
    // M13 FIX: Use the new clear methods for consistency
    this.clearRestTimerNotification();
    this.clearScheduledWorkoutNotification();
  }

  /**
   * Clean up notifications when leaving a view
   */
  cleanup() {
    this.cancelAllNotifications();
  }
}

// Export singleton instance
export const notificationService = new NotificationService();
