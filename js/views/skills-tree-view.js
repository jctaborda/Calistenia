// views/skills-tree-view.js - Exercise progression tree visualization
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { getState } from '../services/state.js';
import {
  loadAllExercises,
  loadAllCategories,
  loadAllDifficulties,
} from '../services/data-cache.js';
import { fetchSkillModules } from '../services/api.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { isExerciseCompleted } from '../utils/helpers.js';
import { logger } from '../utils/logger.js';

export async function renderSkillsTreeView() {
  const main = document.getElementById('app');
  const state = getState();

  // Load data from cache layer (IndexedDB → in-memory)
  let exercisesData;
  let modulesData = [];

  // Calculate history early -- needed by exercise processing inside try block
  const history = state.history || [];

  try {
    const exercisesArray = await loadAllExercises();
    const categories = await loadAllCategories();
    const difficulties = await loadAllDifficulties();

    // Load modules for per-module progress and prerequisites
    try {
      modulesData = await fetchSkillModules();
    } catch (err) {
      logger.warn('Could not load skill modules for tree:', err);
    }

    // Create lookup maps for reference data
    const categoriesMap = {};
    const difficultiesMap = {};
    (categories || []).forEach((cat) => {
      categoriesMap[cat.id] = cat.name;
    });
    (difficulties || []).forEach((diff) => {
      difficultiesMap[String(diff.id)] = diff.name;
      difficultiesMap[diff.id] = diff.name;
    });

    // Build module exercise set for per-module progress
    const moduleExerciseMap = {};
    if (Array.isArray(modulesData)) {
      modulesData.forEach((mod) => {
        moduleExerciseMap[mod.id] = {
          exerciseIds: new Set(mod.exercises || []),
          prerequisites: mod.prerequisites || [],
          name: mod.name,
        };
      });
    }

    // Find which modules each exercise belongs to
    const exerciseToModules = {};
    if (Array.isArray(modulesData)) {
      modulesData.forEach((mod) => {
        (mod.exercises || []).forEach((exId) => {
          if (!exerciseToModules[exId]) exerciseToModules[exId] = [];
          exerciseToModules[exId].push(mod);
        });
      });
    }

    // Transform exercises array into nodes format for tree visualization
    exercisesData = {
      nodes: exercisesArray.map((ex) => {
        const categoryIds = ex.categories || [];
        const difficultyIds = ex.difficulty || [];

        const categoryName =
          categoryIds.length > 0
            ? categoriesMap[categoryIds[0]] || t('skills_tree.undefined')
            : t('skills_tree.undefined');

        // Fix #9: Normalize difficulty string matching (type-safe)
        const difficultyName =
          difficultyIds.length > 0
            ? difficultiesMap[String(difficultyIds[0])] ||
              difficultiesMap[difficultyIds[0]] ||
              'intermediate'
            : 'intermediate';

        // Fix #7: Per-module progress for this exercise
        const associatedModules = exerciseToModules[ex.id] || [];
        const moduleProgress = associatedModules.map((mod) => {
          const modExercises = moduleExerciseMap[mod.id]?.exerciseIds || new Set();
          const completedCount = [...modExercises].filter((eId) =>
            isExerciseCompleted(eId, history)
          ).length;
          // M-15: Guard against division by zero for empty modules
          const progress =
            modExercises.size > 0 ? Math.round((completedCount / modExercises.size) * 100) : 0;
          return {
            moduleId: mod.id,
            progress,
          };
        });

        return {
          id: `exercise-${ex.id}`,
          exerciseId: ex.id,
          name: ex.name,
          category: categoryName,
          difficulty: difficultyName,
          skill: ex.skill || t('skills_tree.basic_skills'),
          prerequisites: ex.prerequisites || [],
          unlocks: ex.progressions || [],
          description: ex.description || '',
          moduleProgress: moduleProgress,
          associatedModuleIds: associatedModules.map((m) => m.id),
        };
      }),
    };
  } catch (error) {
    logger.error('Skills tree render error:', error);
    const mainEl = document.getElementById('app');
    if (mainEl) {
      mainEl.innerHTML =
        renderHeader() +
        `
      <div class="card">
        <h1>${t('skills_tree.title')}</h1>
        <p class="error-message">${t('skills_tree.load_error')}</p>
      </div>
    `;
    }
    return;
  }

  function getNodeProgress(node) {
    if (node.prerequisites && node.prerequisites.length > 0) {
      for (const prereqId of node.prerequisites) {
        const prereqNode = exercisesData.nodes.find(
          (n) => String(n.exerciseId) === String(prereqId)
        );
        if (!prereqNode) continue;
        if (prereqNode.exerciseId && !isExerciseCompleted(prereqNode.exerciseId, history)) {
          return 0;
        }
      }
    }
    if (node.exerciseId) {
      return isExerciseCompleted(node.exerciseId, history) ? 1 : 0;
    }
    return 0;
  }

  function findNextExercises() {
    const nextExercises = new Set();
    if (!Array.isArray(modulesData)) return nextExercises;

    modulesData.forEach((mod) => {
      const exerciseIds = mod.exercises || [];
      for (const exId of exerciseIds) {
        const node = exercisesData.nodes.find((n) => String(n.exerciseId) === String(exId));
        if (!node) continue;
        const prereqsDone = node.prerequisites.every((prereqId) => {
          const prereqNode = exercisesData.nodes.find(
            (n) => String(n.exerciseId) === String(prereqId)
          );
          return !prereqNode || isExerciseCompleted(prereqNode.exerciseId, history);
        });
        if (prereqsDone && !isExerciseCompleted(exId, history)) {
          nextExercises.add(exId);
          break; // First unlockable in this module
        }
      }
    });
    return nextExercises;
  }

  const nextExercises = findNextExercises();

  // Calculate overall progress
  const completedNodes = exercisesData.nodes.filter((node) => getNodeProgress(node) === 1).length;
  const totalNodes = exercisesData.nodes.length;
  const overallProgress = totalNodes > 0 ? Math.round((completedNodes / totalNodes) * 100) : 0;

  // Fix #5: Filter state
  let activeCategoryFilter = null;
  let activeDifficultyFilter = null;
  let searchQuery = '';

  function getFilteredNodes() {
    return exercisesData.nodes.filter((node) => {
      if (activeCategoryFilter && node.category !== activeCategoryFilter) return false;
      if (activeDifficultyFilter && node.difficulty !== activeDifficultyFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!node.name.toLowerCase().includes(q) && !node.category.toLowerCase().includes(q))
          return false;
      }
      return true;
    });
  }

  // Generate tree visualization using HTML/SVG with improved layout
  function renderTreeVisualization() {
    const filteredNodes = getFilteredNodes();

    // R-16 FIX: Build nodeMap from ALL nodes, not just filtered ones
    // This ensures prerequisite checks work correctly even when nodes are filtered
    const nodeMap = {};
    exercisesData.nodes.forEach((n) => {
      nodeMap[n.exerciseId] = n;
    });

    // Compute depth = longest path from any root (node with no prereqs) to this node
    // Using memoization with cycle detection (prereq cycles break recursion)
    const depthCache = {};
    const visiting = new Set();
    function computeDepth(nodeId) {
      if (depthCache[nodeId] !== undefined) return depthCache[nodeId];
      if (visiting.has(nodeId)) {
        // Cycle detected — stop recursion
        depthCache[nodeId] = 0;
        return 0;
      }
      visiting.add(nodeId);
      const node = nodeMap[nodeId];
      if (!node || !node.prerequisites || node.prerequisites.length === 0) {
        visiting.delete(nodeId);
        depthCache[nodeId] = 0;
        return 0;
      }
      let maxD = -1;
      for (const prereqId of node.prerequisites) {
        if (nodeMap[prereqId]) {
          maxD = Math.max(maxD, computeDepth(prereqId));
        }
      }
      visiting.delete(nodeId);
      depthCache[nodeId] = maxD + 1;
      return depthCache[nodeId];
    }
    filteredNodes.forEach((n) => computeDepth(n.exerciseId));

    // Group nodes by depth level
    const depthGroups = {};
    filteredNodes.forEach((node) => {
      const d = depthCache[node.exerciseId] || 0;
      if (!depthGroups[d]) depthGroups[d] = [];
      depthGroups[d].push(node);
    });

    // Sort each group: completed first, then by name
    Object.values(depthGroups).forEach((group) => {
      group.sort((a, b) => {
        const aDone = getNodeProgress(a) === 1;
        const bDone = getNodeProgress(b) === 1;
        if (aDone !== bDone) return bDone - aDone;
        return a.name.localeCompare(b.name);
      });
    });

    // Layout constants - increased vertical spacing to prevent label overlap
    const NODE_SPACING_X = 300;
    const NODE_SPACING_Y = 75; // Increased from 55 to give room for exercise labels
    const MODULE_GAP = 30;
    const PADDING = 40;

    const depthKeys = Object.keys(depthGroups)
      .map(Number)
      .sort((a, b) => a - b);
    const maxDepth = depthKeys.length > 0 ? depthKeys[depthKeys.length - 1] : 0;

    // Calculate SVG dimensions with room for all nodes
    const svgWidth = (maxDepth + 1) * NODE_SPACING_X + PADDING * 2;
    // R-16 FIX: Account for MODULE_GAP in height calculation to prevent clipping
    const totalGaps = Object.keys(depthGroups).length * MODULE_GAP;
    const svgHeight = Math.max(
      500,
      filteredNodes.length * NODE_SPACING_Y + totalGaps + PADDING * 3
    );

    // Store node positions for connection drawing
    const nodePositions = {};

    // Assign each node to module clusters for better grouping
    // Nodes are grouped by their associated module so related exercises stay close
    const nodeModuleAssignment = {};
    filteredNodes.forEach((node) => {
      const moduleIds = node.associatedModuleIds || [];
      if (moduleIds.length > 0) {
        // Assign to the module with the highest progress (most "anchored" module)
        const moduleProgress = node.moduleProgress || [];
        if (moduleProgress.length > 0) {
          moduleProgress.sort((a, b) => b.progress - a.progress);
          nodeModuleAssignment[node.exerciseId] = moduleProgress[0].moduleId;
        } else {
          nodeModuleAssignment[node.exerciseId] = moduleIds[0];
        }
      }
    });

    // Generate nodes with module-aware positioning
    function generateNodesSVG() {
      const svgNodes = [];

      depthKeys.forEach((depth) => {
        const group = depthGroups[depth];

        // Group nodes by module at this depth level
        const moduleGroups = {};
        const orphans = [];
        group.forEach((node) => {
          const modId = nodeModuleAssignment[node.exerciseId];
          if (modId) {
            if (!moduleGroups[modId]) moduleGroups[modId] = [];
            moduleGroups[modId].push(node);
          } else {
            orphans.push(node);
          }
        });

        // Sort modules by their average progress (descending) so most-advanced modules are first
        const moduleOrder = Object.keys(moduleGroups).sort((a, b) => {
          const aProg =
            moduleGroups[a].reduce((s, n) => s + (getNodeProgress(n) || 0), 0) /
            moduleGroups[a].length;
          const bProg =
            moduleGroups[b].reduce((s, n) => s + (getNodeProgress(n) || 0), 0) /
            moduleGroups[b].length;
          return bProg - aProg;
        });

        // Calculate Y offsets: modules placed sequentially, orphans at the end
        let yOffset = PADDING;

        // Place module groups
        moduleOrder.forEach((modId) => {
          const modNodes = moduleGroups[modId];
          // Sort: completed first, then by name
          modNodes.sort((a, b) => {
            const aDone = getNodeProgress(a) === 1;
            const bDone = getNodeProgress(b) === 1;
            if (aDone !== bDone) return bDone - aDone;
            return a.name.localeCompare(b.name);
          });
          modNodes.forEach((node, index) => {
            const x = depth * NODE_SPACING_X + PADDING + NODE_SPACING_X / 2;
            const y = yOffset + index * NODE_SPACING_Y + NODE_SPACING_Y / 2;
            nodePositions[node.exerciseId] = { x, y };
          });
          yOffset += modNodes.length * NODE_SPACING_Y + MODULE_GAP;
        });

        // Place orphans (nodes without module assignment)
        orphans.sort((a, b) => {
          const aDone = getNodeProgress(a) === 1;
          const bDone = getNodeProgress(b) === 1;
          if (aDone !== bDone) return bDone - aDone;
          return a.name.localeCompare(b.name);
        });
        orphans.forEach((node, index) => {
          const x = depth * NODE_SPACING_X + PADDING + NODE_SPACING_X / 2;
          const y = yOffset + index * NODE_SPACING_Y + NODE_SPACING_Y / 2;
          nodePositions[node.exerciseId] = { x, y };
        });

        // Now generate SVG elements for all nodes at this depth
        group.forEach((node) => {
          const pos = nodePositions[node.exerciseId];
          if (!pos) return;
          const { x, y } = pos;

          const progress = getNodeProgress(node);
          const isCompleted = progress === 1;
          const canUnlock = node.prerequisites.every((prereqId) => {
            const prereqNode = nodeMap[prereqId];
            if (!prereqNode) return true;
            return getNodeProgress(prereqNode) === 1;
          });
          const isNext = nextExercises.has(node.exerciseId);

          const overallModuleProgress =
            node.moduleProgress.length > 0
              ? Math.round(
                  node.moduleProgress.reduce((sum, m) => sum + m.progress, 0) /
                    node.moduleProgress.length
                )
              : 0;

          let strokeColor, fillColor;
          if (isCompleted) {
            strokeColor = 'var(--btn-start, #4CAF50)';
            fillColor = 'var(--completion-bg, #C8E6C9)';
          } else if (canUnlock) {
            strokeColor = 'var(--warning-dark, #FF9800)';
            fillColor = 'var(--unlock-bg, #FFF3E0)';
          } else {
            const prereqStatus =
              node.prerequisites &&
              node.prerequisites.some((prereqId) => {
                const prereqNode = nodeMap[prereqId];
                return prereqNode && getNodeProgress(prereqNode) !== 1;
              });
            strokeColor = prereqStatus ? 'var(--gray-500, #9E9E9E)' : 'var(--btn-view, #2196F3)';
            fillColor = 'var(--prereq-bg, #E3F2FD)';
          }

          const radius = 20;
          const labelY = y + 45;

          const tooltipData = `data-tooltip-name="${escapeHtml(node.name)}" data-tooltip-category="${escapeHtml(node.category)}" data-tooltip-module-progress="${node.moduleProgress.map((m) => m.progress).join(', ')}"`;

          const pulseRing = isNext
            ? `
            <circle cx="${x}" cy="${y}" r="${radius + 8}" fill="none" stroke="var(--warning-dark, #FF9800)" stroke-width="2" stroke-dasharray="4,3">
              <animate attributeName="r" values="${radius + 4};${radius + 10};${radius + 4}" dur="2s" repeatCount="indefinite"/>
              <animate attributeName="opacity" values="1;0.3;1" dur="2s" repeatCount="indefinite"/>
            </circle>
          `
            : '';

          const progressRing =
            !isCompleted && node.moduleProgress.length > 0
              ? `
            <circle cx="${x}" cy="${y}" r="${radius - 4}" fill="none" stroke="var(--btn-view, #2196F3)" stroke-width="2"
              stroke-dasharray="${Math.round((overallModuleProgress / 100) * 2 * Math.PI * (radius - 4))} ${2 * Math.PI * (radius - 4)}"
              transform="rotate(-90 ${x} ${y})"
              opacity="0.6"/>
          `
              : '';

          svgNodes.push(`
            <g class="node" data-node-id="${node.exerciseId}" ${tooltipData}>
              ${
                isCompleted
                  ? `
                <circle cx="${x}" cy="${y}" r="${radius + 5}" fill="none" stroke="var(--btn-start, #4CAF50)" stroke-width="3"/>
              `
                  : ''
              }
              ${pulseRing}
              <circle
                cx="${x}"
                cy="${y}"
                r="${radius}"
                fill="${fillColor}"
                stroke="${strokeColor}"
                stroke-width="2.5"
                class="progress-circle"
              />
              ${progressRing}
              ${
                isCompleted
                  ? `
                <text x="${x}" y="${y + 3}" text-anchor="middle" font-size="12" fill="var(--btn-start, #4CAF50)" font-weight="bold">✅</text>
              `
                  : isNext
                    ? `
                <text x="${x}" y="${y + 3}" text-anchor="middle" font-size="10" fill="var(--warning-dark, #FF9800)" font-weight="bold">→</text>
              `
                    : ''
              }
              <text
                x="${x}"
                y="${labelY}"
                text-anchor="middle"
                font-size="11"
                fill="var(--gray-900, #333)"
                font-weight="500"
                class="exercise-label pointer-events-none"
              >${escapeHtml(node.name)}</text>
              <title>${escapeHtml(node.name)} (${escapeHtml(node.category)})${isCompleted ? t('skills_tree.tooltip_completed') : ''}${isNext ? t('skills_tree.tooltip_next') : ''}</title>
            </g>
          `);
        });
      });

      return svgNodes.join('');
    }

    // Generate prerequisite connections using cubic bezier curves for smoother lines
    function generateConnectionsSVG() {
      const connectionLines = [];

      // Exercise-level prerequisite lines (curved bezier)
      filteredNodes.forEach((node) => {
        if (!node.prerequisites || node.prerequisites.length === 0) return;
        const targetPos = nodePositions[node.exerciseId];
        if (!targetPos) return;

        node.prerequisites.forEach((prereqId) => {
          const sourcePos = nodePositions[prereqId];
          if (!sourcePos) return;

          // Use cubic bezier curve: control points spread horizontally
          const dx = targetPos.x - sourcePos.x;
          const cp1x = sourcePos.x + dx * 0.5;
          const cp1y = sourcePos.y;
          const cp2x = targetPos.x - dx * 0.5;
          const cp2y = targetPos.y;

          const isCompleted =
            isExerciseCompleted(node.exerciseId, history) && isExerciseCompleted(prereqId, history);

          connectionLines.push(`
            <path
              d="M ${sourcePos.x} ${sourcePos.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${targetPos.x} ${targetPos.y}"
              stroke="var(--btn-start, #4CAF50)"
              stroke-width="${isCompleted ? '2.5' : '1.5'}"
              stroke-dasharray="${isCompleted ? 'none' : '5,5'}"
              fill="none"
              opacity="0.5"
            />
          `);
        });
      });

      return connectionLines.join('');
    }

    return {
      width: svgWidth,
      height: svgHeight,
      nodes: generateNodesSVG(),
      connections: generateConnectionsSVG(),
    };
  }

  const treeLayout = renderTreeVisualization();

  // Get unique categories for filter
  const allCategories = [...new Set(exercisesData.nodes.map((n) => n.category))].sort();

  // Remove any existing event listeners to prevent duplicates (memory leak fix)
  if (main.dataset.skillsTreeViewListener === 'true') {
    // Cleanup pan/zoom
    if (main._handlePanZoomCleanup) {
      main._handlePanZoomCleanup();
      delete main._handlePanZoomCleanup;
    }

    document.removeEventListener('keydown', main._handleSkillsTreeKeydown);
    const svg = document.getElementById('skills-tree-svg');
    if (svg) {
      svg.removeEventListener('click', main._handleSkillsTreeSvgClick);
    }
    // Remove filter listeners
    const searchInput = document.getElementById('tree-search');
    const categoryFilter = document.getElementById('tree-category-filter');
    const difficultyFilter = document.getElementById('tree-difficulty-filter');
    const resetBtn = document.getElementById('tree-reset-filters');

    if (searchInput && main._handleTreeSearchInput) {
      searchInput.removeEventListener('input', main._handleTreeSearchInput);
    }
    if (categoryFilter && main._handleTreeCategoryChange) {
      categoryFilter.removeEventListener('change', main._handleTreeCategoryChange);
    }
    if (difficultyFilter && main._handleTreeDifficultyChange) {
      difficultyFilter.removeEventListener('change', main._handleTreeDifficultyChange);
    }
    if (resetBtn && main._handleTreeResetClick) {
      resetBtn.removeEventListener('click', main._handleTreeResetClick);
    }

    delete main.dataset.skillsTreeViewListener;
    delete main._handleSkillsTreeKeydown;
    delete main._handleSkillsTreeSvgClick;
    delete main._handleTreeSearchInput;
    delete main._handleTreeCategoryChange;
    delete main._handleTreeDifficultyChange;
    delete main._handleTreeResetClick;
  }

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
      <div class="flex-between mb-1rem">
        <h1>${t('skills_tree.exercise_progression')}</h1>
        <span class="overall-progress ${overallProgress >= 80 ? 'overall-progress--high' : 'overall-progress--normal'}">
          ${t('skills_tree.progress_label', { percent: overallProgress, completed: completedNodes, total: totalNodes })}
        </span>
      </div>

      <!-- Fix #5: Filter/Search toolbar -->
      <div class="filter-toolbar">
        <input type="text" id="tree-search" placeholder="${t('exercises.search')}" class="tree-filter-control">
        <select id="tree-category-filter" class="tree-filter-select">
          <option value="">${t('skills_tree.all_categories')}</option>
          ${allCategories.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('')}
        </select>
        <select id="tree-difficulty-filter" class="tree-filter-select">
          <option value="">${t('skills_tree.all_difficulties')}</option>
          <option value="beginner">${t('difficulty.beginner')}</option>
          <option value="intermediate">${t('difficulty.intermediate')}</option>
          <option value="advanced">${t('difficulty.advanced')}</option>
        </select>
        <button id="tree-reset-filters" class="btn btn-secondary btn-sm">${t('common.clear')}</button>
      </div>

      <p class="tree-description">
        ${t('skills_tree.desc_1')}
        <br/>
        ${t('skills_tree.desc_2')}
        <br/>
        ${t('skills_tree.desc_3')}
      </p>

      <div class="skills-tree-viewport" id="skills-tree-viewport">
        <div class="skills-tree-controls">
          <button id="zoom-in-btn" class="btn btn-secondary btn-sm" aria-label="${t('skills_tree.zoom_in')}">+</button>
          <button id="zoom-out-btn" class="btn btn-secondary btn-sm" aria-label="${t('skills_tree.zoom_out')}">−</button>
          <button id="reset-view-btn" class="btn btn-secondary btn-sm" aria-label="${t('skills_tree.reset_view')}">⟲</button>
        </div>
        <div class="skills-tree-viewport-inner" id="skills-tree-viewport-inner">
          <svg width="${treeLayout.width}" height="${treeLayout.height}" id="skills-tree-svg" class="chart-svg" role="img" aria-labelledby="skills-tree-title skills-tree-desc">
            <title id="skills-tree-title">${t('skills_tree.exercise_progression')}</title>
            <desc id="skills-tree-desc">${t('skills_tree.desc_1')} ${t('skills_tree.desc_2')} ${t('skills_tree.desc_3')}</desc>
            ${treeLayout.connections}
            ${treeLayout.nodes}
          </svg>
        </div>
      </div>

      <div class="card legend-card mt-2rem">
        <h3>${t('skills_tree.legend')}</h3>
        <div class="flex-gap-xl">
          <div class="flex-center-gap">
            <div class="legend-item completed"></div>
            <span>${t('skills_tree.legend_completed')}</span>
          </div>
          <div class="flex-center-gap">
            <div class="legend-item unlockable"></div>
            <span>${t('skills_tree.legend_unlockable')}</span>
          </div>
          <div class="flex-center-gap">
            <div class="legend-item prereq-required"></div>
            <span>${t('skills_tree.legend_prereq')}</span>
          </div>
          <div class="flex-center-gap">
            <div class="legend-item available"></div>
            <span>${t('skills_tree.legend_available')}</span>
          </div>
          <div class="flex-center-gap">
            <div class="legend-item next-exercise">
              <span class="legend-next-arrow">→</span>
            </div>
            <span>${t('skills_tree.legend_next')}</span>
          </div>

        </div>
      </div>

      <button class="btn mt-2rem" data-nav="#skill-modules">${t('skills.back')}</button>
    </div>
  `;

  // Fix #10: Keyboard navigation
  let focusedNodeIndex = -1;
  // R-16 FIX: Use filtered nodes for keyboard navigation instead of all nodes
  const allNodes = exercisesData.nodes;

  function focusNode(index) {
    if (index < 0 || index >= allNodes.length) return;
    focusedNodeIndex = index;
    const nodeId = allNodes[index].exerciseId;
    // R-16 FIX: Use CSS.escape for safe selector
    const nodeEl = document.querySelector(`.node[data-node-id="${CSS.escape(nodeId)}"]`);
    if (nodeEl) {
      nodeEl.setAttribute('tabindex', '0');
      nodeEl.classList.add('node-focused');
    }
  }

  function clearFocus() {
    document.querySelectorAll('.node[tabindex="0"]').forEach((el) => {
      el.removeAttribute('tabindex');
      el.classList.remove('node-focused');
    });
    focusedNodeIndex = -1;
  }

  // Create handler refs stored on main element for cleanup
  const handleSkillsTreeKeydown = (e) => {
    const svg = document.getElementById('skills-tree-svg');
    if (!svg) return;

    // R-16 FIX: Only handle if not typing in an input, textarea, or contenteditable
    if (
      e.target.tagName === 'INPUT' ||
      e.target.tagName === 'SELECT' ||
      e.target.tagName === 'TEXTAREA' ||
      e.target.isContentEditable
    )
      return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (focusedNodeIndex < 0) focusedNodeIndex = 0;
      else focusedNodeIndex = (focusedNodeIndex + 1) % allNodes.length;
      focusNode(focusedNodeIndex);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (focusedNodeIndex < 0) focusedNodeIndex = allNodes.length - 1;
      else focusedNodeIndex = (focusedNodeIndex - 1 + allNodes.length) % allNodes.length;
      focusNode(focusedNodeIndex);
    } else if (e.key === 'Enter' && focusedNodeIndex >= 0) {
      e.preventDefault();
      const nodeId = allNodes[focusedNodeIndex].exerciseId;
      window.location.hash = `#exercise/${encodeURIComponent(nodeId)}`;
    } else if (e.key === 'Escape') {
      clearFocus();
    }
  };

  // Add keyboard navigation
  document.addEventListener('keydown', handleSkillsTreeKeydown);
  main._handleSkillsTreeKeydown = handleSkillsTreeKeydown;

  // Add click handlers for nodes
  const svg = document.getElementById('skills-tree-svg');
  const handleSkillsTreeSvgClick = (e) => {
    const nodeGroup = e.target.closest('.node');
    if (nodeGroup) {
      const exerciseId = nodeGroup.getAttribute('data-node-id');
      window.location.hash = `#exercise/${exerciseId}`;
    }
  };
  if (svg) {
    svg.addEventListener('click', handleSkillsTreeSvgClick);
    main._handleSkillsTreeSvgClick = handleSkillsTreeSvgClick;
  }

  // Fix #5: Filter/Search event listeners
  const searchInput = document.getElementById('tree-search');
  const categoryFilter = document.getElementById('tree-category-filter');
  const difficultyFilter = document.getElementById('tree-difficulty-filter');
  const resetBtn = document.getElementById('tree-reset-filters');

  function applyFilters() {
    searchQuery = searchInput?.value?.trim() || '';
    activeCategoryFilter = categoryFilter?.value || null;
    activeDifficultyFilter = difficultyFilter?.value || null;

    const newLayout = renderTreeVisualization();
    const svgEl = document.getElementById('skills-tree-svg');
    if (svgEl) {
      svgEl.innerHTML = newLayout.connections + newLayout.nodes;
      svgEl.setAttribute('width', newLayout.width);
      svgEl.setAttribute('height', newLayout.height);
    }
  }

  // Store handler refs for cleanup
  const handleSearchInput = () => applyFilters();
  const handleCategoryChange = () => applyFilters();
  const handleDifficultyChange = () => applyFilters();
  const handleResetClick = () => {
    searchInput.value = '';
    categoryFilter.value = '';
    difficultyFilter.value = '';
    applyFilters();
  };

  if (searchInput) searchInput.addEventListener('input', handleSearchInput);
  if (categoryFilter) categoryFilter.addEventListener('change', handleCategoryChange);
  if (difficultyFilter) difficultyFilter.addEventListener('change', handleDifficultyChange);
  if (resetBtn) resetBtn.addEventListener('click', handleResetClick);

  // Store handlers on main element for cleanup
  main._handleTreeSearchInput = handleSearchInput;
  main._handleTreeCategoryChange = handleCategoryChange;
  main._handleTreeDifficultyChange = handleDifficultyChange;
  main._handleTreeResetClick = handleResetClick;

  // ==================== Pan/Zoom Functionality ====================
  const viewport = document.getElementById('skills-tree-viewport');
  const viewportInner = document.getElementById('skills-tree-viewport-inner');
  const zoomInBtn = document.getElementById('zoom-in-btn');
  const zoomOutBtn = document.getElementById('zoom-out-btn');
  const resetViewBtn = document.getElementById('reset-view-btn');

  // Pan/Zoom state
  let scale = 1;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let startX = 0;
  let startY = 0;

  // Apply transform to viewport inner
  function applyTransform() {
    if (viewportInner) {
      viewportInner.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    }
  }

  // Zoom in
  function zoomIn() {
    scale = Math.min(scale * 1.2, 3); // Max zoom 3x
    applyTransform();
  }

  // Zoom out
  function zoomOut() {
    scale = Math.max(scale / 1.2, 0.3); // Min zoom 0.3x
    applyTransform();
  }

  // Reset view
  function resetView() {
    scale = 1;
    panX = 0;
    panY = 0;
    applyTransform();
  }

  // Mouse/Touch pan handlers
  function onPointerDown(e) {
    isPanning = true;
    startX = e.clientX - panX;
    startY = e.clientY - panY;
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!isPanning) return;
    panX = e.clientX - startX;
    panY = e.clientY - startY;
    applyTransform();
    e.preventDefault();
  }

  function onPointerUp() {
    isPanning = false;
  }

  // Zoom with mouse wheel
  function onWheel(e) {
    // R-16 FIX: Allow normal scroll unless Ctrl/Cmd+wheel or explicit zoom mode
    if (!e.ctrlKey && !e.metaKey) {
      return; // Let normal scroll happen
    }

    e.preventDefault();

    const zoomFactor = 0.1;
    if (e.deltaY < 0) {
      // Zoom in
      scale = Math.min(scale * (1 + zoomFactor), 3);
    } else {
      // Zoom out
      scale = Math.max(scale * (1 - zoomFactor), 0.3);
    }

    // Zoom towards mouse position (simple center zoom for now)
    applyTransform();
  }

  // Attach pan/zoom event listeners
  if (viewportInner) {
    viewportInner.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    viewport.addEventListener('wheel', onWheel, { passive: false });
  }

  // Button click handlers
  if (zoomInBtn) zoomInBtn.addEventListener('click', zoomIn);
  if (zoomOutBtn) zoomOutBtn.addEventListener('click', zoomOut);
  if (resetViewBtn) resetViewBtn.addEventListener('click', resetView);

  // Cleanup pan/zoom handlers
  const cleanupPanZoom = () => {
    if (viewportInner) {
      viewportInner.removeEventListener('pointerdown', onPointerDown);
    }
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    if (viewport) {
      viewport.removeEventListener('wheel', onWheel);
    }
  };

  // Store cleanup function
  main._handlePanZoomCleanup = cleanupPanZoom;

  const cleanupSkillsTreeView = () => {
    if (main._handlePanZoomCleanup) {
      main._handlePanZoomCleanup();
      delete main._handlePanZoomCleanup;
    }
    if (main._handleSkillsTreeKeydown) {
      document.removeEventListener('keydown', main._handleSkillsTreeKeydown);
    }
    const treeSvg = document.getElementById('skills-tree-svg');
    if (treeSvg && main._handleSkillsTreeSvgClick) {
      treeSvg.removeEventListener('click', main._handleSkillsTreeSvgClick);
    }
    const currentSearch = document.getElementById('tree-search');
    const currentCategory = document.getElementById('tree-category-filter');
    const currentDifficulty = document.getElementById('tree-difficulty-filter');
    const currentReset = document.getElementById('tree-reset-filters');
    if (currentSearch && main._handleTreeSearchInput) {
      currentSearch.removeEventListener('input', main._handleTreeSearchInput);
    }
    if (currentCategory && main._handleTreeCategoryChange) {
      currentCategory.removeEventListener('change', main._handleTreeCategoryChange);
    }
    if (currentDifficulty && main._handleTreeDifficultyChange) {
      currentDifficulty.removeEventListener('change', main._handleTreeDifficultyChange);
    }
    if (currentReset && main._handleTreeResetClick) {
      currentReset.removeEventListener('click', main._handleTreeResetClick);
    }
    delete main.dataset.skillsTreeViewListener;
    delete main._handleSkillsTreeKeydown;
    delete main._handleSkillsTreeSvgClick;
    delete main._handleTreeSearchInput;
    delete main._handleTreeCategoryChange;
    delete main._handleTreeDifficultyChange;
    delete main._handleTreeResetClick;
  };

  // Mark that listeners have been added
  main.dataset.skillsTreeViewListener = 'true';
  main._currentViewCleanup = cleanupSkillsTreeView;
}

// Export for router usage
// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderSkillsTreeView };
