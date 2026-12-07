import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import api from '../../lib/api';
import { UserRound } from 'lucide-react';
import './LearningWorkspace.css';

const profileSubjects = ['Mathematics', 'Science', 'Computer Science', 'English'];
const profileAvatars = Array.from({ length: 8 }, (_, index) => `avatar-${index + 1}`);

function getError(error, fallback) {
  return error.response?.data?.message || fallback;
}

function PageHeader({ user, onSignOut, setupReady }) {
  const isSettingUp = user.role === 'STUDENT' && (!user.profileComplete || setupReady);
  return (
    <header className="learning-header">
      <Link className="learning-brand" to="/dashboard">
        LIE <span>Learning Intelligence Engine</span>
      </Link>
      {isSettingUp && <span className="setup-header-note">YOUR NEXT CHAPTER STARTS HERE</span>}
      {!isSettingUp && (
        <div className="learning-header__account">
          <span>{user.displayName || user.name}</span>
          {user.isAdmin && (
            <Link className="workspace-button workspace-button--secondary" to="/admin/teacher-requests">
              Admin requests
            </Link>
          )}
          <button className="workspace-button workspace-button--secondary" onClick={onSignOut} type="button">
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
  const [grade, setGrade] = useState(user.grade ? String(user.grade) : '');
  const [subjects, setSubjects] = useState(user.subjects || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
        grade: Number(grade),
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
                <span aria-hidden="true"><UserRound size={28} strokeWidth={2.2} /></span>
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
          <legend>Your grade</legend>
          <div className="profile-options">
            {[9, 10, 11, 12].map((option) => (
              <label className="profile-choice" key={option}>
                <input
                  checked={grade === String(option)}
                  name="grade"
                  onChange={() => setGrade(String(option))}
                  required={!grade}
                  type="radio"
                  value={option}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
          <UserRound aria-hidden="true" size={52} />
        </span>
        <div className="student-profile-card__details">
          <h2>{user.displayName}</h2>
          <p className="workspace-eyebrow">GRADE {user.grade} / STUDENT</p>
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

function MetricCards({ metrics, role }) {
  const entries = role === 'TEACHER'
    ? [
        ['Classrooms', metrics.classroomCount],
        ['Student enrollments', metrics.studentCount],
        ['Quizzes', metrics.quizCount],
        ['Average score', metrics.averageScore === null ? '—' : `${metrics.averageScore}%`]
      ]
    : [
        ['Classrooms', metrics.classroomCount],
        ['Available quizzes', metrics.availableQuizCount],
        ['Completed attempts', metrics.attemptCount],
        ['Average score', metrics.averageScore === null ? '—' : `${metrics.averageScore}%`]
      ];

  return (
    <div className="learning-metrics">
      {entries.map(([label, value]) => (
        <article className="learning-metric" key={label}>
          <span>{label}</span>
          <strong>{value ?? 0}</strong>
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
    <section className="workspace-panel" aria-labelledby="classrooms-title">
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
    <section className="workspace-panel" aria-labelledby="subjects-title">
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
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const topics = subjects.flatMap((subject) => (
    subject.topics.map((topic) => ({
      ...topic,
      subjectName: subject.name
    }))
  ));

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

  return (
    <section className="workspace-panel" aria-labelledby="quiz-builder-title">
      <div className="workspace-panel__heading">
        <div><p className="workspace-eyebrow">ASSESSMENT</p><h2 id="quiz-builder-title">Create a quiz</h2></div>
      </div>
      {(!classrooms.length || !topics.length) ? (
        <p className="workspace-empty">Create a classroom, subject, and topic before creating a quiz.</p>
      ) : (
        <form className="workspace-form" onSubmit={createQuiz}>
          <label>
            Quiz title
            <input maxLength={160} onChange={(event) => setTitle(event.target.value)} required value={title} />
          </label>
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
              disabled={questions.length >= 30}
              onClick={() => setQuestions((current) => [
                ...current,
                { prompt: '', options: ['', ''], correctOption: 0, explanation: '' }
              ])}
              type="button"
            >
              Add question
            </button>
            <button className="workspace-button" disabled={working} type="submit">
              {working ? 'Publishing…' : 'Publish quiz'}
            </button>
          </div>
        </form>
      )}
      <Notice error={error} status={notice} />
    </section>
  );
}

function TeacherWorkspace({ data, reload }) {
  return (
    <>
      <ClassroomManager classrooms={data.classrooms} onCreated={reload} />
      <SubjectManager subjects={data.subjects} onCreated={reload} />
      <QuizComposer classrooms={data.classrooms} onCreated={reload} subjects={data.subjects} />
      <section className="workspace-panel" aria-labelledby="teacher-quizzes-title">
        <p className="workspace-eyebrow">CLASS CONTENT</p>
        <h2 id="teacher-quizzes-title">Published quizzes</h2>
        <QuizList quizzes={data.quizzes} />
        <h2 className="workspace-subheading">Student attempts</h2>
        <AttemptList attempts={data.attempts} teacher />
      </section>
    </>
  );
}

function QuizList({ quizzes, onStart }) {
  if (!quizzes.length) return <p className="workspace-empty">No quizzes yet.</p>;
  return (
    <div className="workspace-list">
      {quizzes.map((quiz) => (
        <article className="workspace-list-card" key={quiz.id}>
          <div>
            <h3>{quiz.title}</h3>
            <p>{quiz.topic.subject.name} · {quiz.topic.name} · {quiz.classroom.name}</p>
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
      {attempts.map((attempt) => (
        <article className="workspace-list-card" key={attempt.id}>
          <div>
            <h3>{attempt.quiz.title}</h3>
            <p>{attempt.quiz.topic.subject.name} · {attempt.quiz.topic.name}{teacher ? ` · ${attempt.user.name}` : ''}</p>
            <small>{new Date(attempt.submittedAt).toLocaleString()}</small>
          </div>
          <strong className="workspace-score">{attempt.scorePercent}%</strong>
        </article>
      ))}
    </div>
  );
}

function QuizAttemptForm({ quiz, onBack, onSubmitted }) {
  const [answers, setAnswers] = useState(() => Object.fromEntries(
    quiz.questions.map((question) => [question.id, { selectedOption: '', confidence: 'MEDIUM' }])
  ));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function submit(event) {
    event.preventDefault();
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

  return (
    <section className="workspace-panel" aria-labelledby="attempt-title">
      <button className="workspace-text-button" onClick={onBack} type="button">← Back to quizzes</button>
      <p className="workspace-eyebrow">{quiz.topic.subject.name} · {quiz.topic.name}</p>
      <h2 id="attempt-title">{quiz.title}</h2>
      {result ? (
        <div className="attempt-result">
          <p className="attempt-result__score">Your score: {result.scorePercent}%</p>
          {result.answers.map((answer) => (
            <article className="answer-review" key={answer.questionId}>
              <h3>{answer.prompt}</h3>
              <p className={answer.isCorrect ? 'answer-review__correct' : 'answer-review__incorrect'}>
                {answer.isCorrect ? 'Correct' : 'Not quite'} · Your confidence: {answer.confidence.toLowerCase()}
              </p>
              <p>Correct answer: {answer.options[answer.correctOption]}</p>
              {answer.explanation && <p>{answer.explanation}</p>}
            </article>
          ))}
          <button className="workspace-button" onClick={onBack} type="button">Done</button>
        </div>
      ) : (
        <form className="workspace-form" onSubmit={submit}>
          {quiz.questions.map((question) => (
            <fieldset className="question-editor" key={question.id}>
              <legend>{question.prompt}</legend>
              {question.options.map((option, optionIndex) => (
                <label className="answer-choice" key={optionIndex}>
                  <input
                    checked={answers[question.id].selectedOption === String(optionIndex)}
                    name={`answer-${question.id}`}
                    onChange={() => setAnswers((current) => ({
                      ...current,
                      [question.id]: { ...current[question.id], selectedOption: String(optionIndex) }
                    }))}
                    required
                    type="radio"
                  />
                  {option}
                </label>
              ))}
              <label>
                How confident are you?
                <select
                  onChange={(event) => setAnswers((current) => ({
                    ...current,
                    [question.id]: { ...current[question.id], confidence: event.target.value }
                  }))}
                  value={answers[question.id].confidence}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </label>
            </fieldset>
          ))}
          {error && <p className="workspace-error" role="alert">{error}</p>}
          <button className="workspace-button" disabled={submitting} type="submit">
            {submitting ? 'Submitting…' : 'Submit answers'}
          </button>
        </form>
      )}
    </section>
  );
}

function StudentWorkspace({ data, reload }) {
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [error, setError] = useState('');
  const [showAllAttempts, setShowAllAttempts] = useState(false);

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
      ) : (
        <div className="student-dashboard-content">
          {error && <p className="workspace-error" role="alert">{error}</p>}
          {data.quizzes[0] ? (
            <section className="student-next-quiz" id="student-quizzes" aria-labelledby="next-quiz-title">
              <div>
                <p className="workspace-eyebrow">NEXT QUIZ</p>
                <h2 id="next-quiz-title">{data.quizzes[0].title}</h2>
                <p>
                  {data.quizzes[0].topic.subject.name} · {data.quizzes[0].topic.name}
                  {' · '}{data.quizzes[0]._count.questions} questions
                </p>
              </div>
              <button className="workspace-button" onClick={() => startQuiz(data.quizzes[0].id)} type="button">
                Start quiz
              </button>
            </section>
          ) : (
            <section className="student-next-quiz" id="student-quizzes" aria-labelledby="next-quiz-title">
              <div>
                <p className="workspace-eyebrow">NEXT QUIZ</p>
                <h2 id="next-quiz-title">No quizzes assigned yet</h2>
                <p>Your teacher’s quizzes will appear here.</p>
              </div>
            </section>
          )}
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

function StudentSidebar({ user, view, onNavigate }) {
  function navigateTo(section) {
    if (section === 'profile') {
      onNavigate('profile');
      window.scrollTo({ top: 0 });
      return;
    }

    onNavigate(section);
    if (section === 'dashboard') {
      window.scrollTo({ top: 0 });
      return;
    }
    window.setTimeout(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  const links = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'student-quizzes', label: 'Quizzes' },
    { id: 'student-history', label: 'History' },
    { id: 'profile', label: 'Profile' }
  ];

  return (
    <aside className="student-sidebar">
      <nav aria-label="Student dashboard">
        {links.map(({ id, label }) => (
          <button
            aria-current={(view === id || (id === 'profile' && view === 'edit-profile')) ? 'page' : undefined}
            className={`student-sidebar__link${view === id || (id === 'profile' && view === 'edit-profile') ? ' student-sidebar__link--active' : ''}`}
            key={id}
            onClick={() => navigateTo(id)}
            type="button"
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="student-sidebar__profile">
        <span className={`student-sidebar__avatar profile-avatar--${user.profileAvatar?.replace('avatar-', '') || 3}`}>
          <UserRound aria-hidden="true" size={18} />
        </span>
        <span>
          <strong>{user.displayName || user.name}</strong>
          <small>Grade {user.grade}</small>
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
  const [setupReady, setSetupReady] = useState(false);
  const role = user.role;
  const isStudentDashboard = role === 'STUDENT' && user.profileComplete && !setupReady;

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
        api.get('/v1/education/attempts')
      ];
      if (role === 'TEACHER') {
        requests.push(api.get('/v1/classrooms'), api.get('/v1/education/subjects'));
      }
      const responses = await Promise.all(requests);
      setData({
        summary: responses[0].data.data.summary,
        quizzes: responses[1].data.data.quizzes,
        attempts: responses[2].data.data.attempts,
        classrooms: role === 'TEACHER' ? responses[3].data.data.classrooms : [],
        subjects: role === 'TEACHER' ? responses[4].data.data.subjects : []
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
          <StudentSidebar onNavigate={setView} user={user} view={view} />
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
                    <StudentWorkspace data={data} reload={reload} />
                  </>
                )}
              </>
            )}
          </main>
        </div>
      ) : (
        <main className={`learning-content${role === 'STUDENT' ? ' learning-content--onboarding' : ''}`}>
          {role === 'STUDENT' && !user.profileComplete ? (
            <StudentProfileForm onSaved={handleProfileSaved} setup user={user} />
          ) : setupReady ? (
            <SetupComplete onContinue={() => setSetupReady(false)} />
          ) : (
            <>
              <p className="workspace-eyebrow">TEACHER WORKSPACE</p>
              <h1>Welcome, {user.displayName || user.name}</h1>
              <p className="learning-intro">Classes, assessments, and student progress.</p>
              {error && <p className="workspace-error" role="alert">{error}</p>}
              {loading ? (
                <p role="status">Loading your workspace…</p>
              ) : !data ? (
                <p className="workspace-empty">Your workspace is unavailable right now.</p>
              ) : (
                <>
                  <MetricCards metrics={data.summary} role={role} />
                  <TeacherWorkspace data={data} reload={reload} />
                </>
              )}
            </>
          )}
        </main>
      )}
    </div>
  );
}
