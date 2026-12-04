import axios from "axios";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "./auth-store";
import type { ApiErrorBody, RefreshResponse } from "./auth-types";

const baseURL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1`;

export const api = axios.create({  // This code creates an instance of the Axios HTTP client with a base URL and credentials configuration. 
// The base URL is determined by the NEXT_PUBLIC_API_URL environment variable, defaulting to "http://localhost:4000/api/v1" if not set. 
// The withCredentials option is set to true, allowing the client to send cookies and authentication headers with requests. 
// This instance can be used throughout the application to make API calls with consistent configuration.
  baseURL,
  withCredentials: true,
});

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };  

const AUTH_ENDPOINTS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
];

function isAuthEndpoint(url: string | undefined): boolean { 
  return Boolean(
    url && AUTH_ENDPOINTS.some((endpoint) => url.endsWith(endpoint)),
  );
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token && !config.skipAuthRefresh) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

/**
 * Single-flight refresh. AuthGate and every 401 share this promise.
 */
export function refreshSession(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = api
      .post<{ success: true; data: RefreshResponse }>(
        "/auth/refresh",
        undefined,
        { skipAuthRefresh: true },
      )
      .then((response) => {
        const { user, accessToken } = response.data.data;
        useAuthStore.getState().setSession(user, accessToken);
        return accessToken;
      })
      .catch(() => {
        useAuthStore.getState().clearSession();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config as RetryableConfig | undefined;
    const status = error.response?.status;

    if (
      !config ||
      status !== 401 ||
      config._retry ||
      config.skipAuthRefresh ||
      isAuthEndpoint(config.url)
    ) {
      return Promise.reject(error);
    }

    config._retry = true;
    const token = await refreshSession();
    if (!token) return Promise.reject(error);

    config.headers.set("Authorization", `Bearer ${token}`);
    return api.request(config);
  },
);