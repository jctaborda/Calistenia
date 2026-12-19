import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  initExerciseForm: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../js/components/header.js', () => ({
  renderHeader: vi.fn().mockResolvedValue('<header></header>'),
}));

vi.mock('../../js/i18n.js', () => ({
  t: vi.fn((key) => key),
}));

vi.mock('../../js/services/state.js', () => ({
  updateState: vi.fn(),
}));

vi.mock('../../js/services/exercise-form-service.js', () => ({
  initExerciseForm: hoisted.initExerciseForm,
}));

import { renderExerciseForm } from '../../js/views/exercise-form-view.js';

describe('Exercise form view edit route', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    hoisted.initExerciseForm.mockClear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
  });

  it('reads the edit id from the hash route when sessionStorage is unavailable', async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/#exercise-form?edit=5');
    const originalSessionStorage = window.sessionStorage;
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('storage disabled');
      },
    });

    try {
      await renderExerciseForm();
      await vi.advanceTimersByTimeAsync(60);

      expect(hoisted.initExerciseForm).toHaveBeenCalledWith('5', expect.any(Function));
    } finally {
      Object.defineProperty(window, 'sessionStorage', {
        configurable: true,
        value: originalSessionStorage,
      });
    }
  });

  it('prefers an explicit editId argument over hash parameters', async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/#exercise-form?edit=5');

    await renderExerciseForm('9');
    await vi.advanceTimersByTimeAsync(60);

    expect(hoisted.initExerciseForm).toHaveBeenCalledWith('9', expect.any(Function));
  });
});
