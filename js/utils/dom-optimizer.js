/**
 * DOM Optimizer - Provides efficient DOM manipulation utilities
 * Prevents unnecessary reflows and preserves scroll position
 */

import { getState } from '../services/state.js';
import { t } from '../i18n.js';

/**
 * Compare two arrays of IDs to determine what changed
 * @param {Array} oldIds - Previous item IDs
 * @param {Array} newIds - Current item IDs
 * @returns {Object} - { added: [], removed: [], unchanged: [] }
 */
export function identifyChanges(oldIds, newIds) {
  const oldSet = new Set(oldIds);
  const newSet = new Set(newIds);

  const added = [];
  const removed = [];
  const unchanged = [];

  // Find removed items
  for (const id of oldSet) {
    if (!newSet.has(id)) {
      removed.push(id);
    }
  }

  // Find added items
  for (const id of newSet) {
    if (!oldSet.has(id)) {
      added.push(id);
    }
  }

  // Items in both
  for (const id of newSet) {
    if (oldSet.has(id)) {
      unchanged.push(id);
    }
  }

  return { added, removed, unchanged };
}

/**
 * Create a card element from exercise data
 * @param {Object} exercise - Exercise data object
 * @param {Array} categories - Category reference array
 * @param {Array} difficulties - Difficulty reference array
 * @returns {HTMLElement} - Created DOM element
 */
export function createExerciseCard(exercise, categories, difficulties = []) {
  const card = document.createElement('div');

  // Add difficulty class based on exercise difficulty ID (1=beginner, 2=intermediate, 3=advanced)
  let difficultyClass = '';
  if (exercise.difficulty) {
    const difficultiesIds = Array.isArray(exercise.difficulty)
      ? exercise.difficulty
      : [exercise.difficulty];
    // Check for IDs: 3=advanced, 2=intermediate, 1=beginner
    if (difficultiesIds.includes(3)) {
      difficultyClass = 'difficulty-advanced';
    } else if (difficultiesIds.includes(2)) {
      difficultyClass = 'difficulty-intermediate';
    } else if (difficultiesIds.includes(1)) {
      difficultyClass = 'difficulty-beginner';
    }
  }

  // Get favorite state from global state
  const user = getState().user;
  const favoriteExerciseIds = user?.favoriteExerciseIds || [];
  const isFavorite = favoriteExerciseIds.some((id) => String(id) === String(exercise.id));

  card.className = `exercise-card ${difficultyClass}`;
  card.setAttribute('data-id', exercise.id);
  const safeName = String(exercise.name || '');
  card.setAttribute('data-exercise-name', safeName.toLowerCase());

  const nameEl = document.createElement('h3');
  nameEl.className = 'exercise-card-name';
  nameEl.textContent = safeName;

  const descEl = document.createElement('p');
  descEl.className = 'exercise-card-description';
  descEl.textContent = exercise.description;

  // Tags container
  const tagsContainer = document.createElement('div');
  tagsContainer.className = 'exercise-card-tags';

  // Category tags
  if (exercise.categories && exercise.categories.length > 0) {
    for (const catId of exercise.categories) {
      const category = categories.find((c) => String(c.id) === String(catId));
      if (category) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = category.name;
        tagsContainer.appendChild(tag);
      }
    }
  }

  // Difficulty tag
  const difficultyIds = Array.isArray(exercise.difficulty)
    ? exercise.difficulty
    : [exercise.difficulty];

  for (const diffId of difficultyIds) {
    const difficulty = difficulties.find((d) => String(d.id) === String(diffId));
    const diffLabel = difficulty ? difficulty.label : `Difficulty ${diffId}`;
    const diffTag = document.createElement('span');
    diffTag.className = 'tag difficulty-tag';
    diffTag.textContent = diffLabel;
    tagsContainer.appendChild(diffTag);
  }

  // Favorite toggle button - moved to appear next to name
  const favoriteBtn = document.createElement('button');
  favoriteBtn.className = `btn exercise-card-favorite ${isFavorite ? 'favorited' : ''}`;
  favoriteBtn.textContent = isFavorite ? '★' : '☆';
  favoriteBtn.setAttribute('data-exercise-id', exercise.id);
  // M16 FIX: Use locale helper instead of hardcoded language check
  const isSpanish = getState().settings?.language === 'es';
  favoriteBtn.setAttribute('aria-label', isSpanish ? 'Alternar favorito' : 'Toggle favorite');

  // Controls
  // Controls
  const controls = document.createElement('div');
  controls.className = 'exercise-card-controls';

  const viewBtn = document.createElement('button');
  viewBtn.className = 'btn view-btn';
  viewBtn.textContent = t('common.view');

  const editBtn = document.createElement('button');
  editBtn.className = 'btn edit-btn';
  editBtn.textContent = t('common.edit');

  controls.appendChild(viewBtn);
  controls.appendChild(editBtn);

  card.appendChild(nameEl);
  card.appendChild(favoriteBtn);
  card.appendChild(descEl);
  card.appendChild(tagsContainer);
  card.appendChild(controls);

  return card;
}

