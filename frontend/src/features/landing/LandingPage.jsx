import { useEffect, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { ArrowUpRight, Leaf, Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import useGoogleSignIn from '../auth/useGoogleSignIn';
import './LandingPage.css';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const fallingLeaves = [
  { left: '3%', size: 20, duration: '4.8s', delay: '-2.7s', drift: '42px', end: '-18px', rotation: '250deg', color: '#4d96ff' },
  { left: '10%', size: 16, duration: '5.5s', delay: '-4.1s', drift: '-36px', end: '24px', rotation: '-220deg', color: '#ff6b6b' },
  { left: '17%', size: 24, duration: '4.4s', delay: '-1.8s', drift: '28px', end: '-32px', rotation: '210deg', color: '#d8a900' },
  { left: '24%', size: 18, duration: '5.2s', delay: '-3.3s', drift: '-44px', end: '18px', rotation: '-250deg', color: '#4d96ff' },
  { left: '31%', size: 15, duration: '4.7s', delay: '-2.1s', drift: '32px', end: '-22px', rotation: '230deg', color: '#ff6b6b' },
  { left: '38%', size: 21, duration: '5.7s', delay: '-4.5s', drift: '-30px', end: '35px', rotation: '-210deg', color: '#d8a900' },
  { left: '45%', size: 17, duration: '4.5s', delay: '-1.5s', drift: '40px', end: '-28px', rotation: '260deg', color: '#4d96ff' },
  { left: '52%', size: 23, duration: '5.3s', delay: '-3.9s', drift: '-34px', end: '22px', rotation: '-230deg', color: '#ff6b6b' },
  { left: '59%', size: 16, duration: '4.9s', delay: '-2.4s', drift: '46px', end: '-16px', rotation: '220deg', color: '#d8a900' },
  { left: '66%', size: 20, duration: '5.6s', delay: '-4.3s', drift: '-38px', end: '30px', rotation: '-260deg', color: '#4d96ff' },
  { left: '73%', size: 18, duration: '4.6s', delay: '-1.9s', drift: '30px', end: '-24px', rotation: '240deg', color: '#ff6b6b' },
  { left: '80%', size: 22, duration: '5.1s', delay: '-3.6s', drift: '-42px', end: '20px', rotation: '-220deg', color: '#d8a900' },
  { left: '87%', size: 16, duration: '4.3s', delay: '-2.2s', drift: '36px', end: '-30px', rotation: '250deg', color: '#4d96ff' },
  { left: '95%', size: 21, duration: '5.4s', delay: '-4.6s', drift: '-28px', end: '26px', rotation: '-240deg', color: '#ff6b6b' }
];

const roles = [
  {
    id: 'student',
    number: '01',
    label: 'LEARN YOUR WAY',
    title: "I'm a Student",
    description: 'Build your skills. Chase your next aha.',
    features: 'QUIZZES / XP / AI TUTOR',
    color: 'yellow'
  },
  {
    id: 'teacher',
    number: '02',
    label: 'TEACH YOUR WAY',
    title: 'Join as a Teacher',
    description: 'Request teacher access from the LIE administrator.',
    features: 'CREATE / ASSIGN / INSIGHTS',
    color: 'blue'
  }
];

function FallingLeaves({ containerClassName, leafClassName }) {
  return (
    <div className={containerClassName} aria-hidden="true">
      {fallingLeaves.map((leaf, index) => (
        <Leaf
          className={leafClassName}
          key={index}
          size={leaf.size}
          strokeWidth={2.2}
          style={{
            left: leaf.left,
            color: leaf.color,
            '--leaf-duration': leaf.duration,
            '--leaf-delay': leaf.delay,
            '--leaf-drift': leaf.drift,
            '--leaf-end-drift': leaf.end,
            '--leaf-rotation': leaf.rotation
          }}
        />
      ))}
    </div>
  );
}

function IntroLoader({ exiting }) {
  return (
    <div
      className={`intro-loader${exiting ? ' intro-loader--exiting' : ''}`}
      role="status"
      aria-label="Loading Learning Intelligence Engine"
    >
      <FallingLeaves containerClassName="loader-leaves" leafClassName="loader-leaf" />
      <div className="loader-stage" aria-hidden="true">
        <span className="loader-tile loader-tile--l">L</span>
        <span className="loader-tile loader-tile--i">I</span>
        <span className="loader-tile loader-tile--e">E</span>
      </div>
      <p className="loader-wordmark">Learning Intelligence Engine</p>
      <div className="loader-progress" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { error, submitting, handleSuccess, handleError } = useGoogleSignIn();

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="Learning Intelligence Engine home">
        <span className="brand-mark">LIE</span>
        <span className="brand-name">Learning<br />Intelligence Engine</span>
      </Link>

      <button
        className="mobile-menu-toggle"
        type="button"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>

      <nav
        className={`site-nav${menuOpen ? ' site-nav--open' : ''}`}
        id="primary-navigation"
        aria-label="Main navigation"
      >
        <Link to="/login" onClick={() => setMenuOpen(false)}>The toolkit</Link>
        <Link to="/login" onClick={() => setMenuOpen(false)}>How it works</Link>
        <Link
          state={{ intent: 'teacher' }}
          to="/login"
          onClick={() => setMenuOpen(false)}
        >
          For teachers
        </Link>
        <Link className="mobile-sign-in" to="/login" onClick={() => setMenuOpen(false)}>
          Log in with Google
        </Link>
      </nav>

      {googleClientId ? (
        <div className="header-login">
          <GoogleLogin
            onSuccess={handleSuccess}
            onError={handleError}
            useOneTap={false}
            text="signin_with"
            width="180"
          />
          {submitting && <span className="header-login-status" role="status">Signing in…</span>}
          {error && <span className="header-login-error" role="alert">{error}</span>}
        </div>
      ) : (
        <Link className="button header-login" to="/login">
          Log in <ArrowUpRight aria-hidden="true" size={16} />
        </Link>
      )}
    </header>
  );
}

function RoleCards() {
  return (
    <section className="roles-section" aria-label="Choose your learning role">
      <div className="role-grid">
        {roles.map((role) => (
          <Link
            className={`role-card role-card--${role.color}`}
            state={role.id === 'teacher' ? { intent: 'teacher' } : undefined}
            to="/login"
            key={role.id}
          >
            <span className="role-card__label">{role.number} / {role.label}</span>
            <span className="role-card__arrow" aria-hidden="true">
              <ArrowUpRight size={22} />
            </span>
            <span className="role-card__title">{role.title}</span>
            <span className="role-card__description">{role.description}</span>
            <span className="role-card__features">{role.features}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function LandingPage() {
  const [loading, setLoading] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setLoading(false);
      return undefined;
    }

    const exitTimer = window.setTimeout(() => setExiting(true), 2350);
    const removeTimer = window.setTimeout(() => setLoading(false), 2750);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return (
    <div className="landing-page">
      {loading && <IntroLoader exiting={exiting} />}
      <div className="landing-content" aria-hidden={loading} inert={loading}>
        <Header />
        <main>
          <section className="hero" aria-labelledby="hero-heading">
            <FallingLeaves containerClassName="hero-leaves" leafClassName="hero-leaf" />
            <div className="hero-content">
              <p className="hero-eyebrow">YOUR NEXT AHA STARTS HERE</p>
              <h1 className="hero-title" id="hero-heading">
                <span>BIG IDEAS.</span>
                <span className="hero-title__highlight">BIGGER YOU.</span>
              </h1>
              <p className="hero-description">
                A little curiosity goes a long way. Learn, teach, and turn
                everyday practice into extraordinary progress.
              </p>
            </div>
          </section>
          <RoleCards />
        </main>
      </div>
    </div>
  );
}
