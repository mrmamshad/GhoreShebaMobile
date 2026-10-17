import { isAxiosError } from 'axios';
import type { AxiosError } from 'axios';

import type { ApiError } from '@app-types/api';

export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'server'
  | 'unknown';

export interface NormalizedApiError {
  kind: ApiErrorKind;
  status: number | null;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

const DEFAULT_MESSAGE = 'Something went wrong. Please try again.';

function pickMessage(data: ApiError | undefined, fallback: string): string {
  if (!data) {
    return fallback;
  }

  if (data.message) {
    return data.message;
  }

  const firstError = data.errors
    ? Object.values(data.errors).find(messages => messages.length > 0)?.[0]
    : undefined;

  return firstError ?? fallback;
}

function classifyByStatus(status: number | null): ApiErrorKind {
  if (status === null) {
    return 'network';
  }
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 422) {
    return 'validation';
  }
  if (status >= 500) {
    return 'server';
  }
  return 'unknown';
}

export function normalizeApiError(
  error: unknown,
  fallbackMessage: string = DEFAULT_MESSAGE,
): NormalizedApiError {
  if (!isAxiosError<ApiError>(error)) {
    return {
      kind: 'unknown',
      status: null,
      message: fallbackMessage,
    };
  }

  const axiosError: AxiosError<ApiError> = error;
  const status = axiosError.response?.status ?? null;

  if (axiosError.code === 'ECONNABORTED') {
    return {
      kind: 'timeout',
      status,
      message: 'The request timed out. Please check your connection.',
    };
  }

  const kind = classifyByStatus(status);
  const message = pickMessage(axiosError.response?.data, fallbackMessage);

  return {
    kind,
    status,
    message,
    fieldErrors: axiosError.response?.data?.errors,
  };
}

export function getApiErrorMessage(
  error: unknown,
  fallbackMessage: string = DEFAULT_MESSAGE,
): string {
  return normalizeApiError(error, fallbackMessage).message;
}
