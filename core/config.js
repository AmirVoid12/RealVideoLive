export const PORT = Number(process.env.PORT) || 3000;

export const MAX_MESSAGES_PER_SECOND = 20;

export const BROADCAST_THROTTLE_MS = 80;

export const VIDEO_CACHE_SECONDS = 86400;

export const HEARTBEAT_INTERVAL_MS = 30000;

/** After each server ping, a client that has not answered within this time is dropped. */
export const PONG_TIMEOUT_MS = 10000;
