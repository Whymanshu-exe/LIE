import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import api from '../../lib/api';

const SCORE_BUCKETS = [
  { range: '0-20%', min: 0, max: 20 },
  { range: '21-40%', min: 21, max: 40 },
  { range: '41-60%', min: 41, max: 60 },
  { range: '61-80%', min: 61, max: 80 },
  { range: '81-100%', min: 81, max: 100 }
];

const CONFIDENCE_LEVELS = [
  { key: 'LOW', label: 'Not sure (Low)' },
  { key: 'MEDIUM', label: 'Somewhat sure (Med)' },
  { key: 'HIGH', label: 'Very sure (High)' }
];

const MASTERY_COLORS = {
  STRONG: '#087c68',
  DEVELOPING: '#ffd93d',
  NEEDS_REVIEW: '#ff6b6b',
  INSUFFICIENT_EVIDENCE: '#9ec5ff'
};

const MASTERY_LABELS = {
  STRONG: 'Strong',
  DEVELOPING: 'Developing',
  NEEDS_REVIEW: 'Needs review',
  INSUFFICIENT_EVIDENCE: 'Early evidence'
};

function buildScoreTrendData(attempts) {
  return [...attempts]
    .sort((left, right) => new Date(left.submittedAt) - new Date(right.submittedAt))
    .map((attempt, index) => {
      const date = new Date(attempt.submittedAt);
      const shortDate = Number.isNaN(date.getTime())
        ? `#${index + 1}`
        : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      return {
        label: `${shortDate}`,
        attemptNumber: index + 1,
        score: attempt.scorePercent,
        quizTitle: attempt.quiz?.title || 'Quiz',
        subject: attempt.quiz?.topic?.subject?.name || '',
        topic: attempt.quiz?.topic?.name || ''
      };
    });
}

function buildScoreHistogram(attempts) {
  const counts = SCORE_BUCKETS.map((bucket) => ({ range: bucket.range, count: 0 }));
  for (const attempt of attempts) {
    const score = Number(attempt.scorePercent);
    if (Number.isNaN(score)) continue;
    const clamped = Math.max(0, Math.min(100, score));
    const bucketIndex = clamped <= 20
      ? 0
      : Math.min(4, Math.floor((clamped - 1) / 20));
    counts[bucketIndex].count += 1;
  }
  return counts;
}

function buildConfidenceBreakdown(attempts) {
  const buckets = Object.fromEntries(
    CONFIDENCE_LEVELS.map(({ key, label }) => [key, { key, label, correct: 0, incorrect: 0, total: 0 }])
  );

  for (const attempt of attempts) {
    for (const answer of attempt.answers || []) {
      const entry = buckets[answer.confidence];
      if (!entry) continue;
      entry.total += 1;
      if (answer.isCorrect) entry.correct += 1;
      else entry.incorrect += 1;
    }
  }

  return CONFIDENCE_LEVELS.map(({ key }) => {
    const entry = buckets[key];
    return {
      ...entry,
      accuracy: entry.total ? Math.round((entry.correct / entry.total) * 100) : 0
    };
  });
}

function buildSubjectPerformance(attempts) {
  const bySubject = new Map();
  for (const attempt of attempts) {
    const subjectName = attempt.quiz?.topic?.subject?.name || 'General';
    const current = bySubject.get(subjectName) || { subject: subjectName, totalScore: 0, attempts: 0 };
    current.totalScore += attempt.scorePercent;
    current.attempts += 1;
    bySubject.set(subjectName, current);
  }
  return [...bySubject.values()]
    .map((item) => ({
      subject: item.subject,
      averageScore: Math.round(item.totalScore / item.attempts),
      attempts: item.attempts
    }))
    .sort((left, right) => right.averageScore - left.averageScore);
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  return (
    <div className="analytics-tooltip">
      <p className="analytics-tooltip__title">{item?.quizTitle || item?.fullName || label}</p>
      {item?.subject && item?.topic && (
        <p className="analytics-tooltip__meta">{item.subject} · {item.topic}</p>
      )}
      {payload.map((entry) => (
        <p className="analytics-tooltip__row" key={entry.dataKey || entry.name}>
          <span>{entry.name}:</span>
          <strong>
            {entry.value}
            {entry.dataKey === 'score' || entry.dataKey === 'averageScore' || entry.dataKey === 'displayScore' ? '%' : ''}
          </strong>
        </p>
      ))}
    </div>
  );
}

