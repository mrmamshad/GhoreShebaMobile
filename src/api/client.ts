import axios from 'axios';

import { env } from '@app-config';
import { sessionEvents } from '@shared/api/sessionEvents';
import { tokenStorage } from '@shared/api/tokenStorage';

export const TOKEN_KEY = env.tokenStorageKey;

const REQUEST_ID_HEADER = 'X-Request-Id';

function createRequestId(): string {
  const random = Math.random().toString(16).slice(2, 10);
  return `${Date.now().toString(16)}-${random}`;
}

const client = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeoutMs,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

client.interceptors.request.use(async config => {
  const token = await tokenStorage.get();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (!config.headers[REQUEST_ID_HEADER]) {
    config.headers[REQUEST_ID_HEADER] = createRequestId();
  }

  return config;
});

client.interceptors.response.use(
  response => response,
  async error => {
    const status = error?.response?.status;

    if (status === 401) {
      await tokenStorage.clear();
      sessionEvents.emitSessionExpired();
    }

    return Promise.reject(error);
  },
);

export { client };
