import { useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';

const ACTIVE_COMPETITION_KEY = 'loc_active_competition_id';

/**
 * Keeps sessionStorage in sync with the server so BattleArena can detect an active match.
 * Does not redirect: authenticated users can navigate the rest of the app freely.
 */
export default function ActiveCompetitionGuard() {
  const { user, loading } = useAuth();
  const requestInFlightRef = useRef(false);

  useEffect(() => {
    if (loading || !user) {
      sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
      return;
    }

    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;

    axios
      .get(`${API_BASE_URL}/competitions/my/active`, { withCredentials: true })
      .then(({ data }) => {
        const activeId = data?._id ? String(data._id) : null;
        if (!activeId) {
          sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
          return;
        }
        sessionStorage.setItem(ACTIVE_COMPETITION_KEY, activeId);
      })
      .catch(() => {
        // Non-blocking: if API check fails we keep current route.
      })
      .finally(() => {
        requestInFlightRef.current = false;
      });
  }, [loading, user]);

  return null;
}
