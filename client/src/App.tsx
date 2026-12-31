import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AuthProvider} from './context/AuthContext';
import {ToastProvider} from './context/ToastContext';
import {ProtectedRoute} from './components/layout/ProtectedRoute';
import {LandingPage} from './pages/LandingPage';
import {SignupPage} from './pages/SignupPage';
import {LoginPage} from './pages/LoginPage';
import {VolunteerHomePage} from './pages/VolunteerHomePage';
import {ExplorePage} from './pages/ExplorePage';
import {SavedEventsPage} from './pages/SavedEventsPage';
import {MyApplicationsPage} from './pages/MyApplicationsPage';
import {EventDetailPage} from './pages/EventDetailPage';
import {OnboardingPage} from './pages/OnboardingPage';
import {ProfilePage} from './pages/ProfilePage';
import {CoordinatorDashboardPage} from './pages/CoordinatorDashboardPage';
import {CoordinatorEventsPage} from './pages/CoordinatorEventsPage';
import {CoordinatorEventFormPage} from './pages/CoordinatorEventFormPage';
import {CoordinatorApplicantsPage} from './pages/CoordinatorApplicantsPage';
import {OrganisationPage} from './pages/OrganisationPage';
import {NotificationsPage} from './pages/NotificationsPage';
import {MessagesPage} from './pages/MessagesPage';
import {SettingsPage} from './pages/SettingsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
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

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
