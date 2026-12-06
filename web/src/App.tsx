import { useState, type ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { signInWithGoogle, signOutOfApp, useSession } from './auth/useSession';
import { StoreProvider, useAppState } from './data/StoreProvider';
import { BoardsPage } from './pages/boards/BoardsPage';
import { ImportPage } from './pages/import/ImportPage';
import { MatrixPage } from './pages/matrix/MatrixPage';
import { PairsPage } from './pages/pairs/PairsPage';
import { Placeholder } from './pages/Placeholder';
import { PlayerPage } from './pages/player/PlayerPage';
import { RolesPage } from './pages/roles/RolesPage';
import { RosterPage } from './pages/roster/RosterPage';
import { SavesPage } from './pages/saves/SavesPage';
import { TagAssignmentsPage } from './pages/tagAssignments/TagAssignmentsPage';
import { TacticsPage } from './pages/tactics/TacticsPage';
import { TagsPage } from './pages/tags/TagsPage';

// The pages agreed in docs/FM27-DESIGN.md section 1. Each is built in its own feature PR
// (cutover step 7); until then it shows a placeholder. Saves is reached from the current save's
// name in the header rather than the nav, because the owner switches saves rarely.
const PAGES = [
  { path: '/', label: 'Roster' },
  { path: '/matrix', label: 'Role Matrix' },
  { path: '/role-pairs', label: 'Role Pairs' },
  { path: '/boards', label: 'Boards' },
  { path: '/import', label: 'Import' },
  { path: '/tags', label: 'Tags' },
  { path: '/tag-assignments', label: 'Player Tags' },
  { path: '/tactics', label: 'Tactics', shared: true }, // tactics are shared by every save
  { path: '/roles', label: 'Roles', shared: true }, // roles are shared by every save
] as const;

// The nav pages built so far; the others show a placeholder.
const BUILT: Partial<Record<(typeof PAGES)[number]['path'], () => ReactNode>> = {
  '/': RosterPage,
  '/matrix': MatrixPage,
  '/role-pairs': PairsPage,
  '/boards': BoardsPage,
  '/import': ImportPage,
  '/tags': TagsPage,
  '/tag-assignments': TagAssignmentsPage,
  '/tactics': TacticsPage,
  '/roles': RolesPage,
};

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
        <StoreProvider>
          <Shell />
        </StoreProvider>
      );
  }
}

/** The current save's name, linking to the Saves page. */
function CurrentSave() {
  const { saves, currentSaveId, status } = useAppState();
  const name = saves?.find((s) => s.id === currentSaveId)?.name;
  const loading = saves === null && status !== 'error';
  const label = loading ? 'loading' : (name ?? 'No save');
  // The visible text is the save's name; the label also says where the link goes.
  return (
    <NavLink to="/saves" className="current-save" title="Saves" aria-label={`Saves: ${label}`}>
      {loading ? '…' : (name ?? 'No save')} ›
    </NavLink>
  );
}

/** Pages that show a save's data need one; without a current save they open the Saves page. */
function NeedsSave({ children }: { children: ReactNode }) {
  const { saves, currentSaveId, status, error } = useAppState();
  if (status === 'error') return <p role="alert">Could not load data: {error} Reload the page to try again.</p>;
  if (saves === null) return <p className="muted">Loading…</p>;
  if (currentSaveId === null) return <Navigate to="/saves" replace />;
  return children;
}

function Shell() {
  return (
    <div className="shell">
      <header>
        <span className="brand">FMAssman</span>
        <CurrentSave />
        <nav>
          {PAGES.map((p) => (
            // Boards stays highlighted on a board's own address, /boards/:boardId.
            <NavLink key={p.path} to={p.path} end={p.path !== '/boards'} className="pill">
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
          {PAGES.map((p) => {
            const Page = BUILT[p.path];
            const page = Page ? <Page /> : <Placeholder title={p.label} />;
            return <Route key={p.path} path={p.path} element={'shared' in p ? page : <NeedsSave>{page}</NeedsSave>} />;
          })}
          <Route path="/saves" element={<SavesPage />} />
          <Route path="/boards/:boardId" element={
              <NeedsSave>
                <BoardsPage />
              </NeedsSave>
            }
          />
          <Route path="/player/:uniqueId" element={
              <NeedsSave>
                <PlayerPage />
              </NeedsSave>
            }
          />
          <Route path="*" element={<Placeholder title="Not found" />} />
        </Routes>
      </main>
    </div>
  );
}
