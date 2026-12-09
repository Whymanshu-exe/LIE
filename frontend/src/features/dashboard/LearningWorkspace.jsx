import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import api from '../../lib/api';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Flame,
  FolderOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  Leaf,
  Lightbulb,
  LogOut,
  Plus,
  School,
  Shield,
  Sparkles,
  Target,
  Trophy,
  UserRound,
  Users
} from 'lucide-react';
import LearningDeckWorkspace, { TeacherLearningMaterialUpload } from './LearningDeckWorkspace';
import StudentAnalytics from './StudentAnalytics';
import './LearningWorkspace.css';
import BadgeDisplay from '../Badges/badge_display';

const profileSubjects = ['Mathematics', 'Science', 'Computer Science', 'English'];
const profileAvatars = Array.from({ length: 8 }, (_, index) => `avatar-${index + 1}`);
const avatarIcons = {
  'avatar-1': Compass,
  'avatar-2': Flame,
  'avatar-3': Sparkles,
  'avatar-4': Leaf,
  'avatar-5': Brain,
  'avatar-6': BookOpen,
  'avatar-7': Lightbulb,
  'avatar-8': GraduationCap
};

function AvatarIcon({ avatar, size = 28 }) {
  const Icon = avatarIcons[avatar] || Sparkles;
  return <Icon aria-hidden="true" size={size} strokeWidth={2.2} />;
}

function getError(error, fallback) {
  return error.response?.data?.message || fallback;
}

function PageHeader({ user, onSignOut, setupReady }) {
  const isSettingUp = user.role === 'STUDENT' && (!user.profileComplete || setupReady);
  return (
    <header className="learning-header">
      <Link className="learning-brand" to="/dashboard">
        <span className="learning-brand__mark">LIE</span>
        <span className="learning-brand__text">
          <strong>Learning Intelligence</strong>
          <small>Engine</small>
        </span>
      </Link>
      {isSettingUp && <span className="setup-header-note">YOUR NEXT CHAPTER STARTS HERE</span>}
      {!isSettingUp && (
        <div className="learning-header__account">
          <span className={`role-pill role-pill--${user.role === 'TEACHER' ? 'teacher' : 'student'}`}>
            {user.role === 'TEACHER' ? 'Teacher' : 'Student'}
          </span>
          <span className="account-chip">{user.displayName || user.name}</span>
          {user.isAdmin && (
            <Link className="workspace-button workspace-button--secondary" to="/admin/teacher-requests">
              <Shield aria-hidden="true" size={14} />
              Admin requests
            </Link>
          )}
          <button className="workspace-button workspace-button--secondary" onClick={onSignOut} type="button">
            <LogOut aria-hidden="true" size={14} />
            Log out
          </button>
        </div>
      )}
    </header>
  );
}

