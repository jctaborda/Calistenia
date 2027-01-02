// Active workout components - main aggregator
// Re-exports all active workout components
// Note: getWorkflowPhase and isShowingRestTimerState are only used internally by workflow.js

// AI tracking component
export {
  startAITracking,
  stopAITracking,
  cleanupAI,
  updateAIButton,
  isAIEnabled,
  setAIEnabled,
  updateRenderToken,
  getRenderToken,
} from './ai-tracking.js';

// Workflow component
export {
  handleNextSetClick,
  resetWorkflowState,
  restoreWorkflowState,
  getWorkflowPhase,
  isShowingRestTimerState,
} from './workflow.js';
