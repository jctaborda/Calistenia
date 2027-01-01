// Export/Import View - Backup and restore user data
import { getState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { show } from '../services/toast-service.js';
import { showConfirmation } from '../services/confirmation-modal.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { loadDataToState } from '../services/data-cache.js';

// Lazy load export-import service to reduce initial bundle size
let exportImportService = null;
async function getExportImportService() {
  if (!exportImportService) {
    exportImportService = await import('../services/export-import.js');
  }
  return exportImportService;
}

// M-16 FIX: Module-level timeout tracking so handlers can register timeouts
// for cleanup when the view unmounts
let pendingTimeouts = [];

function trackTimeout(id) {
  pendingTimeouts.push(id);
  return id;
}

function isStillOnExportImportRoute() {
  return (window.location.hash || '#home') === '#export-import';
}

export async function renderExportImportView() {
  const main = document.getElementById('app');
  const state = getState();

  // R-19 FIX: Capture render token to detect route changes
  const renderToken =
    ++window._exportImportViewRenderToken || (window._exportImportViewRenderToken = 1);

  // R-19 FIX: Include skill modules in data presence check
  const hasWorkouts = (state.history?.length || 0) > 0;
  const hasPrograms =
    (state.routines?.length || 0) > 0 ||
    (state.customExercises?.length || 0) > 0 ||
    (state.skillModules?.length || 0) > 0;

  main.innerHTML = `
    <div class="view-container">
      ${renderHeader()}
      
      <div class="content-section">
        <section class="card export-section">
          <h3>${t('export_import.title')}</h3>
          <p class="description">${t('export_import.export_desc')}</p>
          
          ${
            hasWorkouts || hasPrograms
              ? `
            <button id="btn-download-export" class="btn btn-primary btn-large">
              ${t('export_import.download_btn')}
            </button>
            `
              : `
            <div class="empty-state">
              <p class="empty-icon">📦</p>
              <p>${t('export_import.no_data')}</p>
            </div>
            `
          }
          
          <div id="export-info" class="info-box hidden">
            <p><strong>${t('export_import.backup_created')}</strong> <span id="export-timestamp"></span></p>
            <p><strong>${t('export_import.includes')}</strong> <span id="export-counts"></span></p>
            <p class="small"><em>${t('export_import.backup_hint')}</em></p>
          </div>
        </section>

        <section class="card import-section">
          <h3>${t('export_import.import_title')}</h3>
          <p class="description">${t('export_import.import_desc')}</p>
          
          <label for="import-file" class="file-input-label">
            <input type="file" id="import-file" accept=".json,application/json" hidden />
            <span class="btn btn-secondary btn-large">${t('export_import.select_file')}</span>
          </label>
          
          <div id="import-status" class="status-box hidden" role="alert" aria-live="polite" aria-atomic="true"></div>
          
          <div class="warning-box">
            <strong>${t('export_import.note')}</strong> ${t('export_import.merge_desc')}
          </div>
        </section>

        ${
          hasWorkouts || hasPrograms
            ? `
        <section class="card danger-section">
          <h3>${t('export_import.clear_user_data')}</h3>
          <p class="description">${t('export_import.clear_desc')}</p>
          
          <button id="btn-clear-data" class="btn btn-danger btn-large">
            <span class="icon">🗑</span> ${t('export_import.clear_my_data_btn')}
          </button>
          
          <div id="clear-status" class="status-box hidden" role="alert" aria-live="polite" aria-atomic="true"></div>
        </section>
        `
            : ''
        }
      </div>
    </div>
  `;

  setupEventListeners();
}

function setupEventListeners() {
  const viewContainer = document.getElementById('app');
  const listeners = [];

  // Download export button
  const downloadBtn = document.getElementById('btn-download-export');
  if (downloadBtn) {
    const handler = () => handleDownloadExport();
    downloadBtn.addEventListener('click', handler);
    listeners.push([downloadBtn, 'click', handler]);
  }

  // Import file input
  const importInput = document.getElementById('import-file');
  if (importInput) {
    const handler = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // R-19 FIX: Check route token before async operations
      if (renderToken !== window._exportImportViewRenderToken) {
        return; // User navigated away, discard stale operation
      }

      await handleImportFile(e);
    };
    importInput.addEventListener('change', handler);
    listeners.push([importInput, 'change', handler]);
  }

  // Clear data button
  const clearBtn = document.getElementById('btn-clear-data');
  if (clearBtn) {
    const handler = () => handleClearData();
    clearBtn.addEventListener('click', handler);
    listeners.push([clearBtn, 'click', handler]);
  }

  // M-16 FIX: Reset timeout tracking on re-render and clear pending timeouts
  pendingTimeouts.forEach((id) => clearTimeout(id));
  pendingTimeouts = [];

  // Clean up on view exit (router invokes this before re-rendering)
  viewContainer._currentViewCleanup = () => {
    listeners.forEach(([el, type, handler]) => {
      el.removeEventListener(type, handler);
    });
    listeners.length = 0;

    // M-16 FIX: Clear all pending timeouts
    pendingTimeouts.forEach((id) => clearTimeout(id));
    pendingTimeouts = [];
  };
}

