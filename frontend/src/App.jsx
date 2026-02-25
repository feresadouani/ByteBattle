import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignUpPage = lazy(() => import('./pages/SignUpPage'));
const CompetitionPage = lazy(() => import('./pages/CompetitionPage'));
const BattleArena = lazy(() => import('./pages/BattleArena'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SoloModePage = lazy(() => import('./pages/SoloModePage'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const QueueModePage = lazy(() => import('./pages/QueueModePage'));
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardProjects = lazy(() => import('./pages/DashboardProjects'));
const DashboardUsers = lazy(() => import('./pages/DashboardUsers'));
const DashboardChallenges = lazy(() => import('./pages/DashboardChallenges'));
const DashboardLanguages = lazy(() => import('./pages/DashboardLanguages'));
const DashboardRanks = lazy(() => import('./pages/DashboardRanks'));

const PageFallback = () => (
  <div className="d-flex justify-content-center align-items-center min-vh-100" role="status" aria-label="Loading">
    <span className="sr-only">Loading...</span>
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/competitions" element={<CompetitionPage />} />
          <Route path="/battle/:id" element={<BattleArena />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/mode/solo" element={<SoloModePage />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/mode/queue" element={<QueueModePage />} />
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardProjects />} />
            <Route path="projects" element={<DashboardProjects />} />
            <Route path="users" element={<DashboardUsers />} />
            <Route path="challenges" element={<DashboardChallenges />} />
            <Route path="languages" element={<DashboardLanguages />} />
            <Route path="ranks" element={<DashboardRanks />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
