import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../../lib/api';

const AuthContext = createContext(null);

function getErrorMessage(error) {
  return error.response?.data?.message || 'The request could not be completed.';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(null);

  useEffect(() => {
    let active = true;

    api.get('/v1/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.data.user);
      })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status !== 401) {
          setSessionError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async (credential) => {
    const { data } = await api.post('/v1/auth/google', { credential });
    setUser(data.data.user);
    setSessionError(null);
    return data.data.user;
  }, []);

  const signOut = useCallback(async () => {
    await api.post('/v1/auth/logout');
    setUser(null);
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    signInWithGoogle,
    signOut,
    updateUser
  }), [user, loading, sessionError, signInWithGoogle, signOut, updateUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
