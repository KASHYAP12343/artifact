import { useMemo, useState, Fragment } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useAppStore } from '../../store/useAppStore';
import './LoginPage.css';

const RAW_IPOS: [string, string][] = [
  ["PREMIER ENERGIES", "+120%"],
  ["LG Electronics", "+50%"],
  ["RNFI", "+85%"],
  ["TATA TECH", "+140%"],
  ["NISUS FIN", "+28%"],
  ["WAAREE", "+83%"],
  ["MACH EVENTS", "+33%"],
  ["KAKA IND", "+90%"],
  ["VISHAL MEGA", "+43%"],
  ["Anthem Biosciences", "+27%"],
  ["UNICOMMERCE", "+117%"],
  ["Horizon Reclaim", "+47%"],
  ["PARAGON FINE", "+125%"],
  ["URBAN COMPANY", "+57.5%"],
  ["CMR GREEN", "+39.6%"],
  ["INNOMET", "+90%"],
  ["TRANSRAIL", "+37%"],
  ["JAYBEE", "+90%"],
  ["INOX INDIA", "+42%"],
  ["NORTHERN ARC", "+33%"],
  ["MEESHO", "+46.4%"],
  ["BAJAJ HOUSING", "+124%"],
  ["ixigo", "+48.49%"],
  ["Merritronix LTD", "+90%"],
  ["TBOTEK", "+40%"]
];

const STATUS_POOL = ['pct', 'pct', 'allotted', 'listed'];

export function LoginPage() {
  const { signInWithGoogle } = useAuth();
  const isAuthenticating = useAppStore(state => state.isAuthenticating);
  const [localLoading, setLocalLoading] = useState(false);
  const isDark = useAppStore(state => state.isDark);
  const toggleDark = useAppStore(state => state.toggleDark);

  const isLoading = localLoading || isAuthenticating;

  const handleGoogleSignIn = async () => {
    setLocalLoading(true);
    await signInWithGoogle();
    setLocalLoading(false);
  };

  const tickerItems = useMemo(() => {
    const startAt = Math.floor(Math.random() * RAW_IPOS.length);
    const rotated = [...RAW_IPOS.slice(startAt), ...RAW_IPOS.slice(0, startAt)];
    
    return rotated.map(([name, pct]) => {
      const pick = STATUS_POOL[Math.floor(Math.random() * STATUS_POOL.length)];
      const status = pick === 'allotted' ? 'ALLOTTED' : pick === 'listed' ? 'LISTED' : pct;
      return { name: name.toUpperCase(), status };
    });
  }, []);

  const secondsPerName = 4.2;
  const animationDuration = `${RAW_IPOS.length * secondsPerName}s`;

  return (
    <div className="login-stage-container">
      <div className="top-nav">
        <h2 className="wordmark">IPO<em>preneur</em></h2>
        <button 
          className="theme-toggle" 
          type="button" 
          onClick={toggleDark}
          aria-label="Toggle light and dark mode"
        >
          <span className="dot"></span>
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </div>

      <div className="ticker-wrap desktop-ticker">
        <div 
          className="ticker-track"
          style={{ animationDuration }}
        >
          {[0, 1].map((pass) => (
            <Fragment key={pass}>
              {tickerItems.map((item, idx) => (
                <Fragment key={`${pass}-${idx}`}>
                  <span>
                    {item.name} <b>{item.status}</b>
                  </span>
                  <span className="ticker-sep">|</span>
                </Fragment>
              ))}
            </Fragment>
          ))}
        </div>
      </div>

      <div className="split">
        {/* LEFT: editorial hero */}
        <div className="hero">
          <div className="ledger-sheet"></div>

          <div className="hero-copy">
            <h1 className="headline">Every <em className="stamp-word">IPO</em> is a <em className="stamp-word">business</em>.</h1>
            <p className="subhead">One IPO, Several accounts, One number that actually matters — your real P&amp;L.</p>
          </div>
        </div>

        {/* RIGHT: certificate auth card */}
        <div className="auth-panel">
          <div className="cert-card">
            <span className="corner corner-tl"></span>
            <span className="corner corner-tr"></span>
            <span className="corner corner-bl"></span>
            <span className="corner corner-br"></span>
            <p className="cert-eyebrow">Sign In</p>
            <h2 className="wordmark">IPO<em>preneur</em></h2>

            <button 
              className="google-btn" 
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
            >
              <div className="google-icon-wrapper">
                <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.9 32.6 29.4 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"/>
                  <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/>
                  <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.4 26.8 36 24 36c-5.3 0-9.8-3.4-11.4-8.1l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1 2.9-2.9 5.3-5.4 6.9l6.3 5.3C39.7 37.2 44 31.1 44 24c0-1.3-.1-2.6-.4-3.5z"/>
                </svg>
              </div>
              <span>{isLoading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>



            <p className="fineprint">By continuing you agree to our Terms.</p>
            <div className="footer-note">Allotments tracked.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
