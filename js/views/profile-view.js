// views/profile-view.js - Updated with IndexedDB storage pattern
import { renderHeader } from '../components/header.js';
import { getState, updateState } from '../services/state.js';
import { getAllAchievementStatus } from '../services/achievements.js';
import { formatDate, formatWorkoutDate } from '../utils/date-formatter.js';
import { t } from '../i18n.js';
import { ValidationService } from '../services/validation.js';
import { show } from '../services/toast-service.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { getDatabaseSize } from '../services/database.js';
import { clearUserData } from '../services/export-import.js';
import { logger } from '../utils/logger.js';

/**
 * Render profile view
 * @returns {Promise<string>} HTML string for profile view
 */
export async function renderProfileView() {
  const main = document.getElementById('app');
  const state = getState();
  const { user = {}, history = [] } = state;
  const achievementStatus = getAllAchievementStatus();

  // H15 FIX: Initialize render token for async operation tracking
  main._profileRenderToken = (main._profileRenderToken || 0) + 1;

  // Get body metrics from user state
  const bodyMetrics = user.bodyMetrics || [];

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
  <h1>${t('profile.title')}</h1>
  
  
  <p><strong>${t('profile.name')}:</strong> ${escapeHtml(user?.name || '')}</p>
  <p><strong>${t('profile.level')}:</strong> ${user?.level || ''}</p>
  
  <!-- Body Metrics Section -->
  <div class="profile-section">
  <h2>${t('profile.body_metrics')}</h2>
  
  <form id="body-metrics-form" class="metrics-form">
  <div class="form-input-group">
  <label for="weight">${t('profile.weight')}</label>
  <input type="number" id="weight" step="0.1" required placeholder="${t('profile.weight_placeholder')}">
  </div>
  <div class="form-input-group">
  <label for="bodyFat">${t('profile.body_fat')}</label>
  <input type="number" id="bodyFat" step="0.1" placeholder="${t('profile.body_fat_placeholder')}">
  </div>
  <button type="submit" class="btn add-metric-btn" aria-label="Add metric">${t('profile.add_metric')}</button>
  </form>
  
  ${
    bodyMetrics.length > 0
      ? `
    <table class="metrics-table">
    <thead>
    <tr>
    <th>${t('profile.metrics_date')}</th>
    <th>${t('profile.metrics_weight')}</th>
    <th>${t('profile.metrics_body_fat')}</th>
    <th>${t('profile.metrics_action')}</th>
    </tr>
    </thead>
    <tbody>
    ${bodyMetrics
      .map((metric, idx) => {
        // Use metric.index if available, otherwise use array index
        const metricIndex = typeof metric.index === 'number' ? metric.index : idx;
        const metricDeleteKey = metric.id !== undefined ? metric.id : String(metricIndex);
        return `
    <tr>
    <td>${formatDate(metric.date)}</td>
    <td>${metric.weight}</td>
    <td>${metric.bodyFat || '-'}</td>
    <td><button class="btn btn-danger btn-sm" data-delete-metric data-index="${metricIndex}" data-metric-id="${escapeHtml(metricDeleteKey)}" aria-label="${t('profile.metrics_delete')}">${t('profile.metrics_delete')}</button></td>
    </tr>
    `;
      })
      .join('')}
    </tbody>
    </table>
    `
      : `<p class="metrics-empty">${t('profile.no_metrics')}</p>`
  }
  
  ${
    bodyMetrics.length > 0 && history.length > 0
      ? `
  <div class="weight-performance-chart">
    <h3>${t('profile.weight_performance_correlation')}</h3>
    <div id="weight-performance-chart-container"></div>
    <p class="chart-description">${t('profile.weight_performance_desc')}</p>
  </div>
  `
      : ''
  }
  </div>
  
  <!-- Achievements Section -->
  <div class="profile-section">
  <h2>${t('profile.achievements')}</h2>
  ${
    achievementStatus.some((a) => a.unlocked)
      ? `
  <div class="achievements-section">
  ${achievementStatus
    .filter((a) => a.unlocked)
    .map(
      (ach) => `
  <div class="achievement-item achievement-unlocked">
  <span class="achievement-emoji">${ach.emoji}</span>
  <div class="achievement-details">
  <strong>${escapeHtml(ach.name)}</strong>
  <p>${escapeHtml(ach.description)}</p>
  </div>
  </div>
  `
    )
    .join('')}
  </div>
  `
      : `<p class="achievements-empty">${t('profile.no_achievements')}</p>`
  }
  
  <div class="potential-achievements">
  <h3>${t('profile.potential_achievements')}</h3>
  ${achievementStatus
    .filter((a) => !a.unlocked)
    .map(
      (ach) => `
  <div class="achievement-item achievement-pending">
  <span class="achievement-emoji">${ach.emoji}</span>
  <div class="achievement-details">
  <strong>${escapeHtml(ach.name)}</strong>
  <p>${escapeHtml(ach.description)}</p>
  </div>
  </div>
  `
    )
    .join('')}
  </div>
  </div>
  
  <div class="profile-section">
   <h2>${t('profile.workout_history')}</h2>
   ${
     history.length === 0
       ? `<p>${t('profile.no_workouts')}</p>`
       : `
           <ul class="workout-history-list">
             ${history
               .map(
                 (w, index) => `
                <li class="workout-item" data-workout-item data-index="${index}">
                 <div class="workout-info">
                   <span class="workout-routine">${escapeHtml(w.routine?.name || t('summary.custom_workout'))}</span>
                   <span class="workout-date">${formatWorkoutDate(w.date, false)}</span>
                 </div>
                 ${w.completedExercises ? `<span class="workout-count">${t('profile.exercises_count', { count: w.completedExercises.length })}</span>` : ''}
                  <button class="btn btn-danger btn-sm" data-delete-workout data-index="${index}" aria-label="${t('profile.delete_workout_aria')}">✕</button>
               </li>
             `
               )
               .join('')}
           </ul>
         `
   }
   </div>
  
  <!-- Export/Import Section -->
  <div class="profile-section">
  <h2>${t('profile.data_management')}</h2>
  <p>${t('profile.data_management_desc')}</p>
  <a href="#export-import" class="btn btn-primary">
  ${t('profile.export_import')}
  </a>
  </div>
  
  <!-- Storage Stats Section -->
  <div class="profile-section">
  <h2>${t('profile.storage_usage')}</h2>
  <div id="storage-stats">
    <p><em>${t('profile.storage_loading')}</em></p>
  </div>
  <button id="clear-data-btn" class="btn btn-danger clear-data-btn" aria-label="Clear all data">${t('profile.clear_data')}</button>
  </div>
  
  <button class="btn back-to-home-btn" data-nav="#home">${t('profile.back_to_home')}</button>
    </div>
  `;

  // Initialize storage stats and clear data handler after view renders
  initProfileStorageStats();

  // Add form validation for body metrics
  initBodyMetricsForm();

  // Render weight-performance correlation chart if data available
  if (bodyMetrics.length > 0 && history.length > 0) {
    const chartContainer = document.getElementById('weight-performance-chart-container');
    renderWeightPerformanceChart(bodyMetrics, history, chartContainer);
  }

  // Clean up view-local listeners on navigation away (router invokes this before re-render)
  main._currentViewCleanup = () => {
    // H15 FIX: Increment render token to abort any in-flight async operations
    main._profileRenderToken = (main._profileRenderToken || 0) + 1;

    const clearBtn = document.getElementById('clear-data-btn');
    if (clearBtn && main._handleProfileClearData) {
      clearBtn.removeEventListener('click', main._handleProfileClearData);
    }
    const form = document.getElementById('body-metrics-form');
    if (form && main._handleBodyMetricsSubmit) {
      form.removeEventListener('submit', main._handleBodyMetricsSubmit);
    }
    delete main._handleProfileClearData;
    delete main._handleBodyMetricsSubmit;
  };
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderProfileView };

// Initialize storage stats and clear data handler
// This function is called from renderProfileView after the DOM is ready
async function initProfileStorageStats() {
  // H15 FIX: Capture elements before awaiting to prevent attaching to detached DOM
  const clearDataBtn = document.getElementById('clear-data-btn');
  const main = document.getElementById('app');
  if (!clearDataBtn || !main) return;

  // Capture render token to detect if view changed during await
  const renderToken = main._profileRenderToken || 0;

  // Load storage stats (async operation)
  await loadStorageStats();

  // H15 FIX: Check if view is still current after await
  if (main._profileRenderToken !== renderToken) {
    return; // View changed during await, abort stale work
  }

  // Clear data button handler
  const handleClearData = async () => {
    const confirmed = await import('../services/confirmation-modal.js').then((m) =>
      m.showConfirmation(t('profile.clear_confirm'))
    );

    if (!confirmed) return;

    try {
      const result = await clearUserData();
      const total = result.deleted.workouts + result.deleted.routines + result.deleted.modules;
      show(t('profile.clear_success', { count: total }), 'success');
      // Re-render profile view to show updated state
      // Note: clearUserData already updates the state, so we just need to re-render
      await renderProfileView();
    } catch (error) {
      logger.error('Failed to clear database:', error);
      show(t('profile.clear_failed'), 'error');
    }
  };

  // H15 FIX: Attach handler immediately after capturing elements (before any async work)
  clearDataBtn.addEventListener('click', handleClearData);
  main._handleProfileClearData = handleClearData;
}

async function loadStorageStats() {
  const statsContainer = document.getElementById('storage-stats');
  if (!statsContainer) return;

  try {
    const stats = await getDatabaseSize();
    const { storageEstimate, totalItems, storeCount } = stats;

    // Validate storageEstimate object before using
    if (storageEstimate && typeof storageEstimate === 'object') {
      const { quota, usage, usagePercent } = storageEstimate;

      // Validate that quota and usage are numbers
      if (typeof quota !== 'number' || typeof usage !== 'number') {
        throw new Error('Invalid storage estimate format');
      }

      const usageMB = (usage / (1024 * 1024)).toFixed(2);
      const quotaMB = (quota / (1024 * 1024)).toFixed(2);
      const percent =
        typeof usagePercent === 'number' ? usagePercent : Math.round((usage / quota) * 100);

      let quotaBar = '';
      // Use CSS variables instead of hardcoded colors
      if (percent >= 90) {
        quotaBar = '<div class="quota-bar quota-bar-danger">';
      } else if (percent >= 70) {
        quotaBar = '<div class="quota-bar quota-bar-warning">';
      } else {
        quotaBar = '<div class="quota-bar quota-bar-success">';
      }
      // R-11 FIX: Add width style to quota bar fill so it displays correctly
      const fillWidth = Math.min((usage / quota) * 100, 100);
      quotaBar += `<div class="quota-bar-fill" style="width: ${fillWidth}%;"></div></div>`;

      statsContainer.innerHTML = `
        <p><strong>${t('profile.storage_used')}</strong> ${usageMB} MB / ${quotaMB} MB (${percent}% full)</p>
        ${quotaBar}
        <p><strong>${t('profile.data_items', { count: totalItems, stores: storeCount })}</strong></p>
        <p class="storage-status-text">
          ${percent >= 90 ? `<strong class="storage-critical">${t('profile.storage_nearly_full')}</strong>` : ''}
          ${percent >= 70 && percent < 90 ? `<span class="storage-warning">${t('profile.storage_getting_full')}</span>` : ''}
        </p>
      `;
    } else {
      statsContainer.innerHTML = `<p><strong>${t('profile.data_items', { count: totalItems, stores: storeCount })}</strong></p>`;
    }
  } catch (error) {
    logger.error('Failed to load storage stats:', error);
    statsContainer.innerHTML = `<p><em>${t('profile.storage_load_error')}</em></p>`;
  }
}

// Initialize body metrics form with validation
function initBodyMetricsForm() {
  const form = document.getElementById('body-metrics-form');
  if (!form) return;

  const handleBodyMetricsSubmit = async (e) => {
    e.preventDefault();

    const weightInput = document.getElementById('weight');
    const bodyFatInput = document.getElementById('bodyFat');

    // Clear previous errors
    ValidationService.clearAllErrors();

    // Validate weight (required)
    const weightValue = weightInput.value.trim();
    if (!weightValue) {
      ValidationService.showError('weight', t('profile.weight_validation'));
      weightInput.focus();
      return;
    }

    // Validate body fat (optional but must be valid number 0-100)
    const bodyFatValue = bodyFatInput.value.trim();
    if (bodyFatValue !== '') {
      const bodyFatNum = parseFloat(bodyFatValue);
      if (isNaN(bodyFatNum) || bodyFatNum < 0 || bodyFatNum > 100) {
        ValidationService.showError('bodyFat', t('profile.body_fat_range'));
        bodyFatInput.focus();
        return;
      }
    }

    // All validations passed - save the metric
    const user = getState()?.user || {};
    const bodyMetrics = [...(user.bodyMetrics || [])];
    const newMetric = {
      id: `metric-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      index: bodyMetrics.length > 0 ? Math.max(...bodyMetrics.map((m) => m.index || 0)) + 1 : 0,
      date: new Date().toISOString(), // Keep ISO format for consistency
      weight: parseFloat(weightValue),
      bodyFat: bodyFatValue !== '' ? parseFloat(bodyFatValue) : null,
    };

    bodyMetrics.push(newMetric);
    updateState({ user: { ...user, bodyMetrics } });

    // Clear form and show success message
    weightInput.value = '';
    bodyFatInput.value = '';
    show(t('profile.metrics_saved'), 'success');

    // Re-render profile view to show new metric
    await renderProfileView();
  };

  form.addEventListener('submit', handleBodyMetricsSubmit);
  const main = document.getElementById('app');
  main._handleBodyMetricsSubmit = handleBodyMetricsSubmit;
}

