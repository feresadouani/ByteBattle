import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';

const ACTIVE_COMPETITION_KEY = 'loc_active_competition_id';

function extractBattleId(pathname) {
  const match = pathname.match(/^\/battle\/([^/]+)$/);
  return match?.[1] || null;
}

export default function ActiveCompetitionGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requestInFlightRef = useRef(false);

  useEffect(() => {
    if (loading || !user) {
      sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
      return;
    }

    const currentBattleId = extractBattleId(location.pathname);
    const storedId = sessionStorage.getItem(ACTIVE_COMPETITION_KEY);

    // Fast local protection: if we already know an active battle, force user back to it.
    if (storedId && currentBattleId !== storedId) {
      navigate(`/battle/${storedId}`, { replace: true });
      return;
    }

    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;

    axios
      .get(`${API_BASE_URL}/competitions/my/active`, { withCredentials: true })
      .then(({ data }) => {
        const activeId = data?._id ? String(data._id) : null;
        const liveBattleId = extractBattleId(location.pathname);

        if (!activeId) {
          sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
          return;
        }

        sessionStorage.setItem(ACTIVE_COMPETITION_KEY, activeId);
        if (liveBattleId !== activeId) {
          navigate(`/battle/${activeId}`, { replace: true });
        }
      })
      .catch(() => {
        // Non-blocking: if API check fails we keep current route.
      })
      .finally(() => {
        requestInFlightRef.current = false;
      });
  }, [loading, user, location.pathname, navigate]);

  return null;
}
