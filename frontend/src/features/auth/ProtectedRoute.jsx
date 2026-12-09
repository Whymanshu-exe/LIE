import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import './LoginPage.css';

export default function ProtectedRoute({ children }) {
  const { user, loading, sessionError } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="auth-loading" role="status" aria-live="polite" aria-busy="true">
        <section className="auth-loading-card" aria-label="Loading session">
          <div className="auth-loading-brand">
            <span className="brand-mark" aria-hidden="true">LIE</span>
            <p className="login-eyebrow">LEARNING INTELLIGENCE ENGINE</p>
          </div>
          <h1>Checking your session</h1>
          <p className="login-description">Getting your account ready…</p>
          <div className="auth-loading-bar" aria-hidden="true">
            <span className="auth-loading-bar-fill" />
          </div>
        </section>
      </main>
    );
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
