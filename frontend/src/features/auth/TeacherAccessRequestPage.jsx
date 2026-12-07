import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import TeacherAccessRequest from './TeacherAccessRequest';
import '../dashboard/LearningWorkspace.css';

export default function TeacherAccessRequestPage() {
  const { user } = useAuth();
  if (user.role !== 'STUDENT' || user.isAdmin) return <Navigate to="/dashboard" replace />;

  return (
    <main className="learning-page">
      <header className="learning-header">
        <Link className="learning-brand" to="/dashboard">LIE <span>Teacher access</span></Link>
        <Link className="workspace-button workspace-button--secondary" to="/dashboard">Back to student dashboard</Link>
      </header>
      <section className="learning-content">
        <p className="workspace-eyebrow">JOIN AS A TEACHER</p>
        <h1>Request teacher access</h1>
        <p className="learning-intro">The LIE administrator will review your request.</p>
        <TeacherAccessRequest />
      </section>
    </main>
  );
}
