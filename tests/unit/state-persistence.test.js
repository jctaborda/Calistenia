import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Regression tests for C-01/C-02:
 * - state persists to the shared IndexedDB `state` store (not a typo'd store)
 * - a reload restores the persisted user data
 * - `settings` exists with defaults on fresh installs and is persisted
 */

async function loadStateModule() {
  // Force a fresh module instance so this simulates a page reload.
  vi.resetModules();
  return import('../../js/services/state.js');
}

describe('state persistence (IndexedDB)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('provides complete settings defaults on a fresh install', async () => {
    const { initializeState, getState } = await loadStateModule();

    await initializeState();
    const state = getState();

    expect(state.settings).toBeDefined();
    expect(state.settings.units).toBe('metric');
    expect(state.settings.notifications).toMatchObject({
      enabled: true,
      workoutReminders: true,
      achievements: true,
    });
    expect(state.settings.appearance.fontSize).toBe('medium');
    expect(state.settings.timerFeedback).toMatchObject({ sound: true, vibration: true });
    expect(state.activeWorkout).toBeNull();
  });

  it('round-trips user data through IndexedDB across a module reload', async () => {
    let stateModule = await loadStateModule();
    await stateModule.initializeState();

    const initial = stateModule.getState();
    await stateModule.updateState({
      user: { ...initial.user, name: 'Persisted User', onboardingCompleted: true },
      settings: { ...initial.settings, units: 'imperial' },
      history: [{ id: 'workout-1', date: '2026-01-01' }],
    });

    // D-4 FIX: History is now IDB-only. The updateState call doesn't persist history
    // to localStorage, but the workout-completion-view would have called storeWorkout.
    // For this test, we need to manually persist to IDB to simulate the real flow.
    const { storeWorkout } = await import('../../js/services/database.js');
    await storeWorkout({ id: 'workout-1', date: '2026-01-01' });

    // Simulate a page reload: new module instance, same IndexedDB.
    stateModule = await loadStateModule();
    await stateModule.initializeState();

    const restored = stateModule.getState();
    expect(restored.user.name).toBe('Persisted User');
    expect(restored.user.onboardingCompleted).toBe(true);
    expect(restored.settings.units).toBe('imperial');
    // History should be loaded from IDB during initializeState
    expect(restored.history).toEqual([{ id: 'workout-1', date: '2026-01-01' }]);
  });

  it('merges partial persisted settings with the current defaults', async () => {
    let stateModule = await loadStateModule();
    await stateModule.initializeState();

    await stateModule.updateState({
      settings: { units: 'imperial' },
    });

    stateModule = await loadStateModule();
    await stateModule.initializeState();

    const restored = stateModule.getState();
    expect(restored.settings.units).toBe('imperial');
    expect(restored.settings.notifications.enabled).toBe(true);
    expect(restored.settings.appearance.fontSize).toBe('medium');
  });

  it('renders the settings view when a persisted snapshot has no settings', async () => {
    document.body.innerHTML = '<main id="app"></main>';

    const stateModule = await loadStateModule();
    await stateModule.initializeState();
    await stateModule.updateState({ settings: undefined });

    const { renderSettingsView } = await import('../../js/views/settings-view.js');
    expect(() => renderSettingsView()).not.toThrow();
    expect(document.getElementById('units-select')).not.toBeNull();

    document.body.innerHTML = '';
  });

  it('imports a legacy localStorage snapshot once', async () => {
    localStorage.setItem(
      'state',
      JSON.stringify({
        user: { name: 'Legacy User' },
        history: [{ id: 'legacy-workout' }],
      })
    );

    let stateModule = await loadStateModule();
    await stateModule.initializeState();

    expect(stateModule.getState().user.name).toBe('Legacy User');

    // IDB-ONLY MIGRATION: Workouts are now migrated to IndexedDB on first load.
    // After clearing localStorage, workouts persist in IDB (source of truth).
    localStorage.clear();
    stateModule = await loadStateModule();
    await stateModule.initializeState();

    const restored = stateModule.getState();
    expect(restored.user.name).toBe('User'); // Default name after reset
    // Note: History persists in IDB even after localStorage is cleared
    // This is the expected behavior for IDB-only mode
    expect(restored.settings.appearance.fontSize).toBe('medium'); // Default settings
  });
});
