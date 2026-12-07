import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import api from '../../lib/api';
import '../dashboard/LearningWorkspace.css';

export default function TeacherAccessAdminPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [workingId, setWorkingId] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/v1/teacher-access/requests', {
        params: { status: 'PENDING' }
      });
      setRequests(data.data.requests);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load teacher access requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  async function resolveRequest(requestId, decision) {
    setWorkingId(requestId);
    setError('');
    try {
      await api.patch(`/v1/teacher-access/requests/${requestId}`, { decision });
      setRequests((current) => current.filter((request) => request.id !== requestId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update this request.');
    } finally {
      setWorkingId('');
    }
  }

  if (!user.isAdmin) return <Navigate to="/dashboard" replace />;

  return (
    <main className="learning-page">
      <header className="learning-header">
        <Link className="learning-brand" to="/dashboard">LIE <span>Administrator</span></Link>
        <Link className="workspace-button workspace-button--secondary" to="/dashboard">Back to dashboard</Link>
      </header>
      <section className="learning-content">
        <p className="workspace-eyebrow">ACCESS MANAGEMENT</p>
        <h1>Teacher access requests</h1>
        <p>Review requests from verified LIE accounts. Approval immediately enables teacher permissions.</p>
        {error && (
          <div className="workspace-error" role="alert">
            <p>{error}</p>
            <button className="workspace-button workspace-button--secondary" onClick={loadRequests} type="button">
              Retry
            </button>
          </div>
        )}
        {loading ? (
          <p role="status">Loading requests…</p>
        ) : error ? null : requests.length === 0 ? (
          <p className="workspace-empty">There are no pending requests.</p>
        ) : (
          <div className="request-list">
            {requests.map((request) => (
              <article className="request-card" key={request.id}>
                <div>
                  <h2>{request.user.name}</h2>
                  <p>{request.user.email}</p>
                  {request.message && <p>{request.message}</p>}
                  <small>Requested {new Date(request.createdAt).toLocaleString()}</small>
                </div>
                <div className="request-card__actions">
                  <button
                    className="workspace-button"
                    disabled={workingId === request.id}
                    onClick={() => resolveRequest(request.id, 'APPROVED')}
                    type="button"
                  >
                    Approve
                  </button>
                  <button
                    className="workspace-button workspace-button--secondary"
                    disabled={workingId === request.id}
                    onClick={() => resolveRequest(request.id, 'REJECTED')}
                    type="button"
                  >
                    Decline
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
