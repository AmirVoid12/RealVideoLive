import logger from './logger.js';

const state = {
  isPlaying: false,
  currentTime: 0,
  lastUpdate: Date.now(),
};

const isValidTime = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * Returns a copy so callers can never mutate the shared state.
 * While playing, the position is advanced by the time since the last update,
 * so a client that joins late starts at the live position, not a stale one.
 */
function getState() {
  const snapshot = { ...state };
  if (state.isPlaying) {
    snapshot.currentTime += (Date.now() - state.lastUpdate) / 1000;
  }
  return snapshot;
}

/**
 * Validates and applies a partial state update.
 * Nothing is applied if any field is invalid.
 * @param {{ isPlaying?: boolean, currentTime?: number }} patch
 * @returns {boolean} true when the update was applied
 */
function updateState(patch) {
  if (patch === null || typeof patch !== 'object') return false;

  if ('isPlaying' in patch && typeof patch.isPlaying !== 'boolean') return false;
  if ('currentTime' in patch && !isValidTime(patch.currentTime)) return false;

  if ('isPlaying' in patch) state.isPlaying = patch.isPlaying;
  if ('currentTime' in patch) state.currentTime = patch.currentTime;
  state.lastUpdate = Date.now();

  logger.info(`State updated: playing=${state.isPlaying} time=${state.currentTime.toFixed(2)}`);
  return true;
}

export default { getState, updateState };
