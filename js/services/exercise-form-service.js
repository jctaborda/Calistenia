// Exercise Form Service - Handles all exercise form operations including prerequisites, progressions, formCues, and commonMistakes
// Single form for both add and edit — populated differently depending on editId

import { escapeHtml } from '../utils/html-helpers.js';
import { show } from './toast-service.js';
import { showConfirmation } from './confirmation-modal.js';
import { t } from '../i18n.js';
import { logger } from '../utils/logger.js';
import { ValidationService } from './validation.js';
import { saveExercises as saveExercisesToStorage } from './storage.js';

function showErrorWithDetails(messageKey, error) {
  const message = t(messageKey);
  const details = error && error.message ? String(error.message) : '';
  show(details ? t('exercise_form.with_details', { message, details }) : message, 'error');
}

export async function initExerciseForm(editId, setStateFn) {
  const references = {
    categories: [],
    muscles: [],
    equipment: [],
    difficulties: [],
    exercises: [],
  };

  let editingExerciseId = null;

  // Shared counter so dynamic list rows always get document-unique IDs.
  let dynamicItemCounter = 0;

  // Setup event listeners
  setupFormListeners(setStateFn);

  // Load all data first
  await loadReferences();

  // If editing, load the exercise and populate the form
  if (editId) {
    await loadExerciseForEditById(editId);
  }

  // ==================== HELPER FUNCTIONS ====================

  function setupFormListeners(setStateFn) {
    // Single form handles both add and edit
    document
      .getElementById('exerciseForm')
      ?.addEventListener('submit', handleExerciseSubmit.bind(null, setStateFn));
    document
      .getElementById('deleteBtn')
      ?.addEventListener('click', handleDeleteExercise.bind(null, setStateFn));
    document.getElementById('cancelEditBtn')?.addEventListener('click', cancelEdit);

    // Dynamic list event delegation
    setupDynamicListEvents();
  }

  async function loadReferences() {
    try {
      const dataCache = await import('./data-cache.js');
      await dataCache.initializeDataCache();

      references.categories = await dataCache.loadAllCategories();
      references.muscles = await dataCache.loadAllMuscles();
      references.equipment = await dataCache.loadAllEquipment();
      references.difficulties = await dataCache.loadAllDifficulties();

      // FIX: Use data-cache for exercises instead of bypassing to IndexedDB
      references.exercises = await dataCache.loadAllExercises();

      populateEquipmentCheckboxes();
      populateCategoryCheckboxes();
      populateMuscleCheckboxes();
      populateDifficultySelects(references.difficulties);
      populateExerciseSelects(references.exercises);
    } catch (error) {
      showErrorWithDetails('exercise_form.error_loading_reference_data', error);
    }
  }

  function populateExerciseSelects(exercises) {
    const exerciseOptions = exercises
      .map((ex) => `<option value="${ex.id}">${escapeHtml(ex.name)}</option>`)
      .join('');

    const prereqSelect = document.getElementById('prerequisites');
    if (prereqSelect) {
      prereqSelect.innerHTML =
        `<option value="">${t('exercise_form.select_prereq')}</option>` + exerciseOptions;
    }

    const progSelect = document.getElementById('progressions');
    if (progSelect) {
      progSelect.innerHTML =
        `<option value="">${t('exercise_form.select_progressions')}</option>` + exerciseOptions;
    }
  }

  function populateEquipmentCheckboxes() {
    const container = document.getElementById('equipment-container');
    if (container) {
      container.innerHTML = references.equipment
        .map(
          (eq) =>
            `<label class="checkbox-item">
          <input type="checkbox" name="equipment" value="${escapeHtml(String(eq.id))}">
          ${escapeHtml(eq.name)}
        </label>`,
        )
        .join('');
    }
  }

  function populateCategoryCheckboxes() {
    const container = document.getElementById('categories-container');
    if (container) {
      container.innerHTML = references.categories
        .map(
          (cat) =>
            `<label class="checkbox-item">
          <input type="checkbox" name="categories" value="${escapeHtml(String(cat.id))}">
          ${escapeHtml(cat.name)}
        </label>`,
        )
        .join('');
    }
  }

  function populateMuscleCheckboxes() {
    const musclesContainer = document.getElementById('muscles-container');
    if (musclesContainer) {
      musclesContainer.innerHTML = references.muscles
        .map(
          (mus) =>
            `<label class="checkbox-item">
          <input type="checkbox" name="muscles" value="${escapeHtml(String(mus.id))}">
          ${escapeHtml(mus.name_en || mus.name)}
        </label>`,
        )
        .join('');
    }

    const secondaryContainer = document.getElementById('muscles_secondary-container');
    if (secondaryContainer) {
      secondaryContainer.innerHTML = references.muscles
        .map(
          (mus) =>
            `<label class="checkbox-item">
          <input type="checkbox" name="muscles_secondary" value="${escapeHtml(String(mus.id))}">
          ${escapeHtml(mus.name_en || mus.name)}
        </label>`,
        )
        .join('');
    }
  }

  function populateDifficultySelects(difficulties) {
    const difficultyOptions = difficulties
      .map(
        (d) =>
          `<option value="${escapeHtml(String(d.id))}">${escapeHtml(d.label || d.name)}</option>`,
      )
      .join('');

    const select = document.getElementById('difficulty');
    if (select) {
      select.innerHTML =
        `<option value="">${t('exercise_form.select_difficulty')}</option>` + difficultyOptions;
    }
  }

  async function loadExerciseForEditById(exerciseId) {
    try {
      // Step 1: Check in-memory references (try both string and numeric comparison)
      let exercise = references.exercises.find(
        (ex) => String(ex.id) === String(exerciseId) || Number(ex.id) === Number(exerciseId),
      );

      if (!exercise) {
        // Step 2: Try IndexedDB directly
        const { getExerciseById } = await import('../services/database.js');
        exercise = await getExerciseById(exerciseId);
      }

      if (!exercise) {
        // Step 3: Load exercises from IndexedDB fresh (in case loadReferences didn't get user data)
        const { exercisesLoad } = await import('../services/database.js');
        const allExercises = await exercisesLoad();
        exercise = allExercises.find(
          (ex) => String(ex.id) === String(exerciseId) || Number(ex.id) === Number(exerciseId),
        );
        if (exercise) {
          references.exercises = allExercises;
        }
      }

      if (!exercise) {
        logger.error(
          '[ExerciseForm] Could not find exercise with ID:',
          exerciseId,
          'in cached data or IndexedDB',
        );
        throw new Error(t('exercise_form.exercise_not_found'));
      }

      editingExerciseId = exercise.id;

      // Fill text fields
      const name = document.getElementById('name');
      const description = document.getElementById('description');
      const skill = document.getElementById('skill');
      const image_url = document.getElementById('image_url');
      const video_url = document.getElementById('video_url');

      if (name) name.value = exercise.name || '';
      if (description) description.value = exercise.description || '';
      if (skill) skill.value = exercise.skill || '';
      if (image_url) image_url.value = exercise.image_url || '';
      if (video_url) video_url.value = exercise.video_url || '';

      // Set difficulty select - normalize to handle both array and scalar values
      const difficulty = document.getElementById('difficulty');
      if (difficulty) {
        // Handle both array and scalar difficulty values
        const difficultyValue = Array.isArray(exercise.difficulty)
          ? exercise.difficulty[0]
          : exercise.difficulty;
        difficulty.value = difficultyValue || '';
      }

      // Check checkboxes
      const equipmentIds = Array.isArray(exercise.equipment)
        ? exercise.equipment
        : [exercise.equipment];
      checkCheckboxes('equipment', equipmentIds);

      checkCheckboxes('categories', exercise.categories || []);
      checkCheckboxes('muscles', exercise.muscles || []);
      checkCheckboxes('muscles_secondary', exercise.muscles_secondary || []);

      // Set prerequisites select
      const prereqIds = Array.isArray(exercise.prerequisites) ? exercise.prerequisites : [];
      const prereqSelect = document.getElementById('prerequisites');
      if (prereqSelect) {
        // Compare as strings: custom exercises have string IDs (parseInt would yield NaN)
        Array.from(prereqSelect.options).forEach((opt) => {
          opt.selected = prereqIds.some((id) => String(id) === String(opt.value));
        });
      }

      // Set progressions select
      const progIds = Array.isArray(exercise.progressions) ? exercise.progressions : [];
      const progSelect = document.getElementById('progressions');
      if (progSelect) {
        Array.from(progSelect.options).forEach((opt) => {
          opt.selected = progIds.some((id) => String(id) === String(opt.value));
        });
      }

      // Load formCues dynamic list
      const formCues = Array.isArray(exercise.formCues) ? exercise.formCues : [];
      loadDynamicList('formCuesContainer', formCues);

      // Load commonMistakes dynamic list
      const mistakes = Array.isArray(exercise.commonMistakes) ? exercise.commonMistakes : [];
      loadDynamicList('commonMistakesContainer', mistakes);
    } catch (error) {
      showErrorWithDetails('exercise_form.error_loading_exercise', error);
    }
  }

  function checkCheckboxes(name, values) {
    const container = document.getElementById(name + '-container');
    if (!container) return;
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach((cb) => {
      const cbId = String(cb.value);
      cb.checked = values.some((v) => String(v) === cbId);
    });
  }

  function loadDynamicList(containerId, values) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    if (values && values.length > 0) {
      values.forEach((value) => {
        addItemToContainer(container, value);
      });
    } else {
      addItemToContainer(container, '');
    }
  }

  function nextDynamicItemId(container) {
    const prefix = container.id === 'commonMistakesContainer' ? 'mistake' : 'formCue';
    let id;
    do {
      id = `${prefix}-${++dynamicItemCounter}`;
    } while (document.getElementById(id));
    return id;
  }

  function addItemToContainer(container, value) {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'dynamic-list-item';
    itemDiv.id = nextDynamicItemId(container);
    itemDiv.innerHTML = `
      <input type="text" class="dynamic-list-input" value="${escapeHtml(value)}" placeholder="${escapeHtml(t('exercise_form.item_placeholder'))}">
      <button type="button" class="btn btn-danger btn-sm remove-item" title="${escapeHtml(t('exercise_form.remove'))}">✕</button>
    `;
    container.appendChild(itemDiv);
  }

  function setupDynamicListEvents() {
    // Event delegation for dynamic list items
    const formCuesContainer = document.getElementById('formCuesContainer');
    const mistakesContainer = document.getElementById('commonMistakesContainer');

    [formCuesContainer, mistakesContainer].forEach((container) => {
      if (!container) return;

      const addButtonId = container.id === 'formCuesContainer' ? 'addFormCueBtn' : 'addMistakeBtn';
      const addBtn = document.getElementById(addButtonId);

      if (addBtn) {
        addBtn.addEventListener('click', () => {
          addItemToContainer(container, '');
        });
      }

      container.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-item')) {
          const item = e.target.closest('.dynamic-list-item');
          if (item) {
            const items = container.querySelectorAll('.dynamic-list-item');
            if (items.length > 1) {
              item.remove();
            } else {
              const input = item.querySelector('input');
              if (input) input.value = '';
            }
          }
        }
      });
    });
  }

  function getCheckedValues(name) {
    const container = document.getElementById(name + '-container');
    if (!container) return [];
    const checkboxes = container.querySelectorAll('input[type="checkbox"]:checked');
    // Keep raw string values (no parseInt): custom exercises have string IDs
    return Array.from(checkboxes).map((cb) => cb.value);
  }

  function getDynamicListValues(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    const inputs = container.querySelectorAll('.dynamic-list-input');
    return Array.from(inputs)
      .map((input) => input.value.trim())
      .filter((value) => value.length > 0);
  }

  async function handleExerciseSubmit(setStateFn, e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());

    // Validate form data before processing
    try {
      const validationResult = ValidationService.validateExerciseForm(formData);

      if (!validationResult.valid) {
        ValidationService.clearAllErrors();
        Object.keys(validationResult.errors).forEach((fieldName) => {
          ValidationService.showError(fieldName, validationResult.errors[fieldName]);
        });
        return;
      }
    } catch (err) {
      logger.error('Validation failed:', err);
      show(t('exercise_form.validation_unavailable'), 'error');
      return;
    }

    data.categories = getCheckedValues('categories');
    data.muscles = getCheckedValues('muscles');
    data.muscles_secondary = getCheckedValues('muscles_secondary');

    const equipmentIds = getCheckedValues('equipment');
    data.equipment = Array.isArray(equipmentIds)
      ? equipmentIds
      : equipmentIds
        ? [equipmentIds]
        : [];

    const prereqSelect = document.getElementById('prerequisites');
    // Keep raw string values (no parseInt): custom exercises have string IDs.
    // Filter out the empty placeholder option.
    const prereqValues = prereqSelect
      ? Array.from(prereqSelect.selectedOptions).map((opt) => opt.value)
      : [];
    data.prerequisites = prereqValues.filter((value) => value !== '');
    const progSelect = document.getElementById('progressions');
    const progValues = progSelect
      ? Array.from(progSelect.selectedOptions).map((opt) => opt.value)
      : [];
    data.progressions = progValues.filter((value) => value !== '');

    data.formCues = getDynamicListValues('formCuesContainer');
    data.commonMistakes = getDynamicListValues('commonMistakesContainer');

    // Normalize difficulty to array and keep string values (no parseInt for UUID support)
    const difficultyValue = formData.get('difficulty');
    data.difficulty = difficultyValue ? [difficultyValue] : [];

    if (editingExerciseId) {
      // EDIT mode
      data.id = editingExerciseId;

      try {
        const index = references.exercises.findIndex(
          (ex) => String(ex.id) === String(editingExerciseId),
        );
        if (index === -1) {
          throw new Error(t('exercise_form.exercise_not_found_id', { id: editingExerciseId }));
        }

        // Merge form fields into the existing exercise so properties not
        // represented in the form (media, custom metadata, relationships)
        // are preserved instead of dropped.
        const existingExercise = references.exercises[index];
        const updatedExercise = {
          ...existingExercise,
          ...data,
          id: existingExercise.id,
          // H3 FIX: Preserve isCustom flag when editing
          isCustom: existingExercise.isCustom === true,
        };

        // M4 FIX: Create new array instead of mutating in place
        const updatedExercises = [...references.exercises];
        updatedExercises[index] = updatedExercise;

        await saveExercisesToStorage(updatedExercises);

        setStateFn({ exercises: updatedExercises });

        show(t('exercise_form.exercise_updated'), 'success');
        window.location.hash = '#exercises';
      } catch (error) {
        showErrorWithDetails('exercise_form.error_updating', error);
      }
    } else {
      // ADD mode
      try {
        // M4 FIX: Support both numeric and string IDs
        const numericIds = references.exercises
          .map((ex) => ex.id)
          .filter((id) => typeof id === 'number');
        const maxNumericId = numericIds.length > 0 ? Math.max(...numericIds) : 0;

        // Generate ID: use max numeric + 1, or fallback to timestamp-based string
        const newId = numericIds.length > 0 ? maxNumericId + 1 : `custom-${Date.now()}`;
        data.id = newId;

        // H3 FIX: Mark user-created exercises with isCustom flag
        data.isCustom = true;

        // M4 FIX: Create new array instead of mutating in place
        const updatedExercises = [...references.exercises, data];

        await saveExercisesToStorage(updatedExercises);

        setStateFn({ exercises: updatedExercises });

        show(t('exercise_form.exercise_added', { id: data.id }), 'success');
        e.target.reset();
        window.location.hash = '#exercises';
      } catch (error) {
        showErrorWithDetails('exercise_form.error_adding', error);
      }
    }
  }

  async function handleDeleteExercise(setStateFn) {
    if (!editingExerciseId) {
      show(t('exercise_form.no_exercise_selected'), 'error');
      return;
    }

    const exercise = references.exercises.find((ex) => String(ex.id) === String(editingExerciseId));
    const confirmed = await showConfirmation(
      t('exercise_form.delete_confirm', { name: exercise?.name || '' }),
    );

    if (!confirmed) return;

    try {
      // M4 FIX: Create new array instead of mutating in place
      const updatedExercises = references.exercises.filter(
        (ex) => String(ex.id) !== String(editingExerciseId),
      );

      await saveExercisesToStorage(updatedExercises);

      setStateFn({ exercises: updatedExercises });

      show(t('exercise_form.exercise_deleted'), 'success');
      window.location.hash = '#exercises';
    } catch (error) {
      showErrorWithDetails('exercise_form.error_deleting', error);
    }
  }

  function cancelEdit() {
    editingExerciseId = null;
    // Navigate back to exercises list instead of leaving edit UI active
    window.location.hash = '#exercises';
  }
}
