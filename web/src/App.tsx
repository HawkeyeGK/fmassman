import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { signInWithGoogle, signOutOfApp, useSession } from './auth/useSession';
import { Placeholder } from './pages/Placeholder';

// The pages agreed in docs/FM27-DESIGN.md section 1. Each is built in its own feature PR
// (cutover step 7); until then it shows a placeholder.
const PAGES = [
  { path: '/', label: 'Roster' },
  { path: '/matrix', label: 'Role Matrix' },
  { path: '/role-pairs', label: 'Role Pairs' },
  { path: '/boards', label: 'Boards' },
  { path: '/import', label: 'Import' },
  { path: '/saves', label: 'Saves' },
  { path: '/tags', label: 'Tags' },
  { path: '/tag-assignments', label: 'Player Tags' },
  { path: '/roles', label: 'Roles' },
] as const;

function SignIn() {
  const [error, setError] = useState<string | null>(null);
  return (
    <main className="centered">
      <h1>FMAssman</h1>
      <button type="button" className="pill" onClick={() => void signInWithGoogle().then(setError)}>
        Sign in with Google
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

export function App() {
  const session = useSession();

  switch (session.state) {
    case 'loading':
      return <main className="centered">Loading…</main>;
    case 'error':
      return <main className="centered">Something went wrong: {session.message}</main>;
    case 'signedOut':
      return <SignIn />;
    case 'denied':
      return (
        <main className="centered">
          <p>This account has no access.</p>
          <button type="button" className="pill" onClick={() => void signOutOfApp()}>
            Sign out
          </button>
        </main>
      );
    case 'owner':
      return (
        <div className="shell">
          <header>
            <span className="brand">FMAssman</span>
            <nav>
              {PAGES.map((p) => (
                <NavLink key={p.path} to={p.path} end className="pill">
                  {p.label}
                </NavLink>
              ))}
            </nav>
            <button type="button" className="pill" onClick={() => void signOutOfApp()}>
              Sign out
            </button>
          </header>
          <main>
            <Routes>
              {PAGES.map((p) => (
                <Route key={p.path} path={p.path} element={<Placeholder title={p.label} />} />
              ))}
              <Route path="/boards/:boardId" element={<Placeholder title="Boards" />} />
              <Route path="/player/:uniqueId" element={<Placeholder title="Player Details" />} />
              <Route path="*" element={<Placeholder title="Not found" />} />
            </Routes>
          </main>
        </div>
      );
  }
}
