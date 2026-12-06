import { GoogleOAuthProvider } from '@react-oauth/google';
import AppRouter from './routes/AppRouter';
import { AuthProvider } from './features/auth/AuthContext';

export default function App() {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const app = (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );

  return clientId
    ? <GoogleOAuthProvider clientId={clientId}>{app}</GoogleOAuthProvider>
    : app;
}
