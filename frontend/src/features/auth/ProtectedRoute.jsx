import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, loading, sessionError } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main className="auth-loading" role="status">Checking your session…</main>;
  }

  if (sessionError) {
    return (
      <main className="auth-loading" role="alert">
        Could not verify your session: {sessionError}
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
