import axios from 'axios';
import { ApiError } from './auth-types';
import type { ApiEnvelope, ApiErrorBody } from './auth-types';

export function toApiError(error: unknown): ApiError {   //ApiError is a custom error class that represents errors returned from the API. This function takes an unknown error and attempts to convert it into an ApiError instance.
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

  return new ApiError('NETWORK_ERROR', 'Unable to reach the server. Please try again.', 0);
}

export async function unwrap<T>(request: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {  // This function takes a promise that resolves to an Axios response containing an ApiEnvelope<T> and returns the data property of the envelope. If the request fails, it throws an ApiError using the toApiError function.
  try {
    const response = await request;
    return response.data.data;
  } catch (error) {
    throw toApiError(error);
  }
}