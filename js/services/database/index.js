// Database module - main export aggregator
// Re-exports all database operations from entity-specific modules

// Connection and shared utilities
export {
  DB_NAME,
  DB_VERSION,
  STORES,
  openDatabase,
  storeAll,
  loadAll,
  isQuotaExceededError,
  showQuotaExceededMessage,
  attachTransactionError,
  showDatabaseNotice,
  normalizeModulesPayload,
  normalizeModulesRecords,
} from './connection.js';

// Exercise operations
export {
  storeExercises,
  putExercise,
  deleteExercise,
  exercisesLoad,
  getExerciseById,
} from './exercises-db.js';

// Routine operations
export {
  storeRoutines,
  updateRoutines,
  deleteRoutine,
  routinesLoad,
} from './routines-db.js';

// Workout operations
export {
  loadWorkouts,
  storeWorkout,
  storeWorkouts,
  deleteWorkout,
} from './workouts-db.js';

// Module operations
export {
  storeModules,
  modulesLoad,
  deleteModule,
} from './modules-db.js';

// Config operations (AI configs, data version)
export {
  storeDataVersion,
  loadDataVersion,
  storeAIConfigs,
  aiConfigsLoad,
} from './config-db.js';

// Shared workout and comments operations
export {
  loadSharedWorkout,
  storeSharedComments,
  loadSharedComments,
} from './shared-db.js';

// Deleted items operations (undo functionality)
export {
  saveDeletedItem,
  getDeletedItemsByType,
  deleteDeletedItem,
  clearExpiredDeletedItems,
} from './deleted-items-db.js';

// Reference data operations (categories, equipment, muscles, difficulties)
export {
  storeCategories,
  categoriesLoad,
  storeEquipment,
  equipmentLoad,
  storeMuscles,
  musclesLoad,
  storeDifficulties,
  difficultiesLoad,
} from './reference-data-db.js';

// Admin operations (size, clear)
export {
  clearDatabase,
  getDatabaseSize,
} from './admin-db.js';