import axios from 'axios';

/**
 * URL du backend (`.env` : BACKEND_URL — préfixe exposé par Vite, voir vite.config.js).
 * Pas de slash final.
 */
function normalizeBackendUrl(raw) {
  return (raw?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
}

export const API_BASE_URL = normalizeBackendUrl(import.meta.env.BACKEND_URL);

axios.defaults.withCredentials = true;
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
