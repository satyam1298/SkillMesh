import { useState } from 'react';
import { Activity, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export function AuthPage() {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isSignup = mode === 'register';

  function fill(addr) {
    setMode('login');
    setEmail(addr);
    setPassword('Password123');
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isSignup) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="brand-mark">
            <span className="brand-icon"><Activity size={17} /></span>
            <span>InfraPulse</span>
          </div>
          <button type="button" className="btn btn-secondary btn-icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        <div>
          <h1>Unified cloud topology, release risk, incidents & FinOps.</h1>
          <p className="muted" style={{ marginTop: '0.8rem', fontSize: '0.96rem', maxWidth: '46ch' }}>
            Map service dependencies across AWS, GCP, and Azure. Simulate outage blast radii,
            correlate incidents to suspect deployments, generate Markdown postmortems, and
            uncover idle cloud spend in one control plane.
          </p>

          <div className="preview-card" aria-hidden="true">
            <svg width="100%" viewBox="0 0 440 142">
              <defs>
                <marker id="pa" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0.6 L5,3 L0,5.4 Z" fill="var(--border-strong)" />
                </marker>
                <marker id="pr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0.6 L5,3 L0,5.4 Z" fill="var(--danger)" />
                </marker>
              </defs>
              <path d="M116,71 C146,71 146,38 172,38" fill="none" stroke="var(--danger)" strokeWidth="2.2" markerEnd="url(#pr)" />
              <path d="M116,71 C146,71 146,104 172,104" fill="none" stroke="var(--border-strong)" strokeWidth="1.6" markerEnd="url(#pa)" />
              <path d="M280,38 C306,38 306,71 330,71" fill="none" stroke="var(--danger)" strokeWidth="2.2" markerEnd="url(#pr)" />

              <rect x="8" y="49" width="108" height="44" rx="7" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="1.5" />
              <text x="62" y="75" textAnchor="middle" fill="var(--warn)" fontSize="11" fontWeight="700" fontFamily="monospace">edge-gateway</text>

              <rect x="172" y="16" width="108" height="44" rx="7" fill="var(--danger-soft)" stroke="var(--danger)" strokeWidth="1.6" />
              <text x="226" y="42" textAnchor="middle" fill="var(--danger)" fontSize="11" fontWeight="700" fontFamily="monospace">orders-api</text>

              <rect x="172" y="82" width="108" height="44" rx="7" fill="var(--ok-soft)" stroke="var(--ok)" strokeWidth="1.5" />
              <text x="226" y="108" textAnchor="middle" fill="var(--ok)" fontSize="11" fontWeight="700" fontFamily="monospace">auth-service</text>

              <rect x="330" y="49" width="102" height="44" rx="7" fill="var(--danger-soft)" stroke="var(--danger)" strokeWidth="2" />
              <text x="381" y="75" textAnchor="middle" fill="var(--danger)" fontSize="11" fontWeight="700" fontFamily="monospace">orders-db</text>
            </svg>
          </div>
        </div>

        <span className="muted" style={{ fontSize: '0.78rem' }}>
          Built with MongoDB, Express 5, React 19, and Node.js.
        </span>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
            {isSignup ? 'Create SRE account' : 'Sign in to InfraPulse'}
          </h2>
          <p className="muted" style={{ fontSize: '0.84rem', marginBottom: '1.15rem' }}>
            {isSignup ? 'Join as an SRE to manage services, deploys, and incidents.' : 'Open the multi-cloud control plane.'}
          </p>

          <form onSubmit={submit} className="form-stack">
            {error ? <div className="alert alert-error" role="alert">{error}</div> : null}
            {isSignup ? (
              <div className="field">
                <label htmlFor="au-name">Full name</label>
                <input id="au-name" className="input" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            ) : null}
            <div className="field">
              <label htmlFor="au-email">Email</label>
              <input id="au-email" type="email" className="input" autoComplete="username" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="au-pw">Password</label>
              <div className="password-wrap">
                <input id="au-pw" type={showPw ? 'text' : 'password'} className="input" autoComplete={isSignup ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="password-toggle" onClick={() => setShowPw((p) => !p)}>{showPw ? 'Hide' : 'Show'}</button>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Authenticating...' : isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          {!isSignup ? (
            <div style={{ marginTop: '0.95rem', padding: '0.7rem', borderRadius: 6, background: 'var(--surface-subtle)', border: '1px dashed var(--border-strong)', display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.77rem' }}>
              <span className="muted">Seeded demo accounts (in-memory / seeded DB):</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => fill('satyam@example.com')}>Fill Admin (Satyam)</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => fill('rohan@example.com')}>Fill SRE (Rohan)</button>
              </div>
            </div>
          ) : null}

          <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border)', textAlign: 'center', fontSize: '0.84rem' }}>
            <span className="muted">{isSignup ? 'Have an account? ' : 'New engineer? '}</span>
            <button type="button" onClick={() => { setMode(isSignup ? 'login' : 'register'); setError(''); }} style={{ border: 'none', background: 'none', color: 'var(--accent)', fontWeight: 620, cursor: 'pointer', textDecoration: 'underline' }}>
              {isSignup ? 'Sign in' : 'Register'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
