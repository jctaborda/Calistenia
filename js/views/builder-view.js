// views/builder-view.js - Routine builder (no more custom routines)
import { renderHeader } from '../components/header.js';
import { renderSpinner, hideSpinner } from '../components/spinner.js';
import { t } from '../i18n.js';
import { getState, updateState } from '../services/state.js';
import { ModuleStore } from '../services/modules-service.js';
import { show } from '../services/toast-service.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { openDatabase, STORES } from '../services/database.js';
import { editSessionService } from '../services/edit-session-service.js';
import { logger } from '../utils/logger.js';

export async function renderBuilderView() {
  const main = document.getElementById('app');
  const state = getState();
  const exercises = state.exercises || [];
  const categories = state.categories || [];
  const difficulties = state.difficulties || [];

  let editingRoutine = state.editingRoutine;
  const editingModule = state.editingModule;

  let isEditingRoutine = false;
  let editingType = '';
  let editingId = '';
  const editingModuleName = editingModule?.module?.name || ''; // M-04 FIX: Initialize from editingModule
  let selectedExercises = [];
  let selectedWarmup = [];
  let selectedCooldown = [];
  let activeSection = 'exercises';
  let createNewRoutine = false;

  // Handle module editing redirect OUTSIDE of render
  // Note: Module editing is deprecated - redirect to module admin view
  if (editingModule && editingModule.module && Array.isArray(editingModule.module.exercises)) {
    logger.warn('[BuilderView] Module editing is deprecated. Redirecting to module admin view.');
    // Clear the editing state before redirecting
    updateState({ editingModule: null });
    // M8 FIX: Use router navigation instead of reload to avoid state loss
    const targetHash = `#module-admin/${editingModule.id}`;
    if (window.location.hash === targetHash) {
      // Hash is already correct - trigger re-render via state change
      updateState({ _forceRerender: Date.now() });
    } else {
      window.location.hash = targetHash;
    }
    return;
  }

  if (state.createNewRoutine) {
    createNewRoutine = true;
    isEditingRoutine = false;
    editingRoutine = null;
    // Clear the flag immediately to prevent stale state
    updateState({ createNewRoutine: false });
  }

  if (editingRoutine && editingRoutine.routine && editingRoutine.routine.exercises) {
    isEditingRoutine = true;
    editingType = editingRoutine.type || 'routine';
    editingId = editingRoutine.id;

    const loadedExercises = editingRoutine.routine.exercises || [];
    selectedExercises = loadedExercises.map((ex) => {
      const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
      return {
        ...ex,
        name: exercise ? exercise.name : t('builder.unknown_exercise'),
      };
    });

    const loadedWarmup = editingRoutine.routine.warmup || [];
    selectedWarmup = loadedWarmup.map((ex) => {
      const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
      return {
        ...ex,
        name: exercise ? exercise.name : t('builder.unknown_exercise'),
      };
    });

    const loadedCooldown = editingRoutine.routine.cooldown || [];
    selectedCooldown = loadedCooldown.map((ex) => {
      const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
      return {
        ...ex,
        name: exercise ? exercise.name : t('builder.unknown_exercise'),
      };
    });
  }

  function getActiveList() {
    if (activeSection === 'warmup') return selectedWarmup;
    if (activeSection === 'cooldown') return selectedCooldown;
    return selectedExercises;
  }

  function isExerciseInActiveList(exerciseId) {
    // Compare as strings: reference exercises have numeric IDs, user-added
    // exercises have string UUID IDs. parseInt() would coerce UUIDs to NaN.
    return getActiveList().some((ex) => String(ex.exerciseId) === String(exerciseId));
  }

  function renderSectionExerciseList(exerciseList, sectionKey) {
    if (exerciseList.length === 0) {
      return `<p class="section-empty-msg">${t('builder.no_exercises_selected_yet')}</p>`;
    }

    return exerciseList
      .map((ex, index) => {
        let exerciseName = ex.name;
        if (!exerciseName) {
          const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
          exerciseName = exercise ? exercise.name : t('builder.unknown_exercise');
        }

        const weightValue = ex.weight || 0;

        return `
        <div class="card margin-bottom-1 draggable-item" draggable="true" data-section="${sectionKey}" data-index="${index}">
          <div class="drag-handle">
            <span>⋮⋮</span>
            <span class="exercise-name">${escapeHtml(exerciseName)}</span>
          </div>
          <div class="exercise-form-grid">
            <label>${t('builder.sets')}: <input type="number" min="1" max="10" value="${ex.sets}" data-section="${sectionKey}" data-index="${index}" data-field="sets"></label>
            <label>${t('builder.reps')}: <input type="number" min="1" max="50" value="${ex.reps}" data-section="${sectionKey}" data-index="${index}" data-field="reps"></label>
            <label>${t('builder.rest')}: <input type="number" min="15" max="300" step="15" value="${ex.restTime}" data-section="${sectionKey}" data-index="${index}" data-field="restTime"></label>
            <label>${t('builder.weight_label')} <input type="number" min="0" max="500" step="0.5" value="${weightValue}" data-section="${sectionKey}" data-index="${index}" data-field="weight" class="weight-input"></label>
            <button type="button" class="btn btn-danger remove-btn" data-section="${sectionKey}" data-remove="${index}">${t('builder.remove')}</button>
          </div>
        </div>
      `;
      })
      .join('');
  }

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
      <div class="flex-between mb-1rem">
        <button class="btn btn-secondary" data-nav="${createNewRoutine || isEditingRoutine ? '#routines' : '#skill-modules'}">
          ${createNewRoutine || isEditingRoutine ? t('builder.back_routines') : t('builder.back_modules')}
        </button>
        <h1>${createNewRoutine ? t('builder.create_new') : isEditingRoutine ? t('builder.edit_routine') : t('builder.edit_module')}</h1>
      </div>
      <form id="builder-form">
        <div class="card margin-bottom-1">
          <h3>${createNewRoutine || isEditingRoutine ? t('builder.routine_name') : t('builder.module_name')}</h3>
          <input 
            type="text" 
            id="routine-name" 
            class="filter-input routine-name-input" 
            placeholder="${t('builder.enter_name')}" 
            value="${escapeHtml(isEditingRoutine ? editingRoutine.routine.name : createNewRoutine ? '' : editingModuleName)}"
            required
          >
        </div>
        
        ${
          createNewRoutine || isEditingRoutine
            ? `
        <div class="card margin-bottom-1 mt-2rem">
          <h3>${t('builder.routine_details')}</h3>
          
          <div class="form-group">
            <label for="routine-description">${t('builder.description')} *</label>
            <textarea 
              id="routine-description" 
              name="description" 
              required 
              maxlength="2000" 
              placeholder="${t('builder.description_placeholder')}"
              class="textarea-accent min-h-80"
            >${escapeHtml(isEditingRoutine && editingRoutine.routine?.description ? editingRoutine.routine.description : '')}</textarea>
          </div>
          
          <div class="form-group">
            <label for="routine-category">${t('builder.category')}</label>
            <select id="routine-category" name="category" class="input-accent">
              <option value="">${t('builder.select_category')}</option>
              ${categories
                .map(
                  (cat) => `
                <option value="${escapeHtml(cat.id)}" ${isEditingRoutine && String(editingRoutine.routine?.category) === String(cat.id) ? 'selected' : ''}>
                  ${escapeHtml(cat.name)}
                </option>
              `
                )
                .join('')}
            </select>
          </div>
          
          <div class="form-group">
            <label for="routine-difficulty">${t('builder.difficulty')}</label>
            <select id="routine-difficulty" name="difficulty" class="input-accent">
              <option value="">${t('builder.select_difficulty')}</option>
              ${difficulties
                .map(
                  (diff) => `
                <option value="${escapeHtml(diff.label)}" ${isEditingRoutine && String(editingRoutine.routine?.difficulty).toLowerCase() === String(diff.label).toLowerCase() ? 'selected' : ''}>
                  ${escapeHtml(diff.label)}
                </option>
              `
                )
                .join('')}
            </select>
          </div>
          
          <div class="form-group">
            <label for="routine-duration">${t('builder.duration_minutes')}</label>
            <input 
              type="number" 
              id="routine-duration" 
              name="duration" 
              min="5" 
              max="300" 
              placeholder="30"
              value="${isEditingRoutine && editingRoutine.routine?.duration ? editingRoutine.routine.duration : '30'}"
              class="input-accent"
            >
          </div>
        </div>
        `
            : `
        <div class="card margin-bottom-1 mt-2rem">
          <h3>${t('builder.module_details')}</h3>
          
          <div class="form-group">
            <label for="routine-description">${t('builder.description')} *</label>
            <textarea 
              id="routine-description" 
              name="description" 
              required 
              maxlength="2000" 
              placeholder="${t('builder.description_placeholder')}"
              class="textarea-accent min-h-80"
            >${escapeHtml(editingModule?.module?.description || '')}</textarea>
          </div>
          
          <div class="form-group">
            <label for="routine-category">${t('builder.category')}</label>
            <select id="routine-category" name="category" class="input-accent">
              <option value="">${t('builder.select_category')}</option>
              ${categories
                .map(
                  (cat) => `
                <option value="${escapeHtml(cat.id)}" ${!isEditingRoutine && !createNewRoutine && String(editingModule?.module?.category) === String(cat.id) ? 'selected' : ''}>
                  ${escapeHtml(cat.name)}
                </option>
              `
                )
                .join('')}
            </select>
          </div>
          
          <div class="form-group">
            <label for="routine-difficulty">${t('builder.difficulty')}</label>
            <select id="routine-difficulty" name="difficulty" class="input-accent">
              <option value="">${t('builder.select_difficulty')}</option>
              ${difficulties
                .map(
                  (diff) => `
                <option value="${escapeHtml(diff.label)}" ${!isEditingRoutine && !createNewRoutine && editingModule?.module?.difficulty === diff.label.toLowerCase() ? 'selected' : ''}>
                  ${escapeHtml(diff.label)}
                </option>
              `
                )
                .join('')}
            </select>
          </div>
        </div>
        `
        }

        ${
          createNewRoutine || isEditingRoutine
            ? `
        <div class="builder-sections">
          <div class="builder-section-nav">
            <button type="button" class="btn section-tab ${activeSection === 'warmup' ? 'active' : ''}" data-section="warmup">
              🔥 ${t('active_workout.warmup')} (${selectedWarmup.length})
            </button>
            <button type="button" class="btn section-tab ${activeSection === 'exercises' ? 'active' : ''}" data-section="exercises">
              💪 ${t('builder.selected_exercises')} (${selectedExercises.length})
            </button>
            <button type="button" class="btn section-tab ${activeSection === 'cooldown' ? 'active' : ''}" data-section="cooldown">
              ❄️ ${t('active_workout.cooldown')} (${selectedCooldown.length})
            </button>
          </div>
        `
            : ''
        }

        <div id="section-warmup" class="builder-section ${activeSection !== 'warmup' ? 'hidden' : ''}">
          <div class="section-header">
            <h3>🔥 ${t('active_workout.warmup')}</h3>
          </div>
          <div id="warmup-list" class="draggable-list">
            ${renderSectionExerciseList(selectedWarmup, 'warmup')}
          </div>
        </div>

        <div id="section-exercises" class="builder-section ${activeSection !== 'exercises' ? 'hidden' : ''}">
          <div class="section-header">
            <h3>${t('builder.selected_exercises')}</h3>
          </div>
          <div id="exercise-list" class="draggable-list">
            ${selectedExercises.length === 0 ? '<p class="section-empty-msg">' + t('builder.no_exercises_selected_yet') + '</p>' : ''}
          </div>
        </div>

        <div id="section-cooldown" class="builder-section ${activeSection !== 'cooldown' ? 'hidden' : ''}">
          <div class="section-header">
            <h3>❄️ ${t('active_workout.cooldown')}</h3>
          </div>
          <div id="cooldown-list" class="draggable-list">
            ${renderSectionExerciseList(selectedCooldown, 'cooldown')}
          </div>
        </div>

        ${createNewRoutine || isEditingRoutine ? '</div>' : ''}

        <div class="card margin-bottom-1 scrollable-exercise-list">
          <h3>${t('builder.available_exercises')} (${t('builder.exercises_count', { count: exercises.length })})</h3>
          <input 
            type="text" 
            id="available-exercise-filter" 
            class="filter-input exercise-filter" 
            placeholder="${t('builder.search_available')}" 
            autocomplete="off"
          >
          <ul id="available-exercises-list" class="checkbox-list">
            ${
              exercises.length > 0
                ? exercises
                    .map((e) => {
                      const isSelected = isExerciseInActiveList(e.id);
                      return `
                <li data-exercise-name="${escapeHtml(e.name.toLowerCase())}">
                  <label>
                    <input type="checkbox" data-exercise-id="${escapeHtml(e.id)}" data-exercise-name="${escapeHtml(e.name)}" ${isSelected ? 'checked' : ''}>
                    <span>${escapeHtml(e.name)}</span>
                  </label>
                </li>
              `;
                    })
                    .join('')
                : '<p>' + t('builder.no_exercises_available') + '</p>'
            }
          </ul>
        </div>
        <button class="btn margin-top-1 form-submit-btn" type="submit">${createNewRoutine ? t('builder.create_routine_btn') : isEditingRoutine ? t('builder.update_routine_btn') : t('builder.save_module_btn')}</button>
      </form>
    </div>
  `;

  function updateAllExerciseLists() {
    const exerciseList = main.querySelector('#exercise-list');
    const warmupList = main.querySelector('#warmup-list');
    const cooldownList = main.querySelector('#cooldown-list');

    if (exerciseList) {
      exerciseList.innerHTML = renderSectionExerciseList(selectedExercises, 'exercises');
    }
    if (warmupList) {
      warmupList.innerHTML = renderSectionExerciseList(selectedWarmup, 'warmup');
    }
    if (cooldownList) {
      cooldownList.innerHTML = renderSectionExerciseList(selectedCooldown, 'cooldown');
    }

    attachListEventListeners();
    updateCheckboxStates();
  }

  function updateCheckboxStates() {
    const checkboxes = main.querySelectorAll('input[type="checkbox"][data-exercise-id]');
    checkboxes.forEach((checkbox) => {
      // Keep the raw dataset string (no parseInt) to support string UUID IDs
      const exerciseId = checkbox.dataset.exerciseId;
      checkbox.checked = isExerciseInActiveList(exerciseId);
    });
  }

  function updateSectionTabCounts() {
    const tabs = main.querySelectorAll('.section-tab');
    tabs.forEach((tab) => {
      const section = tab.dataset.section;
      let count = 0;
      if (section === 'warmup') count = selectedWarmup.length;
      else if (section === 'cooldown') count = selectedCooldown.length;
      else count = selectedExercises.length;
      // M-26 FIX: Use separate i18n keys instead of splitting on parentheses
      const sectionLabel =
        section === 'exercises'
          ? t('builder.selected_exercises')
          : section === 'warmup'
            ? t('active_workout.warmup')
            : t('active_workout.cooldown');
      const icon = section === 'warmup' ? '🔥 ' : section === 'cooldown' ? '❄️ ' : '💪 ';
      tab.textContent = `${icon}${sectionLabel} (${count})`;
    });
  }

  function attachListEventListeners() {
    const allLists = main.querySelectorAll('.draggable-list');
    allLists.forEach((list) => {
      list.querySelectorAll('input[data-index]').forEach((input) => {
        input.addEventListener('input', (e) => {
          const section = e.target.dataset.section;
          const index = parseInt(e.target.dataset.index);
          const field = e.target.dataset.field;
          const targetList =
            section === 'warmup'
              ? selectedWarmup
              : section === 'cooldown'
                ? selectedCooldown
                : selectedExercises;
          if (field === 'weight') {
            targetList[index][field] = parseFloat(e.target.value) || 0;
          } else {
            targetList[index][field] = parseInt(e.target.value) || 1;
          }
        });
      });

      list.querySelectorAll('button[data-remove]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const section = e.target.dataset.section;
          const index = parseInt(e.target.dataset.remove);
          const targetList =
            section === 'warmup'
              ? selectedWarmup
              : section === 'cooldown'
                ? selectedCooldown
                : selectedExercises;
          const exerciseId = targetList[index].exerciseId;
          const exerciseName =
            targetList[index].name || t('builder.exercise_fallback', { number: index + 1 });

          const modal = document.createElement('div');
          modal.className = 'modal';
          modal.setAttribute('data-builder-modal', 'true'); // M8 FIX: Mark for cleanup
          modal.setAttribute('role', 'dialog'); // W-12 FIX: Add dialog semantics
          modal.setAttribute('aria-modal', 'true');
          modal.setAttribute('aria-labelledby', 'remove-modal-title');
          modal.innerHTML = `
            <div class="modal-content max-w-400">
              <h2 id="remove-modal-title">${t('builder.remove_exercise_title')}</h2>
              <div class="modal-body">
                <p>${t('builder.remove_confirm_text', { name: escapeHtml(exerciseName) })}</p>
              </div>
              <div class="flex-end mt-1rem">
                <button class="btn btn-secondary remove-cancel flex-btn">${t('common.cancel')}</button>
                <button class="btn btn-danger remove-ok flex-btn">${t('common.remove')}</button>
              </div>
            </div>
          `;

          const removeCancel = modal.querySelector('.remove-cancel');
          const removeOk = modal.querySelector('.remove-ok');

          const doRemove = () => {
            targetList.splice(index, 1);
            updateAllExerciseLists();
            updateSectionTabCounts(); // W-12 FIX: Update tab counts after removal
          };

          removeCancel.addEventListener('click', () => {
            modal.remove();
          });
          removeOk.addEventListener('click', () => {
            modal.remove();
            doRemove();
          });
          modal.addEventListener('click', (ev) => {
            if (ev.target === modal) modal.remove();
          });

          // W-12 FIX: Add Escape key handler for accessibility
          const handleEscape = (ev) => {
            if (ev.key === 'Escape') {
              modal.remove();
              document.removeEventListener('keydown', handleEscape);
            }
          };
          document.addEventListener('keydown', handleEscape);

          document.body.appendChild(modal);
        });
      });

      let draggedIndex = null;
      let draggedSection = null;

      list.querySelectorAll('.draggable-item').forEach((item) => {
        item.addEventListener('dragstart', (e) => {
          draggedIndex = parseInt(item.dataset.index);
          draggedSection = item.dataset.section;
          item.style.opacity = '0.5';
          e.dataTransfer.effectAllowed = 'move';
        });

        item.addEventListener('dragend', () => {
          item.style.opacity = '';
          draggedIndex = null;
          draggedSection = null;
        });

        item.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        });

        item.addEventListener('drop', (e) => {
          e.preventDefault();
          const dropIndex = parseInt(item.dataset.index);
          const dropSection = item.dataset.section;

          if (
            draggedIndex !== null &&
            draggedSection === dropSection &&
            draggedIndex !== dropIndex
          ) {
            const targetList =
              dropSection === 'warmup'
                ? selectedWarmup
                : dropSection === 'cooldown'
                  ? selectedCooldown
                  : selectedExercises;
            const draggedItem = targetList[draggedIndex];
            targetList.splice(draggedIndex, 1);
            // W-10 FIX: Adjust insert index based on drag direction
            const insertIndex = draggedIndex < dropIndex ? dropIndex - 1 : dropIndex;
            targetList.splice(insertIndex, 0, draggedItem);
            updateAllExerciseLists();
          }
        });
      });
    });
  }

  const sectionTabs = main.querySelectorAll('.section-tab');
  sectionTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeSection = tab.dataset.section;
      sectionTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      main.querySelectorAll('.builder-section').forEach((s) => s.classList.add('hidden'));
      main.querySelector(`#section-${activeSection}`).classList.remove('hidden');

      updateCheckboxStates();
    });
  });

  const filterInput = main.querySelector('#available-exercise-filter');
  if (filterInput) {
    const handleBuilderFilterInput = (e) => {
      const searchText = e.target.value.toLowerCase().trim();
      const checkboxes = main.querySelectorAll('input[type="checkbox"][data-exercise-id]');

      checkboxes.forEach((checkbox) => {
        const exerciseName = checkbox.dataset.exerciseName.toLowerCase();
        const li = checkbox.parentElement.parentElement;
        if (exerciseName.includes(searchText)) {
          li.classList.remove('hidden');
        } else {
          li.classList.add('hidden');
        }
      });
    };
    filterInput.addEventListener('input', handleBuilderFilterInput);
    main._handleBuilderFilterInput = handleBuilderFilterInput;
  }

  const handleBuilderCheckboxChange = (e) => {
    // Keep the raw dataset string (no parseInt) to support string UUID IDs
    const exerciseId = e.target.dataset.exerciseId;
    const exerciseName = e.target.dataset.exerciseName;
    const targetList = getActiveList();

    if (e.target.checked) {
      if (!targetList.some((ex) => String(ex.exerciseId) === String(exerciseId))) {
        targetList.push({
          exerciseId,
          name: exerciseName,
          sets: activeSection === 'warmup' || activeSection === 'cooldown' ? 2 : 3,
          reps: activeSection === 'warmup' || activeSection === 'cooldown' ? 12 : 8,
          restTime: activeSection === 'warmup' || activeSection === 'cooldown' ? 30 : 60,
          weight: 0,
        });
        updateAllExerciseLists();
        updateSectionTabCounts();
      } else {
        show(t('builder.already_in_section', { name: exerciseName }), 'warning');
        e.target.checked = false;
      }
    } else {
      const index = targetList.findIndex((ex) => String(ex.exerciseId) === String(exerciseId));
      if (index !== -1) {
        targetList.splice(index, 1);
        updateAllExerciseLists();
        updateSectionTabCounts();
      }
    }
  };
  main._handleBuilderCheckboxChange = handleBuilderCheckboxChange;

  main.querySelectorAll('input[type="checkbox"][data-exercise-id]').forEach((checkbox) => {
    checkbox.addEventListener('change', handleBuilderCheckboxChange);
  });

  updateAllExerciseLists();
  updateSectionTabCounts();

  const form = main.querySelector('#builder-form');
  if (form) {
    const handleBuilderSubmit = async (e) => {
      e.preventDefault();

      const nameInput = main.querySelector('#routine-name');
      const name = nameInput.value.trim();

      if (!name) {
        show(t('builder.enter_name_error'), 'error');
        nameInput.focus();
        return;
      }

      if (selectedExercises.length === 0) {
        show(t('builder.select_exercise_error'), 'error');
        return;
      }

      if (selectedExercises.length === 1) {
        show(t('builder.tip_more_exercises'), 'warning');
      }

      let routineDetails = {};
      if (createNewRoutine || isEditingRoutine) {
        const description = main.querySelector('#routine-description')?.value.trim() || '';
        const category = main.querySelector('#routine-category')?.value;
        const difficulty = main.querySelector('#routine-difficulty')?.value;
        const duration = main.querySelector('#routine-duration')?.value || '30';

        if (!description) {
          show(t('builder.enter_description_error'), 'error');
          return;
        }

        routineDetails = {
          description,
          category,
          difficulty,
          duration: parseInt(duration) || 30,
        };
      }

      const submitBtn = main.querySelector('.form-submit-btn');
      if (submitBtn) {
        submitBtn.disabled = true;
        const originalText = submitBtn.textContent;
        submitBtn.textContent = t('common.loading');
        document.body.insertAdjacentHTML('beforeend', renderSpinner());
      }

      try {
        if (!isEditingRoutine && !createNewRoutine) {
          const moduleDescription = main.querySelector('#routine-description')?.value.trim() || '';
          const moduleCategory = main.querySelector('#routine-category')?.value;
          const moduleDifficulty = main.querySelector('#routine-difficulty')?.value;

          if (editingModule) {
            // M-04 FIX: Use editingModule.id instead of empty editingId
            const updatedModule = {
              id: editingModule.id,
              name,
              exercises: selectedExercises.map((ex) => ex.exerciseId),
              description: moduleDescription,
              difficulty: moduleDifficulty?.toLowerCase() || 'beginner',
              category: moduleCategory || '',
            };

            await ModuleStore.update(updatedModule);

            // W-8 FIX: End edit session on successful save
            editSessionService.endSession();

            updateState({
              editingModule: null,
              editingRoutine: null,
            });

            show(t('builder.module_updated'), 'success');
            window.location.hash = '#skill-modules';
          } else {
            const newModule = {
              name,
              exercises: selectedExercises.map((ex) => ex.exerciseId),
              description: moduleDescription,
              difficulty: moduleDifficulty?.toLowerCase() || 'beginner',
              category: moduleCategory || '',
            };

            await ModuleStore.add(newModule);

            // W-8 FIX: End edit session on successful save
            editSessionService.endSession();

            updateState({
              editingRoutine: null,
              editingModule: null,
            });

            show(t('builder.module_created'), 'success');
            window.location.hash = '#skill-modules';
          }
        } else if (createNewRoutine || isEditingRoutine) {
          // M8 FIX: Compare IDs as strings to support string IDs
          const routineId = isEditingRoutine && editingId ? String(editingId) : String(Date.now());

          function mapExerciseList(list) {
            return list.map((ex) => {
              const entry = {
                exerciseId: ex.exerciseId,
                sets: ex.sets,
                reps: ex.reps,
                restTime: ex.restTime,
              };
              if (ex.weight && ex.weight > 0) {
                entry.weight = ex.weight;
              }
              return entry;
            });
          }

          const routineData = {
            id: routineId,
            name,
            ...routineDetails,
            exercises: mapExerciseList(selectedExercises),
            isCustom: true, // H-07 FIX: Explicit origin metadata for custom routines
          };

          if (selectedWarmup.length > 0) {
            routineData.warmup = mapExerciseList(selectedWarmup);
          }
          if (selectedCooldown.length > 0) {
            routineData.cooldown = mapExerciseList(selectedCooldown);
          }

          // W-11 FIX: Use shared routine persistence service that updates IDB + cache
          const { saveRoutine } = await import('../services/routine-save-service.js');
          await saveRoutine(routineData);

          // W-8 FIX: End edit session on successful save
          editSessionService.endSession();

          if (isEditingRoutine) {
            show(t('builder.routine_updated'), 'success');
          } else {
            show(t('builder.routine_created'), 'success');
          }

          window.location.hash = '#routines';
        }
      } catch (error) {
        logger.error('Error saving:', error);
        show(t('builder.save_error') + error.message, 'error');
      } finally {
        hideSpinner();
        // W-9 FIX: Restore button text in finally when still mounted
        if (submitBtn && document.contains(submitBtn)) {
          submitBtn.textContent = originalText || t('common.save');
          submitBtn.disabled = false;
        }
      }
    };
    form.addEventListener('submit', handleBuilderSubmit);
    main._handleBuilderSubmit = handleBuilderSubmit;
  }

  // Clean up view-local listeners on navigation away (router invokes this before re-render)
  main._currentViewCleanup = () => {
    // M-04 FIX: Remove unsaved changes check from cleanup (cannot cancel router navigation)
    // The beforeunload handler below will handle browser-level warnings
    // Session cleanup will happen automatically when the view is destroyed

    const currentForm = document.getElementById('builder-form');
    if (currentForm && main._handleBuilderSubmit) {
      currentForm.removeEventListener('submit', main._handleBuilderSubmit);
    }
    const currentFilter = document.getElementById('available-exercise-filter');
    if (currentFilter && main._handleBuilderFilterInput) {
      currentFilter.removeEventListener('input', main._handleBuilderFilterInput);
    }
    const currentCheckboxes = document.querySelectorAll('input[type="checkbox"][data-exercise-id]');
    currentCheckboxes.forEach((checkbox) => {
      if (main._handleBuilderCheckboxChange) {
        checkbox.removeEventListener('change', main._handleBuilderCheckboxChange);
      }
    });
    delete main._handleBuilderSubmit;
    delete main._handleBuilderFilterInput;
    delete main._handleBuilderCheckboxChange;

    // Remove any builder remove-confirmation modal appended to body (H-05)
    // M8 FIX: Only remove modals created by this view, not all body > .modal
    const builderModals = document.querySelectorAll('body > .modal[data-builder-modal]');
    builderModals.forEach((modalEl) => modalEl.remove());

    // Clean up beforeunload handler
    if (main._handleBeforeUnload) {
      window.removeEventListener('beforeunload', main._handleBeforeUnload);
      delete main._handleBeforeUnload;
    }
  };

  // W-8 FIX: Start edit session when builder loads for editing
  if (isEditingRoutine || editingModule) {
    editSessionService.startSession({
      type: isEditingRoutine ? 'routine' : 'module',
      id: editingId || editingModule?.id,
      name: isEditingRoutine ? editingRoutine.routine.name : editingModule?.module?.name,
    });
  }

  // Add beforeunload handler to warn about unsaved changes
  const handleBeforeUnload = (e) => {
    if (editSessionService.hasActiveSession() && editSessionService.hasUnsavedChanges()) {
      e.preventDefault();
      e.returnValue = t('builder.unsaved_changes_confirm');
      return e.returnValue;
    }
  };

  window.addEventListener('beforeunload', handleBeforeUnload);

  // Store reference for cleanup
  main._handleBeforeUnload = handleBeforeUnload;
}

export default { render: renderBuilderView };
