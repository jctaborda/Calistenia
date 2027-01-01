// js/views/exercises-view.js
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { getState } from '../services/state.js';
import { ValidationService } from '../services/validation.js';
import { escapeHtml } from '../utils/html-helpers.js';
import {
  diffUpdateGrid,
  withScrollPreservation,
  batchDomUpdates,
  setupLazyLoadImages,
} from '../utils/dom-optimizer.js';
import { filterStateService } from '../services/filter-state-service.js';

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

  // Get filters from service (preserves state across navigation)
  // M7 FIX: Re-read filters on each render to avoid stale snapshots
  let currentFilters = filterStateService.getFilters();

  // Apply restored filters on initial render to match UI state
  filteredExercises = filterStateService.computeFilteredExercises(exercises, favoriteExerciseIds);
  totalItems = filteredExercises.length;
  totalPages = Math.ceil(totalItems / itemsPerPage);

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
   * Apply filters efficiently using the filter state service
   */
  function applyFilters() {
    // Get fresh state for favoriteExerciseIds
    const user = getState().user || {};
    const favoriteExerciseIds = user.favoriteExerciseIds || [];

    // Use the service's efficient filtering logic
    filteredExercises = filterStateService.computeFilteredExercises(exercises, favoriteExerciseIds);

    totalItems = filteredExercises.length;
    totalPages = Math.ceil(totalItems / itemsPerPage);

    if (currentPage > totalPages && totalPages > 0) {
      currentPage = 1;
    }

    updatePageView(currentPage);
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
    const paginationContainer = main.querySelector('.pagination');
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
    const gridElement = main.querySelector('#exercises-grid');
    const emptyStateElement = main.querySelector('#empty-exercises-state');

    // Handle zero-result state before page bounds (H-04): totalPages is 0
    if (filteredExercises.length === 0) {
      currentPage = 1;
      if (gridElement) {
        gridElement.classList.add('hidden');
        gridElement.innerHTML = '';
      }
      if (emptyStateElement) emptyStateElement.classList.remove('hidden');
      cardCache.clear();
      updatePagination(1, 0);
      return;
    }

    if (newPage >= 1 && newPage <= totalPages) {
      currentPage = newPage;

      // Calculate correct slice for current page
      const startIndex = (currentPage - 1) * itemsPerPage;
      const endIndex = startIndex + itemsPerPage;
      const exercisesToShow = filteredExercises.slice(startIndex, endIndex);

      if (gridElement) {
        gridElement.classList.remove('hidden');
        withScrollPreservation(gridElement, () => {
          batchDomUpdates(() => {
            diffUpdateGrid(gridElement, exercisesToShow, categories, cardCache, difficulties);
          });
        });
      }
      if (emptyStateElement) emptyStateElement.classList.add('hidden');

      // Update pagination efficiently
      updatePagination(currentPage, totalPages);
    }
  }

  // Render main layout with optimized structure and modern CSS classes
  main.innerHTML =
    renderHeader() +
    `
  <div class="card">
    <h1 class="section-title">${escapeHtml(t('exercises.title'))}</h1>
    
    <!-- Filter Section -->
    <div class="filter-section">
      <button class="btn btn-primary" id="add-exercise-btn" aria-label="${escapeHtml(t('exercises.aria_add'))}">➕ ${escapeHtml(t('exercises.add'))}</button>
      <input type="text" id="exercise-filter" class="filter-input" aria-label="${escapeHtml(t('exercises.aria_filter'))}" 
        placeholder="${escapeHtml(t('exercises.search'))}" autocomplete="off">
      
      <!-- Favorites Toggle -->
      <button class="btn btn-secondary" id="favorites-toggle" aria-label="${escapeHtml(t('exercises.aria_favorites_toggle'))}">${escapeHtml(t('exercises.favorites_only'))}</button>
      
      <!-- Filter Bottom Sheet Toggle -->
      <button class="btn btn-accent" id="open-filters-btn" aria-label="${escapeHtml(t('exercises.aria_open_filters'))}">🔍 ${escapeHtml(t('exercises.filter'))} <span id="filter-count" class="hidden">(0)</span></button>
    </div>

    <!-- Exercises Grid -->
    <div id="exercises-grid" class="exercises-grid"></div>
    
    <div class="empty-state hidden" id="empty-exercises-state">
      <h2>${escapeHtml(t('exercises.no_found'))}</h2>
      <p id="empty-exercises-message">${escapeHtml(t('exercises.no_match'))}</p>
      <button class="btn btn-primary" id="clear-filters-empty-state">🔄 ${escapeHtml(t('exercises.clear_filters'))}</button>
    </div>
    
    <!-- Pagination -->
    <div class="pagination" role="navigation" aria-label="${escapeHtml(t('exercises.aria_pagination'))}">
      <button class="pagination-nav-btn" data-action="prev" disabled aria-label="${escapeHtml(t('exercises.previous_page'))}"><<<</button>
      <div id="pagination-numbers-wrapper" role="group" aria-label="${escapeHtml(t('exercises.aria_page_numbers'))}"></div>
      <button class="pagination-nav-btn" data-action="next" disabled aria-label="${escapeHtml(t('exercises.next_page'))}">>></button>
    </div>
  </div>

  <!-- Filter Bottom Sheet -->
  <div class="bottom-sheet-overlay hidden" id="filter-overlay">
    <div class="bottom-sheet" id="filter-bottom-sheet">
      <div class="bottom-sheet-header">
        <h3>${escapeHtml(t('exercises.filter_title'))}</h3>
        <button class="bottom-sheet-close" id="close-filters-btn" aria-label="${escapeHtml(t('exercises.aria_close_filters'))}">&times;</button>
      </div>
      
      <div class="bottom-sheet-content">
        <!-- Categories -->
        <div class="filter-group">
          <h4>${escapeHtml(t('exercises.filter_categories'))}</h4>
          <div class="checkbox-list" id="filter-categories"></div>
        </div>
        
        <!-- Muscles -->
        <div class="filter-group">
          <h4>${escapeHtml(t('exercises.filter_muscles'))}</h4>
          <div class="checkbox-list" id="filter-muscles"></div>
        </div>
        
        <!-- Equipment -->
        <div class="filter-group">
          <h4>${escapeHtml(t('exercises.filter_equipment'))}</h4>
          <div class="checkbox-list" id="filter-equipment"></div>
        </div>
        
        <!-- Difficulties -->
        <div class="filter-group">
          <h4>${escapeHtml(t('exercises.filter_difficulty'))}</h4>
          <div class="checkbox-list" id="filter-difficulties"></div>
        </div>
      </div>
      
      <div class="bottom-sheet-footer">
        <button class="btn btn-secondary" id="clear-filters-from-sheet">${escapeHtml(t('exercises.clear_filters'))}</button>
        <button class="btn btn-primary" id="apply-filters-btn">${escapeHtml(t('exercises.apply_filters'))}</button>
      </div>
    </div>
  </div>`;

  /**
   * Render checkbox lists for each filter category
   */
  function renderFilterCheckboxes() {
    // M7 FIX: Re-read filters to avoid stale snapshot
    currentFilters = filterStateService.getFilters();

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
    // Read filters directly from service to avoid stale closure
    const filters = filterStateService.getFilters();
    const count =
      filters.selectedCategories.length +
      filters.selectedMuscles.length +
      filters.selectedEquipment.length +
      filters.selectedDifficulties.length;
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
        window.location.hash = `#exercise-form?edit=${encodeURIComponent(id ?? '')}`;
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
      const newValue = !filterStateService.getFilter('showFavoritesOnly');
      filterStateService.updateFilters({ showFavoritesOnly: newValue }, false);

      // Update button styling based on state
      const toggleBtn = main.querySelector('#favorites-toggle');
      if (newValue) {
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
      filterStateService.resetFilters();

      // Reset search input
      if (filterInput) filterInput.value = '';

      // Reset favorites toggle
      const toggleBtn = main.querySelector('#favorites-toggle');
      if (toggleBtn) {
        toggleBtn.classList.remove('active');
        toggleBtn.innerHTML = t('exercises.favorites_only');
      }

      // Apply filters and update UI (don't call renderFilterCheckboxes separately)
      applyFilters();
      updateFilterCount();
    }

    // Handle checkbox changes in filter sheet
    else if (target.matches('.checkbox-list input[type="checkbox"]')) {
      const checkbox = target;
      const filterType = checkbox.getAttribute('data-filter');
      // Keep raw string values (no parseInt): custom exercises have string IDs
      const value = checkbox.value;

      // Update filter state based on checkbox type using the service
      const filters = filterStateService.getFilters();
      const updates = {};

      switch (filterType) {
        case 'category':
          if (checkbox.checked) {
            if (!filters.selectedCategories.includes(value)) {
              updates.selectedCategories = [...filters.selectedCategories, value];
            }
            updates.showAllCategories = false;
          } else {
            updates.selectedCategories = filters.selectedCategories.filter((id) => id !== value);
            if (updates.selectedCategories.length === 0) {
              updates.showAllCategories = true;
            }
          }
          break;
        case 'muscle':
          if (checkbox.checked) {
            if (!filters.selectedMuscles.includes(value)) {
              updates.selectedMuscles = [...filters.selectedMuscles, value];
            }
            updates.showAllMuscles = false;
          } else {
            updates.selectedMuscles = filters.selectedMuscles.filter((id) => id !== value);
            if (updates.selectedMuscles.length === 0) {
              updates.showAllMuscles = true;
            }
          }
          break;
        case 'equipment':
          if (checkbox.checked) {
            if (!filters.selectedEquipment.includes(value)) {
              updates.selectedEquipment = [...filters.selectedEquipment, value];
            }
            updates.showAllEquipment = false;
          } else {
            updates.selectedEquipment = filters.selectedEquipment.filter((id) => id !== value);
            if (updates.selectedEquipment.length === 0) {
              updates.showAllEquipment = true;
            }
          }
          break;
        case 'difficulty':
          if (checkbox.checked) {
            if (!filters.selectedDifficulties.includes(value)) {
              updates.selectedDifficulties = [...filters.selectedDifficulties, value];
            }
            updates.showAllDifficulties = false;
          } else {
            updates.selectedDifficulties = filters.selectedDifficulties.filter(
              (id) => id !== value
            );
            if (updates.selectedDifficulties.length === 0) {
              updates.showAllDifficulties = true;
            }
          }
          break;
      }

      // Apply updates to the service
      if (Object.keys(updates).length > 0) {
        filterStateService.updateFilters(updates, false);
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
      const searchText = e.target.value.toLowerCase().trim();
      filterStateService.updateFilters({ searchText }, true); // Use debouncing for search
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

  // Update filter count badge on initial render
  updateFilterCount();

  // Update favorite buttons when state changes (once, not on every render)
  // This is safe because we're only updating button text, not triggering state changes
  const updateFavoriteButtons = () => {
    const user = getState().user || {};
    const favoriteExerciseIds = user.favoriteExerciseIds || [];

    // M7 FIX: Scope query to main element instead of whole document
    main.querySelectorAll('.exercise-card-favorite').forEach((btn) => {
      const exerciseId = btn.getAttribute('data-exercise-id');
      const isFavorite = favoriteExerciseIds.some((id) => String(id) === String(exerciseId));
      btn.textContent = isFavorite ? '★' : '☆';
      btn.className = `btn exercise-card-favorite ${isFavorite ? 'favorited' : ''}`;
    });
  };

  // Use view-lifecycle pattern: remove old listener first, then add new one
  document.addEventListener('stateChange', updateFavoriteButtons);
  main._handleExercisesViewFavoriteListener = updateFavoriteButtons;

  // Listen for filter changes from the service and update UI
  const handleFilterChange = (filters) => {
    // Update filter count badge
    updateFilterCount();

    // Apply filters and update view
    applyFilters();
  };

  filterStateService.addListener(handleFilterChange);
  main._handleFilterChange = handleFilterChange;

  // Setup lazy loading for any future images
  setupLazyLoadImages();

  // Register cleanup for router-exit hook
  const originalCleanup = main._currentViewCleanup;
  main._currentViewCleanup = () => {
    // Call original cleanup if it exists
    if (originalCleanup) {
      originalCleanup();
    }

    // Remove filter change listener
    if (main._handleFilterChange) {
      filterStateService.removeListener(main._handleFilterChange);
      delete main._handleFilterChange;
    }

    // Remove document stateChange listener (H-05)
    if (main._handleExercisesViewFavoriteListener) {
      document.removeEventListener('stateChange', main._handleExercisesViewFavoriteListener);
      delete main._handleExercisesViewFavoriteListener;
    }

    // M7 FIX: Clean dataset flag and remove stray label
    delete main.dataset.exercisesViewListener;

    if (main._handleExercisesViewClick) {
      main.removeEventListener('click', main._handleExercisesViewClick);
      delete main._handleExercisesViewClick;
    }

    // Remove any lingering individual listeners
    const filterInput = main.querySelector('#exercise-filter');
    if (filterInput && main._handleExercisesViewFilterInput) {
      filterInput.removeEventListener('input', main._handleExercisesViewFilterInput);
      delete main._handleExercisesViewFilterInput;
    }
    const emptyBtn = main.querySelector('#clear-filters-empty-state');
    if (emptyBtn && main._handleExercisesViewEmptyStateClear) {
      emptyBtn.removeEventListener('click', main._handleExercisesViewEmptyStateClear);
      delete main._handleExercisesViewEmptyStateClear;
    }
    document.body.style.overflow = '';
  };
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderExercisesView };
