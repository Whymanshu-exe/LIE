import { useEffect, useState } from 'react';
import api from '../../lib/api';
import './BadgeGrid.css';

export default function BadgeDisplay() {
  const [badges, setBadges] = useState([]);
  const [newBadges, setNewBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data: check } = await api.post('/v1/badges/check');
        if (active) setNewBadges(check.data?.newlyAwarded || []);

        const { data } = await api.get('/v1/badges');
        if (active) setBadges(data.data || []);
      } catch (err) {
        if (active) setError(err.response?.data?.message || 'Could not load badges.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  if (loading) return <p role="status">Loading badges…</p>;
  if (error) return <p className="workspace-error" role="alert">{error}</p>;

  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <section className="workspace-panel badge-section" aria-labelledby="badges-title">
      <header className="student-quiz-library__heading">
        <div>
          <p className="workspace-eyebrow">ACHIEVEMENTS</p>
          <h1 id="badges-title">Badges</h1>
          <p>Earn badges by completing quizzes and keeping up a streak.</p>
        </div>
        <span className="student-quiz-library__count">{earnedCount}/{badges.length} EARNED</span>
      </header>

      {newBadges.length > 0 && (
        <p className="workspace-notice" role="status">
          New badge unlocked: {newBadges.map((b) => b.title).join(', ')}
        </p>
      )}

      <div className="badge-grid">
        {badges.map((b) => {
          const pct = Math.round((b.progress.current / b.progress.target) * 100);
          return (
            <div key={b.key} className={`badge-card ${b.earned ? 'earned' : 'locked'}`}>
              {b.earned && b.imageUrl ? (
                <img className="badge-img" src={b.imageUrl} alt={b.title} loading="lazy" />
              ) : (
                <div className="badge-placeholder" aria-hidden="true">?</div>
              )}
              <h3 className="badge-title">{b.title}</h3>
              <p className="badge-desc">{b.description}</p>
              {b.earned ? (
                <span className="badge-status">
                  Earned {new Date(b.awardedAt).toLocaleDateString()}
                </span>
              ) : (
                <div className="badge-progress">
                  <div className="badge-bar">
                    <div className="badge-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="badge-count">{b.progress.current}/{b.progress.target}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}