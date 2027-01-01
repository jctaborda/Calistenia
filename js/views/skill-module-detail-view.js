// views/skill-module-detail-view.js - Updated with proper exercise loading
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { getState } from '../services/state.js';
import { getModuleById } from '../services/modules-service.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';
import { isExerciseCompleted as isExerciseCompletedInHistory } from '../utils/helpers.js';

export async function renderSkillModuleDetailView(moduleId) {
  const main = document.getElementById('app');

  // Load module from IndexedDB or file
  let module;
  try {
    // M9 FIX: Decode the module ID (may be URL-encoded from hash)
    const decodedModuleId = decodeURIComponent(moduleId);
    module = await getModuleById(decodedModuleId);

    if (!module) {
      logger.warn('Module not found for ID:', decodedModuleId);
      // R-17 FIX: Defer redirect to router instead of mutating hash during render
      // Use setTimeout to ensure render completes first
      setTimeout(() => {
        window.location.hash = '#skill-modules';
      }, 0);
      return;
    }
  } catch (error) {
    // R-17 FIX: Add error logging instead of silent catch
    logger.error('Error loading skill module:', error);
    main.innerHTML =
      renderHeader() +
      `
      <div class="card">
        <h1>${t('skill_module_detail.title')}</h1>
        <p class="error-message">${t('skill_module_detail.load_error')}</p>
      </div>
    `;
    return;
  }

  // Load exercises from state (should be loaded by router)
  let allExercises = [];
  let equipmentList = [];
  let difficultiesList = [];

  try {
    const state = getState();
    allExercises = state.exercises || [];
    equipmentList = state.equipment || [];
    difficultiesList = state.difficulties || [];
  } catch (error) {
    logger.error('Error loading exercises:', error);
  }

  const history = getState().history || [];

  // FIX: Build exercise Map ONCE outside the render loop for O(1) lookups
  const exerciseMap = new Map();
  allExercises.forEach((ex) => {
    exerciseMap.set(ex.id, ex);
    exerciseMap.set(String(ex.id), ex);
  });
  // R-17 FIX: Build maps for O(1) lookups instead of O(n) find operations
  const equipmentMap = new Map();
  equipmentList.forEach((eq) => equipmentMap.set(eq.id, eq));
  const difficultiesMap = new Map();
  difficultiesList.forEach((diff) => difficultiesMap.set(diff.id, diff));

  // Centralized completion predicate (handles plain IDs, string/number IDs,
  // actualReps and actualRepsWithWeight logs).
  function isExerciseCompleted(exerciseId) {
    return isExerciseCompletedInHistory(exerciseId, history);
  }

  function getExerciseData(id) {
    if (id === null || id === undefined) return null;
    return exerciseMap.get(id) || exerciseMap.get(String(id)) || null;
  }

  const moduleExercises = Array.isArray(module.exercises) ? module.exercises : [];
  const completedCount = moduleExercises.filter((id) => isExerciseCompleted(id)).length;
  // M-19 FIX: Prevent division by zero when module has no exercises
  const progress =
    moduleExercises.length > 0 ? Math.round((completedCount / moduleExercises.length) * 100) : 0;

  // Generate the HTML
  const htmlContent =
    renderHeader() +
    `
    <div class="card">
      <div class="module-detail-header">
        <button class="btn btn-secondary" data-nav="#skill-modules">${t('skill_module_detail.back_modules')}</button>
        <span class="module-progress">${progress}%</span>
      </div>

      <h1 class="module-name">${escapeHtml(module.name)}</h1>
      <p class="module-description-text">${escapeHtml(module.description || t('skill_module_detail.no_description'))}</p>
      <p><strong>${t('skill_module_detail.category')}:</strong> ${escapeHtml(module.category || t('skill_module_detail.na'))}</p>
      <p><strong>${t('skill_module_detail.difficulty')}:</strong> ${escapeHtml(module.difficulty || t('skill_module_detail.mixed'))}</p>
      <p><strong>${t('skill_module_detail.total_exercises')}</strong> ${moduleExercises.length}</p>

      <div class="progression-section">
        <h3>${t('skill_module_detail.progression')}</h3>
        <p class="progression-description">
          ${t('skill_module_detail.progression_desc', { name: escapeHtml(module.name) })}
        </p>

        <div class="list-container">
          ${moduleExercises
            .map((exerciseId, index) => {
              const isCompleted = isExerciseCompleted(exerciseId);
              const exerciseData = getExerciseData(exerciseId);
              const exerciseName = exerciseData
                ? exerciseData.name
                : t('skill_module_detail.exercise_fallback', { id: exerciseId });
              const description = exerciseData ? exerciseData.description : '';

              // Get difficulty class based on exercise difficulty ID (1=beginner, 2=intermediate, 3=advanced)
              let difficultyClass = '';
              if (exerciseData && exerciseData.difficulty) {
                const difficulties = Array.isArray(exerciseData.difficulty)
                  ? exerciseData.difficulty
                  : [exerciseData.difficulty];
                // Check for IDs: 3=advanced, 2=intermediate, 1=beginner
                if (difficulties.includes(3)) {
                  difficultyClass = 'difficulty-advanced';
                } else if (difficulties.includes(2)) {
                  difficultyClass = 'difficulty-intermediate';
                } else if (difficulties.includes(1)) {
                  difficultyClass = 'difficulty-beginner';
                }
              }

              return `
              <div class="exercise-progression-card ${difficultyClass} ${isCompleted ? 'is-completed' : ''}" data-exercise-id="${escapeHtml(String(exerciseId))}">
                <div class="flex-container">
                  <div class="flex-1">
                    <div class="exercise-header">
                      <strong class="exercise-number">${index + 1}. ${escapeHtml(exerciseName)}</strong>
                      ${isCompleted ? `<span class="completed-indicator">${t('skill_module_detail.completed')}</span>` : ''}
                    </div>
                   <p class="exercise-desc">${escapeHtml(description)}</p>

                    ${
                      exerciseData.equipment
                        ? `
                                          <div class="exercise-meta">
                                            ${
                                              exerciseData.equipment
                                                ? `
                                              <span>${t('exercise_details.equipment_label')}
                                                ${
                                                  Array.isArray(exerciseData.equipment)
                                                    ? exerciseData.equipment
                                                        .map((eqId) => {
                                                          // R-17 FIX: Use map for O(1) lookup instead of O(n) find
                                                          const equipment =
                                                            equipmentMap.get(eqId) ||
                                                            equipmentMap.get(String(eqId));
                                                          return equipment
                                                            ? escapeHtml(equipment.name)
                                                            : t(
                                                                'skill_module_detail.equipment_fallback',
                                                                { id: eqId }
                                                              );
                                                        })
                                                        .join(', ')
                                                    : t('skill_module_detail.na')
                                                }
                                              </span>
                                            `
                                                : ''
                                            }
                        <span>${t('skill_module_detail.difficulty')}: 
                          ${
                            exerciseData.difficulty
                              ? Array.isArray(exerciseData.difficulty)
                                ? exerciseData.difficulty
                                    .map((diffId) => {
                                      // R-17 FIX: Use map for O(1) lookup instead of O(n) find
                                      const difficulty =
                                        difficultiesMap.get(diffId) ||
                                        difficultiesMap.get(String(diffId));
                                      return difficulty
                                        ? escapeHtml(difficulty.label)
                                        : t('skill_module_detail.difficulty_fallback', {
                                            id: diffId,
                                          });
                                    })
                                    .join(', ')
                                : t('skill_module_detail.na')
                              : t('skill_module_detail.na')
                          }
                        </span>
                      </div>
                   `
                        : ''
                    }
                  </div>
                  <div class="flex-1">
                    <a href="#exercise/${encodeURIComponent(String(exerciseId))}" class="view-details-link">${t('skill_module_detail.view_details')}</a>
                  </div>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      </div>

      ${
        progress === 100
          ? `
        <div class="card completion-card">
          <h3>${t('skill_module_detail.congrats')}</h3>
          <p>${t('skill_module_detail.congrats_desc', { name: escapeHtml(module.name) })}</p>
        </div>
      `
          : ''
      }

      <button class="btn back-to-modules-btn" data-nav="#skill-modules">${t('skill_module_detail.back_modules')}</button>
    </div>
  `;

  main.innerHTML = htmlContent;
}

// Export for router usage

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderSkillModuleDetailView };
