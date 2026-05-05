/**
 * Where to send the user after a successful login or signup.
 * @param {{ role?: string } | null | undefined} me - user from /auth/me
 * @param {import('react-router-dom').Location | null | undefined} from - preserved location from RequireAuth
 * @returns {string}
 */
export function resolvePostLoginRedirect(me, from) {
  const path = from?.pathname || '';
  const suffix = `${from?.search || ''}${from?.hash || ''}`;

  if (!path || path === '/login' || path === '/signup') {
    return me?.role === 'ADMIN' ? '/dashboard' : '/';
  }

  if (path.startsWith('/dashboard') && me?.role !== 'ADMIN') {
    return '/';
  }

  return `${path}${suffix}`;
}
