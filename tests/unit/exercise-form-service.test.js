import { describe, it, expect, beforeEach, vi } from 'vitest';

const hoisted = vi.hoisted(() => {
  const makeExercise = () => ({
    id: 5,
    name: 'Old Name',
    description: 'Old description',
    skill: 'Push',
    image_url: '',
    video_url: '',
    categories: [1],
    muscles: [],
    muscles_secondary: [],
    equipment: [],
    prerequisites: [],
    progressions: [],
    difficulty: [1],
    formCues: ['Keep core tight'],
    commonMistakes: ['Do not sag'],
    media: { type: 'image', src: 'custom.png' },
    customField: 'keep-me',
    createdAt: '2025-01-01',
  });
  return {
    exercises: [],
    makeExercise,
    saveExercises: vi.fn(),
  };
});

vi.mock('../../js/services/data-cache.js', () => ({
  initializeDataCache: vi.fn().mockResolvedValue(true),
  loadAllCategories: vi.fn().mockResolvedValue([{ id: 1, name: 'Chest' }]),
  loadAllMuscles: vi.fn().mockResolvedValue([{ id: 1, name: 'Pectorals' }]),
  loadAllEquipment: vi.fn().mockResolvedValue([{ id: 1, name: 'None' }]),
  loadAllDifficulties: vi.fn().mockResolvedValue([{ id: 1, label: 'Beginner' }]),
  loadAllExercises: vi.fn().mockResolvedValue(hoisted.exercises),
  getDataFilename: vi.fn(() => './data/data.json'),
}));

vi.mock('../../js/services/database.js', () => ({
  getExerciseById: vi.fn().mockResolvedValue(null),
  exercisesLoad: vi.fn().mockResolvedValue(hoisted.exercises),
}));

vi.mock('../../js/services/storage.js', () => ({
  saveExercises: hoisted.saveExercises,
}));

vi.mock('../../js/services/toast-service.js', () => ({
  show: vi.fn(),
}));

vi.mock('../../js/services/confirmation-modal.js', () => ({
  showConfirmation: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../js/i18n.js', () => ({
  t: vi.fn((key) => key),
}));

import { initExerciseForm } from '../../js/services/exercise-form-service.js';
import * as dataCache from '../../js/services/data-cache.js';
import * as database from '../../js/services/database.js';
import * as storage from '../../js/services/storage.js';
import * as toast from '../../js/services/toast-service.js';
import * as confirmation from '../../js/services/confirmation-modal.js';
import * as i18n from '../../js/i18n.js';

function renderFormDom() {
  document.body.innerHTML = `
    <div id="app">
      <div id="message" class="message"></div>
      <form id="exerciseForm">
        <input type="hidden" id="editId" name="id" value="5">
        <input id="name" name="name">
        <textarea id="description" name="description"></textarea>
        <input id="skill" name="skill">
        <input id="image_url" name="image_url">
        <input id="video_url" name="video_url">
        <select id="difficulty" name="difficulty">
          <option value=""></option>
          <option value="1">Beginner</option>
        </select>
        <div id="equipment-container"></div>
        <div id="categories-container"></div>
        <div id="muscles-container"></div>
        <div id="muscles_secondary-container"></div>
        <select id="prerequisites" multiple>
          <option value=""></option>
          <option value="1">One</option>
        </select>
        <select id="progressions" multiple>
          <option value=""></option>
          <option value="1">One</option>
        </select>
        <div id="formCuesContainer"></div>
        <button type="button" id="addFormCueBtn"></button>
        <div id="commonMistakesContainer"></div>
        <button type="button" id="addMistakeBtn"></button>
        <button type="button" id="deleteBtn"></button>
        <button type="button" id="cancelEditBtn"></button>
        <button type="submit">Save</button>
      </form>
    </div>
  `;
}

describe('Exercise form service', () => {
  beforeEach(() => {
    localStorage.clear();
    hoisted.exercises.length = 0;
    hoisted.exercises.push(hoisted.makeExercise());
    hoisted.saveExercises.mockReset();
    hoisted.saveExercises.mockResolvedValue({ success: true });
    dataCache.initializeDataCache.mockResolvedValue(true);
    dataCache.loadAllCategories.mockResolvedValue([{ id: 1, name: 'Chest' }]);
    dataCache.loadAllMuscles.mockResolvedValue([{ id: 1, name: 'Pectorals' }]);
    dataCache.loadAllEquipment.mockResolvedValue([{ id: 1, name: 'None' }]);
    dataCache.loadAllDifficulties.mockResolvedValue([{ id: 1, label: 'Beginner' }]);
    dataCache.loadAllExercises.mockResolvedValue(hoisted.exercises);
    database.getExerciseById.mockResolvedValue(null);
    database.exercisesLoad.mockResolvedValue(hoisted.exercises);
    storage.saveExercises.mockResolvedValue({ success: true });
    toast.show.mockReset();
    confirmation.showConfirmation.mockResolvedValue(true);
    i18n.t.mockImplementation((key) => key);
    renderFormDom();
  });

  it('loads edit data and keeps dynamic list DOM ids unique across both lists', async () => {
    await initExerciseForm(5, vi.fn());

    const cueAdd = document.getElementById('addFormCueBtn');
    const mistakeAdd = document.getElementById('addMistakeBtn');
    cueAdd.click();
    cueAdd.click();
    mistakeAdd.click();
    mistakeAdd.click();

    const ids = Array.from(document.querySelectorAll('.dynamic-list-item')).map((el) => el.id);
    expect(ids.length).toBeGreaterThanOrEqual(6);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('merges edits into the existing exercise instead of dropping unrepresented fields', async () => {
    const setStateFn = vi.fn();
    await initExerciseForm(5, setStateFn);

    document.getElementById('name').value = 'Updated Name';
    const form = document.getElementById('exerciseForm');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => expect(hoisted.saveExercises).toHaveBeenCalledTimes(1));

    const savedExercises = hoisted.saveExercises.mock.calls[0][0];
    const updated = savedExercises[0];
    expect(updated.id).toBe(5);
    expect(updated.name).toBe('Updated Name');
    expect(updated.media).toEqual({ type: 'image', src: 'custom.png' });
    expect(updated.customField).toBe('keep-me');
    expect(updated.createdAt).toBe('2025-01-01');
    expect(updated.formCues).toEqual(['Keep core tight']);
    expect(setStateFn).toHaveBeenCalledWith({ exercises: savedExercises });
  });
});