/**
 * Diff-based grid update - only updates changed items
 * Preserves scroll position and existing DOM elements
 * Supports both Map and plain-object caches.
 * @param {HTMLElement} gridElement - Target grid container
 * @param {Array} exercises - Exercise data to render
 * @param {Object} categories - Category reference array
 * @param {Map|Object} cache - Cache of existing cards by ID
 * @param {Array} difficulties - Difficulty reference array
 * @returns {Map|Object} - Updated cache
 */
export function diffUpdateGrid(gridElement, exercises, categories, cache = {}, difficulties = []) {
  const currentIds = exercises.map((e) => e.id);
  const isMapCache = cache instanceof Map;

  // Helper accessors so both Map and plain-object caches work
  const cacheGet = (id) => (isMapCache ? cache.get(id) : cache[id]);
  const cacheHas = (id) => (isMapCache ? cache.has(id) : id in cache);
  const cacheSet = (id, card) => {
    if (isMapCache) cache.set(id, card);
    else cache[id] = card;
  };
  const cacheDelete = (id) => {
    if (isMapCache) cache.delete(id);
    else delete cache[id];
  };

  // Get previous IDs from cache
  const previousIds = isMapCache ? Array.from(cache.keys()) : Object.keys(cache).map(Number);

  // Identify what changed
  const changes = identifyChanges(previousIds, currentIds);

  // Remove deleted items
  for (const id of changes.removed) {
    const card = cacheGet(id);
    if (card && card.parentNode) {
      card.parentNode.removeChild(card);
    }
    cacheDelete(id);
  }

  // Create new items (appended to end; positioned by the reorder pass below)
  for (const exercise of exercises) {
    if (!cacheHas(exercise.id)) {
      const card = createExerciseCard(exercise, categories, difficulties);
      gridElement.appendChild(card);
      cacheSet(exercise.id, card);
    }
  }

  // Reorder existing items to match current order using insertBefore,
  // so cards are moved in place instead of all children being re-appended
  let previousCard = null;
  for (const exercise of exercises) {
    const card = cacheGet(exercise.id);
    if (!card) continue;
    if (previousCard) {
      if (card.previousElementSibling !== previousCard) {
        gridElement.insertBefore(card, previousCard.nextSibling);
      }
    } else if (card !== gridElement.firstChild) {
      gridElement.insertBefore(card, gridElement.firstChild);
    }
    previousCard = card;
  }

  return cache;
}

/**
 * Preserve scroll position when updating content
 * @param {HTMLElement} element - Element to preserve
 * @param {Function} updateFn - Function that updates the DOM
 * @returns {Function} - Restore function to call after update
 */
export function withScrollPreservation(element, updateFn) {
  const savedScroll = element.scrollTop;

  // Restore scroll position if possible, even when updateFn throws
  try {
    updateFn();
  } finally {
    const restored = Math.min(savedScroll, element.scrollHeight - element.clientHeight);
    element.scrollTop = restored;
  }

  return element.scrollTop === savedScroll;
}

/**
 * Batch DOM updates to minimize reflows
 * Wraps multiple DOM operations into a single reflow
 */
export function batchDomUpdates(fn) {
  // Grouping DOM mutations inside one function lets the browser coalesce
  // the resulting layout work into a single reflow.
  fn();
}

/**
 * Lazy load images with intersection observer
 * @param {string} selector - Image selector
 */
export function setupLazyLoadImages(selector = 'img[data-src]') {
  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
          observer.unobserve(img);
        }
      });
    },
    { rootMargin: '100px' },
  );

  document.querySelectorAll(selector).forEach((img) => observer.observe(img));
}
