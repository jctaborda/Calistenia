// Export/Import service - main aggregator
// Re-exports all export/import operations from modular structure

// Config
export { EXPORT_VERSION, VERSION_MIGRATIONS } from './config.js';

// Utilities
export {
  normalizeId,
  sanitizeImportedStrings,
  normalizeModulesForTransfer,
  normalizeImportedSkillModules,
  migrateImportData,
  MAX_IMPORT_FILE_SIZE,
} from './utils.js';

// Export operations
export { exportUserData, getExportMetadata } from './export/json-export.js';
export { downloadExport } from './export/download.js';

// Import operations
export { validateImportData } from './import/validators.js';
export { importUserData } from './import/json-import.js';
export { readImportFile, importFromFile } from './import/file-reader.js';

// Clear operations
export { clearUserData } from './clear-user-data.js';
