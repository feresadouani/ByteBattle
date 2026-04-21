import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./HomeFullPage.css";

const CODE_PARTS = [
  { text: "function ", type: "keyword" },
  { text: "winBattle", type: "name" },
  { text: "() ", type: "plain" },
  { text: "{ ", type: "plain" },
  { text: "return ", type: "keyword" },
  { text: "code", type: "string" },
  { text: " + ", type: "plain" },
  { text: "skill", type: "string" },
  { text: "; ", type: "plain" },
  { text: "}", type: "plain" },
];

const CARDS = [
  {
    title: "1v1 Battles",
    description:
      "Create or join a battle with a 4-digit code. Same problem, same time. Best solution wins.",
    to: "/competitions",
    icon: "⚔️",
    cta: "Go to Battles",
  },
  {
    title: "Solo Mode",
    description:
      "Practice with challenges at your own pace. Build logic and speed.",
    to: "/mode/solo",
    icon: "🎯",
    cta: "Practice",
  },
  {
    title: "Leaderboard",
    description: "See top coders and climb the ranks with every win.",
    to: "/leaderboard",
    icon: "🏆",
    cta: "View Ranks",
  },
];

const STEPS = [
  {
    num: "1",
    title: "Create or join",
    text: "Host a battle and share a 4-digit code, or enter a code to join a friend.",
  },
  {
    num: "2",
    title: "Solve under the clock",
    text: "Both players get the same problem. Code in real time; fastest correct solution wins.",
  },
  {
    num: "3",
    title: "Win and climb",
    text: "Earn XP, get AI feedback, and rise on the leaderboard.",
  },
];

const FEATURES = [
  {
    icon: "⏱️",
    title: "Timed rounds",
    text: "Configurable time limits so every battle stays fair and intense.",
  },
  {
    icon: "🤖",
    title: "AI hints & verdicts",
    text: "Stuck? Request a hint. After the battle, get an AI breakdown of both solutions.",
  },
  {
    icon: "🌐",
    title: "Multiple languages",
    text: "Code in JavaScript, Python, C++, or Java—your choice per battle.",
  },
  {
    icon: "📊",
    title: "XP & ranks",
    text: "Win battles to gain XP and see your name on the global leaderboard.",
  },
  {
    icon: "🎯",
    title: "Solo practice",
    text: "No opponent? Train alone with curated challenges in Solo Mode.",
  },
  {
    icon: "🎫",
    title: "Support",
    text: "Need help? Open a ticket and our team will get back to you.",
  },
];

const LANGUAGES = ["JavaScript", "Python", "C++", "Java"];

/* Lines of code that appear as if someone is typing in a battle (code only, no person) */
const LIVE_CODE_LINES = [
  { text: "// Sum array — battle solution", type: "comment" },
  { text: "function sumArray(arr) {", type: "plain" },
  { text: "  return arr.reduce((a, b) => a + b, 0);", type: "plain" },
  { text: "}", type: "plain" },
  { text: "", type: "plain" },
  { text: "sumArray([1, 2, 3, 4, 5]); // 15", type: "plain" },
];

function LiveCompetitionCode() {
  const [visibleLines, setVisibleLines] = useState(0);

  useEffect(() => {
    const total = LIVE_CODE_LINES.length;
    let line = 0;
    const id = setInterval(() => {
      line++;
      setVisibleLines(Math.min(line, total));
      if (line >= total) clearInterval(id);
    }, 600);
    return () => clearInterval(id);
  }, []);

  return (
    <section
      className="home-full-section home-full-section--livecode"
      aria-labelledby="home-full-livecode-heading"
    >
      <h2 id="home-full-livecode-heading" className="home-full-livecode-heading">
        Code in action
      </h2>
      <p className="home-full-livecode-desc">
        In a battle, someone is solving.
      </p>
      <div
        className="home-full-livecode-window"
        role="img"
        aria-label="Live competition code being written"
      >
        <div className="home-full-livecode-bar">
          <span className="home-full-livecode-dot" />
          <span className="home-full-livecode-dot" />
          <span className="home-full-livecode-dot" />
          <span className="home-full-livecode-label">Battle — solution.js</span>
        </div>
        <pre className="home-full-livecode-pre">
          <code>
            {LIVE_CODE_LINES.map((line, i) => {
              if (i >= visibleLines) return null;
              const isComment = line.type === "comment";
              return (
                <span key={i} className="home-full-livecode-line">
                  {isComment ? (
                    <span className="home-full-livecode-comment">{line.text}</span>
                  ) : (
                    line.text
                  )}
                  {"\n"}
                </span>
              );
            })}
            {visibleLines > 0 && visibleLines < LIVE_CODE_LINES.length && (
              <span className="home-full-livecode-cursor" aria-hidden="true" />
            )}
          </code>
        </pre>
      </div>
    </section>
  );
}

