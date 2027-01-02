/**
 * SettingsView - Displays and manages app settings
 */

import { getState, updateState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { show } from '../services/toast-service.js';
import { notificationService } from '../services/notification-service.js';
import { applyTheme as applyThemePreference } from '../utils/theme.js';

export function renderSettingsView() {
  const main = document.getElementById('app');
  const state = getState();
  const settings = state.settings || {};
  const appearance = settings.appearance || {};
  const notifications = settings.notifications || {};
  const voiceCues = settings.voiceCues || {};
  const timerFeedback = settings.timerFeedback || {};

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
      <div class="flex-between mb-1rem">
        <h1>${t('settings.title')}</h1>
        <button class="btn btn-secondary btn-sm" data-nav="#home">${t('common.back')}</button>
      </div>

      <!-- Units Section -->
      <div class="settings-section">
        <h3>${t('settings.units')}</h3>
        <div class="setting-item">
          <label for="units-select">${t('settings.unit_system')}</label>
          <select id="units-select" class="setting-select">
            <option value="metric" ${settings.units === 'metric' ? 'selected' : ''}>${t('settings.units_metric')}</option>
            <option value="imperial" ${settings.units === 'imperial' ? 'selected' : ''}>${t('settings.units_imperial')}</option>
          </select>
        </div>
      </div>

      <!-- Notifications Section -->
      <div class="settings-section">
        <h3>${t('settings.notifications')}</h3>
        <div class="setting-item">
          <label for="notifications-toggle">
            <span>${t('settings.enable_notifications')}</span>
            <input type="checkbox" id="notifications-toggle" class="setting-toggle" ${notifications.enabled ? 'checked' : ''}>
          </label>
        </div>
        <div class="setting-item">
          <label for="workout-reminders-toggle">
            <span>${t('settings.workout_reminders')}</span>
            <input type="checkbox" id="workout-reminders-toggle" class="setting-toggle" ${notifications.workoutReminders ? 'checked' : ''}>
          </label>
        </div>
        <div class="setting-item">
          <label for="achievements-toggle">
            <span>${t('settings.achievement_notifications')}</span>
            <input type="checkbox" id="achievements-toggle" class="setting-toggle" ${notifications.achievements ? 'checked' : ''}>
          </label>
        </div>
      </div>

      <!-- Appearance Section -->
      <div class="settings-section">
        <h3>${t('settings.appearance')}</h3>
        <div class="setting-item">
          <label for="theme-select">${t('settings.theme')}</label>
          <select id="theme-select" class="setting-select">
            <option value="light" ${appearance.theme === 'light' ? 'selected' : ''}>${t('settings.theme_light')}</option>
            <option value="dark" ${appearance.theme === 'dark' ? 'selected' : ''}>${t('settings.theme_dark')}</option>
            <option value="system" ${appearance.theme === 'system' ? 'selected' : ''}>${t('settings.theme_system')}</option>
          </select>
        </div>
        <div class="setting-item">
          <label for="font-size-select">${t('settings.font_size')}</label>
          <select id="font-size-select" class="setting-select">
            <option value="small" ${appearance.fontSize === 'small' ? 'selected' : ''}>${t('settings.font_small')}</option>
            <option value="medium" ${appearance.fontSize === 'medium' ? 'selected' : ''}>${t('settings.font_medium')}</option>
            <option value="large" ${appearance.fontSize === 'large' ? 'selected' : ''}>${t('settings.font_large')}</option>
          </select>
        </div>
      </div>

      <!-- Voice Cues Section -->
      <div class="settings-section">
        <h3>${t('settings.voice_cues')}</h3>
        <div class="setting-item">
          <label for="voice-cues-toggle">
            <span>${t('settings.enable_voice_cues')}</span>
            <input type="checkbox" id="voice-cues-toggle" class="setting-toggle" ${voiceCues.enabled ? 'checked' : ''}>
          </label>
        </div>
      </div>

      <!-- Timer Feedback Section -->
      <div class="settings-section">
        <h3>${t('settings.timer_feedback')}</h3>
        <div class="setting-item">
          <label for="timer-feedback-master-toggle">
            <span>${t('settings.enable_timer_feedback')}</span>
            <input type="checkbox" id="timer-feedback-master-toggle" class="setting-toggle" ${timerFeedback.enabled !== false ? 'checked' : ''}>
          </label>
          <p class="detail-text">${t('settings.timer_feedback_desc')}</p>
        </div>
        <div class="setting-item setting-item-nested" id="timer-feedback-options">
          <div class="setting-item">
            <label for="timer-sound-toggle">
              <span>${t('settings.timer_sound')}</span>
              <input type="checkbox" id="timer-sound-toggle" class="setting-toggle" ${timerFeedback.sound !== false ? 'checked' : ''}>
            </label>
          </div>
          <div class="setting-item">
            <label for="timer-vibration-toggle">
              <span>${t('settings.timer_vibration')}</span>
              <input type="checkbox" id="timer-vibration-toggle" class="setting-toggle" ${timerFeedback.vibration !== false ? 'checked' : ''}>
            </label>
          </div>
        </div>
      </div>

      <!-- Data Management Section -->
      <div class="settings-section">
        <h3>${t('settings.data_management')}</h3>
        <p class="detail-text">${t('profile.data_management_desc')}</p>
        <div class="setting-item">
          <a href="#export-import" class="btn btn-secondary full-width">${t('profile.export_import')}</a>
        </div>
      </div>

      <!-- About Section -->
      <div class="settings-section">
        <h3>${t('settings.about')}</h3>
        <div class="setting-item">
          <p class="detail-text">
            ${t('settings.app_version')}: <span id="app-version-value">${getAppVersion()}</span>
          </p>
          <p class="detail-text">
            ${t('settings.app_description')}
          </p>
        </div>
      </div>
    </div>
  `;

  // Wire up event handlers
  const handlers = [];

  const unitsSelect = main.querySelector('#units-select');
  if (unitsSelect) {
    const handler = (e) => {
      const state = getState();
      updateState({
        settings: {
          ...(state.settings || {}),
          units: e.target.value,
        },
      });
      show(t('settings.units_updated'), 'success');
    };
    unitsSelect.addEventListener('change', handler);
    handlers.push([unitsSelect, 'change', handler]);
  }

  const themeSelect = main.querySelector('#theme-select');
  if (themeSelect) {
    const handler = (e) => {
      const state = getState();
      updateState({
        settings: {
          ...(state.settings || {}),
          appearance: {
            ...(state.settings?.appearance || {}),
            theme: e.target.value,
          },
        },
      });

      // Apply theme immediately
      applyTheme(e.target.value);
      show(t('settings.theme_updated'), 'success');
    };
    themeSelect.addEventListener('change', handler);
    handlers.push([themeSelect, 'change', handler]);
  }

  const fontSizeSelect = main.querySelector('#font-size-select');
  if (fontSizeSelect) {
    const handler = (e) => {
      const state = getState();
      updateState({
        settings: {
          ...(state.settings || {}),
          appearance: {
            ...(state.settings?.appearance || {}),
            fontSize: e.target.value,
          },
        },
      });

      applyFontSize(e.target.value);
      show(t('settings.font_size_updated'), 'success');
    };
    fontSizeSelect.addEventListener('change', handler);
    handlers.push([fontSizeSelect, 'change', handler]);
  }

  // Toggle switches
  const toggles = main.querySelectorAll('.setting-toggle');
  toggles.forEach((toggle) => {
    const handler = (e) => handleSettingToggle(e, main);
    toggle.addEventListener('change', handler);
    handlers.push([toggle, 'change', handler]);
  });

  // Clean up on view exit (router invokes this before re-rendering)
  main._currentViewCleanup = () => {
    handlers.forEach(([el, type, handler]) => {
      el.removeEventListener(type, handler);
    });
    handlers.length = 0;
  };
}

/**
 * Handle toggle switch changes
 * @param {Event} e - Change event
 * @param {HTMLElement} main - Root app element containing the settings view
 */
function handleSettingToggle(e, main) {
  const state = getState();
  const toggle = e.target;
  const settingPath = toggle.id.replace('-toggle', '');
  const currentFeedback = state.settings?.timerFeedback || {};

  let updates = {};

  if (settingPath === 'notifications') {
    updates = {
      settings: {
        ...state.settings,
        notifications: {
          ...state.settings.notifications,
          enabled: toggle.checked,
        },
      },
    };
  } else if (settingPath === 'workout-reminders') {
    updates = {
      settings: {
        ...state.settings,
        notifications: {
          ...state.settings.notifications,
          workoutReminders: toggle.checked,
        },
      },
    };
  } else if (settingPath === 'achievements') {
    updates = {
      settings: {
        ...state.settings,
        notifications: {
          ...state.settings.notifications,
          achievements: toggle.checked,
        },
      },
    };
  } else if (settingPath === 'voice-cues') {
    updates = {
      settings: {
        ...state.settings,
        voiceCues: {
          ...state.settings.voiceCues,
          enabled: toggle.checked,
        },
      },
    };
  } else if (settingPath === 'timer-sound') {
    updates = {
      settings: {
        ...state.settings,
        timerFeedback: {
          ...currentFeedback,
          sound: toggle.checked,
          // The master toggle stays enabled while any modality is active.
          enabled: toggle.checked || currentFeedback.vibration !== false,
        },
      },
    };
  } else if (settingPath === 'timer-vibration') {
    updates = {
      settings: {
        ...state.settings,
        timerFeedback: {
          ...currentFeedback,
          vibration: toggle.checked,
          // The master toggle stays enabled while any modality is active.
          enabled: toggle.checked || currentFeedback.sound !== false,
        },
      },
    };
  } else if (settingPath === 'timer-feedback-master') {
    // Master toggle controls all timer feedback
    updates = {
      settings: {
        ...state.settings,
        timerFeedback: {
          ...currentFeedback,
          enabled: toggle.checked,
          // Propagate to individual settings
          sound: toggle.checked,
          vibration: toggle.checked,
        },
      },
    };
    // Also update the individual toggle states in the UI
    const soundToggle = main?.querySelector('#timer-sound-toggle');
    const vibrationToggle = main?.querySelector('#timer-vibration-toggle');
    if (soundToggle) soundToggle.checked = toggle.checked;
    if (vibrationToggle) vibrationToggle.checked = toggle.checked;
  }

  // Keep the master switch in sync when a specific modality changes.
  if (settingPath === 'timer-sound' || settingPath === 'timer-vibration') {
    const masterToggle = main?.querySelector('#timer-feedback-master-toggle');
    if (masterToggle) {
      masterToggle.checked = updates.settings.timerFeedback.enabled !== false;
    }
  }

  if (Object.keys(updates).length > 0) {
    updateState(updates);

    // Request notification permission from this user gesture when enabling
    // notifications or reminders (requestPermission is a no-op if already set).
    if (
      toggle.checked &&
      ['notifications', 'workout-reminders', 'achievements'].includes(settingPath)
    ) {
      Promise.resolve(notificationService.requestPermission()).catch(() => {});
    }

    const settingName = toggle.parentElement.querySelector('span')?.textContent || settingPath;
    show(
      `${settingName}: ${toggle.checked ? t('settings.toggle_on') : t('settings.toggle_off')}`,
      'success',
    );
  }
}

/**
 * Apply theme to the app using the shared theme helper.
 */
function applyTheme(theme) {
  applyThemePreference(theme);
}

const FONT_SIZE_MAP = {
  small: '14px',
  medium: '16px',
  large: '18px',
};

/**
 * Apply font size to the app
 */
export function applyFontSize(fontSize) {
  const size = FONT_SIZE_MAP[fontSize] || FONT_SIZE_MAP.medium;
  document.documentElement.style.fontSize = size;
}

/**
 * Get app version from manifest or package.json
 * Falls back to '1.0.0' if not available
 */
function getAppVersion() {
  // Try to read from manifest.json or injected global
  if (window.__APP_VERSION__) {
    return window.__APP_VERSION__;
  }

  // M18 FIX: Try to fetch from manifest.json at runtime. The resolved
  // version is written back into #app-version-value so the About section
  // updates in place instead of staying on the fallback until re-entry.
  if (!getAppVersion._fetchPromise) {
    getAppVersion._fetchPromise = fetch('./manifest.json')
      .then((r) => r.json())
      .then((manifest) => {
        if (!manifest.version) return;
        window.__APP_VERSION__ = manifest.version;
        const el = document.getElementById('app-version-value');
        if (el) el.textContent = manifest.version;
      })
      .catch(() => {});
  }

  // Fallback to hardcoded version until the manifest fetch resolves
  return '1.0.0';
}

// Export for router usage
export default { render: renderSettingsView, applyFontSize };
