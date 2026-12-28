/**
 * RoutineSchedulingService - Handles scheduled workouts and reminders
 */
import { generateId } from '../utils/id-utils.js';
import { getState } from './state.js';
import { logger } from '../utils/logger.js';

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class RoutineSchedulingService {
  constructor() {
    this.scheduledWorkouts = [];
    this.reminderInterval = null;
    // Load persisted schedules so they survive page reloads
    this.loadScheduledWorkouts();
  }

  /**
   * Check if workout reminders are enabled in app settings
   * @returns {boolean}
   */
  _isWorkoutRemindersEnabled() {
    try {
      const state = getState();
      return state.settings?.notifications?.workoutReminders !== false;
    } catch {
      // H5 FIX: Return false on error instead of true
      return false;
    }
  }

  /**
   * Get state to access routines and history
   */
  async getState() {
    const { getState } = await import('./state.js');
    return await getState();
  }

  /**
   * Schedule a workout
   * @param {Object} routine - Routine to schedule
   * @param {Date} scheduledDate - When to perform the workout
   * @param {string} dayOfWeek - Day of week (0-6, 0=Sunday) for recurring
   * @param {boolean} recurring - Whether this is a recurring schedule
   */
  async scheduleWorkout(routine, scheduledDate = null, dayOfWeek = null, recurring = false) {
    const { routines } = await this.getState();
    const routineToSchedule = routines.find((r) => r.id === routine.id) || routine;

    const schedule = {
      id: generateId(),
      routineId: routineToSchedule.id,
      routineName: routineToSchedule.name,
      scheduledDate: scheduledDate || new Date(),
      dayOfWeek: dayOfWeek, // For recurring schedules
      recurring: recurring,
      notified: false,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    this.scheduledWorkouts.push(schedule);
    this.saveScheduledWorkouts();

    // Set reminder if not recurring
    if (!recurring && scheduledDate) {
      this.setReminder(schedule);
    }

    return schedule;
  }

  /**
   * Set a notification reminder for a scheduled workout
   * @param {Object} schedule - Scheduled workout
   */
  async setReminder(schedule) {
    const { notificationService } = await import('./notification-service.js');

    // Check both browser permission AND app settings
    if (!notificationService.areNotificationsEnabled()) return;
    if (!this._isWorkoutRemindersEnabled()) return;

    const now = new Date();
    const scheduled = new Date(schedule.scheduledDate);
    if (Number.isNaN(scheduled.getTime())) return;

    const delaySeconds = Math.max(0, (scheduled - now) / 1000);

    if (delaySeconds <= 0) {
      // Already scheduled, send immediately
      this.notifyScheduledWorkout(schedule);
      return;
    }

    // Schedule notification via Service Worker with per-schedule tag
    notificationService.scheduleRoutineReminder(delaySeconds, {
      id: schedule.id,
      routineId: schedule.routineId,
      name: schedule.routineName,
    });
  }

  /**
   * Send notification for scheduled workout
   * @param {Object} schedule - Scheduled workout
   */
  async notifyScheduledWorkout(schedule) {
    const { notificationService } = await import('./notification-service.js');

    const sent = notificationService.sendScheduledWorkoutReminder(
      { id: schedule.routineId, name: schedule.routineName },
      schedule.scheduledDate,
    );

    // M-39: only consume the reminder when it was actually displayed
    if (sent) {
      schedule.notified = true;
      schedule.notifiedDate = new Date().toDateString();
      this.saveScheduledWorkouts();
    }
    return sent;
  }

  /**
   * Cancel a scheduled workout
   * @param {number} scheduleId - ID of schedule to cancel
   */
  cancelSchedule(scheduleId) {
    const index = this.scheduledWorkouts.findIndex(
      (s) => String(s.id) === String(scheduleId),
    );
    if (index !== -1) {
      const schedule = this.scheduledWorkouts[index];
      this.scheduledWorkouts.splice(index, 1);
      this.saveScheduledWorkouts();

      // Cancel any pending notification scheduled for this schedule (per-schedule tag)
      if (!schedule.recurring && schedule.scheduledDate) {
        import('./notification-service.js')
          .then(({ notificationService }) => {
            notificationService.cancelScheduledNotification(
              `routine-reminder-${schedule.id}`,
            );
          })
          .catch(() => {});
      }

      return true;
    }
    return false;
  }

  /**
   * Complete a scheduled workout
   * @param {number} scheduleId - ID of schedule to complete
   */
  completeSchedule(scheduleId) {
    const schedule = this.scheduledWorkouts.find(
      (s) => String(s.id) === String(scheduleId),
    );
    if (schedule) {
      schedule.completed = true;
      schedule.completedAt = new Date().toISOString();
      this.saveScheduledWorkouts();

      // M12 FIX: Cancel any pending notifications for this schedule
      import('./notification-service.js')
        .then(({ notificationService }) => {
          notificationService.cancelScheduledNotification(`routine-reminder-${schedule.id}`);
        })
        .catch(() => {});

      return schedule;
    }
    return null;
  }

  /**
   * Remove a scheduled workout
   * @param {number} scheduleId - ID of schedule to remove
   */
  removeSchedule(scheduleId) {
    const index = this.scheduledWorkouts.findIndex(
      (s) => String(s.id) === String(scheduleId),
    );
    if (index !== -1) {
      const schedule = this.scheduledWorkouts[index];
      this.scheduledWorkouts.splice(index, 1);
      this.saveScheduledWorkouts();

      // M12 FIX: Cancel any pending notifications for this schedule
      import('./notification-service.js')
        .then(({ notificationService }) => {
          notificationService.cancelScheduledNotification(`routine-reminder-${schedule.id}`);
        })
        .catch(() => {});

      return true;
    }
    return false;
  }

  /**
   * Get upcoming scheduled workouts
   * @param {number} limit - Maximum number to return
   * @returns {Array} Upcoming schedules
   */
  getUpcomingSchedules(limit = 10) {
    const now = new Date();
    const upcoming = this.scheduledWorkouts
      .filter((s) => !s.completed && new Date(s.scheduledDate) >= now)
      .sort((a, b) => new Date(a.scheduledDate) - new Date(b.scheduledDate))
      .slice(0, limit);

    return upcoming;
  }

  /**
   * Get past scheduled workouts
   * @param {number} limit - Maximum number to return
   * @returns {Array} Past schedules
   */
  getPastSchedules(limit = 20) {
    const now = new Date();
    const past = this.scheduledWorkouts
      .filter((s) => new Date(s.scheduledDate) < now)
      .sort((a, b) => new Date(b.scheduledDate) - new Date(a.scheduledDate))
      .slice(0, limit);

    return past;
  }

  /**
   * Get all schedules
   * @returns {Array} All schedules
   */
  getAllSchedules() {
    return [...this.scheduledWorkouts];
  }

  /**
   * Get scheduled workouts for a specific day
   * @param {Date} date - Date to check
   * @returns {Array} Schedules for that day
   */
  getSchedulesForDay(date) {
    const dayKey = date.toDateString();
    return this.scheduledWorkouts.filter((s) => {
      // M12 FIX: Use explicit check for dayOfWeek (handles undefined)
      if (s.recurring && s.dayOfWeek !== undefined && s.dayOfWeek !== null) {
        return date.getDay() === s.dayOfWeek && !s.completed;
      }
      return new Date(s.scheduledDate).toDateString() === dayKey && !s.completed;
    });
  }

  /**
   * Get recurring schedules
   * @returns {Array} Recurring schedules
   */
  getRecurringSchedules() {
    return this.scheduledWorkouts.filter((s) => s.recurring && !s.completed);
  }

  /**
   * Save scheduled workouts to localStorage
   */
  saveScheduledWorkouts() {
    try {
      localStorage.setItem('scheduledWorkouts', JSON.stringify(this.scheduledWorkouts));
    } catch (error) {
      logger.error('Failed to save scheduled workouts:', error);
    }
  }

  /**
   * Load scheduled workouts from localStorage
   */
  loadScheduledWorkouts() {
    try {
      const data = localStorage.getItem('scheduledWorkouts');
      if (data) {
        const parsed = JSON.parse(data);
        // M12 FIX: Validate structure before assigning
        if (Array.isArray(parsed)) {
          this.scheduledWorkouts = parsed.filter(
            (s) => s && typeof s === 'object' && s.id !== undefined,
          );
        } else {
          logger.warn('[RoutineScheduling] Invalid scheduledWorkouts structure, resetting');
          this.scheduledWorkouts = [];
        }
      }
    } catch (error) {
      logger.error('Failed to load scheduled workouts:', error);
      this.scheduledWorkouts = [];
    }
  }

  /**
   * Check for upcoming schedules and send reminders
   */
  async checkAndRemind() {
    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay();

    for (const schedule of this.scheduledWorkouts) {
      if (schedule.completed) continue;

      // Recurring schedules should remind once per day, not once ever
      if (
        schedule.recurring &&
        schedule.notified &&
        schedule.notifiedDate !== new Date().toDateString()
      ) {
        schedule.notified = false;
        delete schedule.notifiedDate;
      }

      if (schedule.notified) continue;

      let shouldRemind = false;

      if (schedule.recurring && schedule.dayOfWeek === dayOfWeek) {
        // Check if it's a good time to remind (e.g., morning or evening)
        if (hour >= 8 && hour < 22) {
          shouldRemind = true;
        }
      } else if (!schedule.recurring) {
        const scheduled = new Date(schedule.scheduledDate);
        if (scheduled >= now && scheduled < new Date(now.getTime() + 60 * 60 * 1000)) {
          // Scheduled within the next hour
          shouldRemind = true;
        }
      }

      if (shouldRemind) {
        await this.notifyScheduledWorkout(schedule);
      }
    }
  }

  /**
   * Start periodic reminder checks (call once at app startup)
   * @param {number} intervalMs - Check interval in ms (defaults to 30 minutes)
   */
  startReminderCheck(intervalMs = 30 * 60 * 1000) {
    if (this.reminderInterval) return;

    this.checkAndRemind().catch((err) => logger.warn('Reminder check failed:', err));

    this.reminderInterval = setInterval(() => {
      this.checkAndRemind().catch((err) => logger.warn('Reminder check failed:', err));
    }, intervalMs);
  }

  /**
   * Stop periodic reminder checks
   */
  stopReminderCheck() {
    if (this.reminderInterval) {
      clearInterval(this.reminderInterval);
      this.reminderInterval = null;
    }
  }

  /**
   * Clean up old completed schedules
   */
  cleanupOldSchedules(months = 3) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - months * 30);

    this.scheduledWorkouts = this.scheduledWorkouts.filter((s) => {
      const completedAt = s.completedAt ? new Date(s.completedAt) : new Date(s.scheduledDate);
      return !s.completed || completedAt >= cutoffDate;
    });

    this.saveScheduledWorkouts();
  }

  /**
   * Reload schedules from localStorage and reschedule notifications
   * Call this after importing data to ensure service state is in sync
   */
  async reloadSchedules() {
    this.loadScheduledWorkouts();

    // Reschedule notifications for upcoming schedules
    const now = new Date();
    for (const schedule of this.scheduledWorkouts) {
      if (schedule.completed || schedule.notified) continue;

      // Only reschedule non-recurring schedules with future dates
      if (!schedule.recurring && schedule.scheduledDate) {
        const scheduled = new Date(schedule.scheduledDate);
        if (scheduled > now) {
          await this.setReminder(schedule);
        }
      }
    }
  }

  /**
   * Generate calendar view data for a month
   * @param {number} year - Year
   * @param {number} month - Month (0-11)
   * @returns {Object} Calendar data
   */
  generateCalendarData(year, month) {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDay = firstDay.getDay();

    const calendar = {};

    // Initialize all days
    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month, i);
      const today = new Date();
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      calendar[i] = {
        date: formatLocalDate(date),
        schedules: [],
        isToday: date.toDateString() === today.toDateString(),
        isPast: date < startOfToday,
      };
    }

    // Add schedules to calendar days
    this.scheduledWorkouts.forEach((schedule) => {
      if (schedule.recurring && schedule.dayOfWeek !== null) {
        // Add to all occurrences of this day of week in the month
        for (let i = 1; i <= daysInMonth; i++) {
          const date = new Date(year, month, i);
          if (date.getDay() === schedule.dayOfWeek && !schedule.completed) {
            calendar[i].schedules.push({
              ...schedule,
              actualDate: formatLocalDate(date),
            });
          }
        }
      } else {
        const scheduleDate = new Date(schedule.scheduledDate);
        if (
          scheduleDate.getMonth() === month &&
          scheduleDate.getFullYear() === year &&
          !schedule.completed
        ) {
          const day = scheduleDate.getDate();
          calendar[day].schedules.push(schedule);
        }
      }
    });

    return {
      year,
      month,
      days: daysInMonth,
      startingDay,
      calendar,
    };
  }

  /**
   * Get statistics
   * @returns {Object} Scheduling statistics
   */
  async getStatistics() {
    const now = new Date();
    const completed = this.scheduledWorkouts.filter((s) => s.completed);
    const upcoming = this.getUpcomingSchedules();
    const recurring = this.getRecurringSchedules();

    // Calculate completion rate
    const totalScheduled = this.scheduledWorkouts.filter((s) => new Date(s.scheduledDate) < now);
    const completionRate =
      totalScheduled.length > 0
        ? Math.round(
          (completed.filter((c) => new Date(c.scheduledDate) < now).length /
              totalScheduled.length) *
              100,
        )
        : 0;

    return {
      totalScheduled: this.scheduledWorkouts.length,
      upcoming: upcoming.length,
      completed: completed.length,
      recurring: recurring.length,
      completionRate,
      thisMonth: completed.filter((c) => {
        const date = new Date(c.completedAt || c.scheduledDate);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }).length,
    };
  }
}

// Export singleton instance
export const routineSchedulingService = new RoutineSchedulingService();