function CodeBlock() {
  const totalLen = CODE_PARTS.reduce((a, p) => a + p.text.length, 0);
  const [len, setLen] = useState(0);

  useEffect(() => {
    const steps = 50;
    const stepMs = 50;
    let n = 0;
    const id = setInterval(() => {
      n++;
      const t = Math.min(n / steps, 1);
      setLen(Math.round((1 - Math.pow(1 - t, 1.4)) * totalLen));
      if (n >= steps) clearInterval(id);
    }, stepMs);
    return () => clearInterval(id);
  }, []);

  let pos = 0;
  return (
    <div
      className="home-full-code"
      role="img"
      aria-label="Code: function winBattle"
    >
      <div className="home-full-code-bar">
        <span className="home-full-code-dot" />
        <span className="home-full-code-dot" />
        <span className="home-full-code-dot" />
        <span className="home-full-code-fname">battle.js</span>
      </div>
      <pre className="home-full-code-pre">
        <code>
          {CODE_PARTS.map((part, i) => {
            const start = pos;
            pos += part.text.length;
            if (len <= start) return null;
            const show =
              len >= pos ? part.text : part.text.slice(0, len - start);
            return (
              <span key={i} className={`home-full-code-${part.type}`}>
                {show}
              </span>
            );
          })}
          <span className="home-full-cursor" aria-hidden="true" />
        </code>
      </pre>
    </div>
  );
}

export default function HomeFullPage() {
  const { user } = useAuth();

  return (
    <main className="home-full" id="main-content">
      <div className="home-full-bg" aria-hidden="true">
        <div className="home-full-orb home-full-orb-1" />
        <div className="home-full-orb home-full-orb-2" />
        <div className="home-full-orb home-full-orb-3" />
        <div className="home-full-lines" />
      </div>

      <div className="home-full-inner">
        <section className="home-full-hero" aria-labelledby="hero-title">
          <h1 id="hero-title" className="home-full-title">
            League Of <span className="home-full-title-accent">Code.</span>
          </h1>
          <p className="home-full-tagline">
            One-on-one coding battles. Same problem, same clock. Best code wins.
            Practice solo or challenge friends.
          </p>
          <div className="home-full-hero-cta">
            <Link
              to="/competitions"
              className="home-full-btn home-full-btn-primary"
              aria-label="Start a coding battle now"
            >
              Start a Battle
            </Link>
            {!user && (
              <Link
                to="/login"
                className="home-full-btn home-full-btn-secondary"
              >
                Join Now
              </Link>
            )}
            {user && (
              <Link
                to="/profile"
                className="home-full-btn home-full-btn-secondary"
              >
                My Profile
              </Link>
            )}
          </div>
        </section>

        <section className="home-full-code-wrap">
          <CodeBlock />
        </section>

        <section
          className="home-full-section home-full-section--play"
          aria-labelledby="home-full-cards-heading"
        >
          <h2 id="home-full-cards-heading" className="home-full-cards-title">
            How you play
          </h2>
          <div className="home-full-cards-grid">
            {CARDS.map((card, i) => (
              <Link
                key={card.to}
                to={card.to}
                className="home-full-card"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <span className="home-full-card-icon" aria-hidden="true">
                  {card.icon}
                </span>
                <h3 className="home-full-card-title">{card.title}</h3>
                <p className="home-full-card-desc">{card.description}</p>
                <span className="home-full-card-link">{card.cta} →</span>
              </Link>
            ))}
          </div>
        </section>

        <LiveCompetitionCode />

        <section
          className="home-full-section home-full-section--steps"
          aria-labelledby="home-full-steps-heading"
        >
          <h2 id="home-full-steps-heading" className="home-full-steps-heading">
            How it works
          </h2>
          <div className="home-full-steps-grid">
            {STEPS.map((step, i) => (
              <div key={i} className="home-full-step">
                <span className="home-full-step-num" aria-hidden="true">
                  {step.num}
                </span>
                <h3 className="home-full-step-title">{step.title}</h3>
                <p className="home-full-step-text">{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          className="home-full-section home-full-section--features"
          aria-labelledby="home-full-features-heading"
        >
          <h2
            id="home-full-features-heading"
            className="home-full-features-heading"
          >
            Why League of Code
          </h2>
          <div className="home-full-features-grid">
            {FEATURES.map((f, i) => (
              <div key={i} className="home-full-feature">
                <span className="home-full-feature-icon" aria-hidden="true">
                  {f.icon}
                </span>
                <h3 className="home-full-feature-title">{f.title}</h3>
                <p className="home-full-feature-text">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          className="home-full-section home-full-section--langs"
          aria-labelledby="home-full-langs-heading"
        >
          <h2 id="home-full-langs-heading" className="home-full-langs-heading">
            Code in your language
          </h2>
          <div className="home-full-langs-list">
            {LANGUAGES.map((lang) => (
              <span key={lang} className="home-full-lang-badge">
                {lang}
              </span>
            ))}
          </div>
        </section>

        <section className="home-full-section home-full-section--cta">
          <p className="home-full-cta-text">Ready to prove your code?</p>
          <Link
            to="/competitions"
            className="home-full-btn home-full-btn-primary home-full-btn-lg"
          >
            Go to Competitions
          </Link>
        </section>

        <section className="home-full-section home-full-section--support">
          <p className="home-full-support-text">Questions or issues?</p>
          <Link to="/support" className="home-full-btn home-full-btn-secondary">
            Open a support ticket
          </Link>
        </section>
      </div>
    </main>
  );
}