export default function StudentAnalytics({ attempts = [], onExploreQuizzes }) {
  const [mastery, setMastery] = useState({ topics: [], prerequisiteGaps: [] });
  const [masteryLoading, setMasteryLoading] = useState(true);
  const [masteryError, setMasteryError] = useState('');

  useEffect(() => {
    let active = true;
    setMasteryLoading(true);
    setMasteryError('');
    api.get('/v1/apex/student/mastery')
      .then(({ data }) => {
        if (!active) return;
        setMastery({
          topics: data?.data?.topics || [],
          prerequisiteGaps: data?.data?.prerequisiteGaps || []
        });
      })
      .catch((requestError) => {
        if (active) {
          setMasteryError(requestError.response?.data?.message || 'Could not load topic mastery insights.');
        }
      })
      .finally(() => {
        if (active) setMasteryLoading(false);
      });

    return () => { active = false; };
  }, [attempts.length]);

  const trendData = useMemo(() => buildScoreTrendData(attempts), [attempts]);
  const histogramData = useMemo(() => buildScoreHistogram(attempts), [attempts]);
  const confidenceData = useMemo(() => buildConfidenceBreakdown(attempts), [attempts]);
  const subjectData = useMemo(() => buildSubjectPerformance(attempts), [attempts]);

  const answerStats = useMemo(() => {
    let totalAnswers = 0;
    let correctAnswers = 0;
    let highConfidenceWrong = 0;
    let lowConfidenceCorrect = 0;
    for (const attempt of attempts) {
      for (const answer of attempt.answers || []) {
        totalAnswers += 1;
        if (answer.isCorrect) {
          correctAnswers += 1;
          if (answer.confidence === 'LOW') lowConfidenceCorrect += 1;
        } else if (answer.confidence === 'HIGH') {
          highConfidenceWrong += 1;
        }
      }
    }
    return {
      totalAnswers,
      accuracy: totalAnswers ? Math.round((correctAnswers / totalAnswers) * 100) : null,
      highConfidenceWrong,
      lowConfidenceCorrect
    };
  }, [attempts]);

  const topicChartData = useMemo(() => (
    mastery.topics
      .filter((topic) => topic.attemptCount > 0)
      .map((topic) => ({
        name: topic.name.length > 18 ? `${topic.name.slice(0, 17)}…` : topic.name,
        fullName: `${topic.subjectName} · ${topic.name}`,
        displayScore: topic.masteryScore ?? topic.observedAccuracy ?? 0,
        masteryLevel: topic.masteryLevel,
        attemptCount: topic.attemptCount,
        trend: topic.trend
      }))
      .sort((left, right) => left.displayScore - right.displayScore)
  ), [mastery.topics]);

  const strongTopicsCount = mastery.topics.filter((topic) => topic.masteryLevel === 'STRONG').length;
  const trackedTopicsCount = mastery.topics.filter((topic) => topic.attemptCount > 0).length;

  return (
    <section className="student-analytics" id="student-analytics" aria-labelledby="student-analytics-title">
      <header className="student-quiz-library__heading">
        <div>
          <p className="workspace-eyebrow">LEARNING INTELLIGENCE</p>
          <h1 id="student-analytics-title">Your analytics</h1>
          <p>Score trends, score distribution, confidence calibration, and topic mastery.</p>
        </div>
        <span className="student-quiz-library__count">{attempts.length} ATTEMPTS</span>
      </header>

      <div className="analytics-kpi-grid" aria-label="Analytics overview">
        <article className="analytics-kpi-card analytics-kpi-card--yellow">
          <span>ANSWER ACCURACY</span>
          <strong>{answerStats.accuracy === null ? '—' : `${answerStats.accuracy}%`}</strong>
          <small>{answerStats.totalAnswers} recorded responses</small>
        </article>
        <article className="analytics-kpi-card analytics-kpi-card--coral">
          <span>HIGH-CONFIDENCE ERRORS</span>
          <strong>{answerStats.highConfidenceWrong}</strong>
          <small>Possible misconceptions to review</small>
        </article>
        <article className="analytics-kpi-card analytics-kpi-card--blue">
          <span>LOW-CONFIDENCE WINS</span>
          <strong>{answerStats.lowConfidenceCorrect}</strong>
          <small>Correct answers marked unsure</small>
        </article>
        <article className="analytics-kpi-card analytics-kpi-card--green">
          <span>STRONG TOPICS</span>
          <strong>{strongTopicsCount} / {trackedTopicsCount}</strong>
          <small>Topics at 80%+ mastery</small>
        </article>
      </div>

      {attempts.length === 0 && !masteryLoading && topicChartData.length === 0 ? (
        <section className="workspace-panel">
          <p className="workspace-empty">
            Complete your first quiz to unlock score trends, score histograms, confidence calibration, and topic mastery charts.
          </p>
          {onExploreQuizzes && (
            <button className="workspace-button" onClick={onExploreQuizzes} type="button">
              Explore quizzes →
            </button>
          )}
        </section>
      ) : (
        <div className="student-analytics-grid">
          <section className="workspace-panel analytics-chart-card" aria-labelledby="chart-score-trend">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">PROGRESS OVER TIME</p>
                <h2 id="chart-score-trend">Score trend</h2>
              </div>
            </div>
            {trendData.length ? (
              <div className="analytics-chart-wrap">
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#e5e1d8" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: '#111', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#111', fontSize: 11 }} unit="%" />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      dataKey="score"
                      fill="#b6e3c9"
                      fillOpacity={0.65}
                      name="Score"
                      stroke="#087c68"
                      strokeWidth={2.5}
                      type="monotone"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="workspace-empty">Attempt a quiz to view your score trend.</p>
            )}
          </section>

          <section className="workspace-panel analytics-chart-card" aria-labelledby="chart-score-histogram">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">SCORE DISTRIBUTION</p>
                <h2 id="chart-score-histogram">Score histogram</h2>
              </div>
            </div>
            {attempts.length ? (
              <div className="analytics-chart-wrap">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={histogramData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#e5e1d8" strokeDasharray="3 3" />
                    <XAxis dataKey="range" tick={{ fill: '#111', fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#111', fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" fill="#4d96ff" name="Quizzes" radius={[2, 2, 0, 0]} stroke="#111" strokeWidth={1.5} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="workspace-empty">Attempt a quiz to view your score distribution.</p>
            )}
          </section>

          <section className="workspace-panel analytics-chart-card" aria-labelledby="chart-confidence-accuracy">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">CONFIDENCE CALIBRATION</p>
                <h2 id="chart-confidence-accuracy">Confidence vs. accuracy</h2>
              </div>
            </div>
            {answerStats.totalAnswers ? (
              <>
                <div className="analytics-chart-wrap">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={confidenceData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke="#e5e1d8" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fill: '#111', fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: '#111', fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="correct" fill="#52b788" name="Correct" stackId="answers" stroke="#111" strokeWidth={1.2} />
                      <Bar dataKey="incorrect" fill="#ff6b6b" name="Incorrect" stackId="answers" stroke="#111" strokeWidth={1.2} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="analytics-calibration-pills">
                  {confidenceData.map((row) => (
                    <span className="analytics-pill" key={row.key}>
                      {row.key}: <strong>{row.total ? `${row.accuracy}% accuracy` : 'No answers'}</strong> ({row.total})
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="workspace-empty">Answer-level confidence data will appear after your next quiz submission.</p>
            )}
          </section>

          <section className="workspace-panel analytics-chart-card" aria-labelledby="chart-subject-performance">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">BY SUBJECT</p>
                <h2 id="chart-subject-performance">Subject averages</h2>
              </div>
            </div>
            {subjectData.length ? (
              <div className="analytics-chart-wrap">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={subjectData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#e5e1d8" strokeDasharray="3 3" />
                    <XAxis dataKey="subject" tick={{ fill: '#111', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#111', fontSize: 11 }} unit="%" />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="averageScore" fill="#ffd93d" name="Average score" radius={[2, 2, 0, 0]} stroke="#111" strokeWidth={1.5} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="workspace-empty">Subject averages appear once you complete quizzes.</p>
            )}
          </section>

          <section className="workspace-panel analytics-chart-card analytics-chart-card--wide" aria-labelledby="chart-topic-mastery">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">APEX TOPIC MASTERY</p>
                <h2 id="chart-topic-mastery">Topic mastery &amp; accuracy</h2>
              </div>
            </div>
            {masteryError && <p className="workspace-error" role="alert">{masteryError}</p>}
            {masteryLoading ? (
              <p role="status">Loading topic mastery…</p>
            ) : topicChartData.length ? (
              <>
                <div className="analytics-chart-wrap">
                  <ResponsiveContainer width="100%" height={Math.max(240, topicChartData.length * 44)}>
                    <BarChart data={topicChartData} layout="vertical" margin={{ top: 6, right: 20, left: 20, bottom: 6 }}>
                      <CartesianGrid stroke="#e5e1d8" strokeDasharray="3 3" />
                      <XAxis domain={[0, 100]} tick={{ fill: '#111', fontSize: 11 }} type="number" unit="%" />
                      <YAxis dataKey="name" tick={{ fill: '#111', fontSize: 11 }} type="category" width={130} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="displayScore" name="Mastery / Accuracy" radius={[0, 2, 2, 0]} stroke="#111" strokeWidth={1.2}>
                        {topicChartData.map((entry, index) => (
                          <Cell
                            fill={MASTERY_COLORS[entry.masteryLevel] || '#9ec5ff'}
                            key={`${entry.fullName}-${index}`}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="analytics-calibration-pills">
                  {Object.entries(MASTERY_LABELS).map(([level, label]) => (
                    <span className="analytics-pill" key={level}>
                      <i className="analytics-swatch" style={{ background: MASTERY_COLORS[level] }} />
                      {label}
                    </span>
                  ))}
                </div>
                {mastery.prerequisiteGaps.length > 0 && (
                  <div className="analytics-gaps">
                    <h3>Prerequisite gaps to revisit</h3>
                    <ul>
                      {mastery.prerequisiteGaps.map((gap) => (
                        <li key={`${gap.topicId}-${gap.prerequisiteTopicId}`}>
                          <strong>{gap.prerequisiteTopicName}</strong> (before {gap.topicName}):{' '}
                          {gap.masteryScore === null ? 'needs more quiz attempts' : `${gap.masteryScore}% mastery`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="workspace-empty">Topic mastery appears after you answer quiz questions mapped to topics.</p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
