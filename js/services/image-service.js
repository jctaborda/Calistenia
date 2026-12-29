/**
 * ImageService - Handles image loading with fallbacks for muscle diagrams and other images
 * Provides graceful degradation when images are missing or URLs are invalid
 */

import { escapeHtml } from '../utils/html-helpers.js';
import { t } from '../i18n.js';
import { logger } from '../utils/logger.js';

export class ImageService {
  /**
   * Create an image element with error handling
   * @param {string} src - Image source URL
   * @param {string} alt - Alt text for accessibility
   * @param {string} fallbackSrc - Fallback image if primary fails (optional)
   * @returns {HTMLImageElement} - Image element with error handler attached
   */
  static createImage(src, alt, fallbackSrc = null) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt;

    // Add CSS classes for styling
    img.className = 'muscle-layer';

    // Attach error handler for graceful fallback
    img.onerror = () => {
      logger.warn(`Image not found: ${src}`);

      // If we have a specific fallback, try it
      if (fallbackSrc) {
        img.src = fallbackSrc;
      } else {
        // Use a generic placeholder or hide the image
        img.classList.add('hidden');

        // Optionally add a tooltip or message
        img.title = t('image_service.image_not_available');
      }
    };

    // Success handler (optional logging)
    img.onload = () => {};

    return img;
  }

  /**
   * Generate muscle diagram HTML with fallback handling
   * @param {number} muscleId - Muscle ID to display
   * @param {'main'|'secondary'} type - Whether it's a main or secondary muscle
   * @returns {string} - HTML string with image element and error handler
   */
  static generateMuscleImageHTML(muscleId, type = 'main') {
    const baseDir =
      type === 'main' ? 'assets/images/muscles/main' : 'assets/images/muscles/secondary';
    const imageUrl = `${baseDir}/muscle-${muscleId}.svg`;

    // Use a placeholder image if the specific muscle diagram doesn't exist
    const fallbackUrl = `${baseDir}/placeholder-muscle.svg`;

    return `
      <img 
        src="${imageUrl}" 
        alt="${escapeHtml(t('image_service.muscle_alt', { id: muscleId }))}"
        class="muscle-layer"
        data-fallback-url="${fallbackUrl}"
      >
    `;
  }

  /**
   * Generate safe HTML for external URLs (exercise images/videos)
   * @param {string} url - External URL to render (supports relative paths and absolute URLs)
   * @param {'image'|'video'} type - Type of media ('video' expects actual video formats)
   * @param {string} alt - Alt text or caption
   * @returns {string|null} - Safe HTML or null if URL is invalid
   */
  static isValidMediaUrl(url) {
    if (!url || typeof url !== 'string' || url.trim() === '') {
      return false;
    }

    const trimmed = url.trim();
    // Angle brackets are never valid in a URL and could break out of markup.
    if (/[<>]/.test(trimmed)) {
      return false;
    }

    try {
      const base =
        typeof window !== 'undefined' && window.location && window.location.origin
          ? window.location.origin
          : 'https://localhost';
      const parsed = new URL(trimmed, base);
      const protocol = parsed.protocol.toLowerCase();

      if (protocol === 'http:' || protocol === 'https:' || protocol === 'blob:') {
        return true;
      }
      if (protocol === 'data:') {
        // M-03: Strict data URL validation - only allow safe raster image types
        // Never allow SVG, HTML, or scripts via data URLs
        const dataUrlMatch = trimmed.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i);
        if (!dataUrlMatch) {
          return false;
        }
        // Size limit: 5MB base64 encoded (~3.75MB raw)
        if (trimmed.length > 5 * 1024 * 1024) {
          return false;
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  static renderExternalMedia(url, type = 'image', alt = '') {
    if (!url || url.trim() === '') {
      return '';
    }

    if (!this.isValidMediaUrl(url)) {
      logger.warn('Blocked invalid media URL:', url);
      return '';
    }

    // Detect file extension (ignoring query/hash) to choose element type
    const cleanUrl = url.trim().split(/[?#]/)[0];
    const ext = cleanUrl.split('.').pop().toLowerCase();

    // GIFs should always be displayed as images, not video tags
    const isGif = ext === 'gif';
    const useVideoTag = type === 'video' && !isGif;

    if (!useVideoTag) {
      // Use <img> tag for images and GIFs - no error handler to avoid display issues
      return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" class="exercise-media-img">`;
    } else if (type === 'video') {
      // Detect file extension to set correct MIME type for actual video files
      const mimeType =
        ext === 'webm'
          ? 'video/webm'
          : ext === 'ogg'
            ? 'video/ogg'
            : ext === 'mp4'
              ? 'video/mp4'
              : 'video/mp4';

      return `<video controls class="exercise-media-video">
          <source src="${escapeHtml(url)}" type="${escapeHtml(mimeType)}">
          ${escapeHtml(t('image_service.video_not_supported'))}
        </video>`;
    }

    return '';
  }

  /**
   * Create a fallback/placeholder image
   * @returns {string} - SVG placeholder as data URI
   */
  static createPlaceholder() {
    const label = escapeHtml(t('image_service.no_image'));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
      <rect fill="#f0f0f0" width="100" height="100"/>
      <text x="50" y="50" text-anchor="middle" dy=".3em" fill="#999">${label}</text>
    </svg>`;

    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  /**
   * Batch process muscle images with proper fallbacks
   * @param {Array} muscleIds - Array of muscle IDs to render
   * @param {'main'|'secondary'} type - Whether it's a main or secondary muscle diagram
   * @param {boolean} showFront - Whether to show front view (true) or back view (false)
   * @param {Object} musclesData - Complete muscles array for filtering by is_front
   * @returns {string} - HTML string with all images and error handlers
   */
  static renderMuscleLayer(muscleIds, type, showFront, musclesData) {
    // FIX: Build muscle Map ONCE for O(n) instead of O(n*m) lookup
    const muscleMap = new Map();
    musclesData.forEach((muscle) => muscleMap.set(muscle.id, muscle));

    const filtered = muscleIds.filter((muscleId) => {
      const muscle = muscleMap.get(muscleId);
      return muscle && ((showFront && muscle.is_front) || (!showFront && !muscle.is_front));
    });

    if (filtered.length === 0) {
      return '';
    }

    // Return images joined together - they will be positioned absolutely by CSS
    return filtered.map((muscleId) => this.generateMuscleImageHTML(muscleId, type)).join('');
  }

  /**
   * Create an error boundary wrapper for image containers
   * @param {string} content - HTML content to wrap
   * @param {string} fallbackContent - Content to show if all images fail
   * @returns {string} - Wrapped HTML with error handling
   */
  static createImageContainer(content, fallbackContent = null) {
    const fallback =
      fallbackContent ??
      `<p class="warning">${escapeHtml(t('image_service.muscle_diagrams_not_available'))}</p>`;
    return `
      <div class="image-container" data-fallback-content="${escapeHtml(fallback)}">
        ${content}
      </div>
    `;
  }
}
