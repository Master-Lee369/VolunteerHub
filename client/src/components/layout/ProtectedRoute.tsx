import type {ReactNode} from 'react';
import {Navigate} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext';
import type {UserRole} from '../../types';

interface ProtectedRouteProps {
  allowedRole?: UserRole;
  children: ReactNode;
}

/**
 * Route guard enforcing authentication and optional role separation.
 * Sends unauthenticated visitors to /login and wrong-role users to their own workspace.
 */
export function ProtectedRoute({allowedRole, children}: ProtectedRouteProps) {
  const {user, isAuthenticated, isLoading} = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] px-4">
        <div
          role="status"
          aria-live="polite"
          className="rounded-full bg-white/[0.08] border border-white/15 backdrop-blur-md px-6 py-3 flex items-center gap-3 text-white shadow-lg"
        >
          <span
            className="w-4 h-4 rounded-full border-2 border-[#38BDF8] border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <span className="font-label text-sm font-medium text-[#E2ECFF]">
            Restoring your session...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'coordinator' ? '/dashboard' : '/home'} replace />;
  }

  return <>{children}</>;
}
