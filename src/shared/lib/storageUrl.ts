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
  const cleanPath = path.replace(/^\/+/, '').replace(/^storage\//, '');
  return `${origin}/storage/${cleanPath}`;
}

export function getAvatarPath(
  user?: {
    avatar?: string | null;
    selfie_path?: string | null;
    avatar_pending_path?: string | null;
    selfie?: string | null;
    photo?: string | null;
    profile_photo_url?: string | null;
    image?: string | null;
    employee?: {
      avatar?: string | null;
      photo?: string | null;
      selfie?: string | null;
    } | null;
  } | null,
): string | null {
  if (!user) return null;
  return (
    user.avatar ||
    user.selfie_path ||
    user.avatar_pending_path ||
    user.selfie ||
    user.photo ||
    user.profile_photo_url ||
    user.image ||
    user.employee?.avatar ||
    user.employee?.photo ||
    user.employee?.selfie ||
    null
  );
}

