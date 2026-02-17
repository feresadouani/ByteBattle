import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import CompetitionPage from './pages/CompetitionPage';
import BattleArena from './pages/BattleArena';
import ProfilePage from './pages/ProfilePage';

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardProjects = lazy(() => import('./pages/DashboardProjects'));
const DashboardUsers = lazy(() => import('./pages/DashboardUsers'));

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
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
