import { AxiosError, AxiosHeaders } from 'axios';

import { getApiErrorMessage, normalizeApiError } from '@shared/api';

function makeAxiosError(status: number | null, data?: unknown, code?: string) {
  const config = { headers: new AxiosHeaders() } as never;
  const request = {} as never;
  const response =
    status === null
      ? undefined
      : ({
          status,
          statusText: '',
          headers: {},
          config,
          data,
        } as never);

  const error = new AxiosError(
    'boom',
    code,
    config,
    request,
    response,
  );
  return error;
}

describe('normalizeApiError', () => {
  it('classifies network errors when no response is present', () => {
    const err = makeAxiosError(null);
    const result = normalizeApiError(err);
    expect(result.kind).toBe('network');
    expect(result.status).toBeNull();
  });

  it('classifies timeouts by ECONNABORTED', () => {
    const err = makeAxiosError(null, undefined, 'ECONNABORTED');
    const result = normalizeApiError(err);
    expect(result.kind).toBe('timeout');
  });

  it('surfaces message from Laravel-style body', () => {
    const err = makeAxiosError(422, {
      message: 'Validation failed',
      errors: { email: ['Email is required'] },
    });
    const result = normalizeApiError(err);
    expect(result.kind).toBe('validation');
    expect(result.status).toBe(422);
    expect(result.message).toBe('Validation failed');
    expect(result.fieldErrors?.email?.[0]).toBe('Email is required');
  });

  it('falls back to first field error when message is missing', () => {
    const err = makeAxiosError(422, {
      errors: { password: ['Password too short'] },
    });
    expect(normalizeApiError(err).message).toBe('Password too short');
  });

  it('maps common statuses to kinds', () => {
    expect(normalizeApiError(makeAxiosError(401)).kind).toBe('unauthorized');
    expect(normalizeApiError(makeAxiosError(403)).kind).toBe('forbidden');
    expect(normalizeApiError(makeAxiosError(404)).kind).toBe('not_found');
    expect(normalizeApiError(makeAxiosError(500)).kind).toBe('server');
  });

  it('returns fallback for non-axios errors', () => {
    expect(normalizeApiError(new Error('nope'), 'Fallback').message).toBe(
      'Fallback',
    );
    expect(getApiErrorMessage('not an error', 'Fallback')).toBe('Fallback');
  });
});
