// Exercise Form View - Single form for add/edit exercise
// No tabs, no search list — just a clean form like the routine builder

import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { updateState } from '../services/state.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';

export async function renderExerciseForm(editId) {
  const app = document.getElementById('app');

  // Prefer explicit route params so editing works even when sessionStorage is
  // unavailable (private mode, disabled storage, etc.).
  let editIdFromSession = null;
  try {
    editIdFromSession = sessionStorage.getItem('editingExerciseId');
    if (editIdFromSession) sessionStorage.removeItem('editingExerciseId');
  } catch {
    editIdFromSession = null;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const editIdParam = urlParams.get('edit');

  // Check hash for ?edit= parameter like #exercise-form?edit=5
  let editIdFromHash = null;
  const hashParts = window.location.hash.split('?');
  if (hashParts.length > 1) {
    const searchParams = new URLSearchParams(hashParts[1]);
    editIdFromHash = searchParams.get('edit');
  }

  const actualEditId = editId || editIdParam || editIdFromHash || editIdFromSession || undefined;

  const isEditing = !!actualEditId;

  app.innerHTML =
    renderHeader() +
    `
    <div class="card">
      ${getFormHTML(isEditing, actualEditId)}
    </div>`;

  // Initialize the form service with render token to prevent race conditions
  const renderToken = Symbol('exercise-form-render');
  app._currentRenderToken = renderToken;

  // Use direct await import instead of setTimeout hack
  try {
    const { initExerciseForm } = await import('../services/exercise-form-service.js');
    // Check if render token is still valid (user hasn't navigated away)
    if (app._currentRenderToken === renderToken) {
      await initExerciseForm(actualEditId, updateState);
    }
  } catch (error) {
    // M-13 FIX: Use logger instead of console.error for consistent logging
    logger.error('Failed to initialize exercise form:', error);
  }
}

function getFormHTML(isEditing, editId) {
  // Use dedicated edit title key to avoid "Edit add exercise" bug
  const title = isEditing ? t('exercise_form.edit_title') : t('exercises.add');
  const submitLabel = isEditing ? t('common.save') : t('exercises.add');

  return `
    <div class="exercise-form-container">
      <div id="message" class="message" role="alert" aria-live="polite" aria-atomic="true"></div>

      <h2>${title}</h2>

      <!-- Add/Edit Exercise Form -->
      <form id="exerciseForm">
        ${isEditing ? '<input type="hidden" id="editId" name="id" value="' + escapeHtml(editId || '') + '">' : ''}

        <div class="form-group">
          <label for="name">${t('exercise.details.title')}</label>
          <input type="text" id="name" name="name" required minlength="2" maxlength="100" placeholder="${t('exercise_form.name_placeholder')}">
        </div>

        <div class="form-group">
          <label for="description">${t('exercise.details.description')}</label>
          <textarea id="description" name="description" maxlength="2000" placeholder="${t('exercise_form.description_placeholder')}"></textarea>
        </div>

        <div class="form-group">
          <label for="skill">${t('builder.category')}</label>
          <input type="text" id="skill" name="skill" required maxlength="100" placeholder="${t('exercise_form.skill_placeholder')}">
        </div>

        <div class="form-group">
          <label for="equipment">${t('exercise.details.equipment')}</label>
          <div class="checkbox-group" id="equipment-container" role="group" aria-labelledby="equipment-label">
            <span id="equipment-label" class="sr-only">${t('exercise.details.equipment')}</span>
          </div>
        </div>

        <div class="form-group">
          <label for="difficulty">${t('builder.difficulty')}</label>
          <select id="difficulty" name="difficulty">
            <option value="">${t('exercise_form.select_difficulty')}</option>
          </select>
        </div>

        <div class="form-group">
          <label for="image_url">${t('exercise_form.image_url')}</label>
          <input type="text" id="image_url" name="image_url" placeholder="assets/images/exercises/... or https://..." maxlength="500" title="${t('exercise_form.image_url_title')}">
        </div>

        <div class="form-group">
          <label for="video_url">${t('exercise_form.video_url')}</label>
          <input type="text" id="video_url" name="video_url" placeholder="assets/videos/exercises/... or https://..." maxlength="500" title="${t('exercise_form.video_url_title')}">
        </div>

        <div class="form-group">
          <label for="categories">${t('exercise.details.category')}</label>
          <div class="checkbox-group" id="categories-container" role="group" aria-labelledby="categories-label">
            <span id="categories-label" class="sr-only">${t('exercise.details.category')}</span>
          </div>
        </div>

        <div class="form-group">
          <label for="muscles">${t('exercise.details.muscles')}</label>
          <div class="checkbox-group" id="muscles-container" role="group" aria-labelledby="muscles-label">
            <span id="muscles-label" class="sr-only">${t('exercise.details.muscles')}</span>
          </div>
        </div>

        <div class="form-group">
          <label for="muscles_secondary">${t('exercise.details.secondary_muscles')}</label>
          <div class="checkbox-group" id="muscles_secondary-container" role="group" aria-labelledby="muscles_secondary-label">
            <span id="muscles_secondary-label" class="sr-only">${t('exercise.details.secondary_muscles')}</span>
          </div>
        </div>

        <!-- Prerequisites: Select exercises that must be mastered before this one -->
        <div class="form-group">
          <label for="prerequisites">${t('exercise.details.prerequisites')}</label>
          <select id="prerequisites" multiple size="6" class="w-100">
            <option value="">${t('exercise_form.select_prereq')}</option>
          </select>
          <small class="form-hint">${t('exercise_form.prereq_hint')}</small>
        </div>

        <!-- Progressions: Exercises that can be done after mastering this one -->
        <div class="form-group">
          <label for="progressions">${t('exercise.details.progressions')}</label>
          <select id="progressions" multiple size="6" class="w-100">
            <option value="">${t('exercise_form.select_progressions')}</option>
          </select>
          <small class="form-hint">${t('exercise_form.progression_hint')}</small>
        </div>

        <!-- Form Cues: Dynamic list of technique cues -->
        <div class="form-group">
          <label for="formCues">${t('exercise.details.form_cues')}</label>
          <div id="formCuesContainer" class="mb-05rem">
            <div class="dynamic-list-item" id="formCue-1">
              <input type="text" class="dynamic-list-input" placeholder="${t('exercise_form.form_cue_placeholder')}">
              <button type="button" class="btn btn-danger btn-sm remove-item" title="${t('exercise_form.remove')}">✕</button>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="addFormCueBtn">+ ${t('common.add')}</button>
        </div>

        <!-- Common Mistakes: Dynamic list of mistakes to avoid -->
        <div class="form-group">
          <label for="commonMistakes">${t('exercise.details.common_mistakes')}</label>
          <div id="commonMistakesContainer" class="mb-05rem">
            <div class="dynamic-list-item" id="mistake-1">
              <input type="text" class="dynamic-list-input" placeholder="${t('exercise_form.mistake_placeholder')}">
              <button type="button" class="btn btn-danger btn-sm remove-item" title="${t('exercise_form.remove')}">✕</button>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="addMistakeBtn">+ ${t('common.add')}</button>
        </div>

        <div class="button-group">
          <button type="submit" class="btn btn-primary">${submitLabel}</button>
          <button type="reset" class="btn btn-secondary">${t('common.clear')}</button>
          ${isEditing ? '<button type="button" class="btn btn-danger" id="deleteBtn">' + t('exercises.delete') + '</button>' : ''}
          ${isEditing ? '<button type="button" class="btn btn-secondary" id="cancelEditBtn">' + t('common.cancel') + '</button>' : ''}
        </div>
      </form>
    </div>`;
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderExerciseForm };
