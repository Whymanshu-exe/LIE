import {
  ArrowUpRight,
  BookOpen,
  CircleHelp,
  FileText,
  Flame,
  Grid2X2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  Users
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import './Dashboard.css';

const studentNavigation = [
  { label: 'Dashboard', icon: Grid2X2, href: '#dashboard' },
  { label: 'Courses', icon: BookOpen, href: '#courses' },
  { label: 'Quizzes', icon: CircleHelp, href: '#today-quiz' },
  { label: 'Leaderboard', icon: Trophy, href: '#leaderboard' },
  { label: 'Profile', icon: UserRound, href: '#student-profile' }
];

const teacherNavigation = [
  { label: 'Dashboard', icon: Grid2X2, href: '#dashboard' },
  { label: 'Classes', icon: Users, href: '#classes' },
  { label: 'Quizzes', icon: CircleHelp, href: '#quiz-builder' },
  { label: 'Materials', icon: FileText, href: '#classes' },
  { label: 'Students', icon: UserRound, href: '#students-needing-attention' },
  { label: 'Profile', icon: UserRound, href: '#teacher-profile' }
];

const courses = [
  { subject: 'Mathematics', title: 'Calculus, minus the chaos.', lessons: '8 lessons · 3 to go', progress: 62, color: 'yellow' },
  { subject: 'Science', title: 'Make sense of motion.', lessons: '10 lessons · 6 to go', progress: 40, color: 'green' },
  { subject: 'Computer science', title: 'Think it. Build it.', lessons: '12 lessons · 8 to go', progress: 34, color: 'coral' },
  { subject: 'English', title: 'Words with impact.', lessons: '6 lessons · 2 to go', progress: 66, color: 'blue' }
];

const classes = [
  { name: 'Calculus · P1', students: 32, average: '86%', activity: 'Today', status: 'On track', tone: 'good' },
  { name: 'Algebra II · P2', students: 28, average: '79%', activity: 'Yesterday', status: 'Review', tone: 'attention' },
  { name: 'Geometry · P4', students: 31, average: '84%', activity: 'Today', status: 'On track', tone: 'good' },
  { name: 'Calculus · P5', students: 30, average: '81%', activity: '2 days ago', status: 'On track', tone: 'good' }
];

const studentsNeedingAttention = [
  { name: 'Jamie Chen', detail: 'Algebra II · 2 missed quizzes', score: '58%' },
  { name: 'Sam Rivera', detail: 'Calculus · Low quiz average', score: '61%' },
  { name: 'Noah Williams', detail: 'Geometry · 3 days inactive', score: '64%' }
];

function Logo() {
  return (
    <Link className="dashboard-brand" to="/" aria-label="Learning Intelligence Engine home">
      <span className="dashboard-brand__mark">LIE</span>
      <span className="dashboard-brand__name">Learning<br />Intelligence Engine</span>
    </Link>
  );
}

function getInitials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function DashboardHeader({ role, user, onLogout }) {
  const isTeacher = role === 'teacher';

  return (
    <header className="dashboard-header">
      <Logo />
      <label className="dashboard-search">
        <Search size={17} aria-hidden="true" />
        <input
          aria-label="Search workspace"
          placeholder={isTeacher ? 'Search your workspace' : 'Search anything. Learn something.'}
          type="search"
        />
      </label>
      <span className="workspace-label">{isTeacher ? 'TEACHER WORKSPACE' : 'STUDENT SPACE'}</span>
      <div className="dashboard-header__spacer" />
      {!isTeacher && (
        <>
          <div className="stat-chip stat-chip--streak">
            <Flame size={15} aria-hidden="true" />
            <span>7 DAY STREAK</span>
          </div>
          <div className="stat-chip stat-chip--xp">
            <Star size={15} aria-hidden="true" />
            <span>2,480 XP</span>
          </div>
        </>
      )}
      <span
        className="header-avatar"
        id={isTeacher ? 'teacher-profile' : 'student-profile'}
        role="img"
        aria-label={`${user.name} profile`}
      >
        {getInitials(user.name)}
      </span>
      <button className="logout-button" type="button" onClick={onLogout}>Log out</button>
    </header>
  );
}

function DashboardSidebar({ role, user }) {
  const isTeacher = role === 'teacher';
  const navigation = isTeacher ? teacherNavigation : studentNavigation;

  return (
    <aside className={`dashboard-sidebar${isTeacher ? ' dashboard-sidebar--teacher' : ''}`}>
      <p className="sidebar-label">YOUR WORKSPACE</p>
      <nav className="sidebar-nav" aria-label={`${role} workspace`}>
        {navigation.map(({ label, icon: Icon, href }, index) => (
          <a
            className={`sidebar-link${index === 0 ? ' sidebar-link--active' : ''}`}
            href={href}
            key={label}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </nav>
      {!isTeacher && (
        <section className="sidebar-promo" aria-label="Learning motivation">
          <span>SMALL STEPS.</span>
          <strong>Big brain energy.</strong>
          <p>Your next aha moment is one lesson away.</p>
          <a href="#courses">KEEP GOING <ArrowUpRight size={13} aria-hidden="true" /></a>
        </section>
      )}
      <div className="sidebar-profile">
        <span className="sidebar-profile__avatar">{getInitials(user.name)}</span>
        <span>
          <strong>{user.name}</strong>
          <small>{isTeacher ? 'Teacher workspace' : 'Student workspace'}</small>
        </span>
      </div>
    </aside>
  );
}

function CourseCard({ course }) {
  return (
    <a className="course-card" href="#courses">
      <span className={`course-tag course-tag--${course.color}`}>{course.subject}</span>
      <strong>{course.title}</strong>
      <span className="course-card__lessons">{course.lessons}</span>
      <span
        className={`course-progress course-progress--${course.color}`}
        role="progressbar"
        aria-label={`${course.subject} course progress`}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={course.progress}
      >
        <span style={{ width: `${course.progress}%` }} />
      </span>
      <span className="visually-hidden">{course.progress}% complete</span>
    </a>
  );
}

function StudentDashboard() {
  return (
    <div className="student-dashboard">
      <div className="dashboard-intro">
        <div>
          <p className="dashboard-date">MONDAY, OCTOBER 19</p>
          <h1>Hey Alex, keep the streak alive.</h1>
          <p className="dashboard-subtitle">A little practice today. A big breakthrough tomorrow.</p>
        </div>
        <span className="level-chip">LEVEL 12</span>
      </div>

      <div className="student-grid">
        <div className="student-main-column">
          <section className="continue-card" aria-labelledby="continue-title">
            <div className="continue-card__copy">
              <span className="eyebrow-tag">CONTINUE LEARNING</span>
              <h2 id="continue-title">Small slopes.<br />Big possibilities.</h2>
              <p>Mathematics / Calculus · Lesson 4 of 8</p>
            </div>
            <div className="continue-card__progress">
              <strong>You’re finding your flow.</strong>
              <div className="progress-label"><span>COURSE PROGRESS</span><span>60%</span></div>
              <span className="striped-progress" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="60">
                <span />
              </span>
              <a className="dashboard-button dashboard-button--yellow" href="#courses">
                Pick up where I left off <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="courses-section" id="courses" aria-labelledby="courses-title">
            <div className="section-heading">
              <h2 id="courses-title">Your learning lineup</h2>
              <a href="#courses">All courses <ArrowUpRight size={14} aria-hidden="true" /></a>
            </div>
            <div className="course-grid">
              {courses.map((course) => <CourseCard course={course} key={course.subject} />)}
            </div>
          </section>
        </div>

        <aside className="student-side-column">
          <section className="quiz-card" id="today-quiz" aria-labelledby="quiz-title">
            <a className="eyebrow-tag" href="#today-quiz">TODAY’S QUIZ <ArrowUpRight size={13} aria-hidden="true" /></a>
            <h2 id="quiz-title">Ready for a brain stretch?</h2>
            <p>5 questions · 3 minutes · +100 XP</p>
          </section>
          <section className="leaderboard-card" id="leaderboard" aria-labelledby="leaderboard-title">
            <div className="section-heading">
              <h2 id="leaderboard-title">The weekly climb</h2>
              <a href="#leaderboard" aria-label="View leaderboard"><ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            <ol>
              <li><span><b>01</b> Jamie Chen</span><strong>3,120</strong></li>
              <li><span><b>02</b> Sam Rivera</span><strong>2,860</strong></li>
              <li className="leaderboard-card__you"><span><b>03</b> Alex (you)</span><strong>2,480</strong></li>
            </ol>
            <p>Top 3%. Not bad, Alex.</p>
          </section>
        </aside>
      </div>
      <a className="ask-ai-button" href="#today-quiz"><Sparkles size={16} aria-hidden="true" /> Ask AI</a>
    </div>
  );
}

function TeacherDashboard() {
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');

  function handleGenerate(event) {
    event.preventDefault();
    setNotice(prompt.trim()
      ? 'AI question generation is not connected yet. Your prompt is ready to use when it is.'
      : 'Add a quiz topic before generating questions.');
  }

  return (
    <div className="teacher-dashboard">
      <div className="teacher-heading">
        <h1>Good morning, Alex</h1>
        <a className="dashboard-button dashboard-button--blue" href="#quiz-builder">
          <Plus size={16} aria-hidden="true" /> Create
        </a>
      </div>

      <section className="teacher-metrics" aria-label="Teaching overview">
        <div className="metric-card"><span>Students</span><strong>248</strong></div>
        <div className="metric-card"><span>Average score</span><strong>82.4%</strong></div>
        <div className="metric-card"><span>Quizzes this week</span><strong>12</strong></div>
        <div className="metric-card"><span>Pending reviews</span><strong>18</strong></div>
      </section>

      <div className="teacher-content-grid">
        <div className="teacher-main-column">
          <section className="panel classes-panel" id="classes" aria-labelledby="classes-title">
            <h2 id="classes-title">My classes</h2>
            <div className="class-table-wrap">
              <table className="class-table">
                <thead>
                  <tr><th>Class</th><th>Students</th><th>Average</th><th>Last activity</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {classes.map((classItem) => (
                    <tr key={classItem.name}>
                      <td>{classItem.name}</td>
                      <td>{classItem.students}</td>
                      <td>{classItem.average}</td>
                      <td>{classItem.activity}</td>
                      <td><span className={`status-tag status-tag--${classItem.tone}`}>{classItem.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel quiz-builder" id="quiz-builder" aria-labelledby="quiz-builder-title">
            <div className="quiz-builder__heading">
              <div>
                <h2 id="quiz-builder-title">Generate quiz with AI</h2>
                <p>Describe the quiz you want to build.</p>
              </div>
              <Sparkles size={21} aria-hidden="true" />
            </div>
            <form onSubmit={handleGenerate}>
              <label htmlFor="quiz-prompt">Quiz prompt</label>
              <input
                id="quiz-prompt"
                onChange={(event) => {
                  setPrompt(event.target.value);
                  setNotice('');
                }}
                placeholder="e.g. Six questions on derivatives"
                value={prompt}
              />
              <button className="dashboard-button" type="submit">
                <Sparkles size={15} aria-hidden="true" /> Generate quiz with AI
              </button>
              {notice && <p className="form-notice" role="status">{notice}</p>}
            </form>
          </section>
        </div>

        <aside className="teacher-side-column">
          <section className="panel attention-panel" id="students-needing-attention" aria-labelledby="attention-title">
            <h2 id="attention-title">Needs attention</h2>
            <p>3 students falling behind</p>
            <ul>
              {studentsNeedingAttention.map((student) => (
                <li key={student.name}>
                  <span><strong>{student.name}</strong><small>{student.detail}</small></span>
                  <b>{student.score}</b>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel performance-panel" aria-labelledby="performance-title">
            <h2 id="performance-title">Recent quiz performance</h2>
            <p>Class average (%)</p>
            <div className="chart-bars" role="img" aria-label="Class averages for six recent quizzes: 71, 78, 74, 86, 81, and 91 percent">
              {[71, 78, 74, 86, 81, 91].map((score, index) => (
                <div className="chart-bar" key={`${score}-${index}`}>
                  <strong>{score}</strong>
                  <span style={{ height: `${score}%` }} />
                  <small>{String(index + 1).padStart(2, '0')}</small>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState('');
  const role = user.role.toLowerCase();
  const navigation = role === 'teacher' ? teacherNavigation : studentNavigation;

  async function handleLogout() {
    setLogoutError('');
    try {
      await signOut();
      navigate('/');
    } catch (error) {
      setLogoutError(error.response?.data?.message || 'Could not sign out. Please try again.');
    }
  }

  return (
    <div className={`dashboard dashboard--${role}`} id="dashboard">
      <DashboardHeader role={role} user={user} onLogout={handleLogout} />
      <div className="dashboard-layout">
        <DashboardSidebar role={role} user={user} />
        <main className="dashboard-main">
          {logoutError && <p className="dashboard-error" role="alert">{logoutError}</p>}
          {role === 'teacher' ? <TeacherDashboard /> : <StudentDashboard />}
        </main>
      </div>
      <nav className="mobile-dashboard-nav" aria-label="Dashboard navigation">
        {navigation.slice(0, 5).map(({ label, icon: Icon, href }) => (
          <a href={href} key={label} aria-label={label}><Icon size={18} aria-hidden="true" /></a>
        ))}
      </nav>
    </div>
  );
}
