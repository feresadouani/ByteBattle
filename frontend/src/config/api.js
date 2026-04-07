import axios from 'axios';

/** Cookies de session (JWT) en cross-origin (front ≠ BACKEND_URL). */
axios.defaults.withCredentials = true;

/**
 * URL du backend (lue depuis .env : BACKEND_URL, via vite envPrefix BACKEND_).
 * Pas de slash final pour éviter les // dans les chemins.
 */
function normalizeBackendUrl(raw) {
  const defaultBackend = import.meta.env.DEV
    ? 'http://localhost:3000'
    : 'https://nestjs-backend-60sm.onrender.com';
  const base = (raw?.trim() || defaultBackend).replace(/\/+$/, '');
  return base;
}

export const API_BASE_URL = normalizeBackendUrl(import.meta.env.BACKEND_URL);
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
