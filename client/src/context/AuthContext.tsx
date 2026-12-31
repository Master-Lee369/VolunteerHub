import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import {useNavigate} from 'react-router-dom';
import {ApiError, apiRequest, UNAUTHORIZED_EVENT} from '../lib/api';
import type {AuthResponse, User, UserRole} from '../types';

const TOKEN_STORAGE_KEY = 'vh_auth_token';
export const SESSION_MESSAGE_KEY = 'vh_session_message';

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(nextToken: string | null): void {
  try {
    if (nextToken) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors (e.g. strict private browsing modes)
  }
}

interface RegisterParams {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  organisationName?: string;
}

interface UpdateProfileParams {
  name?: string;
  organisationName?: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{user: User; token: string}>;
  register: (params: RegisterParams) => Promise<{user: User; token: string}>;
  logout: () => void;
  refreshMe: () => Promise<User | null>;
  updateProfile: (params: UpdateProfileParams) => Promise<User>;
  patchUser: (partial: Partial<Pick<User, 'name' | 'avatar' | 'organisationName'>>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Holds authentication state and persists the Bearer JWT in localStorage so
 * users stay signed in across page reloads via GET /api/auth/me.
 */
export function AuthProvider({children}: {children: ReactNode}) {
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(readStoredToken()));

  useEffect(() => {
    const handleUnauthorized = (event: Event) => {
      const custom = event as CustomEvent<{message?: string}>;
      const reason =
        custom.detail?.message || 'Your session expired. Please log in again.';
      writeStoredToken(null);
      setToken(null);
      setUser(null);
      try {
        window.sessionStorage.setItem(SESSION_MESSAGE_KEY, reason);
      } catch {
        // Ignore storage access errors
      }
      navigate('/login', {replace: true, state: {sessionMessage: reason}});
    };

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [navigate]);

  useEffect(() => {
    const storedToken = readStoredToken();
    if (!storedToken) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    apiRequest<{user: User}>('/api/auth/me', {token: storedToken})
      .then((res) => {
        if (cancelled) return;
        setToken(storedToken);
        setUser(res.user);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          writeStoredToken(null);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<{user: User; token: string}> => {
      const res = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: {email, password},
      });
      writeStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      return {user: res.user, token: res.token};
    },
    [],
  );

  const register = useCallback(
    async (params: RegisterParams): Promise<{user: User; token: string}> => {
      const res = await apiRequest<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: params,
      });
      writeStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      return {user: res.user, token: res.token};
    },
    [],
  );

  const logout = useCallback(() => {
    writeStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async (): Promise<User | null> => {
    if (!token) {
      return null;
    }
    try {
      const res = await apiRequest<{user: User}>('/api/auth/me', {token});
      setUser(res.user);
      return res.user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        writeStoredToken(null);
        setToken(null);
        setUser(null);
      }
      return null;
    }
  }, [token]);

  const updateProfile = useCallback(
    async (params: UpdateProfileParams): Promise<User> => {
      if (!token) {
        throw new Error('You must be signed in to update your profile.');
      }
      const res = await apiRequest<{user: User}>('/api/auth/me', {
        method: 'PATCH',
        token,
        body: params,
      });
      setUser(res.user);
      return res.user;
    },
    [token],
  );

  const patchUser = useCallback(
    (partial: Partial<Pick<User, 'name' | 'avatar' | 'organisationName'>>) => {
      setUser((prev) => (prev ? {...prev, ...partial} : prev));
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        login,
        register,
        logout,
        refreshMe,
        updateProfile,
        patchUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
