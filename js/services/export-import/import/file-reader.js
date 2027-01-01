// File reading operations
import { logger } from '../../../utils/logger.js';
import { MAX_IMPORT_FILE_SIZE } from '../utils.js';

/**
 * Read and parse uploaded file
 */
export async function readImportFile(file) {
  return new Promise((resolve, reject) => {
    if (file && file.size > MAX_IMPORT_FILE_SIZE) {
      reject(new Error('File is too large to import'));
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const jsonData = JSON.parse(event.target.result);
        resolve(jsonData);
      } catch {
        reject(new Error('Invalid JSON file'));
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

/**
 * Import from uploaded file
 */
export async function importFromFile(file, importUserData) {
  try {
    const jsonData = await readImportFile(file);
    return await importUserData(jsonData);
  } catch (error) {
    logger.error('Error reading import file:', error);
    throw new Error('Failed to read backup file');
  }
}
