import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../../js/services/state.js', () => ({
  getState: vi.fn(() => ({
    user: { name: 'User' },
    settings: {
      notifications: { enabled: true, workoutReminders: true, achievements: true },
      appearance: {},
      voiceCues: { enabled: true },
      timerFeedback: { sound: true, vibration: true },
    },
  })),
  updateState: vi.fn(),
}));

vi.mock('../../js/services/toast-service.js', () => ({
  show: vi.fn(),
}));

vi.mock('../../js/services/notification-service.js', () => ({
  notificationService: {
    requestPermission: vi.fn().mockResolvedValue('granted'),
  },
}));

import { renderSettingsView } from '../../js/views/settings-view.js';
import { notificationService } from '../../js/services/notification-service.js';

describe('Settings notification permission request', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    vi.clearAllMocks();
    renderSettingsView();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('requests notification permission when enabling notifications', () => {
    const toggle = document.getElementById('notifications-toggle');

    toggle.checked = false;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
    expect(notificationService.requestPermission).not.toHaveBeenCalled();

    toggle.checked = true;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
    expect(notificationService.requestPermission).toHaveBeenCalledTimes(1);
  });

  it('requests notification permission when enabling workout reminders', () => {
    const toggle = document.getElementById('workout-reminders-toggle');

    toggle.checked = true;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
    expect(notificationService.requestPermission).toHaveBeenCalledTimes(1);
  });
});
