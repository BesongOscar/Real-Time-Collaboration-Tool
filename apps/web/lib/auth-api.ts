import { api } from './api';
import { unwrap } from './api-utils';
import type { ApiEnvelope, AuthResponse, LoginInput, RegisterInput } from './auth-types';

export function register(input: RegisterInput): Promise<AuthResponse> {  // This function takes a RegisterInput object and sends a POST request to the '/auth/register' endpoint of the API. It uses the unwrap function to handle the response and return the AuthResponse data. The skipAuthRefresh option is set to true to prevent automatic token refresh during registration.
  return unwrap(api.post<ApiEnvelope<AuthResponse>>('/auth/register', input, { skipAuthRefresh: true }));
}

export function login(input: LoginInput): Promise<AuthResponse> {  // This function takes a LoginInput object and sends a POST request to the '/auth/login' endpoint of the API. It uses the unwrap function to handle the response and return the AuthResponse data. The skipAuthRefresh option is set to true to prevent automatic token refresh during login.
  return unwrap(api.post<ApiEnvelope<AuthResponse>>('/auth/login', input, { skipAuthRefresh: true }));
}

export async function logout(): Promise<void> {  // This function sends a POST request to the '/auth/logout' endpoint of the API to log out the user. The skipAuthRefresh option is set to true to prevent automatic token refresh during logout. If the request fails, it catches the error and does nothing, allowing the caller to clear the in-memory session regardless of the API response.
  try {
    await api.post('/auth/logout', undefined, { skipAuthRefresh: true });
  } catch {
    // Best-effort: the caller clears the in-memory session either way.
  }
}