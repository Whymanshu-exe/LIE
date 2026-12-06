import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

export default function useGoogleSignIn(redirectTo = '/dashboard') {
  const { signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSuccess = useCallback(async (response) => {
    if (!response.credential) {
      setError('Google did not return a sign-in credential. Please try again.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await signInWithGoogle(response.credential);
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [navigate, redirectTo, signInWithGoogle]);

  const handleError = useCallback(() => {
    setError('Google sign-in was cancelled or could not start.');
  }, []);

  return { error, submitting, handleSuccess, handleError };
}