async function handleDownloadExport() {
  const exportInfo = document.getElementById('export-info');
  const downloadBtn = document.getElementById('btn-download-export');

  try {
    downloadBtn.disabled = true;
    downloadBtn.innerHTML = `<span class="spinner-sm"></span> ${t('export_import.generating')}`;

    const service = await getExportImportService();

    // Get metadata first (lightweight, no full export)
    const metadata = await service.getExportMetadata();

    // Download the file
    const filename = `calisthenics-backup-${new Date().toISOString().split('T')[0]}.json`;
    await service.downloadExport(filename);

    // Show success info using routineCount (fixed field name)
    exportInfo.classList.remove('hidden');
    document.getElementById('export-timestamp').textContent = new Date(
      metadata.exportedAt
    ).toLocaleString();
    document.getElementById('export-counts').textContent = t('export_import.export_counts', {
      workouts: metadata.workoutCount,
      routines: metadata.routineCount, // Fixed: was routineCount which was undefined
      modules: metadata.moduleCount,
    });

    downloadBtn.innerHTML = t('export_import.backup_downloaded');

    // M-16 FIX: Track timeout ID so it's cancelled if the user navigates away
    trackTimeout(
      setTimeout(() => {
        downloadBtn.disabled = false;
        downloadBtn.innerHTML = t('export_import.download_another');
      }, 2000)
    );
  } catch (error) {
    show(`${t('export_import.error_label')}${error.message}`, 'error');
    downloadBtn.disabled = false;
    downloadBtn.innerHTML = t('export_import.download_btn');
  }
}

