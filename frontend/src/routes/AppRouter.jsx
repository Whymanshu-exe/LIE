import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardPage from '../features/dashboard/DashboardPage';
import LandingPage from '../features/landing/LandingPage';
import LoginPage from '../features/auth/LoginPage';
import ProtectedRoute from '../features/auth/ProtectedRoute';
import TeacherAccessAdminPage from '../features/auth/TeacherAccessAdminPage';
import TeacherAccessRequestPage from '../features/auth/TeacherAccessRequestPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/dashboard"
          element={(
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/teacher-requests"
          element={(
            <ProtectedRoute>
              <TeacherAccessAdminPage />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/teacher-access/request"
          element={(
            <ProtectedRoute>
              <TeacherAccessRequestPage />
            </ProtectedRoute>
          )}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
