import type { CookieOptions, Response } from "express";
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
} from "./auth.constants";

export interface RefreshCookieConfig {
  secure: boolean;
  domain?: string;
  maxAgeMs: number;
}

function baseOptions(config: RefreshCookieConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.secure,
    sameSite: "strict",
    path: REFRESH_COOKIE_PATH,
    ...(config.domain ? { domain: config.domain } : {}),
  };
}

export function setRefreshCookie(
  res: Response,
  token: string,
  config: RefreshCookieConfig,
): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...baseOptions(config),
    maxAge: config.maxAgeMs,
  });
}

export function clearRefreshCookie(
  res: Response,
  config: RefreshCookieConfig,
): void {
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions(config));
}