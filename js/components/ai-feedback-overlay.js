// AI Feedback Overlay - Canvas overlay for pose visualization and feedback
// Renders skeleton, rep counter, form score, and violation messages
import { t, getLocale } from '../i18n.js';
import { logger } from '../utils/logger.js';

/**
 * AIFeedbackOverlay class for canvas-based pose visualization
 * @deprecated This class export is not used externally. The singleton instance aiFeedbackOverlay is used instead.
 */
export class AIFeedbackOverlay {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.canvas = null;
    this.ctx = null;
    this.overlayCanvas = null;
    this.overlayCtx = null;
    this.animationId = null;
    this.initTimer = null;
    this.videoElement = null; // Store video element reference

    // Data callbacks
    this.poseData = null;
    this.repCount = 0;
    this.formScore = 0;
    this.violations = [];
    this.mode = 'reps'; // 'reps' or 'time'
    this.elapsedTime = 0;
    this.needsRedraw = false; // Flag for deferred redraw

    // Configuration
    this.skeletonColor = '#00FF00';
    this.violationColor = '#FF0000';
    this.textColor = '#FFFFFF';
    this.fontSize = 24;
  }
  init(containerId) {
    if (containerId) {
      this.container = document.getElementById(containerId);
    }

    if (!this.container) {
      logger.error('[AIFeedbackOverlay] Container not found');
      return;
    }

    // Idempotency guard: remove previously created canvases (and their resize listener)
    // before appending a fresh pair so calling init() twice never stacks canvases.
    if (this.canvas || this.overlayCanvas) {
      this.destroy();
    }

    // Create main video canvas
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ai-overlay-canvas ai-overlay-canvas--main';

    // Create overlay canvas on top
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.className = 'ai-overlay-canvas ai-overlay-canvas--overlay';

    this.container.appendChild(this.canvas);
    this.container.appendChild(this.overlayCanvas);

    this.ctx = this.canvas.getContext('2d');
    this.overlayCtx = this.overlayCanvas.getContext('2d');

    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);

    // Pause/resume drawing when tab visibility changes
    this.visibilityHandler = () => {
      if (document.hidden) {
        this.stop();
      } else if (this.videoElement) {
        // H1 FIX: Force a redraw when coming back from background
        this.needsRedraw = true;
        this.start();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    if (this.initTimer) clearTimeout(this.initTimer);
    this.initTimer = setTimeout(() => {
      this.initTimer = null;
      if (this.canvas && (this.canvas.width === 0 || this.canvas.height === 0)) {
        this.resize();
      }
    }, 100);
  }

  /**
   * Resize canvases to fit container
   */
  resize() {
    if (!this.container || !this.canvas || !this.overlayCanvas) {
      return;
    }

    const rect = this.container.getBoundingClientRect();

    // Ensure we have valid dimensions
    const width = rect.width > 0 ? rect.width : 480; // Default to 480px if 0
    const height = rect.height > 0 ? rect.height : 360; // Default to 360px if 0

    this.canvas.width = width;
    this.canvas.height = height;
    this.overlayCanvas.width = width;
    this.overlayCanvas.height = height;

    // Mark for redraw if we have pose data
    if (this.poseData) {
      this.needsRedraw = true;
    }
  }

  /**
   * Set video element to display
   */
  setVideo(video) {
    if (!video) return;

    // H1 FIX: Guard against null canvases (can happen after destroy/restart)
    // Re-initialize if canvases don't exist
    if (!this.canvas || !this.overlayCanvas) {
      this.init(this.container?.id);
      // If init failed (no container), we can't proceed
      if (!this.canvas || !this.overlayCanvas) {
        logger.warn('[AIFeedbackOverlay] Cannot set video - canvases not initialized');
        return;
      }
    }

    // Store video element reference
    this.videoElement = video;

    // Set canvas sizes to match container, not video
    if (this.container) {
      const rect = this.container.getBoundingClientRect();
      const width = rect.width > 0 ? rect.width : 480;
      const height = rect.height > 0 ? rect.height : 360;
      this.canvas.width = width;
      this.canvas.height = height;
      this.overlayCanvas.width = width;
      this.overlayCanvas.height = height;
    }

    // Start animation loop for continuous rendering
    this.start();
  }

  /**
   * Update pose data and redraw
   */
  setPoseData(data) {
    if (!data || !data.landmarks) {
      return;
    }

    this.poseData = data;
    this.needsRedraw = true;
  }

  /**
   * Update rep count
   */
  setRepCount(count) {
    this.repCount = count;
    this.needsRedraw = true;
  }

  /**
   * Update form score
   */
  setFormScore(score) {
    this.formScore = score;
    this.needsRedraw = true;
  }

  /**
   * Set violations
   */
  setViolations(violations) {
    this.violations = violations;
    this.needsRedraw = true;
  }

  /**
   * Set mode (reps or time)
   */
  setMode(mode) {
    this.mode = mode;
    this.needsRedraw = true;
  }

  /**
   * Update elapsed time for timer mode
   */
  setElapsedTime(seconds) {
    this.elapsedTime = seconds;
    this.needsRedraw = true;
  }

  /**
   * Signal that a redraw is needed on the next animation frame
   * @deprecated Use the setter methods directly - they automatically set needsRedraw
   */
  requestRedraw() {
    this.needsRedraw = true;
  }

  /**
   * Main draw function
   */
  draw() {
    if (!this.overlayCtx || !this.ctx) return;

    // Clear both canvases
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);

    // Draw video frame on main canvas
    if (this.videoElement) {
      this.ctx.drawImage(this.videoElement, 0, 0, this.canvas.width, this.canvas.height);
    }

    // Draw pose skeleton if available
    if (this.poseData && this.poseData.landmarks) {
      this.drawSkeleton(this.poseData.landmarks);
    }

    // Draw overlay information
    this.drawOverlay();
  }

  /**
   * Draw skeleton connection lines
   */
  drawSkeleton(landmarks) {
    const ctx = this.overlayCtx;

    if (this.overlayCanvas.width === 0 || this.overlayCanvas.height === 0) {
      return;
    }

    // Define connections (simplified skeleton)
    const connections = [
      [11, 12], // shoulders
      [11, 13], // left shoulder to elbow
      [13, 15], // left elbow to wrist
      [12, 14], // right shoulder to elbow
      [14, 16], // right elbow to wrist
      [11, 23], // left shoulder to hip
      [12, 24], // right shoulder to hip
      [23, 24], // hips
      [23, 25], // left hip to knee
      [25, 27], // left knee to ankle
      [24, 26], // right hip to knee
      [26, 28], // right knee to ankle
    ];

    ctx.lineWidth = 5; // Increased from 3 to 5 for better visibility
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw connections
    connections.forEach(([start, end]) => {
      const p1 = landmarks[start];
      const p2 = landmarks[end];

      if (!p1 || !p2) {
        return;
      }

      ctx.beginPath();
      ctx.moveTo(p1.x * this.overlayCanvas.width, p1.y * this.overlayCanvas.height);
      ctx.lineTo(p2.x * this.overlayCanvas.width, p2.y * this.overlayCanvas.height);
      ctx.strokeStyle = this.violations.length > 0 ? this.violationColor : this.skeletonColor;
      ctx.stroke();
    });

    ctx.fillStyle = '#00FF00';
    landmarks.forEach((point, index) => {
      if ([11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].includes(index)) {
        if (point) {
          ctx.beginPath();
          ctx.arc(
            point.x * this.overlayCanvas.width,
            point.y * this.overlayCanvas.height,
            8, // Increased from 5 to 8 for better visibility
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    });
  }

  /**
   * Draw overlay UI elements
   */
  drawOverlay() {
    const ctx = this.overlayCtx;
    const width = this.overlayCanvas.width;
    const height = this.overlayCanvas.height;

    // Use CSS variable for font family instead of hardcoded Arial
    const fontFamily =
      getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim() ||
      'system-ui, sans-serif';

    ctx.font = `bold ${this.fontSize}px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    let yOffset = 10;

    // Rep counter or timer
    if (this.mode === 'reps') {
      // Large rep counter
      ctx.font = `bold 60px ${fontFamily}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 4;
      ctx.fillText(this.repCount, width - 80, 10);
      ctx.shadowBlur = 0;

      ctx.font = `bold 16px ${fontFamily}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(t('ai_reps'), width - 60, 50);
    } else {
      // Timer
      const minutes = Math.floor(this.elapsedTime / 60);
      const seconds = Math.floor(this.elapsedTime % 60);
      const timeStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

      ctx.font = `bold 60px ${fontFamily}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 4;
      ctx.fillText(timeStr, width / 2 - 60, 10);
      ctx.shadowBlur = 0;
    }

    // Form score
    ctx.font = `bold 16px ${fontFamily}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(`${t('ai_form_score')}: ${this.formScore}%`, 10, yOffset);
    yOffset += 25;

    // Confidence indicator - use actual landmark count instead of hardcoded 33
    if (this.poseData && this.poseData.landmarks && this.poseData.isValid !== undefined) {
      const confidence = this.poseData.visibleCount || 0;
      const totalLandmarks = this.poseData.landmarks.length;
      const confidencePercent =
        totalLandmarks > 0 ? Math.round((confidence / totalLandmarks) * 100) : 0;

      ctx.fillStyle = confidencePercent > 70 ? '#00FF00' : '#FFFF00';
      ctx.fillText(`${t('ai_confidence')}: ${confidencePercent}%`, 10, yOffset);
      yOffset += 25;
    }

    // Violation messages
    if (this.violations.length > 0) {
      ctx.font = `bold 14px ${fontFamily}`;
      ctx.fillStyle = '#FF0000';
      ctx.textAlign = 'center';

      this.violations.slice(0, 2).forEach((violation, index) => {
        const message =
          getLocale() === 'es'
            ? violation.message_es || violation.message_en || violation.message
            : violation.message_en || violation.message;
        const y = height - 60 + index * 25;
        ctx.fillText(message, width / 2, y);
      });
    }
  }

  /**
   * Start animation loop
   */
  start() {
    if (this.animationId) return;

    const animate = () => {
      // Only draw when state has changed - reduces CPU/GPU usage
      // Video frames are captured by the video element itself, not re-drawn
      if (this.needsRedraw) {
        this.draw();
        this.needsRedraw = false;
      }
      this.animationId = requestAnimationFrame(animate);
    };

    animate();
  }

  /**
   * Stop animation loop
   */
  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * Clear overlay
   */
  clear() {
    if (this.overlayCtx) {
      this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    }
  }

  /**
   * Destroy overlay
   */
  destroy() {
    this.stop();
    this.clear();

    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }

    // Remove visibility change listener
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }

    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    if (this.overlayCanvas && this.overlayCanvas.parentNode) {
      this.overlayCanvas.parentNode.removeChild(this.overlayCanvas);
    }

    this.canvas = null;
    this.overlayCanvas = null;
    this.ctx = null;
    this.overlayCtx = null;
    this.videoElement = null;
    this.poseData = null;
    this.violations = [];
  }
}

// Singleton instance
export const aiFeedbackOverlay = new AIFeedbackOverlay('ai-workout-container');
