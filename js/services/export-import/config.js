// Export/Import configuration constants
export const EXPORT_VERSION = '1.0';

// H-07 FIX: Version migration system for backward/forward compatibility
export const VERSION_MIGRATIONS = {
  '0.9': (data) => {
    // Migrate from 0.9 to 1.0: add missing fields
    data.version = '1.0';
    data.skillModules = data.skillModules || { en: [], es: [] };
    data.scheduledWorkouts = data.scheduledWorkouts || [];
    data.customExercises = data.customExercises || [];
    return data;
  },
  // Add more migrations as needed for future versions
};