function StudentProfileForm({ user, setup, onSaved, onCancel }) {
  const [displayName, setDisplayName] = useState(user.displayName || user.name);
  const [profileAvatar, setProfileAvatar] = useState(user.profileAvatar || 'avatar-3');
  const [subjects, setSubjects] = useState(user.subjects || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDisplayName(user.displayName || user.name);
    setProfileAvatar(user.profileAvatar || 'avatar-3');
    setSubjects(user.subjects || []);
  }, [user.displayName, user.name, user.profileAvatar, user.subjects]);

  function toggleSubject(subject) {
    setSubjects((selected) => selected.includes(subject)
      ? selected.filter((item) => item !== subject)
      : [...selected, subject]);
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch('/v1/users/me/profile', {
        displayName,
        profileAvatar,
        subjects
      });
      onSaved(data.data.user, setup);
    } catch (requestError) {
      setError(getError(requestError, 'Could not save your profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="profile-setup" aria-labelledby="profile-setup-title">
      {setup && (
        <ol className="profile-steps" aria-label="Profile setup progress">
          <li className="profile-step profile-step--complete"><b>01</b> Choose role</li>
          <li aria-current="step" className="profile-step profile-step--active"><b>02</b> Your profile</li>
          <li className="profile-step"><b>03</b> Ready to go</li>
        </ol>
      )}
      <h1 id="profile-setup-title">{setup ? 'Set up your profile' : 'Edit profile'}</h1>
      {setup && <p className="profile-setup__description">Make it yours. A few details, then you’re ready to go.</p>}
      <form className="profile-form" onSubmit={saveProfile}>
        <fieldset className="profile-fieldset">
          <legend>Choose your avatar</legend>
          <div className="profile-avatars">
            {profileAvatars.map((avatar, index) => (
              <label className={`profile-avatar profile-avatar--${index + 1}`} key={avatar}>
                <input
                  checked={profileAvatar === avatar}
                  name="profileAvatar"
                  onChange={() => setProfileAvatar(avatar)}
                  type="radio"
                  value={avatar}
                />
                <span aria-hidden="true"><AvatarIcon avatar={avatar} size={28} /></span>
                <span className="visually-hidden">Avatar {index + 1}</span>
                {profileAvatar === avatar && <b aria-hidden="true" className="profile-avatar__check">✓</b>}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="profile-label">
          Display name
          <input
            autoComplete="nickname"
            maxLength={160}
            onChange={(event) => setDisplayName(event.target.value)}
            required
            value={displayName}
          />
        </label>
        <fieldset className="profile-fieldset">
          <legend>Subjects · What interests you?</legend>
          <div className="profile-options">
            {profileSubjects.map((subject) => (
              <label className="profile-choice" key={subject}>
                <input
                  checked={subjects.includes(subject)}
                  onChange={() => toggleSubject(subject)}
                  type="checkbox"
                  value={subject}
                />
                <span>{subject}</span>
              </label>
            ))}
          </div>
          {subjects.length === 0 && <span className="profile-hint">Choose at least one subject.</span>}
        </fieldset>
        {error && <p className="workspace-error" role="alert">{error}</p>}
        <div className="profile-form__actions">
          {!setup && (
            <button className="workspace-button workspace-button--secondary" onClick={onCancel} type="button">
              Cancel
            </button>
          )}
          <button className="workspace-button profile-submit" disabled={saving || !subjects.length} type="submit">
            {saving ? 'Saving…' : setup ? 'Continue' : 'Save changes'}
          </button>
        </div>
      </form>
    </section>
  );
}

function SetupComplete({ onContinue }) {
  return (
    <section className="setup-complete" aria-labelledby="setup-complete-title">
      <ol className="profile-steps" aria-label="Profile setup progress">
        <li className="profile-step profile-step--complete"><b>01</b> Choose role</li>
        <li className="profile-step profile-step--complete"><b>02</b> Your profile</li>
        <li aria-current="step" className="profile-step profile-step--active"><b>03</b> Ready to go</li>
      </ol>
      <div className="setup-complete__card">
        <p className="workspace-eyebrow">PROFILE READY</p>
        <h1 id="setup-complete-title">You’re all set.</h1>
        <p>Your learning space is ready. Let’s find your next aha.</p>
        <button className="workspace-button" onClick={onContinue} type="button">Go to dashboard</button>
      </div>
    </section>
  );
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildActivityCalendar(attempts, currentDate = new Date()) {
  const today = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
  const start = new Date(today);
  start.setDate(start.getDate() - today.getDay() - (29 * 7));
  const countsByDate = new Map();

  attempts.forEach((attempt) => {
    const submittedAt = new Date(attempt.submittedAt);
    if (Number.isNaN(submittedAt.getTime())) return;
    submittedAt.setHours(0, 0, 0, 0);
    if (submittedAt < start || submittedAt > today) return;
    const key = getLocalDateKey(submittedAt);
    countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
  });

  const weeks = Array.from({ length: 30 }, (_, weekIndex) => (
    Array.from({ length: 7 }, (_, dayIndex) => {
      const date = new Date(start);
      date.setDate(start.getDate() + (weekIndex * 7) + dayIndex);
      const count = countsByDate.get(getLocalDateKey(date)) || 0;
      const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4;
      return { date, count, level, isFuture: date > today };
    })
  ));
  const months = [];
  weeks.forEach((week, weekIndex) => {
    const monthStart = week.find(({ date }) => date.getDate() === 1);
    if (monthStart) {
      months.push({
        label: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(monthStart.date),
        column: weekIndex + 1
      });
    }
  });
  if (months[0]?.column !== 1) {
    months.unshift({
      label: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(weeks[0][0].date),
      column: 1
    });
  }

  return { weeks, months, activeDays: countsByDate.size };
}

function StudentActivityHeatmap({ attempts, loading, error }) {
  const { weeks, months, activeDays } = useMemo(
    () => buildActivityCalendar(attempts),
    [attempts]
  );

  return (
    <section className="profile-activity" aria-labelledby="profile-activity-title">
      <div className="profile-activity__heading">
        <div>
          <p className="workspace-eyebrow">YOUR CURIOSITY</p>
          <h2 id="profile-activity-title">Quiz activity</h2>
        </div>
        {!loading && !error && (
          <p className="profile-activity__count">
            {activeDays} ACTIVE {activeDays === 1 ? 'DAY' : 'DAYS'} / LAST 30 WEEKS
          </p>
        )}
      </div>
      {error ? (
        <p className="workspace-error" role="alert">{error}</p>
      ) : loading ? (
        <p role="status">Loading quiz activity…</p>
      ) : (
        <div className="profile-activity__scroll">
          <div className="profile-activity__calendar">
            <div className="profile-activity__months" aria-hidden="true">
              {months.map(({ label, column }) => (
                <span
                  key={`${label}-${column}`}
                  style={{ gridColumn: `${column} / span ${Math.min(4, 31 - column)}` }}
                >
                  {label}
                </span>
              ))}
            </div>
            <div
              className="profile-activity__grid"
              role="img"
              aria-label={`${activeDays} active days of quiz activity in the last 30 weeks`}
            >
              {weeks.flatMap((week) => week.map(({ date, count, level, isFuture }) => (
                <span
                  aria-hidden="true"
                  className={`profile-activity__day profile-activity__day--${level}`}
                  key={getLocalDateKey(date)}
                  title={isFuture ? undefined : `${date.toLocaleDateString()}: ${count} quiz ${count === 1 ? 'attempt' : 'attempts'}`}
                />
              )))}
            </div>
          </div>
        </div>
      )}
      {!loading && !error && (
        <div className="profile-activity__legend" aria-hidden="true">
          <span>Less</span>
          <span className="profile-activity__day profile-activity__day--0" />
          <span className="profile-activity__day profile-activity__day--1" />
          <span className="profile-activity__day profile-activity__day--2" />
          <span className="profile-activity__day profile-activity__day--3" />
          <span className="profile-activity__day profile-activity__day--4" />
          <span>More</span>
        </div>
      )}
    </section>
  );
}

function StudentProfileOverview({ user, summary, attempts, loading, error, onEdit }) {
  const score = summary?.averageScore;
  return (
    <section className="student-profile-page" aria-labelledby="student-profile-title">
      <div className="profile-page-heading">
        <div>
          <p className="workspace-eyebrow">MY PROFILE / 01</p>
          <h1 id="student-profile-title">Built one aha at a time.</h1>
        </div>
      </div>
      <article className="student-profile-card">
        <span className={`student-profile-card__avatar profile-avatar--${user.profileAvatar?.replace('avatar-', '') || 3}`}>
          <AvatarIcon avatar={user.profileAvatar} size={46} />
        </span>
        <div className="student-profile-card__details">
          <h2>{user.displayName}</h2>
          <p>Learning your way, one curious question at a time.</p>
          <small>Interested in {user.subjects.join(' · ')}</small>
        </div>
        <button className="workspace-button workspace-button--secondary" onClick={onEdit} type="button">
          Edit profile ↗
        </button>
      </article>
      <div className="profile-stat-grid" aria-label="Learning overview">
        <article className="profile-stat-card profile-stat-card--yellow">
          <strong>{summary?.attemptCount ?? '—'}</strong><span>QUIZ ATTEMPTS</span>
        </article>
        <article className="profile-stat-card profile-stat-card--coral">
          <strong>{score === null || score === undefined ? '—' : `${score}%`}</strong><span>AVERAGE SCORE</span>
        </article>
        <article className="profile-stat-card profile-stat-card--blue">
          <strong>{summary?.availableQuizCount ?? '—'}</strong><span>AVAILABLE QUIZZES</span>
        </article>
        <article className="profile-stat-card profile-stat-card--green">
          <strong>{summary?.classroomCount ?? '—'}</strong><span>CLASSROOMS</span>
        </article>
      </div>
      <section className="profile-interests" aria-labelledby="profile-interests-title">
        <div className="workspace-panel__heading">
          <div>
            <p className="workspace-eyebrow">YOUR CURIOSITY</p>
            <h2 id="profile-interests-title">Subjects you’re exploring</h2>
          </div>
        </div>
        <div className="profile-options">
          {user.subjects.map((subject) => <span className="profile-choice profile-choice--static" key={subject}>{subject}</span>)}
        </div>
      </section>
      <StudentActivityHeatmap attempts={attempts} error={error} loading={loading} />
    </section>
  );
}

function AnimatedMetricValue({ value, suffix = '' }) {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const [display, setDisplay] = useState(numeric ?? 0);

  useEffect(() => {
    if (numeric === null) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(numeric);
      return undefined;
    }

    let frameId;
    const duration = 480;
    const start = performance.now();
    const tick = (now) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(Math.round(numeric * eased));
      if (elapsed < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [numeric]);

  if (numeric === null) return '—';
  return `${display}${suffix}`;
}

function MetricCards({ metrics, role }) {
  const entries = role === 'TEACHER'
    ? [
        { label: 'Classrooms', value: metrics.classroomCount ?? 0, sub: 'Active groups', tone: 'yellow', Icon: School },
        { label: 'Student enrollments', value: metrics.studentCount ?? 0, sub: 'Across classes', tone: 'blue', Icon: Users },
        { label: 'Quizzes', value: metrics.quizCount ?? 0, sub: 'Published assessments', tone: 'green', Icon: ClipboardCheck },
        { label: 'Average score', value: metrics.averageScore, suffix: '%', sub: 'Class-wide performance', tone: 'coral', Icon: Target }
      ]
    : [
        { label: 'Classrooms', value: metrics.classroomCount ?? 0, sub: 'Enrolled groups', tone: 'yellow', Icon: School },
        { label: 'Available quizzes', value: metrics.availableQuizCount ?? 0, sub: 'Ready to practice', tone: 'blue', Icon: ClipboardCheck },
        { label: 'Completed attempts', value: metrics.attemptCount ?? 0, sub: 'Submitted quizzes', tone: 'green', Icon: CheckCircle2 },
        { label: 'Average score', value: metrics.averageScore, suffix: '%', sub: 'Overall accuracy', tone: 'coral', Icon: Target }
      ];

  return (
    <div className="learning-metrics">
      {entries.map(({ label, value, suffix = '', sub, tone, Icon }) => (
        <article className={`learning-metric learning-metric--${tone}`} key={label}>
          <div className="learning-metric__top">
            <span>{label}</span>
            <span className={`learning-metric__icon learning-metric__icon--${tone}`} aria-hidden="true">
              <Icon size={16} strokeWidth={2.3} />
            </span>
          </div>
          <strong><AnimatedMetricValue suffix={suffix} value={value} /></strong>
          <small>{sub}</small>
        </article>
      ))}
    </div>
  );
}

function Notice({ error, status }) {
  return (
    <>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {status && <p className="workspace-notice" role="status">{status}</p>}
    </>
  );
}

function ClassroomManager({ classrooms, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [studentEmails, setStudentEmails] = useState({});
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function createClassroom(event) {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post('/v1/classrooms', { name, description: description || undefined });
      setName('');
      setDescription('');
      setNotice('Classroom created.');
      await onCreated();
    } catch (requestError) {
      setError(getError(requestError, 'Could not create classroom.'));
    } finally {
      setWorking(false);
    }
  }

  async function enrollStudent(event, classroomId) {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/v1/classrooms/${classroomId}/students`, {
        email: studentEmails[classroomId]
      });
      setStudentEmails((current) => ({ ...current, [classroomId]: '' }));
      setNotice('Student enrolled.');
      await onCreated();
    } catch (requestError) {
      setError(getError(requestError, 'Could not enroll student.'));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="workspace-panel" id="teacher-classrooms" aria-labelledby="classrooms-title">
      <div className="workspace-panel__heading">
        <div><p className="workspace-eyebrow">YOUR CLASSES</p><h2 id="classrooms-title">Classrooms</h2></div>
      </div>
      <form className="workspace-form workspace-form--row" onSubmit={createClassroom}>
        <label>
          Classroom name
          <input maxLength={120} minLength={2} onChange={(event) => setName(event.target.value)} required value={name} />
        </label>
        <label>
          Description
          <input maxLength={1000} onChange={(event) => setDescription(event.target.value)} value={description} />
        </label>
        <button className="workspace-button" disabled={working} type="submit">
          {working ? 'Saving…' : 'Create classroom'}
        </button>
      </form>
      <Notice error={error} status={notice} />
      {classrooms.length ? (
        <div className="workspace-list">
          {classrooms.map((classroom) => (
            <article className="workspace-list-card" key={classroom.id}>
              <div>
                <h3>{classroom.name}</h3>
                <p>{classroom.description || 'No description'} · {classroom._count.members} students</p>
              </div>
              <form className="workspace-inline-form" onSubmit={(event) => enrollStudent(event, classroom.id)}>
                <label className="visually-hidden" htmlFor={`student-email-${classroom.id}`}>Student email to enroll</label>
                <input
                  id={`student-email-${classroom.id}`}
                  onChange={(event) => setStudentEmails((current) => ({
                    ...current,
                    [classroom.id]: event.target.value
                  }))}
                  placeholder="Registered student email"
                  required
                  type="email"
                  value={studentEmails[classroom.id] || ''}
                />
                <button className="workspace-button workspace-button--secondary" disabled={working} type="submit">
                  Enroll student
                </button>
              </form>
            </article>
          ))}
        </div>
      ) : <p className="workspace-empty">Create a classroom to start assigning quizzes.</p>}
    </section>
  );
}

function ClassroomMaterials({ classrooms, materials, onCreated }) {
  const [classroomId, setClassroomId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function shareMaterial(event) {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/v1/classrooms/${classroomId}/materials`, {
        title,
        description,
        url
      });
      setTitle('');
      setDescription('');
      setUrl('');
      setNotice('Material shared with the classroom.');
      await onCreated();
    } catch (requestError) {
      setError(getError(requestError, 'Could not share this material.'));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="workspace-panel" aria-labelledby="classroom-materials-title">
      <div className="workspace-panel__heading">
        <div>
          <p className="workspace-eyebrow">CLASSROOM RESOURCES</p>
          <h2 id="classroom-materials-title">Share learning material</h2>
        </div>
      </div>
      {!classrooms.length ? (
        <p className="workspace-empty">Create a classroom before sharing materials.</p>
      ) : (
        <form className="workspace-form" onSubmit={shareMaterial}>
          <label>
            Classroom
            <select onChange={(event) => setClassroomId(event.target.value)} required value={classroomId}>
              <option value="">Choose classroom</option>
              {classrooms.map((classroom) => (
                <option key={classroom.id} value={classroom.id}>{classroom.name}</option>
              ))}
            </select>
          </label>
          <label>
            Material title
            <input maxLength={160} onChange={(event) => setTitle(event.target.value)} required value={title} />
          </label>
          <label>
            Description
            <textarea maxLength={1000} onChange={(event) => setDescription(event.target.value)} rows={2} value={description} />
          </label>
          <label>
            Link (HTTP or HTTPS)
            <input
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/learning-resource"
              required
              type="url"
              value={url}
            />
          </label>
          <button className="workspace-button" disabled={working} type="submit">
            {working ? 'Sharing…' : 'Share with classroom'}
          </button>
        </form>
      )}
      <Notice error={error} status={notice} />
      {materials.length ? (
        <div className="workspace-list">
          {materials.map((material) => (
            <article className="workspace-list-card" key={material.id}>
              <div>
                <h3>{material.title}</h3>
                <p>{material.classroom.name}{material.description ? ` · ${material.description}` : ''}</p>
              </div>
              <a className="workspace-button workspace-button--secondary" href={material.url} rel="noopener noreferrer" target="_blank">
                Open link ↗
              </a>
            </article>
          ))}
        </div>
      ) : (
        <p className="workspace-empty">No materials shared yet.</p>
      )}
    </section>
  );
}

function SubjectManager({ subjects, onCreated }) {
  const [name, setName] = useState('');
  const [topicNames, setTopicNames] = useState({});
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function createSubject(event) {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post('/v1/education/subjects', { name });
      setName('');
      setNotice('Subject created.');
      await onCreated();
    } catch (requestError) {
      setError(getError(requestError, 'Could not create subject.'));
    } finally {
      setWorking(false);
    }
  }

  async function createTopic(event, subjectId) {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/v1/education/subjects/${subjectId}/topics`, {
        name: topicNames[subjectId]
      });
      setTopicNames((current) => ({ ...current, [subjectId]: '' }));
      setNotice('Topic created.');
      await onCreated();
    } catch (requestError) {
      setError(getError(requestError, 'Could not create topic.'));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="workspace-panel" id="teacher-subjects" aria-labelledby="subjects-title">
      <div className="workspace-panel__heading">
        <div><p className="workspace-eyebrow">CONTENT</p><h2 id="subjects-title">Subjects and topics</h2></div>
      </div>
      <form className="workspace-form workspace-form--row" onSubmit={createSubject}>
        <label>
          New subject
          <input maxLength={120} onChange={(event) => setName(event.target.value)} required value={name} />
        </label>
        <button className="workspace-button" disabled={working} type="submit">Add subject</button>
      </form>
      <Notice error={error} status={notice} />
      <div className="workspace-list">
        {subjects.map((subject) => (
          <article className="workspace-list-card" key={subject.id}>
            <div>
              <h3>{subject.name}</h3>
              <p>{subject.topics.map((topic) => topic.name).join(' · ') || 'No topics yet'}</p>
            </div>
            <form className="workspace-inline-form" onSubmit={(event) => createTopic(event, subject.id)}>
              <label className="visually-hidden" htmlFor={`topic-name-${subject.id}`}>New topic for {subject.name}</label>
              <input
                id={`topic-name-${subject.id}`}
                onChange={(event) => setTopicNames((current) => ({
                  ...current,
                  [subject.id]: event.target.value
                }))}
                placeholder="Add topic"
                required
                value={topicNames[subject.id] || ''}
              />
              <button className="workspace-button workspace-button--secondary" disabled={working} type="submit">Add topic</button>
            </form>
          </article>
        ))}
        {!subjects.length && <p className="workspace-empty">Add a subject and topic before building a quiz.</p>}
      </div>
    </section>
  );
}

function QuestionEditor({ question, index, onChange, onRemove, canRemove }) {
  function update(patch) {
    onChange({ ...question, ...patch });
  }

  return (
    <fieldset className="question-editor">
      <legend>Question {index + 1}</legend>
      <label>
        Question
        <textarea maxLength={2000} onChange={(event) => update({ prompt: event.target.value })} required rows={2} value={question.prompt} />
      </label>
      {question.options.map((option, optionIndex) => (
        <label key={optionIndex}>
          Option {optionIndex + 1}
          <input
            maxLength={500}
            onChange={(event) => {
              const options = [...question.options];
              options[optionIndex] = event.target.value;
              update({ options });
            }}
            required
            value={option}
          />
        </label>
      ))}
      {question.options.length < 6 && (
        <button
          className="workspace-text-button"
          onClick={() => update({ options: [...question.options, ''] })}
          type="button"
        >
          Add option
        </button>
      )}
      {question.options.length > 2 && (
        <button
          className="workspace-text-button"
          onClick={() => {
            const options = question.options.slice(0, -1);
            update({
              options,
              correctOption: Math.min(question.correctOption, options.length - 1)
            });
          }}
          type="button"
        >
          Remove last option
        </button>
      )}
      <label>
        Correct answer
        <select
          onChange={(event) => update({ correctOption: Number(event.target.value) })}
          value={question.correctOption}
        >
          {question.options.map((_, optionIndex) => (
            <option key={optionIndex} value={optionIndex}>Option {optionIndex + 1}</option>
          ))}
        </select>
      </label>
      <label>
        Explanation (optional)
        <textarea maxLength={2000} onChange={(event) => update({ explanation: event.target.value })} rows={2} value={question.explanation} />
      </label>
      {canRemove && (
        <button className="workspace-text-button" onClick={onRemove} type="button">Remove question</button>
      )}
    </fieldset>
  );
}

const presetQuizSubjects = [
  'Mathematics',
  'Science',
  'Computer Science',
  'English',
  'Physics',
  'Chemistry',
  'Biology',
  'History'
];

function QuizComposer({ classrooms, subjects, onCreated }) {
  const [title, setTitle] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [questions, setQuestions] = useState([{
    prompt: '',
    options: ['', ''],
    correctOption: 0,
    explanation: ''
  }]);
  const [aiSubjectChoice, setAiSubjectChoice] = useState(() => (
    subjects[0] ? `id:${subjects[0].id}` : `name:${presetQuizSubjects[0]}`
  ));
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [questionCount, setQuestionCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const topics = subjects.flatMap((subject) => (
    subject.topics.map((topic) => ({
      ...topic,
      subjectName: subject.name
    }))
  ));

  const extraSubjectNames = useMemo(() => {
    const ownedNames = new Set(subjects.map((subject) => subject.name.trim().toLowerCase()));
    return presetQuizSubjects.filter((name) => !ownedNames.has(name.toLowerCase()));
  }, [subjects]);

  useEffect(() => {
    if (aiSubjectChoice.startsWith('id:')) {
      const id = aiSubjectChoice.slice(3);
      if (!subjects.some((subject) => subject.id === id)) {
        setAiSubjectChoice(subjects[0] ? `id:${subjects[0].id}` : `name:${presetQuizSubjects[0]}`);
      }
    } else if (aiSubjectChoice.startsWith('name:') && subjects.length > 0 && aiSubjectChoice === `name:${presetQuizSubjects[0]}`) {
      setAiSubjectChoice(`id:${subjects[0].id}`);
    }
  }, [aiSubjectChoice, subjects]);

  const hasGeneratedPreview = questions.some((question) => (
    question.prompt.trim() || question.options.some((option) => option.trim())
  ));

  async function generateMcqs(event) {
    event.preventDefault();
    const isCustom = aiSubjectChoice === 'custom';
    const isOwnedSubject = aiSubjectChoice.startsWith('id:');
    const subjectId = isOwnedSubject ? aiSubjectChoice.slice(3) : undefined;
    const subjectName = isCustom
      ? customSubjectName.trim()
      : isOwnedSubject
        ? subjects.find((subject) => subject.id === subjectId)?.name
        : aiSubjectChoice.slice(5);

    if (!subjectName) {
      setError('Enter a subject name to generate questions.');
      return;
    }

    const parsedCount = Number(questionCount);
    if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 30) {
      setError('Choose between 1 and 30 MCQs to generate.');
      return;
    }

    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post('/v1/education/quizzes/generate', {
        ...(subjectId ? { subjectId } : { subjectName }),
        difficulty,
        questionCount: parsedCount
      });
      const generated = data.data.quiz;
      setTitle(generated.title);
      setQuestions(generated.questions.map((question) => ({
        prompt: question.prompt,
        options: question.options,
        correctOption: question.correctOption,
        explanation: question.explanation || ''
      })));

      if (!classroomId && classrooms.length === 1) {
        setClassroomId(classrooms[0].id);
      }
      if (subjectId) {
        const matchedSubject = subjects.find((subject) => subject.id === subjectId);
        const subjectTopics = matchedSubject?.topics || [];
        if (subjectTopics.length > 0 && !subjectTopics.some((topic) => topic.id === topicId)) {
          setTopicId(subjectTopics[0].id);
        }
      }

      const difficultyLabel = difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
      setNotice(
        `Generated ${generated.questions.length} ${difficultyLabel} MCQ${generated.questions.length === 1 ? '' : 's'} for ${generated.subjectName}. Review below and publish when ready.`
      );
    } catch (requestError) {
      setError(getError(requestError, 'Could not generate quiz questions.'));
    } finally {
      setGenerating(false);
    }
  }

  async function createQuiz(event) {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post('/v1/education/quizzes', {
        title,
        classroomId,
        topicId,
        questions
      });
      setTitle('');
      setQuestions([{ prompt: '', options: ['', ''], correctOption: 0, explanation: '' }]);
      setNotice('Quiz published to the selected classroom.');
      await onCreated();
    } catch (requestError) {
      setError(getError(requestError, 'Could not create quiz.'));
    } finally {
      setWorking(false);
    }
  }

  const canPublish = classrooms.length > 0 && topics.length > 0;

  return (
    <section className="workspace-panel quiz-composer" id="quiz-builder" aria-labelledby="quiz-builder-title">
      <div className="workspace-panel__heading">
        <div><p className="workspace-eyebrow">ASSESSMENT</p><h2 id="quiz-builder-title">Create a quiz</h2></div>
      </div>

      <form className="quiz-ai-generator" onSubmit={generateMcqs}>
        <div className="quiz-ai-generator__header">
          <div>
            <p className="workspace-eyebrow">AI QUIZ GENERATOR</p>
            <h3>Generate MCQs from subject &amp; difficulty</h3>
          </div>
        </div>
        <div className="quiz-ai-generator__grid">
          <label>
            Subject
            <select
              onChange={(event) => setAiSubjectChoice(event.target.value)}
              value={aiSubjectChoice}
            >
              {subjects.length > 0 && (
                <optgroup label="Your subjects">
                  {subjects.map((subject) => (
                    <option key={subject.id} value={`id:${subject.id}`}>{subject.name}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Common subjects">
                {extraSubjectNames.map((subjectName) => (
                  <option key={subjectName} value={`name:${subjectName}`}>{subjectName}</option>
                ))}
              </optgroup>
              <option value="custom">Other subject…</option>
            </select>
          </label>
          {aiSubjectChoice === 'custom' && (
            <label>
              Subject name
              <input
                maxLength={120}
                onChange={(event) => setCustomSubjectName(event.target.value)}
                placeholder="e.g. Organic Chemistry"
                required
                value={customSubjectName}
              />
            </label>
          )}
          <label>
            Difficulty level
            <select onChange={(event) => setDifficulty(event.target.value)} value={difficulty}>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </label>
          <label>
            Number of MCQs
            <input
              max={30}
              min={1}
              onChange={(event) => setQuestionCount(event.target.value)}
              required
              type="number"
              value={questionCount}
            />
          </label>
          <button
            className="workspace-button"
            disabled={generating || working}
            type="submit"
          >
            {generating ? 'Generating MCQs…' : 'Generate MCQs'}
          </button>
        </div>
      </form>

      {!canPublish && (
        <div className="quiz-composer__prerequisites">
          <p className="workspace-empty">A classroom and at least one subject topic are needed before you can publish a quiz.</p>
          <div className="workspace-actions">
            {!classrooms.length && (
              <button
                className="workspace-button workspace-button--secondary"
                onClick={() => document.getElementById('teacher-classrooms')?.scrollIntoView({ behavior: 'smooth' })}
                type="button"
              >
                Create a classroom
              </button>
            )}
            {!topics.length && (
              <button
                className="workspace-button workspace-button--secondary"
                onClick={() => document.getElementById('teacher-subjects')?.scrollIntoView({ behavior: 'smooth' })}
                type="button"
              >
                Add a subject topic
              </button>
            )}
          </div>
        </div>
      )}

      {(canPublish || hasGeneratedPreview) && (
        <form className="workspace-form" onSubmit={createQuiz}>
          <label>
            Quiz title
            <input maxLength={160} onChange={(event) => setTitle(event.target.value)} required value={title} />
          </label>
          {canPublish && (
            <div className="workspace-form--row">
              <label>
                Classroom
                <select onChange={(event) => setClassroomId(event.target.value)} required value={classroomId}>
                  <option value="">Choose classroom</option>
                  {classrooms.map((classroom) => <option key={classroom.id} value={classroom.id}>{classroom.name}</option>)}
                </select>
              </label>
              <label>
                Topic
                <select onChange={(event) => setTopicId(event.target.value)} required value={topicId}>
                  <option value="">Choose topic</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>{topic.subjectName} · {topic.name}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {questions.map((question, index) => (
            <QuestionEditor
              canRemove={questions.length > 1}
              index={index}
              key={index}
              onChange={(updated) => setQuestions((current) => current.map((item, itemIndex) => (
                itemIndex === index ? updated : item
              )))}
              onRemove={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}
              question={question}
            />
          ))}
          <div className="workspace-actions">
            <button
              className="workspace-button workspace-button--secondary"
              disabled={questions.length >= 30 || generating}
              onClick={() => setQuestions((current) => [
                ...current,
                { prompt: '', options: ['', ''], correctOption: 0, explanation: '' }
              ])}
              type="button"
            >
              Add question
            </button>
            {canPublish && (
              <button className="workspace-button" disabled={working || generating} type="submit">
                {working ? 'Publishing…' : 'Publish quiz'}
              </button>
            )}
          </div>
        </form>
      )}
      <Notice error={error} status={notice} />
    </section>
  );
}

function TeacherSidebar({ user, view, onNavigate, counts }) {
  const links = [
    { id: 'teacher-overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'teacher-classrooms', label: 'Classrooms', Icon: School, count: counts.classrooms },
    { id: 'teacher-subjects', label: 'Subjects & topics', Icon: BookOpen, count: counts.subjects },
    { id: 'quiz-builder', label: 'Quiz builder', Icon: Sparkles, count: counts.quizzes },
    { id: 'teacher-materials', label: 'Materials', Icon: FolderOpen, count: counts.materials },
    { id: 'teacher-analytics', label: 'Analytics & reports', Icon: BarChart3 }
  ];

  return (
    <aside className="student-sidebar teacher-sidebar">
      <nav aria-label="Teacher dashboard">
        {links.map(({ id, label, Icon, count }) => (
          <button
            aria-current={view === id ? 'page' : undefined}
            className={`student-sidebar__link${view === id ? ' student-sidebar__link--active' : ''}`}
            key={id}
            onClick={() => {
              onNavigate(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            type="button"
          >
            <span className="sidebar-link__label">
              <Icon aria-hidden="true" size={16} strokeWidth={2.2} />
              <span>{label}</span>
            </span>
            {count !== undefined && <span className="sidebar-link__badge">{count}</span>}
          </button>
        ))}
      </nav>
      <div className="student-sidebar__profile">
        <span className="student-sidebar__avatar profile-avatar--4">
          <UserRound aria-hidden="true" size={18} />
        </span>
        <span>
          <strong>{user.displayName || user.name}</strong>
          <small>Instructor</small>
        </span>
      </div>
    </aside>
  );
}

function TeacherWorkspace({ data, reload, view, onNavigate }) {
  const [selectedClassroomId, setSelectedClassroomId] = useState('');

  useEffect(() => {
    if (!data.classrooms.some((classroom) => classroom.id === selectedClassroomId)) {
      setSelectedClassroomId(data.classrooms[0]?.id || '');
    }
  }, [data.classrooms, selectedClassroomId]);

  if (view === 'teacher-classrooms') {
    return <ClassroomManager classrooms={data.classrooms} onCreated={reload} />;
  }

  if (view === 'teacher-subjects') {
    return <SubjectManager subjects={data.subjects} onCreated={reload} />;
  }

  if (view === 'quiz-builder') {
    return (
      <>
        <QuizComposer classrooms={data.classrooms} onCreated={reload} subjects={data.subjects} />
        <section className="workspace-panel" aria-labelledby="teacher-quizzes-title">
          <div className="workspace-panel__heading">
            <div>
              <p className="workspace-eyebrow">CLASS CONTENT</p>
              <h2 id="teacher-quizzes-title">Published quizzes</h2>
            </div>
            <span className="student-quiz-library__count">{data.quizzes.length} PUBLISHED</span>
          </div>
          <QuizList quizzes={data.quizzes} />
        </section>
      </>
    );
  }

  if (view === 'teacher-materials') {
    return (
      <>
        <ClassroomMaterials classrooms={data.classrooms} materials={data.materials} onCreated={reload} />
        <TeacherLearningMaterialUpload classrooms={data.classrooms} />
      </>
    );
  }

  if (view === 'teacher-analytics') {
    return (
      <>
        <TeacherPerformance
          classroomId={selectedClassroomId}
          classrooms={data.classrooms}
          onClassroomChange={setSelectedClassroomId}
        />
        <TeacherClassReport
          classroomId={selectedClassroomId}
          classrooms={data.classrooms}
          onClassroomChange={setSelectedClassroomId}
        />
        <section className="workspace-panel" aria-labelledby="teacher-attempts-title">
          <div className="workspace-panel__heading">
            <div>
              <p className="workspace-eyebrow">RECENT SUBMISSIONS</p>
              <h2 id="teacher-attempts-title">Student attempts</h2>
            </div>
            <span className="student-quiz-library__count">{data.attempts.length} TOTAL</span>
          </div>
          <AttemptList attempts={data.attempts} teacher />
        </section>
      </>
    );
  }

  return (
    <div className="teacher-overview-stack">
      <section className="quick-actions-grid" aria-label="Quick teacher actions">
        <button className="quick-action-card quick-action-card--yellow" onClick={() => onNavigate('quiz-builder')} type="button">
          <span className="quick-action-card__icon"><Sparkles aria-hidden="true" size={18} /></span>
          <div>
            <strong>Generate AI quiz</strong>
            <small>Pick subject, difficulty &amp; MCQ count</small>
          </div>
          <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
        </button>
        <button className="quick-action-card quick-action-card--blue" onClick={() => onNavigate('teacher-classrooms')} type="button">
          <span className="quick-action-card__icon"><Plus aria-hidden="true" size={18} /></span>
          <div>
            <strong>Manage classrooms</strong>
            <small>Create classes &amp; enroll students</small>
          </div>
          <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
        </button>
        <button className="quick-action-card quick-action-card--green" onClick={() => onNavigate('teacher-subjects')} type="button">
          <span className="quick-action-card__icon"><BookOpen aria-hidden="true" size={18} /></span>
          <div>
            <strong>Subjects &amp; topics</strong>
            <small>Organize curriculum units</small>
          </div>
          <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
        </button>
        <button className="quick-action-card quick-action-card--coral" onClick={() => onNavigate('teacher-analytics')} type="button">
          <span className="quick-action-card__icon"><BarChart3 aria-hidden="true" size={18} /></span>
          <div>
            <strong>Class diagnostics</strong>
            <small>Inspect misconceptions &amp; at-risk alerts</small>
          </div>
          <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
        </button>
      </section>

      <div className="student-dashboard-grid">
        <section className="workspace-panel" aria-labelledby="teacher-overview-quizzes">
          <div className="workspace-panel__heading">
            <div>
              <p className="workspace-eyebrow">ASSESSMENTS</p>
              <h2 id="teacher-overview-quizzes">Published quizzes</h2>
            </div>
            <button className="workspace-text-button" onClick={() => onNavigate('quiz-builder')} type="button">
              Open builder →
            </button>
          </div>
          <QuizList quizzes={data.quizzes.slice(0, 5)} />
        </section>

        <section className="workspace-panel" aria-labelledby="teacher-overview-attempts">
          <div className="workspace-panel__heading">
            <div>
              <p className="workspace-eyebrow">ACTIVITY</p>
              <h2 id="teacher-overview-attempts">Recent attempts</h2>
            </div>
            <button className="workspace-text-button" onClick={() => onNavigate('teacher-analytics')} type="button">
              View reports →
            </button>
          </div>
          <AttemptList attempts={data.attempts.slice(0, 5)} teacher />
        </section>
      </div>
    </div>
  );
}

function ClassroomSelector({ classrooms, classroomId, onChange, label }) {
  return (
    <label className="analytics-classroom-select">
      {label}
      <select onChange={(event) => onChange(event.target.value)} value={classroomId}>
        <option value="">Choose classroom</option>
        {classrooms.map((classroom) => (
          <option key={classroom.id} value={classroom.id}>{classroom.name}</option>
        ))}
      </select>
    </label>
  );
}

function useClassroomAnalytics(classroomId, endpoint, fallback) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classroomId) {
      setResult(null);
      setError('');
      setLoading(false);
      return undefined;
    }

    let active = true;
    setResult(null);
    setError('');
    setLoading(true);
    api.get(`/v1/classrooms/${classroomId}/${endpoint}`)
      .then(({ data: response }) => {
        if (!active) return;
        if (endpoint === 'report') {
          setResult(response.data);
        } else {
          setResult(response.data[endpoint === 'leaderboard' ? 'leaderboard' : 'performance']);
        }
      })
      .catch((requestError) => {
        if (active) setError(getError(requestError, fallback));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [classroomId, endpoint, fallback]);

  return { error, loading, result };
}

function ClassroomLeaderboard({ classrooms }) {
  const [classroomId, setClassroomId] = useState('');
  const { error, loading, result } = useClassroomAnalytics(
    classroomId,
    'leaderboard',
    'Could not load this classroom leaderboard.'
  );

  useEffect(() => {
    if (!classrooms.some((classroom) => classroom.id === classroomId)) {
      setClassroomId(classrooms[0]?.id || '');
    }
  }, [classrooms, classroomId]);

  return (
    <section className="student-leaderboard" id="student-leaderboard" aria-labelledby="student-leaderboard-title">
      <header className="student-quiz-library__heading">
        <div>
          <p className="workspace-eyebrow">YOUR CLASSROOMS</p>
          <h1 id="student-leaderboard-title">Leaderboard</h1>
          <p>Classmates ranked by average score on published quizzes.</p>
        </div>
        <ClassroomSelector
          classroomId={classroomId}
          classrooms={classrooms}
          label="Classroom"
          onChange={setClassroomId}
        />
      </header>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {loading ? (
        <p role="status">Loading leaderboard…</p>
      ) : result?.entries.length ? (
        <div className="analytics-table-wrap">
          <table className="analytics-table">
            <thead>
              <tr><th scope="col">Rank</th><th scope="col">Student</th><th scope="col">Average score</th><th scope="col">Attempts</th></tr>
            </thead>
            <tbody>
              {result.entries.map((entry) => (
                <tr className={entry.isCurrentUser ? 'analytics-table__current-user' : ''} key={entry.studentId}>
                  <td>#{entry.rank}</td>
                  <th scope="row">{entry.displayName}{entry.isCurrentUser ? ' (you)' : ''}</th>
                  <td>{entry.averageScore === null ? '—' : `${entry.averageScore}%`}</td>
                  <td>{entry.attemptCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : classrooms.length === 0 ? (
        <p className="workspace-empty">Join a classroom to see its leaderboard.</p>
      ) : result ? (
        <p className="workspace-empty">No students are enrolled in this classroom yet.</p>
      ) : !error && !loading ? (
        <p className="workspace-empty">Choose a classroom to view its leaderboard.</p>
      ) : null}
    </section>
  );
}

function TeacherPerformance({ classrooms, classroomId, onClassroomChange }) {
  const { error, loading, result } = useClassroomAnalytics(
    classroomId,
    'performance',
    'Could not load classroom performance.'
  );

  return (
    <section className="workspace-panel" aria-labelledby="teacher-performance-title">
      <div className="workspace-panel__heading">
        <div>
          <p className="workspace-eyebrow">CLASS INSIGHTS</p>
          <h2 id="teacher-performance-title">Student performance</h2>
        </div>
        <ClassroomSelector
          classroomId={classroomId}
          classrooms={classrooms}
          label="Classroom"
          onChange={onClassroomChange}
        />
      </div>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {loading ? (
        <p role="status">Loading classroom performance…</p>
      ) : result ? (
        <>
          <div className="analytics-summary">
            <article><span>STUDENTS</span><strong>{result.summary.studentCount}</strong></article>
            <article><span>PUBLISHED QUIZZES</span><strong>{result.summary.quizCount}</strong></article>
            <article><span>ATTEMPTS</span><strong>{result.summary.attemptCount}</strong></article>
            <article><span>AVERAGE SCORE</span><strong>{result.summary.averageScore === null ? '—' : `${result.summary.averageScore}%`}</strong></article>
          </div>
          {result.students.length ? (
            <>
              <h3 className="workspace-subheading">Student overview</h3>
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr><th scope="col">Student</th><th scope="col">Average score</th><th scope="col">Quizzes tried</th><th scope="col">Attempts</th><th scope="col">Last activity</th></tr>
                  </thead>
                  <tbody>
                    {result.students.map((student) => (
                      <tr key={student.studentId}>
                        <th scope="row">{student.displayName}</th>
                        <td>{student.averageScore === null ? '—' : `${student.averageScore}%`}</td>
                        <td>{student.quizzesAttempted}</td>
                        <td>{student.attemptCount}</td>
                        <td>{student.lastActivity ? new Date(student.lastActivity).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="workspace-empty">No students are enrolled in this classroom yet.</p>
          )}
          {result.quizzes.length ? (
            <>
              <h3 className="workspace-subheading">Quiz overview</h3>
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr><th scope="col">Quiz</th><th scope="col">Students attempted</th><th scope="col">Attempts</th><th scope="col">Average score</th></tr>
                  </thead>
                  <tbody>
                    {result.quizzes.map((quiz) => (
                      <tr key={quiz.id}>
                        <th scope="row">{quiz.title}</th>
                        <td>{quiz.studentCount}</td>
                        <td>{quiz.attemptCount}</td>
                        <td>{quiz.averageScore === null ? '—' : `${quiz.averageScore}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="workspace-empty">No published quizzes in this classroom yet.</p>
          )}
        </>
      ) : classrooms.length === 0 ? (
        <p className="workspace-empty">Create a classroom to view student performance.</p>
      ) : !error && !loading ? (
        <p className="workspace-empty">Choose a classroom to view student performance.</p>
      ) : null}
    </section>
  );
}

