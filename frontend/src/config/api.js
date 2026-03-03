/**
 * URL du backend (lue depuis .env : BACKEND_URL).
 */
export const API_BASE_URL = import.meta.env.BACKEND_URL ?? 'http://localhost:3000';
export const DEFAULT_AVATAR_URL = `${API_BASE_URL}/public/img/default_user_icon.png`;

let defaultAvatarPreloaded = false;

/**
 * Preload the default avatar image once so the browser caches it.
 * Call this once at app startup to avoid repeated requests.
 */
export function preloadDefaultAvatar() {
  if (defaultAvatarPreloaded) return;
  defaultAvatarPreloaded = true;
  const img = new Image();
  img.src = DEFAULT_AVATAR_URL;
}
