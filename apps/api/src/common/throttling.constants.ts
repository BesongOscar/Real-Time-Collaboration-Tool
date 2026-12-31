export const THROTTLE_TTL_MS = 60000;
export const THROTTLE_DEFAULT_LIMIT = 100;

export const AUTH_THROTTLE = {
  login: { default: { limit: 5, ttl: THROTTLE_TTL_MS } },
  register: { default: { limit: 5, ttl: THROTTLE_TTL_MS } },
  refresh: { default: { limit: 30, ttl: THROTTLE_TTL_MS } },
  inviteJoin: { default: { limit: 5, ttl: THROTTLE_TTL_MS } },
} as const;
