import { GoogleLogin } from '@react-oauth/google';
import { ArrowLeft } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import useGoogleSignIn from './useGoogleSignIn';
import './LoginPage.css';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function LoginPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const postLoginPath = location.state?.intent === 'teacher'
    ? '/teacher-access/request'
    : location.state?.from?.pathname || '/dashboard';
  const { error, submitting, handleSuccess, handleError } = useGoogleSignIn(postLoginPath);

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
          <div className="auth-loading-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      </main>
    );
  }
  if (user) return <Navigate to={postLoginPath} replace />;

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <Link className="login-back" to="/">
          <ArrowLeft aria-hidden="true" size={16} /> Back to home
        </Link>
        <p className="login-eyebrow">LEARNING INTELLIGENCE ENGINE</p>
        <h1 id="login-title">Welcome to LIE</h1>
        <p className="login-description">
          Sign in with Google to continue your learning journey.
        </p>
        {location.state?.intent === 'teacher' && (
          <p className="login-role-note">
            After signing in, you can send a teacher access request to the LIE administrator.
          </p>
        )}

        {googleClientId ? (
          <div className="google-login-control">
            <GoogleLogin
              onSuccess={handleSuccess}
              onError={handleError}
              useOneTap={false}
              text="continue_with"
              width="320"
            />
            {submitting && <p className="login-message" role="status">Signing you in…</p>}
          </div>
        ) : (
          <p className="login-message login-message--setup" role="status">
            Google sign-in is not configured. Set <code>VITE_GOOGLE_CLIENT_ID</code> in
            <code> frontend/.env</code> and <code>GOOGLE_CLIENT_ID</code> in
            <code> backend/.env</code>.
          </p>
        )}

        {error && <p className="login-message login-message--error" role="alert">{error}</p>}
        <p className="login-role-note">
          New accounts start as students. Teacher access is provisioned by an administrator.
        </p>
      </section>
    </main>
  );
}
