import axios from "axios";
import { api } from "./api";
import { ApiError } from "./auth-types";
import type {
  ApiEnvelope,
  ApiErrorBody,
  AuthResponse,
  LoginInput,
  RegisterInput,
} from "./auth-types";

function toApiError(error: unknown): ApiError { 
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data;
    if (body?.error) {
      return new ApiError(
        body.error.code,
        body.error.message,
        error.response?.status ?? 0,
        body.error.details,
      );
    }
  }

  return new ApiError(
    "NETWORK_ERROR",
    "Unable to reach the server. Please try again.",
    0,
  );
}

async function unwrap<T>( 
  request: Promise<{ data: ApiEnvelope<T> }>,
): Promise<T> {
  try {
    const response = await request;
    return response.data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export function register(input: RegisterInput): Promise<AuthResponse> {
  return unwrap(
    api.post<ApiEnvelope<AuthResponse>>("/auth/register", input, {
      skipAuthRefresh: true,
    }),
  );
}

export function login(input: LoginInput): Promise<AuthResponse> {
  return unwrap(
    api.post<ApiEnvelope<AuthResponse>>("/auth/login", input, {
      skipAuthRefresh: true,
    }),
  );
}

export async function logout(): Promise<void> {
  try {
    await api.post("/auth/logout", undefined, { skipAuthRefresh: true });
  } catch {
    // Best-effort: the caller clears the in-memory session either way.
  }
}