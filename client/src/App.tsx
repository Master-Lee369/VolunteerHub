import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AuthProvider} from './context/AuthContext';
import {ToastProvider} from './context/ToastContext';
import {ProtectedRoute} from './components/layout/ProtectedRoute';
import {LandingPage} from './pages/LandingPage';
import {SignupPage} from './pages/SignupPage';
import {LoginPage} from './pages/LoginPage';
import {VolunteerHomePage} from './pages/VolunteerHomePage';
import {OnboardingPage} from './pages/OnboardingPage';
import {ProfilePage} from './pages/ProfilePage';
import {CoordinatorDashboardPage} from './pages/CoordinatorDashboardPage';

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

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