async function handleImportFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  const importStatus = document.getElementById('import-status');
  const importBtn = event.target.parentElement.querySelector('.btn');

  try {
    importBtn.disabled = true;
    importBtn.innerHTML = `<span class="spinner-sm"></span> ${t('export_import.importing')}`;

    const service = await getExportImportService();

    // R-18 FIX: Pass importUserData callback to importFromFile
    const result = await service.importFromFile(file, service.importUserData.bind(service));

    if (result.success) {
      const stats = result.stats;

      importStatus.classList.remove('hidden');
      importStatus.className = 'status-box success';
      importStatus.innerHTML = `
        <p><strong>${t('export_import.import_complete')}</strong></p>
        <ul>
          ${stats.workouts.imported > 0 ? `<li>${t('export_import.stats_workouts', { imported: stats.workouts.imported, skipped: stats.workouts.skipped })}</li>` : ''}
          ${stats.routines.imported > 0 ? `<li>${t('export_import.stats_routines', { imported: stats.routines.imported, skipped: stats.routines.skipped })}</li>` : ''}
          ${stats.skillModules.imported > 0 ? `<li>${t('export_import.stats_modules', { imported: stats.skillModules.imported, skipped: stats.skillModules.skipped })}</li>` : ''}
        </ul>
        ${
          result.stats.errors.length > 0
            ? `<p class="error"><strong>${t('export_import.errors')}</strong><br/>${result.stats.errors.map((err) => escapeHtml(err)).join('<br/>')}</p>`
            : ''
        }
      `;

      // M-16 FIX: Track timeout ID so it's cancelled if the user navigates away
      trackTimeout(
        setTimeout(async () => {
          if (!isStillOnExportImportRoute()) return;
          // Reload schedules to ensure service state is in sync after import
          const { routineSchedulingService } =
            await import('../services/routine-scheduling-service.js');
          await routineSchedulingService.reloadSchedules();
          // Refresh state from IndexedDB after import
          await loadDataToState();
          if (isStillOnExportImportRoute()) {
            window.location.hash = '#home';
          }
        }, 3000)
      );
    } else {
      // Handle validation errors with detailed messages
      importStatus.classList.remove('hidden');
      importStatus.className = 'status-box error';

      let errorHtml = `<p><strong>${t('export_import.import_failed')}</strong></p>`;

      if (result.error) {
        errorHtml += `<p>${escapeHtml(result.error)}</p>`;
      }

      if (result.validationErrors && result.validationErrors.length > 0) {
        errorHtml += `
          <div class="validation-errors">
            <p><strong>${t('export_import.validation_errors')}</strong></p>
            <ul>
              ${result.validationErrors.map((err) => `<li>${escapeHtml(err)}</li>`).join('')}
            </ul>
          </div>
        `;
      }

      importStatus.innerHTML = errorHtml;
    }
  } catch (error) {
    importStatus.classList.remove('hidden');
    importStatus.className = 'status-box error';
    importStatus.innerHTML = `<p><strong>${t('export_import.import_failed')}</strong> ${escapeHtml(error.message)}</p>`;
  } finally {
    importBtn.disabled = false;
    importBtn.innerHTML = t('export_import.select_file');
    event.target.value = ''; // Reset file input
  }
}

async function handleClearData() {
  const clearStatus = document.getElementById('clear-status');
  const clearBtn = document.getElementById('btn-clear-data');

  const confirmed = await showConfirmation(t('export_import.clear_confirm_long'));
  if (!confirmed) {
    return;
  }

  try {
    clearBtn.disabled = true;
    clearBtn.innerHTML = `<span class="spinner-sm"></span> ${t('export_import.clearing')}`;

    const service = await getExportImportService();
    const result = await service.clearUserData();

    clearStatus.classList.remove('hidden');
    clearStatus.className = 'status-box success';
    clearStatus.innerHTML = `
      <p><strong>${t('export_import.data_cleared')}</strong></p>
      <ul>
        <li>${t('export_import.deleted_workouts', { count: result.deleted.workouts })}</li>
        <li>${t('export_import.deleted_routines', { count: result.deleted.routines })}</li>
        <li>${t('export_import.deleted_modules', { count: result.deleted.modules })}</li>
      </ul>
    `;

    // M-16 FIX: Track timeout ID so it's cancelled if the user navigates away
    trackTimeout(
      setTimeout(() => {
        if (isStillOnExportImportRoute()) {
          window.location.hash = '#home';
        }
      }, 2000)
    );
  } catch (error) {
    clearStatus.classList.remove('hidden');
    clearStatus.className = 'status-box error';
    clearStatus.innerHTML = `<p><strong>${t('export_import.error_label')}</strong> ${escapeHtml(error.message)}</p>`;
  } finally {
    clearBtn.disabled = false;
    clearBtn.innerHTML = `<span class="icon">🗑</span> ${t('export_import.clear_my_data_btn')}`;
  }
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderExportImportView };
