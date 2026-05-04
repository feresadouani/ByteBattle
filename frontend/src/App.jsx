import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import ActiveCompetitionGuard from './components/ActiveCompetitionGuard';
import RequireAuth from './components/RequireAuth';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignUpPage = lazy(() => import('./pages/SignUpPage'));
const CompetitionPage = lazy(() => import('./pages/CompetitionPage'));
const BattleArena = lazy(() => import('./pages/BattleArena'));
const SoloArena = lazy(() => import('./pages/SoloArena'));
const SoloStageArena = lazy(() => import('./pages/SoloStageArena'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SoloModePage = lazy(() => import('./pages/SoloModePage'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const QueueModePage = lazy(() => import('./pages/QueueModePage'));
const ChallengesPathPage = lazy(() => import('./pages/ChallengesPathPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const SupportCreateTicketPage = lazy(() => import('./pages/SupportCreateTicketPage'));
const SupportMyTicketsPage = lazy(() => import('./pages/SupportMyTicketsPage'));
const SupportTicketPage = lazy(() => import('./pages/SupportTicketPage'));
const SupportIncomingTicketsPage = lazy(() => import('./pages/SupportIncomingTicketsPage'));
const ProjectReviewPage = lazy(() => import('./pages/ProjectReviewPage'));
const HackathonsPage = lazy(() => import('./pages/HackathonsPage'));
const DashboardHackathons = lazy(() => import('./pages/DashboardHackathons'));
const DashboardHackathonSubmissions = lazy(() => import('./pages/DashboardHackathonSubmissions'));
const AssistantChatPage = lazy(() => import('./pages/AssistantChatPage'));
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardProjects = lazy(() => import('./pages/DashboardProjects'));
const DashboardUsers = lazy(() => import('./pages/DashboardUsers'));
const DashboardChallenges = lazy(() => import('./pages/DashboardChallenges'));
const DashboardSoloStages = lazy(() => import('./pages/DashboardSoloStages'));
const DashboardLanguages = lazy(() => import('./pages/DashboardLanguages'));
const DashboardRanks = lazy(() => import('./pages/DashboardRanks'));
const DashboardSupport = lazy(() => import('./pages/DashboardSupport'));
const DashboardProjectReviews = lazy(() => import('./pages/DashboardProjectReviews'));
const DashboardProjectReviewDetail = lazy(() => import('./pages/DashboardProjectReviewDetail'));
const DashboardSupportTicket = lazy(() => import('./pages/DashboardSupportTicket'));
const DashboardPathLevels = lazy(() => import('./pages/DashboardPathLevels'));
const DashboardBadges = lazy(() => import('./pages/DashboardBadges'));
const DashboardAnalytics = lazy(() => import('./pages/DashboardAnalytics'));
const QuizSetupPage = lazy(() => import('./pages/QuizSetupPage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const QuizResultsPage = lazy(() => import('./pages/QuizResultsPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));

const PageFallback = () => (
  <div className="d-flex justify-content-center align-items-center min-vh-100" role="status" aria-label="Loading">
    <span className="sr-only">Loading...</span>
  </div>
);

function RedirectHackatonsDetail() {
  const { id } = useParams();
  return <Navigate to={`/hackathons/${id}`} replace />;
}

function App() {
  useEffect(() => {
    void import('./assets/css/style.css');
  }, []);

  return (
    <BrowserRouter>
      <ActiveCompetitionGuard />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/hackathons" element={<HackathonsPage />} />
          <Route path="/hackathons/:id" element={<HackathonsPage />} />
          <Route path="/hackatons" element={<Navigate to="/hackathons" replace />} />
          <Route path="/hackatons/:id" element={<RedirectHackatonsDetail />} />

          <Route element={<RequireAuth />}>
            <Route path="/competitions" element={<CompetitionPage />} />
            <Route path="/battle/:id" element={<BattleArena />} />
            <Route path="/solo/:id" element={<SoloArena />} />
            <Route path="/solo/stage/:id" element={<SoloStageArena />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/mode/solo" element={<SoloModePage />} />
            <Route path="/challenges" element={<ChallengesPathPage />} />
            <Route path="/mode/queue" element={<QueueModePage />} />
            <Route path="/quiz" element={<QuizSetupPage />} />
            <Route path="/quiz/results/:resultId" element={<QuizResultsPage />} />
            <Route path="/quiz/:quizId" element={<QuizPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/support/new" element={<SupportCreateTicketPage />} />
            <Route path="/support/my" element={<SupportMyTicketsPage />} />
            <Route path="/support/tickets/:id" element={<SupportTicketPage />} />
            <Route path="/support/incoming" element={<SupportIncomingTicketsPage />} />
            <Route path="/project-review" element={<ProjectReviewPage />} />
            <Route path="/assistant" element={<AssistantChatPage />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardProjects />} />
              <Route path="projects" element={<DashboardProjects />} />
              <Route path="users" element={<DashboardUsers />} />
              <Route path="challenges" element={<DashboardChallenges />} />
              <Route path="solo-stages" element={<DashboardSoloStages />} />
              <Route path="languages" element={<DashboardLanguages />} />
              <Route path="ranks" element={<DashboardRanks />} />
              <Route path="support" element={<DashboardSupport />} />
              <Route
                path="hackathons/:hackathonId/submissions"
                element={<DashboardHackathonSubmissions />}
              />
              <Route path="hackathons" element={<DashboardHackathons />} />
              <Route path="project-reviews" element={<DashboardProjectReviews />} />
              <Route path="project-reviews/:id" element={<DashboardProjectReviewDetail />} />
              <Route path="support/:id" element={<DashboardSupportTicket />} />
              <Route path="path-levels" element={<DashboardPathLevels />} />
              <Route path="badges" element={<DashboardBadges />} />
              <Route path="analytics" element={<DashboardAnalytics />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
