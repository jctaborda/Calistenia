// js/views/exercises-view.js
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { getState } from '../services/state.js';
import { ValidationService } from '../services/validation.js';
import {
  diffUpdateGrid,
  withScrollPreservation,
  batchDomUpdates,
  setupLazyLoadImages,
} from '../utils/dom-optimizer.js';

/**
 * Render exercises view with search, filters, and pagination
 * @returns {Promise<string>} HTML string for exercises view
 */
export async function renderExercisesView() {
  // Always restore scrolling when entering this view (prevents stale lock from bottom sheet)
  document.body.style.overflow = '';

  const state = getState();
  const exercises = state.exercises || [];
  const categories = state.categories || [];
  const difficulties = state.difficulties || [];
  const muscles = state.muscles || [];
  const equipment = state.equipment || [];
  const itemsPerPage = 10; // Number of exercises to display per page

  // Get user's favorite exercise IDs from state
  const user = getState().user || {};
  const favoriteExerciseIds = user.favoriteExerciseIds || [];

  // State management
  let currentPage = 1;
  let filteredExercises = exercises;
  let totalItems = filteredExercises.length;
  let totalPages = Math.ceil(totalItems / itemsPerPage);

  // Filter state
  let currentFilters = {
    searchText: '',
    selectedCategories: [],
    selectedDifficulties: [],
    showAllCategories: true,
    showAllDifficulties: true,
    selectedMuscles: [],
    showAllMuscles: true,
    selectedEquipment: [],
    showAllEquipment: true,
    showFavoritesOnly: false, // NEW: Favorites filter toggle
  };

  // Cache for optimized updates
  const cardCache = new Map();

  const main = document.getElementById('app');

  // Remove any existing event listeners to prevent duplicates (memory leak fix)
  if (main.dataset.exercisesViewListener === 'true') {
    main.removeEventListener('click', main._handleExercisesViewClick);
    delete main.dataset.exercisesViewListener;
    delete main._handleExercisesViewClick;
  }

  // Remove stale individual listeners from previous render (memory leak fix)
  if (main._handleExercisesViewFilterInput) {
    const existingFilterInput = main.querySelector('#exercise-filter');
    if (existingFilterInput) {
      existingFilterInput.removeEventListener('input', main._handleExercisesViewFilterInput);
    }
    delete main._handleExercisesViewFilterInput;
  }
  if (main._handleExercisesViewEmptyStateClear) {
    const existingEmptyStateClearBtn = main.querySelector('#clear-filters-empty-state');
    if (existingEmptyStateClearBtn) {
      existingEmptyStateClearBtn.removeEventListener(
        'click',
        main._handleExercisesViewEmptyStateClear
      );
    }
    delete main._handleExercisesViewEmptyStateClear;
  }
  if (main._handleExercisesViewFavoriteListener) {
    document.removeEventListener('stateChange', main._handleExercisesViewFavoriteListener);
    delete main._handleExercisesViewFavoriteListener;
  }

  /**
   * Get difficulty label from ID (with caching for performance)
   */
  const getDifficultyLabel = (() => {
    const cache = new Map();
    return (diffId) => {
      if (!cache.has(diffId)) {
        const diff = difficulties.find((d) => d.id === diffId);
        cache.set(
          diffId,
          diff
            ? ValidationService.sanitizeText(diff.label)
            : t('exercises.difficulty_fallback', { id: diffId })
        );
      }
      return cache.get(diffId);
    };
  })();

  /**
   * Apply filters efficiently with debouncing
   */
  let filterTimeout;
  function applyFilters() {
    // Clear previous timeout
    clearTimeout(filterTimeout);

    // Debounce filter changes for better performance
    filterTimeout = setTimeout(() => {
      // Get fresh state for favoriteExerciseIds
      const user = getState().user || {};
      const favoriteExerciseIds = user.favoriteExerciseIds || [];

      filteredExercises = exercises.filter((exercise) => {
        // Apply favorites filter first
        if (
          currentFilters.showFavoritesOnly &&
          !favoriteExerciseIds.includes(String(exercise.id))
        ) {
          return false;
        }

        const matchesSearch =
          currentFilters.searchText === '' ||
          exercise.name.toLowerCase().includes(currentFilters.searchText.toLowerCase());

        let matchesCategory = true;
        if (!currentFilters.showAllCategories && currentFilters.selectedCategories.length > 0) {
          const exCats = Array.isArray(exercise.categories)
            ? exercise.categories
            : exercise.categories
              ? [exercise.categories]
              : [];
          matchesCategory = exCats.some((categoryId) =>
            currentFilters.selectedCategories.includes(categoryId)
          );
        }

        let matchesDifficulty = true;
        if (!currentFilters.showAllDifficulties && currentFilters.selectedDifficulties.length > 0) {
          const exerciseDiffIds = Array.isArray(exercise.difficulty)
            ? exercise.difficulty
            : [exercise.difficulty];
          matchesDifficulty = currentFilters.selectedDifficulties.some((difficultyId) =>
            exerciseDiffIds.includes(difficultyId)
          );
        }

        // Check muscle filter
        let matchesMuscle = true;
        if (!currentFilters.showAllMuscles && currentFilters.selectedMuscles.length > 0) {
          const exMuscles = Array.isArray(exercise.muscles)
            ? exercise.muscles
            : exercise.muscles
              ? [exercise.muscles]
              : [];
          const exSecondaryMuscles = Array.isArray(exercise.muscles_secondary)
            ? exercise.muscles_secondary
            : exercise.muscles_secondary
              ? [exercise.muscles_secondary]
              : [];
          const allMuscleIds = [...exMuscles, ...exSecondaryMuscles];
          matchesMuscle = allMuscleIds.some((muscleId) =>
            currentFilters.selectedMuscles.includes(muscleId)
          );
        }

        // Check equipment filter
        let matchesEquipment = true;
        if (!currentFilters.showAllEquipment && currentFilters.selectedEquipment.length > 0) {
          const exEquipment = Array.isArray(exercise.equipment)
            ? exercise.equipment
            : exercise.equipment
              ? [exercise.equipment]
              : [];
          matchesEquipment = exEquipment.some((eqId) =>
            currentFilters.selectedEquipment.includes(eqId)
          );
        }

        return (
          matchesSearch && matchesCategory && matchesDifficulty && matchesMuscle && matchesEquipment
        );
      });

      totalItems = filteredExercises.length;
      totalPages = Math.ceil(totalItems / itemsPerPage);

      if (currentPage > totalPages && totalPages > 0) {
        currentPage = 1;
      }

      updatePageView(currentPage);
    }, 150); // 150ms debounce
  }

  /**
   * Render pagination numbers (optimized - only updates text content)
   */
  function renderPaginationNumbers(container, current, total) {
    const existingElements = Array.from(container.children);

    // Clear and rebuild pagination
    container.innerHTML = '';

    if (total <= 7) {
      for (let i = 1; i <= total; i++) {
        if (i === current) {
          const span = document.createElement('span');
          span.className = 'pagination-current';
          span.textContent = i;
          container.appendChild(span);
        } else {
          const btn = document.createElement('button');
          btn.className = 'pagination-btn';
          btn.setAttribute('data-page', i);
          btn.textContent = i;
          container.appendChild(btn);
        }
      }
    } else {
      // First page always shown
      const firstBtn = document.createElement('button');
      firstBtn.className = 'pagination-btn';
      firstBtn.setAttribute('data-page', 1);
      firstBtn.textContent = 1;
      container.appendChild(firstBtn);

      if (current <= 4) {
        for (let i = 2; i <= 5; i++) {
          const btn = document.createElement('button');
          btn.className = 'pagination-btn';
          btn.setAttribute('data-page', i);
          btn.textContent = i;
          container.appendChild(btn);
        }
        if (total > 6) {
          const span = document.createElement('span');
          span.className = 'pagination-ellipsis';
          span.textContent = '...';
          container.appendChild(span);
        }

        const lastBtn = document.createElement('button');
        lastBtn.className = 'pagination-btn';
        lastBtn.setAttribute('data-page', total);
        lastBtn.textContent = total;
        container.appendChild(lastBtn);
      } else if (current >= total - 3) {
        if (total > 6) {
          const span = document.createElement('span');
          span.className = 'pagination-ellipsis';
          span.textContent = '...';
          container.appendChild(span);
        }
        for (let i = total - 4; i <= total; i++) {
          const btn = document.createElement('button');
          btn.className = 'pagination-btn';
          btn.setAttribute('data-page', i);
          btn.textContent = i;
          container.appendChild(btn);
        }
      } else {
        if (total > 6) {
          const span = document.createElement('span');
          span.className = 'pagination-ellipsis';
          span.textContent = '...';
          container.appendChild(span);
        }

        for (let i = current - 1; i <= current + 1; i++) {
          const btn = document.createElement('button');
          btn.className = 'pagination-btn';
          btn.setAttribute('data-page', i);
          btn.textContent = i;
          container.appendChild(btn);
        }

        if (total > 6) {
          const span = document.createElement('span');
          span.className = 'pagination-ellipsis';
          span.textContent = '...';
          container.appendChild(span);
        }

        const lastBtn = document.createElement('button');
        lastBtn.className = 'pagination-btn';
        lastBtn.setAttribute('data-page', total);
        lastBtn.textContent = total;
        container.appendChild(lastBtn);
      }
    }
  }

  /**
   * Update pagination element (optimized)
   */
  function updatePagination(current, total) {
    const paginationContainer = document.querySelector('.pagination');
    if (!paginationContainer) return;

    const prevButton = paginationContainer.querySelector('.pagination-nav-btn[data-action="prev"]');
    const nextButton = paginationContainer.querySelector('.pagination-nav-btn[data-action="next"]');

    // Get or create page numbers container (use fixed ID)
    let numbersWrapper = paginationContainer.querySelector('#pagination-numbers-wrapper');
    if (!numbersWrapper) {
      numbersWrapper = document.createElement('div');
      numbersWrapper.id = 'pagination-numbers-wrapper';
      paginationContainer.appendChild(numbersWrapper);
    }

    // Only update the page numbers
    renderPaginationNumbers(numbersWrapper, current, total);

    // Update navigation buttons (preserve state)
    if (prevButton) {
      if (current > 1) {
        prevButton.classList.remove('disabled');
        prevButton.disabled = false;
        prevButton.title = t('exercises.previous_page');
      } else {
        prevButton.classList.add('disabled');
        prevButton.disabled = true;
        prevButton.title = t('exercises.previous_page');
      }
    }

    if (nextButton) {
      if (current < total) {
        nextButton.classList.remove('disabled');
        nextButton.disabled = false;
        nextButton.title = t('exercises.next_page');
      } else {
        nextButton.classList.add('disabled');
        nextButton.disabled = true;
        nextButton.title = t('exercises.next_page');
      }
    }
  }

  /**
   * Update view when page changes - using optimized DOM updates
   */
  function updatePageView(newPage) {
    if (newPage >= 1 && newPage <= totalPages) {
      currentPage = newPage;

      // Calculate correct slice for current page
      const startIndex = (currentPage - 1) * itemsPerPage;
      const endIndex = startIndex + itemsPerPage;
      const exercisesToShow = filteredExercises.slice(startIndex, endIndex);

      // Show/hide empty state
      const gridElement = main.querySelector('#exercises-grid');
      const emptyStateElement = main.querySelector('#empty-exercises-state');

      if (filteredExercises.length === 0) {
        // Hide grid, show empty state
        if (gridElement) gridElement.classList.add('hidden');
        if (emptyStateElement) emptyStateElement.classList.remove('hidden');
      } else {
        // Show grid, hide empty state
        if (gridElement) {
          gridElement.classList.remove('hidden');
          withScrollPreservation(gridElement, () => {
            batchDomUpdates(() => {
              diffUpdateGrid(gridElement, exercisesToShow, categories, cardCache, difficulties);
            });
          });
        }
        if (emptyStateElement) emptyStateElement.classList.add('hidden');
      }

      // Update pagination efficiently
      updatePagination(currentPage, totalPages);
    }
  }

  // Render main layout with optimized structure and modern CSS classes
  main.innerHTML =
    renderHeader() +
    `
  <div class="card">
    <h1 class="section-title">${t('exercises.title')}</h1>
    
    <!-- Filter Section -->
    <div class="filter-section">
      <button class="btn btn-primary" id="add-exercise-btn" aria-label="${t('exercises.aria_add')}">➕ ${t('exercises.add')}</button>
      <input type="text" id="exercise-filter" class="filter-input" aria-label="${t('exercises.aria_filter')}" 
        placeholder="${t('exercises.search')}" autocomplete="off">
      
      <!-- Favorites Toggle -->
      <button class="btn btn-secondary" id="favorites-toggle" aria-label="${t('exercises.aria_favorites_toggle')}">${t('exercises.favorites_only')}</button>
      
      <!-- Filter Bottom Sheet Toggle -->
      <button class="btn btn-accent" id="open-filters-btn" aria-label="${t('exercises.aria_open_filters')}">🔍 ${t('exercises.filter')} <span id="filter-count" class="hidden">(0)</span></button>
    </div>

    <!-- Exercises Grid -->
    <div id="exercises-grid" class="exercises-grid"></div>
    
    ${
      filteredExercises.length === 0
        ? `
    <div class="empty-state hidden" id="empty-exercises-state">
      <h2>${t('exercises.no_found')}</h2>
      <p>${currentFilters.searchText || currentFilters.showFavoritesOnly ? t('exercises.try_adjusting') : t('exercises.no_match')}</p>
      <button class="btn btn-primary" id="clear-filters-empty-state">🔄 ${t('exercises.clear_filters')}</button>
    </div>
    `
        : ''
    }
    
    <!-- Pagination -->
    <div class="pagination" role="navigation" aria-label="${t('exercises.aria_pagination')}">
      <button class="pagination-nav-btn" data-action="prev" disabled aria-label="${t('exercises.previous_page')}"><<<</button>
      <div id="pagination-numbers-wrapper" role="group" aria-label="${t('exercises.aria_page_numbers')}"></div>
      <button class="pagination-nav-btn" data-action="next" disabled aria-label="${t('exercises.next_page')}">>></button>
    </div>
  </div>

  <!-- Filter Bottom Sheet -->
  <div class="bottom-sheet-overlay hidden" id="filter-overlay">
    <div class="bottom-sheet" id="filter-bottom-sheet">
      <div class="bottom-sheet-header">
        <h3>${t('exercises.filter_title')}</h3>
        <button class="bottom-sheet-close" id="close-filters-btn" aria-label="${t('exercises.aria_close_filters')}">&times;</button>
      </div>
      
      <div class="bottom-sheet-content">
        <!-- Categories -->
        <div class="filter-group">
          <h4>${t('exercises.filter_categories')}</h4>
          <div class="checkbox-list" id="filter-categories"></div>
        </div>
        
        <!-- Muscles -->
        <div class="filter-group">
          <h4>${t('exercises.filter_muscles')}</h4>
          <div class="checkbox-list" id="filter-muscles"></div>
        </div>
        
        <!-- Equipment -->
        <div class="filter-group">
          <h4>${t('exercises.filter_equipment')}</h4>
          <div class="checkbox-list" id="filter-equipment"></div>
        </div>
        
        <!-- Difficulties -->
        <div class="filter-group">
          <h4>${t('exercises.filter_difficulty')}</h4>
          <div class="checkbox-list" id="filter-difficulties"></div>
        </div>
      </div>
      
      <div class="bottom-sheet-footer">
        <button class="btn btn-secondary" id="clear-filters-from-sheet">${t('exercises.clear_filters')}</button>
        <button class="btn btn-primary" id="apply-filters-btn">${t('exercises.apply_filters')}</button>
      </div>
    </div>
  </div>`;

  /**
   * Render checkbox lists for each filter category
   */
  function renderFilterCheckboxes() {
    const categoryList = main.querySelector('#filter-categories');
    if (categoryList) {
      categoryList.innerHTML = categories
        .map(
          (cat) => `
        <li>
          <label class="checkbox-item">
            <input type="checkbox" value="${cat.id}" data-filter="category" ${currentFilters.selectedCategories.includes(cat.id) ? 'checked' : ''}>
            <span>${ValidationService.sanitizeText(cat.name)}</span>
          </label>
        </li>
      `
        )
        .join('');
    }

    const muscleList = main.querySelector('#filter-muscles');
    if (muscleList) {
      muscleList.innerHTML = muscles
        .map(
          (muscle) => `
        <li>
          <label class="checkbox-item">
            <input type="checkbox" value="${muscle.id}" data-filter="muscle" ${currentFilters.selectedMuscles.includes(muscle.id) ? 'checked' : ''}>
            <span>${ValidationService.sanitizeText(muscle.name_en || muscle.name)}</span>
          </label>
        </li>
      `
        )
        .join('');
    }

    const equipmentList = main.querySelector('#filter-equipment');
    if (equipmentList) {
      equipmentList.innerHTML = equipment
        .map(
          (eq) => `
        <li>
          <label class="checkbox-item">
            <input type="checkbox" value="${eq.id}" data-filter="equipment" ${currentFilters.selectedEquipment.includes(eq.id) ? 'checked' : ''}>
            <span>${ValidationService.sanitizeText(eq.name)}</span>
          </label>
        </li>
      `
        )
        .join('');
    }

    const difficultyList = main.querySelector('#filter-difficulties');
    if (difficultyList) {
      difficultyList.innerHTML = difficulties
        .map(
          (diff) => `
        <li>
          <label class="checkbox-item">
            <input type="checkbox" value="${diff.id}" data-filter="difficulty" ${currentFilters.selectedDifficulties.includes(diff.id) ? 'checked' : ''}>
            <span>${ValidationService.sanitizeText(diff.label)}</span>
          </label>
        </li>
      `
        )
        .join('');
    }
  }

  /**
   * Update filter count badge
   */
  function updateFilterCount() {
    const count =
      currentFilters.selectedCategories.length +
      currentFilters.selectedMuscles.length +
      currentFilters.selectedEquipment.length +
      currentFilters.selectedDifficulties.length;
    const countEl = main.querySelector('#filter-count');
    if (countEl) {
      if (count > 0) {
        countEl.classList.remove('hidden');
        countEl.textContent = `(${count})`;
      } else {
        countEl.classList.add('hidden');
      }
    }
  }

  /**
   * Open the filter bottom sheet
   */
  function openFiltersSheet() {
    renderFilterCheckboxes();
    const overlay = main.querySelector('#filter-overlay');
    const sheet = main.querySelector('#filter-bottom-sheet');

    if (overlay && sheet) {
      // Show overlay by removing hidden class
      overlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }
  }

  /**
   * Close the filter bottom sheet
   */
  function closeFiltersSheet() {
    const overlay = main.querySelector('#filter-overlay');
    if (overlay) {
      overlay.classList.add('hidden');
    }
    // Always restore scrolling - sheet might be gone but overflow could still be locked
    document.body.style.overflow = '';
  }

  /**
   * Initialize event listeners using event delegation (attached ONCE)
   */
  const handleExercisesViewClick = (e) => {
    const target = e.target;

    // Handle "View" buttons in exercise cards
    if (target.classList.contains('view-btn')) {
      e.stopPropagation();
      const card = target.closest('.exercise-card');
      if (card) {
        const id = card.getAttribute('data-id');
        window.location.hash = `#exercise/${id}`;
      }
    }

    // Handle "Edit" buttons in exercise cards
    else if (target.classList.contains('edit-btn')) {
      e.stopPropagation();
      const card = target.closest('.exercise-card');
      if (card) {
        const id = card.getAttribute('data-id');
        sessionStorage.setItem('editingExerciseId', id);
        window.location.hash = '#exercise-form';
      }
    }

    // Handle pagination number buttons
    else if (target.classList.contains('pagination-btn')) {
      e.stopPropagation();
      const page = parseInt(target.getAttribute('data-page'));
      if (!isNaN(page)) {
        updatePageView(page);
      }
    }

    // Handle pagination navigation buttons
    else if (
      target.classList.contains('pagination-nav-btn') &&
      !target.classList.contains('disabled')
    ) {
      e.stopPropagation();
      const action = target.getAttribute('data-action');
      if (action === 'prev' && currentPage > 1) {
        updatePageView(currentPage - 1);
      } else if (action === 'next' && currentPage < totalPages) {
        updatePageView(currentPage + 1);
      }
    }

    // Handle "Add Exercise" button
    else if (target.closest('#add-exercise-btn')) {
      window.location.hash = '#exercise-form';
    }

    // Handle Favorites Toggle
    else if (target.closest('#favorites-toggle')) {
      e.stopPropagation();
      currentFilters.showFavoritesOnly = !currentFilters.showFavoritesOnly;

      // Update button styling based on state
      const toggleBtn = main.querySelector('#favorites-toggle');
      if (currentFilters.showFavoritesOnly) {
        toggleBtn.classList.add('active');
        toggleBtn.innerHTML = t('exercises.showing_favorites');
      } else {
        toggleBtn.classList.remove('active');
        toggleBtn.innerHTML = t('exercises.favorites_only');
      }

      applyFilters();
    }

    // Handle Open Filters button
    else if (target.closest('#open-filters-btn')) {
      e.stopPropagation();
      openFiltersSheet();
    }

    // Handle Close Filters button
    else if (target.closest('#close-filters-btn')) {
      e.stopPropagation();
      closeFiltersSheet();
    }

    // Handle Apply Filters button
    else if (target.closest('#apply-filters-btn')) {
      e.stopPropagation();
      closeFiltersSheet();
      applyFilters();
      updateFilterCount();
    }

    // Handle Clear Filters button from sheet
    else if (target.closest('#clear-filters-from-sheet')) {
      e.stopPropagation();
      currentFilters = {
        searchText: '',
        selectedCategories: [],
        selectedDifficulties: [],
        showAllCategories: true,
        showAllDifficulties: true,
        selectedMuscles: [],
        showAllMuscles: true,
        selectedEquipment: [],
        showAllEquipment: true,
        showFavoritesOnly: false,
      };

      // Reset search input
      if (filterInput) filterInput.value = '';

      // Reset favorites toggle
      const toggleBtn = main.querySelector('#favorites-toggle');
      if (toggleBtn) {
        toggleBtn.classList.remove('active');
        toggleBtn.innerHTML = t('exercises.favorites_only');
      }

      applyFilters();
      updateFilterCount();
      renderFilterCheckboxes(); // Refresh checkboxes
    }

    // Handle checkbox changes in filter sheet
    else if (target.matches('.checkbox-list input[type="checkbox"]')) {
      const checkbox = target;
      const filterType = checkbox.getAttribute('data-filter');
      const value = parseInt(checkbox.value);

      // Update filter state based on checkbox type
      switch (filterType) {
        case 'category':
          if (checkbox.checked) {
            if (!currentFilters.selectedCategories.includes(value)) {
              currentFilters.selectedCategories.push(value);
            }
            currentFilters.showAllCategories = false;
          } else {
            currentFilters.selectedCategories = currentFilters.selectedCategories.filter(
              (id) => id !== value
            );
            if (currentFilters.selectedCategories.length === 0) {
              currentFilters.showAllCategories = true;
            }
          }
          break;
        case 'muscle':
          if (checkbox.checked) {
            if (!currentFilters.selectedMuscles.includes(value)) {
              currentFilters.selectedMuscles.push(value);
            }
            currentFilters.showAllMuscles = false;
          } else {
            currentFilters.selectedMuscles = currentFilters.selectedMuscles.filter(
              (id) => id !== value
            );
            if (currentFilters.selectedMuscles.length === 0) {
              currentFilters.showAllMuscles = true;
            }
          }
          break;
        case 'equipment':
          if (checkbox.checked) {
            if (!currentFilters.selectedEquipment.includes(value)) {
              currentFilters.selectedEquipment.push(value);
            }
            currentFilters.showAllEquipment = false;
          } else {
            currentFilters.selectedEquipment = currentFilters.selectedEquipment.filter(
              (id) => id !== value
            );
            if (currentFilters.selectedEquipment.length === 0) {
              currentFilters.showAllEquipment = true;
            }
          }
          break;
        case 'difficulty':
          if (checkbox.checked) {
            if (!currentFilters.selectedDifficulties.includes(value)) {
              currentFilters.selectedDifficulties.push(value);
            }
            currentFilters.showAllDifficulties = false;
          } else {
            currentFilters.selectedDifficulties = currentFilters.selectedDifficulties.filter(
              (id) => id !== value
            );
            if (currentFilters.selectedDifficulties.length === 0) {
              currentFilters.showAllDifficulties = true;
            }
          }
          break;
      }
    }

    // Handle overlay click (close only when clicking the overlay backdrop, not the sheet)
    else if (target.id === 'filter-overlay') {
      closeFiltersSheet();
    }
  };

  // Add single event listener to main element (after rendering)
  main.addEventListener('click', handleExercisesViewClick);
  main.dataset.exercisesViewListener = 'true';
  main._handleExercisesViewClick = handleExercisesViewClick;

  // Set up search filter listener
  const filterInput = main.querySelector('#exercise-filter');

  if (filterInput) {
    const handleFilterInput = (e) => {
      currentFilters.searchText = e.target.value.toLowerCase().trim();
      applyFilters();
    };
    filterInput.addEventListener('input', handleFilterInput);
    main._handleExercisesViewFilterInput = handleFilterInput;
  }

  // Handle empty state clear filters button
  const emptyStateClearBtn = main.querySelector('#clear-filters-empty-state');
  if (emptyStateClearBtn) {
    const handleEmptyStateClear = () => {
      const clearBtn = main.querySelector('#clear-filters-from-sheet');
      if (clearBtn) clearBtn.click();
    };
    emptyStateClearBtn.addEventListener('click', handleEmptyStateClear);
    main._handleExercisesViewEmptyStateClear = handleEmptyStateClear;
  }

  // Initial render of first page
  updatePageView(1);

  // Update favorite buttons when state changes (once, not on every render)
  // This is safe because we're only updating button text, not triggering state changes
  const updateFavoriteButtons = () => {
    const user = getState().user || {};
    const favoriteExerciseIds = user.favoriteExerciseIds || [];

    document.querySelectorAll('.exercise-card-favorite').forEach((btn) => {
      const exerciseId = btn.getAttribute('data-exercise-id');
      const isFavorite = favoriteExerciseIds.some((id) => String(id) === String(exerciseId));
      btn.textContent = isFavorite ? '★' : '☆';
      btn.className = `btn exercise-card-favorite ${isFavorite ? 'favorited' : ''}`;
    });
  };

  // Use view-lifecycle pattern: remove old listener first, then add new one
  document.addEventListener('stateChange', updateFavoriteButtons);
  main._handleExercisesViewFavoriteListener = updateFavoriteButtons;

  // Setup lazy loading for any future images
  setupLazyLoadImages();
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderExercisesView };
