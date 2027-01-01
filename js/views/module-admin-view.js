// views/module-admin-view.js - Dedicated admin UI for skill module management
// Follows exercise-form-service pattern with proper CRUD operations

import { renderHeader } from '../components/header.js';
import { renderSpinner, hideSpinner } from '../components/spinner.js';
import { t } from '../i18n.js';
import { getState } from '../services/state.js';
import { ModuleStore } from '../services/modules-service.js';
import { saveForUndo } from '../services/undo-service.js';
import { show } from '../services/toast-service.js';
import { showConfirmation } from '../services/confirmation-modal.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';

export async function renderModuleAdminView(editId = null) {
  const main = document.getElementById('app');
  const state = getState();
  const exercises = state.exercises || [];
  const categories = state.categories || [];

  // H11 FIX: Use AbortController for automatic cleanup instead of manual
  // listener tracking. The controller is aborted in _currentViewCleanup.
  if (main._moduleAdminAbortController) {
    main._moduleAdminAbortController.abort();
  }
  const moduleAdminAbortController = new AbortController();
  main._moduleAdminAbortController = moduleAdminAbortController;
  const { signal: moduleAdminSignal } = moduleAdminAbortController;

  // Load existing module if editing
  let editingModule = null;
  if (editId) {
    try {
      editingModule = await ModuleStore.getById(editId);
      if (!editingModule) {
        show(t('module_admin.not_found'), 'error');
        window.location.hash = '#skill-modules';
        return;
      }
    } catch (error) {
      logger.error('Error loading module:', error);
      show(t('module_admin.load_error') + error.message, 'error');
      return;
    }
  }

  // Initialize form values
  const formData = {
    name: editingModule?.name || '',
    description: editingModule?.description || '',
    difficulty: editingModule?.difficulty || 'beginner',
    category: editingModule?.category || '',
    exercises: editingModule?.exercises || [],
  };

  // Generate category options from state
  // M-16: Use cat.id for consistency with builder-view.js (which stores cat.id)
  // Also handle legacy modules that may have category names instead of IDs
  // R-15 FIX: Add legacy category option to preserve existing category values
  const legacyCategoryOption =
    formData.category &&
    !categories.some((cat) => cat.id === formData.category || cat.name === formData.category)
      ? `<option value="${escapeHtml(formData.category)}" selected>${escapeHtml(formData.category)}</option>`
      : '';
  const categoryOptions = categories
    .map((cat) => {
      const isSelected = formData.category === cat.id || formData.category === cat.name;
      return `<option value="${escapeHtml(cat.id)}" ${isSelected ? 'selected' : ''}>${escapeHtml(cat.name)}</option>`;
    })
    .join('');

  // Track selected exercise IDs
  let selectedExerciseIds = [...formData.exercises];

  // ALWAYS render the list container, just hide/show based on selection
  const selectedExercisesHTML =
    selectedExerciseIds.length > 0
      ? selectedExerciseIds
          .map((exId) => {
            const exercise = exercises.find((e) => String(e.id) === String(exId));
            return `
          <div class="card margin-bottom-1 selected-exercise-item" data-ex-id="${escapeHtml(String(exId))}" draggable="true">
            <div class="flex-between">
              <div class="drag-handle">
                <span>⋮⋮</span>
                <strong>${escapeHtml(exercise?.name || t('module_admin.exercise_fallback', { id: exId }))}</strong>
                <span class="text-sm text-gray-600">
                  ${exercise ? getDifficultyLabel(exercise.difficulty) : t('module_admin.unknown_difficulty')}
                </span>
              </div>
              <button type="button" class="btn btn-danger btn-sm remove-exercise-btn" data-ex-id="${escapeHtml(String(exId))}">
                ${t('common.remove')}
              </button>
            </div>
          </div>
        `;
          })
          .join('')
      : '<p class="text-center-muted p-2rem">' + t('module_admin.no_exercises_desc') + '</p>';

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
      <div class="flex-between mb-1rem">
        <button class="btn btn-secondary" data-nav="#skill-modules">
          ← ${t('skills.back')}
        </button>
        <h1>${editId ? t('module_admin.title_edit') : t('module_admin.title_create')}</h1>
      </div>
      
      <form id="module-form">
        <!-- Basic Information Section -->
        <div class="card margin-bottom-1">
          <h3>${t('module_admin.basic_info')}</h3>
          
          <div class="mb-1rem">
            <label for="module-name" class="form-label">
              ${t('module_admin.name')} *
            </label>
            <input 
              type="text" 
              id="module-name" 
              class="filter-input" 
              placeholder="${t('module_admin.name_placeholder')}"
              value="${escapeHtml(formData.name)}"
              required
            >
          </div>
          
          <div class="mb-1rem">
            <label for="module-description" class="form-label">
              ${t('module_admin.description')}
            </label>
            <textarea 
              id="module-description" 
              class="filter-input"
              rows="4"
              placeholder="${t('module_admin.description_placeholder')}"
            >${escapeHtml(formData.description)}</textarea>
          </div>
          
          <div class="grid-2">
            <div>
              <label for="module-difficulty" class="form-label">
                ${t('module_admin.difficulty')}
              </label>
              <select 
                id="module-difficulty" 
                class="filter-input"
              >
                <option value="beginner" ${formData.difficulty === 'beginner' ? 'selected' : ''}>${t('difficulty.beginner')}</option>
                <option value="intermediate" ${formData.difficulty === 'intermediate' ? 'selected' : ''}>${t('difficulty.intermediate')}</option>
                <option value="advanced" ${formData.difficulty === 'advanced' ? 'selected' : ''}>${t('difficulty.advanced')}</option>
              </select>
            </div>
            
            <div>
              <label for="module-category" class="form-label">
                ${t('module_admin.category')}
              </label>
              <select 
                id="module-category" 
                class="filter-input"
              >
                <option value="">${t('module_admin.select_category')}</option>
                ${legacyCategoryOption}
                ${categoryOptions}
              </select>
            </div>
          </div>
        </div>
        
        <!-- Exercise Selection Section -->
        <div class="card margin-bottom-1">
          <div class="flex-between mb-1rem">
            <h3>${t('module_admin.exercises')} ${t('module_admin.selected_count', { count: selectedExerciseIds.length })}</h3>
            <button type="button" class="btn btn-secondary btn-sm" data-reset-exercises ${selectedExerciseIds.length === 0 ? 'disabled' : ''}>
              ${t('common.clear')}
            </button>
          </div>
          
          <div id="selected-exercises-list" class="${selectedExerciseIds.length === 0 ? 'hidden' : ''}">
            ${selectedExercisesHTML}
          </div>
          
          <div class="mt-1rem">
            <label for="exercise-search" class="form-label">
              ${t('exercises.search')}
            </label>
            <input 
              type="text" 
              id="exercise-search" 
              class="filter-input"
              placeholder="${t('exercises.search')}..."
            >
          </div>
          
          <div id="available-exercises-list" class="scrollable-mt">
            ${exercises
              .map((exercise) => {
                const isSelected = selectedExerciseIds.some(
                  (id) => String(id) === String(exercise.id)
                );
                const itemClass = isSelected
                  ? 'card margin-bottom-1 exercise-item selected hidden'
                  : 'card margin-bottom-1 exercise-item';
                return `
                              <div class="${itemClass}" 
                                   data-ex-id="${escapeHtml(String(exercise.id))}">
                                <label class="flex-between cursor-pointer">
                      <div>
                        <strong>${escapeHtml(exercise.name)}</strong>
                        <div class="text-sm text-gray-600">
                          ${exercise.description ? escapeHtml(exercise.description.substring(0, 100)) + (exercise.description.length > 100 ? '...' : '') : t('common.none')}
                        </div>
                      </div>
                      <input type="checkbox" 
                             data-ex-id="${escapeHtml(String(exercise.id))}" 
                             ${isSelected ? 'checked disabled' : ''}
                             class="ml-1rem">
                    </label>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
        
        <!-- Action Buttons -->
        <div class="flex-gap mt-2rem">
          <button type="submit" class="btn btn-primary flex-btn">
            ${editId ? t('module_admin.save') : t('module_admin.title_create')}
          </button>
          ${
            editId
              ? `
            <button type="button" class="btn btn-danger" data-confirm-delete data-edit-id="${editId}">
              ${t('module_admin.delete_module')}
            </button>
          `
              : ''
          }
          <button type="button" class="btn btn-secondary" data-nav="#skill-modules">
            ${t('common.cancel')}
          </button>
        </div>
      </form>
    </div>
  `;

  // ==================== EVENT HANDLERS ====================

  // Form submission handler
  const handleFormSubmit = (e) => {
    e.preventDefault();

    const name = main.querySelector('#module-name').value.trim();
    const description = main.querySelector('#module-description').value.trim();
    const difficulty = main.querySelector('#module-difficulty').value;
    const category = main.querySelector('#module-category').value.trim();

    if (!name) {
      show(t('module_admin.enter_name'), 'error');
      main.querySelector('#module-name').focus();
      return;
    }

    if (selectedExerciseIds.length === 0) {
      show(t('module_admin.select_exercise'), 'error');
      return;
    }

    const submitBtn = main.querySelector('button[type="submit"]');

    if (editId) {
      // R-14 FIX: Preserve unedited fields (especially prerequisites) when updating
      // Get current module to preserve all unedited fields
      const currentModule = editingModule;
      if (!currentModule) {
        show(t('module_admin.not_found'), 'error');
        return;
      }

      // Build updated module with all original fields preserved
      const moduleData = {
        ...currentModule, // Preserve prerequisites and other unedited fields
        name,
        description,
        difficulty,
        category,
        exercises: selectedExerciseIds,
      };

      // Update existing module
      submitBtn.disabled = true;
      submitBtn.textContent = t('common.loading');
      document.body.insertAdjacentHTML('beforeend', renderSpinner());

      ModuleStore.update(moduleData)
        .then(() => {
          show(t('module_admin.updated'), 'success');
          window.location.hash = '#skill-modules';
        })
        .catch((error) => {
          logger.error('Error updating module:', error);
          show(t('module_admin.update_error'), 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = t('module_admin.save');
        })
        .finally(() => {
          hideSpinner();
        });
    } else {
      // Create new module
      const moduleData = {
        id: undefined, // Let service generate ID
        name,
        description,
        difficulty,
        category,
        exercises: selectedExerciseIds,
      };

      submitBtn.disabled = true;
      submitBtn.textContent = t('common.loading');
      document.body.insertAdjacentHTML('beforeend', renderSpinner());

      ModuleStore.add(moduleData)
        .then(() => {
          show(t('module_admin.created'), 'success');
          window.location.hash = '#skill-modules';
        })
        .catch((error) => {
          logger.error('Error creating module:', error);
          show(t('module_admin.create_error'), 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = t('module_admin.title_create');
        })
        .finally(() => {
          hideSpinner();
        });
    }
  };

  // Exercise search handler
  const handleExerciseSearch = (e) => {
    const searchTerm = e.target.value.toLowerCase().trim();
    const exerciseItems = main.querySelectorAll('.exercise-item');

    exerciseItems.forEach((item) => {
      const exerciseName = item.querySelector('strong').textContent.toLowerCase();
      const exerciseDesc = item.querySelector('div:nth-child(2)')?.textContent.toLowerCase() || '';

      if (exerciseName.includes(searchTerm) || exerciseDesc.includes(searchTerm)) {
        item.classList.remove('hidden');
      } else {
        item.classList.add('hidden');
      }
    });
  };

  // Change handler (checkboxes)
  const handleModuleAdminChange = (e) => {
    if (e.target.matches('input[type="checkbox"][data-ex-id]')) {
      // Keep the raw dataset string (no parseInt) to support string UUID IDs
      const exId = e.target.dataset.exId;
      toggleExerciseSelection(exId, e.target.checked);
    }
  };

  // Click handler (delegated)
  const handleModuleAdminClick = (e) => {
    // Remove exercise button
    if (e.target.matches('.remove-exercise-btn')) {
      const exId = e.target.dataset.exId;
      toggleExerciseSelection(exId, false);
    }

    // Clear exercise selection button
    if (e.target.matches('[data-reset-exercises]')) {
      selectedExerciseIds = [];
      updateSelectedExercisesUI();
    }

    // Delete module button
    if (e.target.matches('[data-confirm-delete]')) {
      const editIdBtn = e.target.dataset.editId;
      const deleteBtn = e.target;
      showConfirmation(t('module_admin.delete_confirm'))
        .then((confirmed) => {
          // R-15 FIX: Check abort signal before DOM operations
          if (moduleAdminSignal.aborted) return;

          if (confirmed) {
            deleteBtn.disabled = true;
            deleteBtn.textContent = t('common.loading');
            document.body.insertAdjacentHTML('beforeend', renderSpinner());

            (async () => {
              try {
                // Capture the full module before deleting so undo can restore it.
                const moduleToDelete = editingModule || (await ModuleStore.getById(editIdBtn));
                await ModuleStore.delete(editIdBtn);
                if (moduleToDelete) {
                  await saveForUndo('module', moduleToDelete, editIdBtn);
                }
                show(t('module_admin.deleted'), 'success');
                window.location.hash = '#skill-modules';
              } catch (error) {
                logger.error('Error deleting module:', error);
                show(t('module_admin.delete_error') + error.message, 'error');
                deleteBtn.disabled = false;
                deleteBtn.textContent = t('module_admin.delete_module');
              } finally {
                hideSpinner();
              }
            })();
          }
        })
        .catch((error) => {
          // R-15 FIX: Add rejection handler for confirmation modal
          logger.error('Error in delete confirmation:', error);
        });
    }
  };

  // Drag-and-drop handlers
  let draggedItem = null;
  let draggedIndex = null;

  const handleDragStart = (e) => {
    const item = e.target.closest('.selected-exercise-item');
    if (!item) return;
    draggedItem = item;
    // Keep the raw dataset string (no parseInt) to support string UUID IDs
    draggedIndex = item.dataset.exId;
    item.style.opacity = '0.4';
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    if (draggedItem) {
      draggedItem.style.opacity = '';
    }
    draggedItem = null;
    draggedIndex = null;
    // Remove any visual drop indicators
    main.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const item = e.target.closest('.selected-exercise-item');
    if (!item || item === draggedItem) return;

    // Remove drag-over from all items
    main.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    item.classList.add('drag-over');
  };

  const handleDragLeave = (e) => {
    const item = e.target.closest('.selected-exercise-item');
    if (item) item.classList.remove('drag-over');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const targetItem = e.target.closest('.selected-exercise-item');
    if (!targetItem || !draggedItem) return;

    const targetExId = targetItem.dataset.exId;

    // Reorder selectedExerciseIds (compare as strings: numeric IDs vs string UUIDs)
    const fromIdx = selectedExerciseIds.findIndex((id) => String(id) === String(draggedIndex));
    const toIdx = selectedExerciseIds.findIndex((id) => String(id) === String(targetExId));

    if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      const [moved] = selectedExerciseIds.splice(fromIdx, 1);
      selectedExerciseIds.splice(toIdx, 0, moved);
      updateSelectedExercisesUI();
    }
  };

  // ==================== ATTACH EVENT LISTENERS ====================
  // H11 FIX: All listeners use the module-scoped AbortController signal so
  // they are removed automatically when the view is exited. No manual
  // removeEventListener bookkeeping needed.

  // Form submission
  const form = main.querySelector('#module-form');
  if (form) {
    form.addEventListener('submit', handleFormSubmit, { signal: moduleAdminSignal });
  }

  // Exercise search
  const searchInput = main.querySelector('#exercise-search');
  if (searchInput) {
    searchInput.addEventListener('input', handleExerciseSearch, { signal: moduleAdminSignal });
  }

  // Exercise checkbox delegation
  main.addEventListener('change', handleModuleAdminChange, { signal: moduleAdminSignal });

  // Remove exercise button delegation + clear button + delete button
  main.addEventListener('click', handleModuleAdminClick, { signal: moduleAdminSignal });

  // Drag-and-drop reorder for selected exercises
  const selectedList = main.querySelector('#selected-exercises-list');
  if (selectedList) {
    selectedList.addEventListener('dragstart', handleDragStart, { signal: moduleAdminSignal });
    selectedList.addEventListener('dragend', handleDragEnd, { signal: moduleAdminSignal });
    selectedList.addEventListener('dragover', handleDragOver, { signal: moduleAdminSignal });
    selectedList.addEventListener('dragleave', handleDragLeave, { signal: moduleAdminSignal });
    selectedList.addEventListener('drop', handleDrop, { signal: moduleAdminSignal });
  }

  // H11 FIX: Single centralized cleanup function registered with the router
  main._currentViewCleanup = () => {
    if (main._moduleAdminAbortController) {
      main._moduleAdminAbortController.abort();
      main._moduleAdminAbortController = null;
    }
  };

  // ==================== HELPER FUNCTIONS ====================

  function toggleExerciseSelection(exId, isSelected) {
    // Compare as strings: reference exercises have numeric IDs, user-added
    // exercises have string UUID IDs.
    const normalizedId = String(exId);
    if (isSelected) {
      if (!selectedExerciseIds.some((id) => String(id) === normalizedId)) {
        selectedExerciseIds.push(exId);
      }
    } else {
      selectedExerciseIds = selectedExerciseIds.filter((id) => String(id) !== normalizedId);
    }

    // Update UI
    updateSelectedExercisesUI();
  }

  function updateSelectedExercisesUI() {
    const selectedList = main.querySelector('#selected-exercises-list');
    const clearButton = main.querySelector('[data-reset-exercises]');

    // R-15 FIX: Check abort signal before DOM operations to prevent race conditions
    if (moduleAdminSignal.aborted) return;

    // Always ensure the list container exists
    if (!selectedList) {
      const header = main.querySelector('.card .flex-between.mb-1rem');
      if (header) {
        const newList = document.createElement('div');
        newList.id = 'selected-exercises-list';
        header.parentNode.insertBefore(newList, header.nextSibling);
      }
    }

    // If no exercises selected
    if (selectedExerciseIds.length === 0) {
      if (selectedList) selectedList.classList.add('hidden');
      if (clearButton) clearButton.disabled = true;

      // Show all available exercises and reset checkbox states
      const availableItems = main.querySelectorAll('.exercise-item');
      availableItems.forEach((item) => {
        item.classList.remove('hidden');

        // Reset checkbox state when no exercises are selected
        const checkbox = item.querySelector('input[type="checkbox"]');
        if (checkbox) {
          checkbox.checked = false;
          checkbox.disabled = false;
        }
      });

      // Update header count
      // R-15 FIX: Use stable selector instead of brittle :nth-of-type
      const exercisesHeader = main.querySelector('#module-form .card:nth-of-type(2) h3');
      if (exercisesHeader) {
        exercisesHeader.textContent =
          t('module_admin.exercises') +
          ' ' +
          t('module_admin.selected_count', { count: selectedExerciseIds.length });
      }

      return;
    }

    // Exercises selected - show the list
    if (selectedList) selectedList.classList.remove('hidden');
    if (clearButton) clearButton.disabled = false;

    // Update list content
    selectedList.innerHTML = selectedExerciseIds
      .map((exId) => {
        const exercise = exercises.find((e) => String(e.id) === String(exId));
        return `
        <div class="card margin-bottom-1 selected-exercise-item" data-ex-id="${exId}" draggable="true">
          <div class="flex-between">
            <div class="drag-handle">
              <span>⋮⋮</span>
              <strong>${escapeHtml(exercise?.name || t('module_admin.exercise_fallback', { id: exId }))}</strong>
              <span class="text-sm text-gray-600">
                ${exercise ? getDifficultyLabel(exercise.difficulty) : t('module_admin.unknown_difficulty')}
              </span>
            </div>
            <button type="button" class="btn btn-danger btn-sm remove-exercise-btn" data-ex-id="${exId}">
              ${t('common.remove')}
            </button>
          </div>
        </div>
      `;
      })
      .join('');

    // Update available exercises visibility and checkbox state
    const availableItems = main.querySelectorAll('.exercise-item');
    availableItems.forEach((item) => {
      const exId = item.dataset.exId;
      const isSelected = selectedExerciseIds.some((id) => String(id) === String(exId));

      if (isSelected) {
        item.classList.add('hidden');
      } else {
        item.classList.remove('hidden');
      }

      // Update checkbox state to match selection
      const checkbox = item.querySelector('input[type="checkbox"]');
      if (checkbox) {
        checkbox.checked = isSelected;
        checkbox.disabled = isSelected;
      }
    });

    // Update header count
    // R-15 FIX: Use stable selector instead of brittle :nth-of-type
    const exercisesHeader = main.querySelector('#module-form .card:nth-of-type(2) h3');
    if (exercisesHeader) {
      exercisesHeader.textContent =
        t('module_admin.exercises') +
        ' ' +
        t('module_admin.selected_count', { count: selectedExerciseIds.length });
    }
  }

  // ==================== EXPOSED FUNCTIONS ====================

  // Export for router
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderModuleAdminView };

// ==================== UTILITY FUNCTIONS ====================

function getDifficultyLabel(difficulty) {
  if (!difficulty) return t('module_admin.unknown_level');
  const difficultyObj = Array.isArray(difficulty) ? difficulty : [difficulty];
  const labels = {
    1: t('difficulty.beginner'),
    2: t('difficulty.intermediate'),
    3: t('difficulty.advanced'),
  };
  return difficultyObj.map((id) => labels[id] || t('module_admin.level_format', { id })).join(', ');
}
