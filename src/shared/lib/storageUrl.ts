import { env } from '@app-config/env';

/**
 * Resolve a storage path the API returns (e.g. `avatars/21/x.jpg`) into a
 * URL the RN `<Image>` can load. The backend's own `url('storage/...')`
 * resolution uses APP_URL (127.0.0.1 on this box), which is unreachable
 * from a device/emulator, so we build the URL off the same base the app
 * already uses for API calls.
 *
 * `resolveLocalHost()` is only consulted inside env.ts — no need to
 * re-derive the host here.
 */
export function resolveStorageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  // API base ends in `/api` — strip it so the storage URL uses the origin.
  const origin = env.apiBaseUrl.replace(/\/api\/?$/, '');
  return `${origin}/storage/${path.replace(/^\/+/, '')}`;
}
