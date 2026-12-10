import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, UserOut, TOKEN_KEY } from '@/lib/api';

// ─── Types ──────────────────────────────────────────────────────────────────
interface AuthContextType {
  user: UserOut | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserOut>;
  refreshUser: () => Promise<UserOut | null>;
  clearAuth: () => void;
  logout: () => void;
}

// ─── Context ─────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | undefined>(undefined);

function safeGetItem(key: string): string | null {
  try {
    return typeof localStorage?.getItem === 'function' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof localStorage?.setItem === 'function') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage failures in constrained test environments.
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof localStorage?.removeItem === 'function') {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage failures in constrained test environments.
  }
}

// ─── Provider ────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(() => {
    try {
      const cached = safeGetItem('invera_user_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Sync user state to localStorage cache
  useEffect(() => {
    if (user) {
      safeSetItem('invera_user_cache', JSON.stringify(user));
    } else {
      safeRemoveItem('invera_user_cache');
    }
  }, [user]);

  const clearAuth = useCallback(() => {
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
      return me;
    } catch (err) {
      const isUnauthorized = err && typeof err === 'object' && 'status' in err && err.status === 401;
      if (isUnauthorized) {
        setUser(null);
      } else {
        console.warn("Failed to load user info due to network/server error:", err);
      }
      return null;
    }
  }, []);

  /**
   * Khi mount: dọn token legacy trong localStorage rồi hỏi /auth/me (cookie httpOnly).
   * Chưa đăng nhập / phiên hết hạn → user = null.
   */
  useEffect(() => {
    safeRemoveItem(TOKEN_KEY);
    void refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  useEffect(() => {
    const syncUserFromDatabase = () => {
      if (!safeGetItem('invera_user_cache')) return;
      void refreshUser();
    };

    const handleFocus = () => {
      syncUserFromDatabase();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncUserFromDatabase();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    // Another tab logged out: it removed the user cache.
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'invera_user_cache' && !e.newValue) setUser(null);
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshUser]);

  /**
   * login: gọi POST /auth/login (BE đặt cookie) → fetch user info.
   * Throw error nếu sai email/password để caller hiển thị message.
   */
  const login = useCallback(async (email: string, password: string) => {
    await authApi.login(email, password);
    const me = await authApi.me();
    setUser(me);
    return me;
  }, []);

  /**
   * logout: xóa cookie phiên ở BE, reset user state, redirect về trang chủ.
   */
  const logout = useCallback(() => {
    authApi.logout().catch(() => undefined).finally(() => {
      setUser(null);
      safeRemoveItem('invera_user_cache');
      window.location.href = '/';
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        loading,
        login,
        refreshUser,
        clearAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAuthContext(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext phải được dùng bên trong <AuthProvider>');
  }
  return ctx;
}