/**
 * Render weight-performance correlation chart
 */
function renderWeightPerformanceChart(bodyMetrics, history, container) {
  if (!container) return;

  // Sort both arrays by date, handling missing/invalid dates
  const sortedMetrics = [...bodyMetrics]
    .filter((m) => m && m.date) // Filter out metrics without dates
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const sortedHistory = [...history]
    .filter((w) => w && w.date) // Filter out workouts without dates
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  // Create chart data points
  const chartData = sortedMetrics.map((metric) => {
    // Find closest workout date
    const closestWorkout = sortedHistory.find((w) => {
      const workoutDate = new Date(w.date);
      const metricDate = new Date(metric.date);
      const diffInDays = Math.abs(workoutDate - metricDate) / (1000 * 60 * 60 * 24);
      return diffInDays <= 1; // Within 1 day
    });

    // R-10 FIX: Read from exercises array instead of completedExercises
    // Safely calculate total reps, handling missing exercises or completedExercises
    let totalReps = 0;
    if (closestWorkout) {
      const exercises = closestWorkout.exercises || closestWorkout.completedExercises || [];
      if (Array.isArray(exercises)) {
        totalReps = exercises.reduce((sum, ex) => {
          if (ex && Array.isArray(ex.actualReps)) {
            return sum + ex.actualReps.reduce((s, r) => s + (typeof r === 'number' ? r : 0), 0);
          }
          return sum;
        }, 0);
      }
    }

    return {
      date: metric.date,
      weight: typeof metric.weight === 'number' ? metric.weight : 0,
      workoutCount: closestWorkout ? 1 : 0,
      totalReps: totalReps,
    };
  });

  // Simple SVG chart
  const width = 400;
  const height = 200;
  const padding = 40;

  const maxWeight = Math.max(...chartData.map((d) => d.weight));
  const minWeight = Math.min(...chartData.map((d) => d.weight));
  const weightRange = maxWeight - minWeight || 1;

  const maxWorkouts = Math.max(...chartData.map((d) => d.totalReps), 1);

  let svgContent = `<svg viewBox="0 0 ${width} ${height}" class="chart-svg">`;

  // Draw axes
  svgContent += `<line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" stroke="var(--gray-400)" stroke-width="1"/>`;
  svgContent += `<line x1="${padding}" y1="${padding}" x2="${width - padding}" y2="${padding}" stroke="var(--gray-400)" stroke-width="1"/>`;

  // Draw weight points (line chart)
  svgContent += `<polyline points="${chartData
    .map((d, i) => {
      const x = padding + (i / (chartData.length - 1 || 1)) * (width - 2 * padding);
      const y = height - padding - ((d.weight - minWeight) / weightRange) * (height - 2 * padding);
      return `${x},${y}`;
    })
    .join(' ')}" fill="none" stroke="var(--success, #28a745)" stroke-width="2"/>`;

  // Draw workout reps (bars)
  chartData.forEach((d, i) => {
    if (d.totalReps > 0) {
      const x = padding + (i / (chartData.length - 1 || 1)) * (width - 2 * padding);
      const barHeight = (d.totalReps / maxWorkouts) * (height - 2 * padding);
      svgContent += `<rect x="${x - 5}" y="${height - padding - barHeight}" width="10" height="${barHeight}" fill="var(--info, #2196F3)" opacity="0.7"/>`;
    }
  });

  // Draw points
  chartData.forEach((d, i) => {
    const x = padding + (i / (chartData.length - 1 || 1)) * (width - 2 * padding);
    const y = height - padding - ((d.weight - minWeight) / weightRange) * (height - 2 * padding);
    svgContent += `<circle cx="${x}" cy="${y}" r="4" fill="var(--success, #28a745)"/>`;
  });

  // Labels
  svgContent += `<text x="${padding}" y="${padding - 5}" font-size="10" fill="var(--gray-600)">${t('profile.chart_weight')}</text>`;
  svgContent += `<text x="${width - padding}" y="${height - padding + 15}" font-size="10" fill="var(--gray-600)">${t('profile.chart_reps')}</text>`;

  svgContent += '</svg>';

  container.innerHTML = svgContent;
}
