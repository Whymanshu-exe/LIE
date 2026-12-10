import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import "./InfoPage.css";

/**
 * One page component that renders the description for
 * "The toolkit", "How it works" and "For teachers".
 * Edit the text in SECTIONS below. Nothing else needs to change.
 */
const SECTIONS = {
  toolkit: {
    eyebrow: "The toolkit",
    title: "Everything you need to practice, in one place.",
    intro:
      "LIE brings quizzes, your own study materials and AI-built lessons together, so every minute of practice goes where you need it most.",
    cards: [
      {
        tag: "01 / Quizzes",
        title: "Quizzes, one question at a time",
        text: "Work through a quiz at your own pace with a timer, rate how confident you are before you submit, and see an explanation for every answer.",
        color: "yellow",
      },
      {
        tag: "02 / Learning decks",
        title: "Lessons built from your weak spots",
        text: "Turn a topic you need more practice on into a focused, slide-by-slide lesson generated from your own material.",
        color: "blue",
      },
      {
        tag: "03 / Materials",
        title: "Bring your own notes",
        text: "Upload your PDFs and notes. They are indexed so lessons and questions come from what you are actually studying.",
        color: "red",
      },
      {
        tag: "04 / Progress",
        title: "See how far you've come",
        text: "Track completed attempts and your average score, review your history, and see where you stand on the leaderboard.",
        color: "white",
      },
    ],
  },

  "how-it-works": {
    eyebrow: "How it works",
    title: "From first sign-in to real progress in four steps.",
    intro: "No setup, no clutter. Here is what a typical session looks like.",
    steps: [
      {
        n: "01",
        title: "Sign in with Google",
        text: "One click and you're in. New accounts start as students.",
      },
      {
        n: "02",
        title: "Pick a quiz from your classroom",
        text: "Your classroom's quizzes appear on your dashboard. Choose one and start whenever you're ready.",
      },
      {
        n: "03",
        title: "Answer, rate, learn",
        text: "Answer one question at a time, say how sure you are, then submit to get your score with explanations.",
      },
      {
        n: "04",
        title: "Practice where it counts",
        text: "Build a learning deck from the topics you missed, then try again and watch your average score climb.",
      },
    ],
  },

  "for-teachers": {
    eyebrow: "For teachers",
    title: "Spend less time on admin, more on teaching.",
    intro:
      "LIE gives teachers a simple way to create practice, share it with a classroom and see how learners are doing.",
    cards: [
      {
        tag: "01 / Create",
        title: "Create quizzes and materials",
        text: "Build quizzes for a topic and upload the material your classroom learns from.",
        color: "yellow",
      },
      {
        tag: "02 / Assign",
        title: "Assign to your classroom",
        text: "Share a quiz with a classroom so students see it on their dashboard straight away.",
        color: "blue",
      },
      {
        tag: "03 / Insights",
        title: "See how students are doing",
        text: "Check attempts and scores to spot the topics your students find hardest.",
        color: "red",
      },
    ],
    note: "Teacher access is provisioned by an administrator. Sign in first, then ask your LIE administrator to enable teacher access on your account.",
  },
};

const NAV = [
  { to: "/toolkit", label: "The toolkit" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/for-teachers", label: "For teachers" },
];

function GoogleG() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.900-2.100 15.900-5.800l-7.500-5.800c-2.100 1.400-4.800 2.300-8.400 2.300-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}

export default function InfoPage({ section }) {
  const data = SECTIONS[section];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [section]);

  if (!data) return null;

  return (
    <div className="info-page">
      {/* Top bar. Matches the landing page. If your app already exports a Header
          component, you can swap this block for <Header /> instead. */}
      <header className="info-bar">
        <Link to="/" className="info-brand">
          <span className="info-logo">LIE</span>
          <span className="info-brand__name">
            Learning
            <br />
            Intelligence Engine
          </span>
        </Link>

        <nav className="info-nav" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `info-nav__link${isActive ? " is-active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <Link to="/login" className="info-signin">
          <GoogleG />
          Sign in with Google
        </Link>
      </header>

      <main className="info-main">
        <Link to="/" className="info-back">
          ← Back to home
        </Link>

        <p className="info-eyebrow">{data.eyebrow}</p>
        <h1 className="info-title">{data.title}</h1>
        <p className="info-intro">{data.intro}</p>

        {data.cards && (
          <div className={`info-grid info-grid--${data.cards.length}`}>
            {data.cards.map((c) => (
              <article key={c.title} className={`info-card info-card--${c.color}`}>
                <p className="info-card__tag">{c.tag}</p>
                <h2 className="info-card__title">{c.title}</h2>
                <p className="info-card__text">{c.text}</p>
              </article>
            ))}
          </div>
        )}

        {data.steps && (
          <ol className="info-steps">
            {data.steps.map((s) => (
              <li key={s.n} className="info-step">
                <span className="info-step__n">{s.n}</span>
                <div>
                  <h2 className="info-card__title">{s.title}</h2>
                  <p className="info-card__text">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {data.note && <p className="info-note">{data.note}</p>}

        <div className="info-cta">
          <Link to="/login" className="info-btn">
            Get started →
          </Link>
        </div>
      </main>
    </div>
  );
}