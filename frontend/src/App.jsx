import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import CompetitionPage from './pages/CompetitionPage';
import BattleArena from './pages/BattleArena';
import ProfilePage from './pages/ProfilePage';
import SoloModePage from './pages/SoloModePage';
import Leaderboard from './pages/Leaderboard';
import QueueModePage from './pages/QueueModePage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import VerifyCodePage from './pages/VerifyCodePage';
import ResetPasswordPage from './pages/ResetPasswordPage';

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardProjects = lazy(() => import('./pages/DashboardProjects'));
const DashboardUsers = lazy(() => import('./pages/DashboardUsers'));
const DashboardChallenges = lazy(() => import('./pages/DashboardChallenges'));
const DashboardLanguages = lazy(() => import('./pages/DashboardLanguages'));
const DashboardRanks = lazy(() => import('./pages/DashboardRanks'));

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/competitions" element={<CompetitionPage />} />
        <Route path="/battle/:id" element={<BattleArena />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/verify-code" element={<VerifyCodePage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/mode/solo" element={<SoloModePage />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/mode/queue" element={<QueueModePage />} />
        <Route
          path="/dashboard"
          element={
            <Suspense fallback={<div className="d-flex justify-content-center align-items-center min-vh-100">Loading...</div>}>
              <DashboardLayout />
            </Suspense>
          }

        >
          <Route index element={<DashboardProjects />} />
          <Route path="projects" element={<DashboardProjects />} />
          <Route path="users" element={<DashboardUsers />} />
          <Route path="challenges" element={<DashboardChallenges />} />
          <Route path="languages" element={<DashboardLanguages />} />
          <Route path="ranks" element={<DashboardRanks />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
