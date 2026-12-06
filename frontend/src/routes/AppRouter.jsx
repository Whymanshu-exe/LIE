import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardPage from '../features/dashboard/DashboardPage';
import LandingPage from '../features/landing/LandingPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