function TeacherClassReport({ classrooms, classroomId, onClassroomChange }) {
  const { error, loading, result } = useClassroomAnalytics(
    classroomId,
    'report',
    'Could not load class report.'
  );

  const overview = result?.overview;
  const scoreDistribution = result?.scoreDistribution || [];
  const findings = result?.findings || [];
  const topics = result?.topics || [];
  const mostMissedQuestions = result?.mostMissedQuestions || [];
  const students = result?.students || [];
  const atRiskStudents = students.filter((student) => student.atRisk);
  const hasAttempts = (overview?.participated || 0) > 0;
  const maxBucketCount = Math.max(...scoreDistribution.map((bucket) => bucket.count), 0);

  return (
    <section className="workspace-panel class-report" id="teacher-class-report" aria-labelledby="teacher-report-title">
      <div className="workspace-panel__heading">
        <div>
          <p className="workspace-eyebrow">DIAGNOSTIC SUMMARY</p>
          <h2 id="teacher-report-title">Class report</h2>
        </div>
        <ClassroomSelector
          classroomId={classroomId}
          classrooms={classrooms}
          label="Classroom"
          onChange={onClassroomChange}
        />
      </div>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {loading ? (
        <p role="status">Loading class report…</p>
      ) : result ? (
        <>
          {result.summaryText && <p className="report-summary">{result.summaryText}</p>}

          <div className="report-overview" aria-label="Class report overview">
            <article>
              <span>STUDENTS ATTEMPTED</span>
              <strong>{overview?.participated ?? 0} of {overview?.students ?? 0}</strong>
            </article>
            <article>
              <span>PARTICIPATION RATE</span>
              <strong>{overview?.participationRate ?? 0}%</strong>
            </article>
            <article>
              <span>CLASS AVERAGE</span>
              <strong>{overview?.classAverage === null || overview?.classAverage === undefined ? '—' : `${overview.classAverage}%`}</strong>
            </article>
          </div>

          <div className="report-section">
            <h3 className="workspace-subheading">Key findings</h3>
            {findings.length ? (
              <ul className="report-findings">
                {findings.map((finding, index) => {
                  const severity = ['HIGH', 'MEDIUM', 'INFO'].includes(finding.severity) ? finding.severity : 'INFO';
                  return (
                    <li className="report-finding" key={`${severity}-${finding.title}-${index}`}>
                      <div className="report-finding__header">
                        <span className={`report-badge report-badge--${severity.toLowerCase()}`}>{severity}</span>
                        <h4>{finding.title}</h4>
                      </div>
                      <p className="report-finding__detail">{finding.detail}</p>
                      <p className="report-finding__action"><strong>Suggested action:</strong> {finding.action}</p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="workspace-empty">No findings yet — check back after students attempt quizzes.</p>
            )}
          </div>

          <div className="report-charts-grid">
            <div className="report-section">
              <h3 className="workspace-subheading">Topic accuracy</h3>
              {topics.length ? (
                <ul className="report-topics">
                  {topics.map((topic) => {
                    const level = ['WEAK', 'DEVELOPING', 'STRONG'].includes(topic.level)
                      ? topic.level.toLowerCase()
                      : 'developing';
                    const width = Math.max(0, Math.min(100, topic.accuracy));
                    return (
                      <li className="report-topic" key={topic.topicId || topic.topic}>
                        <div className="report-topic__row">
                          <span className="report-topic__name">{topic.topic}</span>
                          <span className="report-topic__meta">
                            {topic.confidentWrongRate >= 25 && (
                              <span className="report-topic__misconception">
                                {topic.confidentWrongRate}% confident wrong
                              </span>
                            )}
                            <strong>{topic.accuracy}%</strong>
                          </span>
                        </div>
                        <div
                          aria-label={`${topic.topic} accuracy ${topic.accuracy}% (${topic.level})`}
                          aria-valuemax={100}
                          aria-valuemin={0}
                          aria-valuenow={topic.accuracy}
                          className="report-topic__track"
                          role="progressbar"
                        >
                          <span
                            className={`report-topic__bar report-topic__bar--${level}`}
                            style={{ width: `${width}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="workspace-empty">{hasAttempts ? 'No topic accuracy data yet.' : 'No quiz attempts yet.'}</p>
              )}
            </div>

            <div className="report-section">
              <h3 className="workspace-subheading">Score distribution</h3>
              {hasAttempts && maxBucketCount > 0 ? (
                <div className="report-histogram" role="img" aria-label="Score distribution across 5 score ranges">
                  {scoreDistribution.map((bucket) => {
                    const heightPct = bucket.count > 0
                      ? Math.max(10, Math.round((bucket.count / maxBucketCount) * 100))
                      : 0;
                    return (
                      <div className="report-histogram__col" key={bucket.range}>
                        <span className="report-histogram__count">{bucket.count}</span>
                        <div className="report-histogram__track">
                          <span
                            className={`report-histogram__bar${bucket.count === 0 ? ' report-histogram__bar--empty' : ''}`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="report-histogram__range">{bucket.range}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="workspace-empty">No quiz attempts yet.</p>
              )}
            </div>
          </div>

          <div className="report-section">
            <h3 className="workspace-subheading">At-risk students</h3>
            {!students.length ? (
              <p className="workspace-empty">No students are enrolled in this classroom yet.</p>
            ) : atRiskStudents.length ? (
              <div className="analytics-table-wrap">
                <table className="analytics-table report-table">
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col">Average score</th>
                      <th scope="col">Reasons</th>
                    </tr>
                  </thead>
                  <tbody>
                    {atRiskStudents.map((student) => (
                      <tr key={student.id || student.name}>
                        <th scope="row">{student.name}</th>
                        <td>{student.avgScore === null || student.avgScore === undefined ? '—' : `${student.avgScore}%`}</td>
                        <td className="report-table__wrap">{student.reasons.join(' · ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="workspace-empty">No students are flagged as at risk.</p>
            )}
          </div>

          <div className="report-section">
            <h3 className="workspace-subheading">Most-missed questions</h3>
            {mostMissedQuestions.length ? (
              <div className="analytics-table-wrap">
                <table className="analytics-table report-table">
                  <thead>
                    <tr>
                      <th scope="col">Question</th>
                      <th scope="col">% wrong</th>
                      <th scope="col">Most common wrong answer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mostMissedQuestions.map((question) => (
                      <tr key={question.questionId || question.prompt}>
                        <th className="report-table__wrap" scope="row">
                          <div>{question.prompt}</div>
                          {question.quiz && <small className="report-table__sub">{question.quiz}</small>}
                        </th>
                        <td>{question.wrongRate}%</td>
                        <td className="report-table__wrap">{question.commonWrongAnswer || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="workspace-empty">
                {hasAttempts ? 'No questions have a 50% or higher miss rate yet.' : 'No quiz attempts yet.'}
              </p>
            )}
          </div>
        </>
      ) : classrooms.length === 0 ? (
        <p className="workspace-empty">Create a classroom to view its class report.</p>
      ) : !error && !loading ? (
        <p className="workspace-empty">Choose a classroom to view its class report.</p>
      ) : null}
    </section>
  );
}

function scoreTone(score) {
  if (score >= 80) return 'strong';
  if (score >= 60) return 'developing';
  return 'weak';
}

function summarizeConfidence(answers = []) {
  const counts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const answer of answers) {
    if (counts[answer.confidence] !== undefined) counts[answer.confidence] += 1;
  }
  return counts;
}

function QuizList({ quizzes, onStart }) {
  if (!quizzes.length) return <p className="workspace-empty">No quizzes yet.</p>;
  return (
    <div className="workspace-list">
      {quizzes.map((quiz) => (
        <article className="workspace-list-card" key={quiz.id}>
          <div className="workspace-list-card__body">
            <div className="workspace-chip-row">
              <span className="topic-chip">{quiz.topic.subject.name}</span>
              <span className="topic-chip topic-chip--muted">{quiz.topic.name}</span>
              <span className="topic-chip topic-chip--muted">{quiz.classroom.name}</span>
            </div>
            <h3>{quiz.title}</h3>
            <small>{quiz._count.questions} questions · {quiz._count.attempts} attempts</small>
          </div>
          {onStart && <button className="workspace-button" onClick={() => onStart(quiz.id)} type="button">Start quiz</button>}
        </article>
      ))}
    </div>
  );
}

function AttemptList({ attempts, teacher = false }) {
  if (!attempts.length) return <p className="workspace-empty">No quiz attempts yet.</p>;
  return (
    <div className="workspace-list">
      {attempts.map((attempt) => {
        const confidence = summarizeConfidence(attempt.answers);
        return (
          <article className="workspace-list-card" key={attempt.id}>
            <div className="workspace-list-card__body">
              <div className="workspace-chip-row">
                <span className="topic-chip">{attempt.quiz.topic.subject.name}</span>
                <span className="topic-chip topic-chip--muted">{attempt.quiz.topic.name}</span>
                {teacher && <span className="topic-chip topic-chip--blue">{attempt.user.name}</span>}
              </div>
              <h3>{attempt.quiz.title}</h3>
              <small>
                {new Date(attempt.submittedAt).toLocaleString()}
                {(attempt.answers?.length > 0) && ` · Confidence: ${confidence.HIGH} High · ${confidence.MEDIUM} Med · ${confidence.LOW} Low`}
              </small>
            </div>
            <strong className={`workspace-score score-pill score-pill--${scoreTone(attempt.scorePercent)}`}>
              {attempt.scorePercent}%
            </strong>
          </article>
        );
      })}
    </div>
  );
}

function QuizAttemptForm({ quiz, onBack, onSubmitted }) {
  const [answers, setAnswers] = useState(() => Object.fromEntries(
    quiz.questions.map((question) => [question.id, { selectedOption: '', confidence: 'MEDIUM' }])
  ));
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const question = quiz.questions[activeQuestionIndex];
  const reviewedAnswer = result?.answers.find((answer) => answer.questionId === question.id);
  const selectedOption = answers[question.id].selectedOption;
  const hasSelection = selectedOption !== '';
  const isLastQuestion = activeQuestionIndex === quiz.questions.length - 1;
  const allQuestionsAnswered = quiz.questions.every((item) => answers[item.id].selectedOption !== '');
  const unansweredCount = quiz.questions.length - Object.values(answers)
    .filter((answer) => answer.selectedOption !== '').length;

  useEffect(() => {
    if (result) return undefined;
    const timerId = window.setInterval(() => setElapsedSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timerId);
  }, [result]);

  const formattedTime = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;

  async function submitQuiz() {
    if (!allQuestionsAnswered || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/v1/education/quizzes/${quiz.id}/attempts`, {
        answers: quiz.questions.map((question) => ({
          questionId: question.id,
          selectedOption: Number(answers[question.id].selectedOption),
          confidence: answers[question.id].confidence
        }))
      });
      setResult(data.data.attempt);
      await onSubmitted();
    } catch (requestError) {
      setError(getError(requestError, 'Could not submit this quiz.'));
    } finally {
      setSubmitting(false);
    }
  }

  function navigateQuestion(direction) {
    setActiveQuestionIndex((index) => index + direction);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="quiz-attempt" id="student-quizzes" aria-labelledby="attempt-title">
      <header className="quiz-attempt__header">
        <div>
          <button className="quiz-attempt__back" onClick={onBack} type="button">← Back to quizzes</button>
          <p className="workspace-eyebrow">{quiz.topic.subject.name} / {quiz.topic.name}</p>
          <h1 id="attempt-title">{result ? 'Review your answers.' : 'Time for an aha moment.'}</h1>
          <p className="quiz-attempt__quiz-title">{quiz.title}</p>
        </div>
        <div className="quiz-attempt__timer" aria-label={`Time in quiz ${formattedTime}`}>
          <span>TIME IN QUIZ</span>
          <strong>{formattedTime}</strong>
        </div>
      </header>
      <div className="quiz-attempt__progress">
        <div className="quiz-attempt__progress-label">
          <span>QUESTION {String(activeQuestionIndex + 1).padStart(2, '0')} / {String(quiz.questions.length).padStart(2, '0')}</span>
          {result && <strong>SCORE {result.scorePercent}%</strong>}
        </div>
        <div
          className="quiz-attempt__progress-track"
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuemin={0}
          aria-valuemax={quiz.questions.length}
          aria-valuenow={activeQuestionIndex + 1}
        >
          <span style={{ width: `${((activeQuestionIndex + 1) / quiz.questions.length) * 100}%` }} />
        </div>
      </div>
      <div className="quiz-attempt__body">
        <div className="quiz-attempt__main">
          <article className="quiz-question-card">
            <p className="quiz-question-card__points">THINK IT THROUGH</p>
            <h2>{question.prompt}</h2>
            {!result && <p>Choose the best answer, then continue to the next question.</p>}
          </article>
          <div className="quiz-options-heading">
            <span>{result ? 'ANSWER REVIEW' : 'SELECT ONE ANSWER'}</span>
            {result && <span>{reviewedAnswer.confidence.toLowerCase()} confidence</span>}
          </div>
          <fieldset className="quiz-answer-options">
            <legend className="visually-hidden">{question.prompt}</legend>
            {question.options.map((option, optionIndex) => {
              const isSelected = result
                ? reviewedAnswer.selectedOption === optionIndex
                : selectedOption === String(optionIndex);
              const isCorrect = result && reviewedAnswer.correctOption === optionIndex;
              const stateLabel = isCorrect
                ? 'CORRECT'
                : result && isSelected
                  ? 'YOUR ANSWER'
                  : isSelected
                    ? 'SELECTED'
                    : '';
              const stateClass = isCorrect
                ? ' quiz-answer-option--correct'
                : result && isSelected
                  ? ' quiz-answer-option--incorrect'
                  : isSelected
                    ? ' quiz-answer-option--selected'
                    : '';

              return (
                <label className={`quiz-answer-option${stateClass}`} key={optionIndex}>
                  {!result && (
                    <input
                      checked={selectedOption === String(optionIndex)}
                      name={`answer-${question.id}`}
                      onChange={() => setAnswers((current) => ({
                        ...current,
                        [question.id]: { ...current[question.id], selectedOption: String(optionIndex) }
                      }))}
                      type="radio"
                    />
                  )}
                  <span className="quiz-answer-option__letter">{String.fromCharCode(65 + optionIndex)}</span>
                  <span className="quiz-answer-option__text">{option}</span>
                  {stateLabel && <span className="quiz-answer-option__state">{stateLabel}</span>}
                  {isCorrect && <span className="quiz-answer-option__mark" aria-hidden="true">✓</span>}
                  {result && isSelected && !isCorrect && <span className="quiz-answer-option__mark" aria-hidden="true">×</span>}
                </label>
              );
            })}
          </fieldset>
          {error && <p className="workspace-error" role="alert">{error}</p>}
          <div className="quiz-attempt__controls">
            {activeQuestionIndex > 0 ? (
              <button className="workspace-text-button" onClick={() => navigateQuestion(-1)} type="button">
                ← {result ? 'Previous question' : 'Previous'}
              </button>
            ) : <span />}
            {result ? (
              isLastQuestion ? (
                <button className="workspace-button" onClick={onBack} type="button">Done</button>
              ) : (
                <button className="workspace-button" onClick={() => navigateQuestion(1)} type="button">
                  Next question →
                </button>
              )
            ) : isLastQuestion ? (
              <button
                className="workspace-button"
                disabled={!allQuestionsAnswered || submitting}
                onClick={submitQuiz}
                type="button"
              >
                {submitting ? 'Submitting…' : 'Submit quiz'}
              </button>
            ) : (
              <button
                className="workspace-button"
                disabled={!hasSelection}
                onClick={() => navigateQuestion(1)}
                type="button"
              >
                Next question →
              </button>
            )}
          </div>
        </div>
        <aside className={`quiz-feedback-panel${result ? (reviewedAnswer.isCorrect ? ' quiz-feedback-panel--correct' : ' quiz-feedback-panel--incorrect') : ''}`}>
          {result ? (
            <>
              <p className="quiz-feedback-panel__status">
                {reviewedAnswer.isCorrect ? '✓ Correct answer' : '× Not quite'}
              </p>
              <h2>{reviewedAnswer.isCorrect ? 'Keep that momentum.' : 'Mistakes are proof you’re learning.'}</h2>
              {!reviewedAnswer.isCorrect && (
                <p>The correct answer is <strong>{reviewedAnswer.options[reviewedAnswer.correctOption]}</strong>.</p>
              )}
              {reviewedAnswer.explanation && (
                <div className="quiz-feedback-panel__explanation">
                  <span>WHY IT WORKS</span>
                  <p>{reviewedAnswer.explanation}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="workspace-eyebrow">BEFORE YOU CONTINUE</p>
              <h2>Trust your thinking.</h2>
              <p>Your answer and explanation will be shown after you submit the quiz.</p>
              {unansweredCount > 0 && (
                <p className="quiz-feedback-panel__note">
                  {unansweredCount} {unansweredCount === 1 ? 'question' : 'questions'} still need an answer.
                </p>
              )}
              <label className="quiz-confidence">
                How confident are you?
                <select
                  onChange={(event) => setAnswers((current) => ({
                    ...current,
                    [question.id]: { ...current[question.id], confidence: event.target.value }
                  }))}
                  value={answers[question.id].confidence}
                >
                  <option value="LOW">Not sure</option>
                  <option value="MEDIUM">Somewhat sure</option>
                  <option value="HIGH">Very sure</option>
                </select>
              </label>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

function StudentWorkspace({ data, reload, view, user, onNavigate }) {
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [error, setError] = useState('');
  const [showAllAttempts, setShowAllAttempts] = useState(false);
  const recentAttemptByQuiz = new Map();
  data.attempts.forEach((attempt) => {
    if (!recentAttemptByQuiz.has(attempt.quiz.id)) {
      recentAttemptByQuiz.set(attempt.quiz.id, attempt);
    }
  });

  async function startQuiz(quizId) {
    setError('');
    try {
      const { data: response } = await api.get(`/v1/education/quizzes/${quizId}`);
      setActiveQuiz(response.data.quiz);
    } catch (requestError) {
      setError(getError(requestError, 'Could not load this quiz.'));
    }
  }

  return (
    <>
      {activeQuiz ? (
        <QuizAttemptForm quiz={activeQuiz} onBack={() => setActiveQuiz(null)} onSubmitted={reload} />
      ) : view === 'student-decks' ? (
        <LearningDeckWorkspace user={user} />
      ) : view === 'student-quizzes' ? (
        <section className="student-quiz-library" id="student-quizzes" aria-labelledby="student-quiz-library-title">
          <header className="student-quiz-library__heading">
            <div>
              <p className="workspace-eyebrow">YOUR CLASSROOMS</p>
              <h1 id="student-quiz-library-title">Quizzes to explore</h1>
              <p>Choose a quiz and work through it one question at a time.</p>
            </div>
            <span className="student-quiz-library__count">{data.quizzes.length} AVAILABLE</span>
          </header>
          {error && <p className="workspace-error" role="alert">{error}</p>}
          {data.quizzes.length ? (
            <div className="student-quiz-library__list">
              {data.quizzes.map((quiz) => {
                const latestAttempt = recentAttemptByQuiz.get(quiz.id);
                return (
                  <article className="student-quiz-card" key={quiz.id}>
                    <div className="student-quiz-card__content">
                      <p className="workspace-eyebrow">{quiz.topic.subject.name} / {quiz.topic.name}</p>
                      <h2>{quiz.title}</h2>
                      <p className="student-quiz-card__classroom">{quiz.classroom.name}</p>
                      <div className="student-quiz-card__details">
                        <span>{quiz._count.questions} {quiz._count.questions === 1 ? 'question' : 'questions'}</span>
                        <span>{latestAttempt ? `Last score ${latestAttempt.scorePercent}%` : 'Not attempted'}</span>
                      </div>
                    </div>
                    <button className="workspace-button" onClick={() => startQuiz(quiz.id)} type="button">
                      {latestAttempt ? 'Try again' : 'Start quiz'} →
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <section className="workspace-panel">
              <p className="workspace-empty">No quizzes have been assigned to your classrooms yet.</p>
            </section>
          )}
        </section>
      ) : view === 'student-materials' ? (
        <section className="student-materials" id="student-materials" aria-labelledby="student-materials-title">
          <header className="student-quiz-library__heading">
            <div>
              <p className="workspace-eyebrow">FROM YOUR TEACHERS</p>
              <h1 id="student-materials-title">Classroom materials</h1>
              <p>Links and notes shared with your classrooms.</p>
            </div>
            <span className="student-quiz-library__count">{data.materials.length} SHARED</span>
          </header>
          {data.materials.length ? (
            <div className="student-materials__list">
              {data.materials.map((material) => (
                <article className="student-material-card" key={material.id}>
                  <div>
                    <p className="workspace-eyebrow">{material.classroom.name}</p>
                    <h2>{material.title}</h2>
                    {material.description && <p>{material.description}</p>}
                    <small>
                      Shared by {material.sharedBy.displayName || material.sharedBy.name}
                      {' · '}{new Date(material.createdAt).toLocaleDateString()}
                    </small>
                  </div>
                  <a className="workspace-button" href={material.url} rel="noopener noreferrer" target="_blank">
                    Open material ↗
                  </a>
                </article>
              ))}
            </div>
          ) : (
            <section className="workspace-panel">
              <p className="workspace-empty">Your teachers haven’t shared any materials yet.</p>
            </section>
          )}
        </section>
      ) : view === 'student-analytics' ? (
        <StudentAnalytics
          attempts={data.attempts}
          onExploreQuizzes={() => onNavigate?.('student-quizzes')}
        />
      ) : view === 'student-leaderboard' ? (
        <ClassroomLeaderboard classrooms={data.classrooms} />
      ) : view === 'student-badges' ? (
        <BadgeDisplay />
      ) : view === 'student-history' ? (
        <section className="student-quiz-library" id="student-history" aria-labelledby="student-history-title">
          <header className="student-quiz-library__heading">
            <div>
              <p className="workspace-eyebrow">ATTEMPT LOG</p>
              <h1 id="student-history-title">Quiz history</h1>
              <p>Every attempt with your score and confidence distribution.</p>
            </div>
            <span className="student-quiz-library__count">{data.attempts.length} ATTEMPTS</span>
          </header>
          <section className="workspace-panel">
            <AttemptList attempts={data.attempts} />
          </section>
        </section>
      ) : (
        <div className="student-dashboard-content">
          {error && <p className="workspace-error" role="alert">{error}</p>}
          {data.quizzes[0] ? (
            <section className="student-next-quiz" id="student-quizzes" aria-labelledby="next-quiz-title">
              <div>
                <p className="workspace-eyebrow workspace-eyebrow--live">
                  <span className="live-dot" aria-hidden="true" />
                  UP NEXT · RECOMMENDED
                </p>
                <h2 id="next-quiz-title">{data.quizzes[0].title}</h2>
                <div className="student-next-quiz__tags">
                  <span className="topic-chip">{data.quizzes[0].topic.subject.name}</span>
                  <span className="topic-chip">{data.quizzes[0].topic.name}</span>
                  <span className="topic-chip">{data.quizzes[0]._count.questions} questions</span>
                  <span className="topic-chip">{data.quizzes[0].classroom.name}</span>
                </div>
              </div>
              <button className="workspace-button" onClick={() => startQuiz(data.quizzes[0].id)} type="button">
                Start quiz →
              </button>
            </section>
          ) : (
            <section className="student-next-quiz" id="student-quizzes" aria-labelledby="next-quiz-title">
              <div>
                <p className="workspace-eyebrow">NEXT QUIZ</p>
                <h2 id="next-quiz-title">No quizzes assigned yet</h2>
                <p>Your teacher’s quizzes will appear here, or you can generate a live AI quiz from your own notes.</p>
              </div>
              <button className="workspace-button" onClick={() => onNavigate?.('student-decks')} type="button">
                Try AI Live Quiz →
              </button>
            </section>
          )}
          <section className="quick-actions-grid quick-actions-grid--three" aria-label="Quick student shortcuts">
            <button className="quick-action-card quick-action-card--yellow" onClick={() => onNavigate?.('student-decks')} type="button">
              <span className="quick-action-card__icon"><Sparkles aria-hidden="true" size={18} /></span>
              <div>
                <strong>AI Live Quiz</strong>
                <small>Practice from uploaded notes</small>
              </div>
              <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
            </button>
            <button className="quick-action-card quick-action-card--green" onClick={() => onNavigate?.('student-analytics')} type="button">
              <span className="quick-action-card__icon"><BarChart3 aria-hidden="true" size={18} /></span>
              <div>
                <strong>Learning Analytics</strong>
                <small>Score trends, histograms &amp; mastery</small>
              </div>
              <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
            </button>
            <button className="quick-action-card quick-action-card--coral" onClick={() => onNavigate?.('student-badges')} type="button">
              <span className="quick-action-card__icon"><Award aria-hidden="true" size={18} /></span>
              <div>
                <strong>Badges &amp; Streaks</strong>
                <small>Track unlocked milestones</small>
              </div>
              <ArrowRight aria-hidden="true" className="quick-action-card__arrow" size={16} />
            </button>
          </section>
          <div className="student-dashboard-grid">
            {data.quizzes.length > 1 && (
              <section className="workspace-panel" id="student-more-quizzes" aria-labelledby="available-quizzes-title">
                <div className="workspace-panel__heading">
                  <div>
                    <p className="workspace-eyebrow">QUIZZES</p>
                    <h2 id="available-quizzes-title">More quizzes</h2>
                  </div>
                </div>
                <QuizList quizzes={data.quizzes.slice(1)} onStart={startQuiz} />
              </section>
            )}
            <section className="workspace-panel" id="student-history" aria-labelledby="attempt-history-title">
              <div className="workspace-panel__heading">
                <div>
                  <p className="workspace-eyebrow">HISTORY</p>
                  <h2 id="attempt-history-title">Recent attempts</h2>
                </div>
              </div>
              <AttemptList attempts={showAllAttempts ? data.attempts : data.attempts.slice(0, 4)} />
              {data.attempts.length > 4 && (
                <button
                  className="workspace-text-button"
                  onClick={() => setShowAllAttempts((show) => !show)}
                  type="button"
                >
                  {showAllAttempts ? 'Show less' : 'View all attempts'}
                </button>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function StudentSidebar({ user, view, onNavigate, quizCount = 0 }) {
  function navigateTo(section) {
    onNavigate(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const links = [
    { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'student-quizzes', label: 'Quizzes', Icon: ClipboardCheck, count: quizCount },
    { id: 'student-materials', label: 'Materials', Icon: FolderOpen },
    { id: 'student-decks', label: 'Learning decks', Icon: Sparkles },
    { id: 'student-analytics', label: 'Analytics', Icon: BarChart3 },
    { id: 'student-leaderboard', label: 'Leaderboard', Icon: Trophy },
    { id: 'student-badges', label: 'Badges', Icon: Award },
    { id: 'student-history', label: 'History', Icon: History },
    { id: 'profile', label: 'Profile', Icon: UserRound }
  ];

  return (
    <aside className="student-sidebar">
      <nav aria-label="Student dashboard">
        {links.map(({ id, label, Icon, count }) => {
          const active = view === id || (id === 'profile' && view === 'edit-profile');
          return (
            <button
              aria-current={active ? 'page' : undefined}
              className={`student-sidebar__link${active ? ' student-sidebar__link--active' : ''}`}
              key={id}
              onClick={() => navigateTo(id)}
              type="button"
            >
              <span className="sidebar-link__label">
                <Icon aria-hidden="true" size={16} strokeWidth={2.2} />
                <span>{label}</span>
              </span>
              {count > 0 && <span className="sidebar-link__badge">{count}</span>}
            </button>
          );
        })}
      </nav>
      <div className="student-sidebar__profile">
        <span className={`student-sidebar__avatar profile-avatar--${user.profileAvatar?.replace('avatar-', '') || 3}`}>
          <AvatarIcon avatar={user.profileAvatar} size={18} />
        </span>
        <span>
          <strong>{user.displayName || user.name}</strong>
          <small>Student</small>
        </span>
      </div>
    </aside>
  );
}

export default function LearningWorkspace() {
  const { user, signOut, updateUser } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('dashboard');
  const [teacherView, setTeacherView] = useState('teacher-overview');
  const [setupReady, setSetupReady] = useState(false);
  const role = user.role;
  const isStudentDashboard = role === 'STUDENT' && user.profileComplete && !setupReady;
  const isTeacherDashboard = role === 'TEACHER';

  const reload = useCallback(async () => {
    setError('');
    if (role === 'STUDENT' && !user.profileComplete) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const requests = [
        api.get('/v1/education/summary'),
        api.get('/v1/education/quizzes'),
        api.get('/v1/education/attempts'),
        api.get('/v1/classrooms/materials'),
        api.get('/v1/classrooms')
      ];
      if (role === 'TEACHER') {
        requests.push(api.get('/v1/education/subjects'));
      }
      const responses = await Promise.all(requests);
      setData({
        summary: responses[0].data.data.summary,
        quizzes: responses[1].data.data.quizzes,
        attempts: responses[2].data.data.attempts,
        materials: responses[3].data.data.materials,
        classrooms: responses[4].data.data.classrooms,
        subjects: role === 'TEACHER' ? responses[5].data.data.subjects : []
      });
    } catch (requestError) {
      setError(getError(requestError, 'Could not load your learning workspace.'));
    } finally {
      setLoading(false);
    }
  }, [role, user.profileComplete]);

  useEffect(() => { reload(); }, [reload]);

  async function handleSignOut() {
    try {
      await signOut();
      navigate('/');
    } catch (requestError) {
      setError(getError(requestError, 'Could not sign out. Please try again.'));
    }
  }

  function handleProfileSaved(updatedUser, setup) {
    updateUser(updatedUser);
    if (setup) {
      setSetupReady(true);
    } else {
      setView('profile');
    }
  }

  return (
    <div className="learning-page">
      <PageHeader onSignOut={handleSignOut} setupReady={setupReady} user={user} />
      {isStudentDashboard ? (
        <div className="student-dashboard-layout">
          <StudentSidebar onNavigate={setView} quizCount={data?.quizzes?.length || 0} user={user} view={view} />
          <main className="student-dashboard-main">
            {view === 'profile' ? (
              <StudentProfileOverview
                attempts={data?.attempts ?? []}
                error={error}
                loading={loading}
                onEdit={() => setView('edit-profile')}
                summary={data?.summary}
                user={user}
              />
            ) : view === 'edit-profile' ? (
              <StudentProfileForm onCancel={() => setView('profile')} onSaved={handleProfileSaved} setup={false} user={user} />
            ) : (
              <>
                <header className="student-dashboard-heading">
                  <p className="workspace-eyebrow">STUDENT SPACE</p>
                  <h1>Hi, {user.displayName || user.name}</h1>
                </header>
                {error && <p className="workspace-error" role="alert">{error}</p>}
                {loading ? (
                  <p role="status">Loading your dashboard…</p>
                ) : !data ? (
                  <p className="workspace-empty">Your dashboard is unavailable right now.</p>
                ) : (
                  <>
                    <MetricCards metrics={data.summary} role={role} />
                    <div className="workspace-stage" key={view}>
                      <StudentWorkspace data={data} onNavigate={setView} reload={reload} user={user} view={view} />
                    </div>
                  </>
                )}
              </>
            )}
          </main>
        </div>
      ) : isTeacherDashboard ? (
        <div className="student-dashboard-layout">
          <TeacherSidebar
            counts={{
              classrooms: data?.classrooms?.length || 0,
              subjects: data?.subjects?.length || 0,
              quizzes: data?.quizzes?.length || 0,
              materials: data?.materials?.length || 0
            }}
            onNavigate={setTeacherView}
            user={user}
            view={teacherView}
          />
          <main className="student-dashboard-main">
            <p className="workspace-eyebrow">TEACHER WORKSPACE</p>
            <div className="teacher-dashboard-heading">
              <div>
                <h1>Welcome, {user.displayName || user.name}</h1>
                <p className="learning-intro">Classes, assessments, AI quiz generation, and student diagnostics.</p>
              </div>
              <button
                className="workspace-button"
                onClick={() => {
                  setTeacherView('quiz-builder');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                type="button"
              >
                <Sparkles aria-hidden="true" size={15} />
                Create a quiz
              </button>
            </div>
            {error && <p className="workspace-error" role="alert">{error}</p>}
            {loading ? (
              <p role="status">Loading your workspace…</p>
            ) : !data ? (
              <p className="workspace-empty">Your workspace is unavailable right now.</p>
            ) : (
              <>
                <MetricCards metrics={data.summary} role={role} />
                <div className="workspace-stage" key={teacherView}>
                  <TeacherWorkspace data={data} onNavigate={setTeacherView} reload={reload} view={teacherView} />
                </div>
              </>
            )}
          </main>
        </div>
      ) : (
        <main className="learning-content learning-content--onboarding">
          {role === 'STUDENT' && !user.profileComplete ? (
            <StudentProfileForm onSaved={handleProfileSaved} setup user={user} />
          ) : setupReady ? (
            <SetupComplete onContinue={() => setSetupReady(false)} />
          ) : null}
        </main>
      )}
    </div>
  );
}
