// Download operations
import { logger } from '../../../utils/logger.js';
import { exportUserData } from './json-export.js';

/**
 * Create and download export file
 */
export async function downloadExport(filename = 'calisthenics-backup.json') {
  try {
    const jsonData = await exportUserData();

    // Create blob and download link
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // M-16: Clean up asynchronously with longer delay for slow mobile browsers
    // Some mobile browsers need more time to complete the download
    setTimeout(() => URL.revokeObjectURL(url), 10000); // Increased from 1s to 10s

    return { success: true };
  } catch (error) {
    logger.error('Error downloading export:', error);
    throw new Error('Failed to download backup file');
  }
}
