// AI Form Service - Real-time pose detection and form analysis using MediaPipe
// All processing happens in-browser - no video uploads
// Uses local @mediapipe/pose package (v0.5) with .tflite models
// Now config-driven: exercise-specific behavior comes from ai-exercise-config.json

import { logger } from '../utils/logger.js';

let Pose = null;

export class AIFormService {
  constructor() {
    this.pose = null;
    this.video = null;
    this.canvas = null;
    this.canvasCtx = null;
    this.isRunning = false;
    this.lastVideoTime = 0;
    this.poseCallback = null;
    this.formCallback = null;
    this.repCallback = null;

    // Rep counting state
    this.repState = 'up';
    this.repCount = 0;

    // Form tracking
    this.formScores = [];
    this.maxFormScores = 50;
    // Last-trigger timestamp per violation type (throttles repeated callbacks)
    this.lastViolationTimes = {};

    // Config-driven state
    this.aiConfig = null;

    // Session token prevents a stale predict loop from surviving stop()/start()
    this.sessionToken = 0;
  }

  /**
   * Initialize the MediaPipe Pose
   */
  async initialize() {
    if (this.pose) return;

    // C8 FIX: Removed online requirement - all assets are precached locally
    // The service worker precaches pose.js, WASM, and tflite models for offline use

    try {
      // Resolve paths relative to this module so the app works when deployed
      // under a subpath (e.g. GitHub Pages at /Calistenia/).
      const mediaBase = new URL('../../assets/mediapipe/', import.meta.url).href;

      // pose.js is a classic (UMD) script, not an ES module, so dynamic import
      // is unreliable across bundlers/browsers. Load it via a <script> tag and
      // wait for the load/error event instead.
      if (!Pose && typeof window !== 'undefined' && !window.Pose) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = `${mediaBase}pose.js`;
          script.async = true;
          const timeout = setTimeout(() => {
            script.remove();
            reject(new Error('Timed out loading MediaPipe pose.js'));
          }, 15000);
          script.onload = () => {
            clearTimeout(timeout);
            resolve();
          };
          script.onerror = () => {
            clearTimeout(timeout);
            script.remove();
            reject(new Error('Failed to load MediaPipe pose.js'));
          };
          document.head.appendChild(script);
        });
      }
      Pose = window.Pose;

      if (!Pose) {
        throw new Error('MediaPipe Pose not found on window object');
      }

      this.pose = new Pose({
        locateFile: (file) => `${mediaBase}${file}`,
      });

      await this.pose.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        enableSegmentation: false,
        smoothSegmentation: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      await this.pose.initialize();
    } catch (error) {
      logger.error('[AIFormService] Failed to initialize MediaPipe:', error);
      // Enhance error with context for better error classification
      if (!error.name) {
        error.name = 'MediaPipeError';
      }
      throw error;
    }
  }

  /**
   * Start camera and pose detection
   * @param {Object} config - { exerciseId, aiConfig, mode, facingMode, resolution }
   */
  async start(config) {
    // M-37: ensure any previous session is fully stopped before starting
    this.stop();
    const token = ++this.sessionToken;

    const {
      exerciseId,
      aiConfig = null,
      mode = 'reps',
      facingMode = 'user',
      resolution = { width: 320, height: 240 },
    } = config;

    // ---- Phase 1: acquire camera stream (must be inside user gesture) ----
    // On mobile browsers getUserMedia() requires a recent user gesture. Skip
    // enumerateDevices() entirely — some mobile browsers return 0 video devices
    // before permission is granted, which would cause a false NotFoundError.
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: resolution.width },
          height: { ideal: resolution.height },
        },
      });
    } catch (e) {
      logger.warn('[AIFormService] Full constraints failed, retrying minimal:', e.message);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (e2) {
        logger.warn('[AIFormService] Minimal constraints also failed:', e2.message);
        throw e2;
      }
    }

    if (token !== this.sessionToken) {
      stream.getTracks().forEach((t) => t.stop());
      const err = new Error('AI tracking start cancelled');
      err.name = 'AbortError';
      throw err;
    }

    // ---- Phase 2: initialize MediaPipe (heavy, not gesture-gated) ----
    try {
      await this.initialize();
    } catch (error) {
      logger.error('[AIFormService] MediaPipe init failed:', error);
      // Stop the camera we just acquired
      stream.getTracks().forEach((t) => t.stop());
      const err = new Error('AI model failed to load: ' + error.message);
      err.name = 'MediaPipeError';
      throw err;
    }

    if (token !== this.sessionToken) {
      stream.getTracks().forEach((t) => t.stop());
      const err = new Error('AI tracking start cancelled');
      err.name = 'AbortError';
      throw err;
    }

    // ---- Phase 3: wire up video element ----
    this.video = document.createElement('video');
    this.video.srcObject = stream;
    this.video.setAttribute('playsinline', true);
    this.video.muted = true;
    // Keep the element in the DOM (hidden) — some mobile browsers refuse to
    // start playback on elements that are never attached to the document.
    this.video.style.cssText = `position: fixed; top: -10000px; left: -10000px; width: ${resolution.width}px; height: ${resolution.height}px; pointer-events: none;`;
    document.body.appendChild(this.video);

    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        stream.getTracks().forEach((t) => t.stop());
        this.video.remove();
        reject(new Error('Video loading timed out'));
      }, 10000);
      this.video.addEventListener(
        'loadeddata',
        () => {
          clearTimeout(timeout);
          resolve();
        },
        { once: true },
      );
      this.video.addEventListener(
        'error',
        () => {
          clearTimeout(timeout);
          stream.getTracks().forEach((t) => t.stop());
          this.video.remove();
          reject(new Error('Video element failed to load'));
        },
        { once: true },
      );
    });

    await this.video.play().catch((err) => {
      // Surface the failure so callers know detection will not work
      stream.getTracks().forEach((t) => t.stop());
      this.video.remove();
      const error = new Error('Camera playback failed: ' + err.message);
      error.name = 'PlaybackError';
      throw error;
    });

    this.canvas = document.createElement('canvas');
    this.canvas.width = resolution.width;
    this.canvas.height = resolution.height;
    this.canvasCtx = this.canvas.getContext('2d');

    this.exerciseId = exerciseId;
    this.aiConfig = aiConfig;
    this.mode = mode;
    // H2 FIX: Set isRunning AFTER all async work completes and before starting loop
    this.isRunning = true;
    this.lastVideoTime = 0;
    this.repCount = 0;
    this.repState = 'up';
    this.formScores = [];

    if (token !== this.sessionToken) {
      stream.getTracks().forEach((t) => t.stop());
      this.video?.remove();
      this.video = null;
      this.isRunning = false;
      const err = new Error('AI tracking start cancelled');
      err.name = 'AbortError';
      throw err;
    }

    this.pose.onResults((results) => {
      this.handlePoseResults(results);
    });

    this.predictLoop(token);

    return { video: this.video, canvas: this.canvas };
  }

  /**
   * Handle pose detection results
   */
  handlePoseResults(results) {
    if (!this.isRunning || !results) return;

    const landmarks = results.poseLandmarks || results.poseWorldLandmarks;

    if (!landmarks || landmarks.length === 0) {
      return;
    }

    const validLandmarks = landmarks.filter((l) => l.visibility > 0.5);
    const isValid = validLandmarks.length >= 15;

    if (this.poseCallback) {
      this.poseCallback({ landmarks, isValid, visibleCount: validLandmarks.length });
    }

    if (isValid) {
      this.processPose(landmarks);
    }
  }

  /**
   * Main processing loop
   */
  async predictLoop(token = this.sessionToken) {
    if (token !== this.sessionToken) return;
    if (!this.isRunning || !this.video || !this.pose) return;

    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const pose = this.pose;
      const video = this.video;

      try {
        await pose.send({ image: video });
      } catch (error) {
        logger.error('[AIFormService] Error sending frame:', error);
      }
    }

    // Only schedule the next frame if this is still the active session
    if (token === this.sessionToken && this.isRunning && this.video && this.pose) {
      requestAnimationFrame(() => this.predictLoop(token));
    }
  }

  /**
   * Process pose data for rep counting and form analysis
   */
  processPose(landmarks) {
    this.countReps(landmarks);

    const formScore = this.analyzeForm(landmarks);
    if (formScore !== null) {
      this.formScores.push(formScore);
      if (this.formScores.length > this.maxFormScores) {
        this.formScores.shift();
      }

      const violations = this.checkFormViolations(landmarks);
      if (violations.length > 0 && this.formCallback) {
        violations.forEach((v) => {
          const now = Date.now();
          const lastTime = this.lastViolationTimes[v.type] || 0;
          if (now - lastTime > 3000) {
            this.formCallback(v);
            this.lastViolationTimes[v.type] = now;
          }
        });
      }
    }
  }

  /**
   * Calculate angle between 3 points using trigonometry
   */
  calculateAngle(p1, p2, p3) {
    const radians = Math.atan2(p3.y - p2.y, p3.x - p2.x) - Math.atan2(p1.y - p2.y, p1.x - p2.x);
    let angle = Math.abs((radians * 180.0) / Math.PI);
    if (angle > 180.0) angle = 360.0 - angle;
    return angle;
  }

  /**
   * Get a landmark by config joint name (pointA, vertex, pointB)
   */
  _getJointLandmark(landmarks, jointId) {
    return landmarks[jointId];
  }

  /**
   * Count reps based on config-driven joint angles
   */
  countReps(landmarks) {
    if (this.mode !== 'reps') return;
    if (!this.aiConfig?.repCounting?.enabled) return;

    const rc = this.aiConfig.repCounting;
    const pA = this._getJointLandmark(landmarks, rc.joints.pointA);
    const vertex = this._getJointLandmark(landmarks, rc.joints.vertex);
    const pB = this._getJointLandmark(landmarks, rc.joints.pointB);

    if (!pA || !vertex || !pB) return;

    const angle = this.calculateAngle(pA, vertex, pB);

    const countDirection = rc.countDirection || 'extend';

    if (countDirection === 'flex') {
      if (angle < rc.thresholds.flex && this.repState === 'up') {
        this.repState = 'down';
        this.repCount++;
        if (this.repCallback) {
          this.repCallback(this.repCount, { angle, type: rc.type });
        }
      } else if (angle > rc.thresholds.extend && this.repState === 'down') {
        this.repState = 'up';
      }
    } else {
      if (angle > rc.thresholds.extend && this.repState === 'down') {
        this.repState = 'up';
        this.repCount++;
        if (this.repCallback) {
          this.repCallback(this.repCount, { angle, type: rc.type });
        }
      } else if (angle < rc.thresholds.flex && this.repState === 'up') {
        this.repState = 'down';
      }
    }
  }

  /**
   * Analyze form quality (0-100 score) using config-driven rules
   */
  analyzeForm(landmarks) {
    if (!this.aiConfig?.formAnalysis?.rules) return 100;

    let score = 100;

    for (const rule of this.aiConfig.formAnalysis.rules) {
      const pA = this._getJointLandmark(landmarks, rule.joints.pointA);
      const vertex = this._getJointLandmark(landmarks, rule.joints.vertex);
      const pB = this._getJointLandmark(landmarks, rule.joints.pointB);

      if (!pA || !vertex || !pB) continue;

      const angle = this.calculateAngle(pA, vertex, pB);

      if (rule.ranges) {
        // Multi-range penalty system (e.g., squat depth)
        for (const range of rule.ranges) {
          if (angle <= range.max) {
            score -= range.penalty;
            break;
          }
        }
      } else if (rule.goodRange) {
        // Simple good range check (e.g., arm extension, spine alignment)
        if (angle < rule.goodRange[0] || angle > rule.goodRange[1]) {
          score -= rule.penalty;
        }
      }
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Check for specific form violations using config-driven rules
   */
  checkFormViolations(landmarks) {
    const violations = [];
    if (!this.aiConfig?.formAnalysis?.rules) return violations;

    for (const rule of this.aiConfig.formAnalysis.rules) {
      if (!rule.violation) continue;

      const pA = this._getJointLandmark(landmarks, rule.joints.pointA);
      const vertex = this._getJointLandmark(landmarks, rule.joints.vertex);
      const pB = this._getJointLandmark(landmarks, rule.joints.pointB);

      if (!pA || !vertex || !pB) continue;

      const angle = this.calculateAngle(pA, vertex, pB);
      const v = rule.violation;

      const triggered =
        (v.compare === 'below' && angle < v.threshold) ||
        (v.compare === 'above' && angle > v.threshold);

      if (triggered) {
        violations.push({
          type: v.type,
          message_en: v.message_en,
          message_es: v.message_es,
        });
      }
    }

    return violations;
  }

  /**
   * Get current statistics
   */
  getStats() {
    const avgFormScore =
      this.formScores.length > 0
        ? this.formScores.reduce((a, b) => a + b, 0) / this.formScores.length
        : 0;

    return {
      repCount: this.repCount,
      avgFormScore: Math.round(avgFormScore),
      mode: this.mode,
      exerciseId: this.exerciseId,
      poseValid: this.isRunning,
    };
  }

  /**
   * Set callback for pose data
   */
  setPoseCallback(callback) {
    this.poseCallback = callback;
  }

  /**
   * Set callback for form violations
   */
  setFormCallback(callback) {
    this.formCallback = callback;
  }

  /**
   * Set callback for rep updates
   */
  setRepCallback(callback) {
    this.repCallback = callback;
  }

  /**
   * Stop camera and cleanup
   */
  stop() {
    // Invalidate any in-flight start()/predictLoop() for the old session
    this.sessionToken++;
    this.isRunning = false;

    if (this.video && this.video.srcObject) {
      this.video.srcObject.getTracks().forEach((track) => track.stop());
      this.video.srcObject = null;
    }

    if (this.video) {
      this.video.remove();
    }

    if (this.pose) {
      try {
        const closeResult = this.pose.close();
        if (closeResult && typeof closeResult.catch === 'function') {
          closeResult.catch(() => {});
        }
      } catch {
        // pose.close may throw or be undefined in some environments
      }
      this.pose = null;
    }

    this.video = null;
    this.canvas = null;
    this.canvasCtx = null;
    this.aiConfig = null;
    this.lastViolationTimes = {};

    // Clear callbacks to prevent stale references
    this.poseCallback = null;
    this.formCallback = null;
    this.repCallback = null;
  }

  /**
   * Check if service is currently running
   */
  getIsRunning() {
    return this.isRunning;
  }
}

// Singleton instance
export const aiFormService = new AIFormService();
