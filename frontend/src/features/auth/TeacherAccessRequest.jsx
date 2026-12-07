import { useEffect, useState } from 'react';
import api from '../../lib/api';

export default function TeacherAccessRequest() {
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/v1/teacher-access/me')
      .then(({ data }) => {
        if (active) setRequest(data.data.request);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load your request status.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function submitRequest(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/v1/teacher-access/requests', {
        message: message.trim() || undefined
      });
      setRequest(data.data.request);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not submit your request.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p role="status">Checking teacher access request…</p>;

  return (
    <section className="workspace-panel" aria-labelledby="teacher-access-title">
      <div className="workspace-panel__heading">
        <div>
          <p className="workspace-eyebrow">TEACHER ACCESS</p>
          <h2 id="teacher-access-title">Want to teach on LIE?</h2>
        </div>
      </div>
      {request?.status === 'PENDING' ? (
        <p className="workspace-notice" role="status">
          Your request is awaiting administrator review.
        </p>
      ) : request?.status === 'APPROVED' ? (
        <p className="workspace-notice" role="status">
          Your request was approved. Refresh or sign in again to activate your teacher workspace.
        </p>
      ) : (
        <form className="workspace-form" onSubmit={submitRequest}>
          <p>
            Send a request to the LIE administrator. Teacher access is granted after approval.
          </p>
          <label htmlFor="teacher-request-message">What will you teach? (optional)</label>
          <textarea
            id="teacher-request-message"
            maxLength={1000}
            onChange={(event) => setMessage(event.target.value)}
            rows={3}
            value={message}
          />
          <button className="workspace-button" disabled={submitting} type="submit">
            {submitting ? 'Sending request…' : request?.status === 'REJECTED' ? 'Request again' : 'Request teacher access'}
          </button>
        </form>
      )}
      {error && <p className="workspace-error" role="alert">{error}</p>}
    </section>
  );
}
