import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardPage from '../features/dashboard/DashboardPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
