import {lazy, Suspense} from 'react';
import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {AuthProvider} from './context/AuthContext';
import {ToastProvider} from './context/ToastContext';
import {ProtectedRoute} from './components/layout/ProtectedRoute';
import {ErrorBoundary} from './components/layout/ErrorBoundary';
import {OfflineBanner} from './components/layout/OfflineBanner';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({default: m.LandingPage})),
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({default: m.SignupPage})),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({default: m.LoginPage})),
);
const VolunteerHomePage = lazy(() =>
  import('./pages/VolunteerHomePage').then((m) => ({default: m.VolunteerHomePage})),
);
const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({default: m.ExplorePage})),
);
const SavedEventsPage = lazy(() =>
  import('./pages/SavedEventsPage').then((m) => ({default: m.SavedEventsPage})),
);
const MyApplicationsPage = lazy(() =>
  import('./pages/MyApplicationsPage').then((m) => ({default: m.MyApplicationsPage})),
);
const EventDetailPage = lazy(() =>
  import('./pages/EventDetailPage').then((m) => ({default: m.EventDetailPage})),
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({default: m.OnboardingPage})),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({default: m.ProfilePage})),
);
const CoordinatorDashboardPage = lazy(() =>
  import('./pages/CoordinatorDashboardPage').then((m) => ({default: m.CoordinatorDashboardPage})),
);
const CoordinatorEventsPage = lazy(() =>
  import('./pages/CoordinatorEventsPage').then((m) => ({default: m.CoordinatorEventsPage})),
);
const CoordinatorEventFormPage = lazy(() =>
  import('./pages/CoordinatorEventFormPage').then((m) => ({default: m.CoordinatorEventFormPage})),
);
const CoordinatorApplicantsPage = lazy(() =>
  import('./pages/CoordinatorApplicantsPage').then((m) => ({default: m.CoordinatorApplicantsPage})),
);
const OrganisationPage = lazy(() =>
  import('./pages/OrganisationPage').then((m) => ({default: m.OrganisationPage})),
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({default: m.NotificationsPage})),
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({default: m.MessagesPage})),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({default: m.SettingsPage})),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({default: m.NotFoundPage})),
);

function RouteLoadingFallback() {
  return (
    <div
      className="min-h-screen bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] px-4 md:px-8 pt-6"
      role="status"
      aria-label="Loading page"
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-6 animate-pulse">
        <div className="h-14 rounded-full bg-white/15" />
        <div className="h-10 w-64 rounded-2xl bg-white/15 mt-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-44 rounded-3xl bg-white/10" />
          <div className="h-44 rounded-3xl bg-white/10" />
          <div className="h-44 rounded-3xl bg-white/10" />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <OfflineBanner />
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/login" element={<LoginPage />} />

                <Route
                  path="/home"
                  element={
                    <ProtectedRoute allowedRole="volunteer">
                      <VolunteerHomePage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/explore"
                  element={
                    <ProtectedRoute allowedRole="volunteer">
                      <ExplorePage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/saved"
                  element={
                    <ProtectedRoute allowedRole="volunteer">
                      <SavedEventsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/my-applications"
                  element={
                    <ProtectedRoute allowedRole="volunteer">
                      <MyApplicationsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/events/:id"
                  element={
                    <ProtectedRoute>
                      <EventDetailPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute allowedRole="volunteer">
                      <OnboardingPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute allowedRole="volunteer">
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute allowedRole="coordinator">
                      <CoordinatorDashboardPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/my-events"
                  element={
                    <ProtectedRoute allowedRole="coordinator">
                      <CoordinatorEventsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/my-events/new"
                  element={
                    <ProtectedRoute allowedRole="coordinator">
                      <CoordinatorEventFormPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/my-events/:id/edit"
                  element={
                    <ProtectedRoute allowedRole="coordinator">
                      <CoordinatorEventFormPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/my-events/:id/applicants"
                  element={
                    <ProtectedRoute allowedRole="coordinator">
                      <CoordinatorApplicantsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/organisation"
                  element={
                    <ProtectedRoute allowedRole="coordinator">
                      <OrganisationPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/messages"
                  element={
                    <ProtectedRoute>
                      <MessagesPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
