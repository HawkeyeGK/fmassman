import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom';
import { TacticPicker } from '../../components/TacticPicker';
import { boardTactic, sortBoards, type BoardItemsEdit, type BoardWithId } from '../../data/boardConfig';
import { convertBoardLayout, needsLayoutConversion } from '../../data/boardLayout';
import { toCalcRoles } from '../../data/roleConfig';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import { BoardCanvas } from './BoardCanvas';
import type { PairPhase } from './cardModel';
import { forgetPhase, readPhase, writePhase } from './phaseMemory';
import { SideList } from './SideList';
import { forgetSideTags } from './sideTagMemory';
import { forgetView } from './viewMemory';
import styles from './BoardsPage.module.css';

// Squad Boards (docs/FM27-DESIGN.md section 12, BUSINESS-RULES section 7): the save's boards as
// tabs, the open board's controls, the side list and the board. Rename, move and Delete act on
// the open board (owner decision, 2026-12-04).

const PHASE_CHOICES: readonly (readonly [PairPhase, string])[] = [
  ['both', 'Both'],
  ['in', 'In possession'],
  ['out', 'Out of possession'],
];

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function DeleteDialog({ board, onClose, onDelete }: { board: BoardWithId | null; onClose: () => void; onDelete: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Open while a board is waiting to be deleted, closed otherwise. The page stays mounted when
  // it moves to another board, so the dialog must never reopen for a board already handled.
  useEffect(() => {
    if (board && !dialog.current?.open) dialog.current?.showModal();
    if (!board && dialog.current?.open) dialog.current.close();
  }, [board]);
  const cards = board ? Object.keys(board.cards).length : 0;
  const headings = board?.headings.length ?? 0;
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="delete-board-title" onClose={onClose}>
      <h2 id="delete-board-title">Delete {board?.name}?</h2>
      <p>
        This removes the board with its {cards} {cards === 1 ? 'card' : 'cards'} and {headings} {headings === 1 ? 'heading' : 'headings'}.
        The players stay in the save. It cannot be undone.
      </p>
      <form method="dialog" className={styles.dialogActions}>
        <button type="submit" className="pill" value="cancel">
          Cancel
        </button>
        <button type="submit" className={`pill ${styles.danger}`} value="delete" onClick={onDelete}>
          Delete
        </button>
      </form>
    </dialog>
  );
}

/** An inline name box for a new or renamed board. Enter saves, Escape cancels. */
function NameInput({ initial, label, onSave, onCancel }: { initial: string; label: string; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial);
  return (
    <form
      className={styles.nameForm}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(name);
      }}
    >
      <input
        className={styles.nameInput}
        value={name}
        autoFocus
        aria-label={label}
        placeholder="Board name"
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      />
      <button type="submit" className="pill" disabled={name.trim() === ''}>
        Save
      </button>
      <button type="button" className="pill" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}

export function BoardsPage() {
  const { boardId } = useParams();
  const store = useAppStore();
  const navigate = useNavigate();
  const { players, tags, roles, tactics, tacticsError, saves, currentSaveId, boards, boardsStatus, boardsError } = useAppState();
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null);
  const [deleting, setDeleting] = useState<BoardWithId | null>(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Phases chosen this visit, over what the browser remembers; both until one is chosen.
  const [phases, setPhases] = useState<Readonly<Record<string, PairPhase>>>({});

  useEffect(() => {
    void store.loadBoards().catch(() => undefined);
  }, [store, currentSaveId]);

  // A rename box belongs to the board it was opened on.
  useEffect(() => {
    setNaming((n) => (n === 'rename' ? null : n));
  }, [boardId]);

  const calcRoles = useMemo(() => (roles ? toCalcRoles(roles) : null), [roles]);
  const lastGameDate = saves?.find((s) => s.id === currentSaveId)?.lastGameDate;

  /** Runs a change, showing that it is saving and any error it ends with. */
  function run<T>(work: Promise<T>): Promise<T | undefined> {
    setBusy((n) => n + 1);
    setError(null);
    return work
      .catch((e: unknown) => {
        setError(messageOf(e));
        return undefined;
      })
      .finally(() => setBusy((n) => n - 1));
  }

  if (boardsStatus === 'error') {
    return (
      <p role="alert">
        Could not load the boards: {boardsError}{' '}
        <button type="button" className="pill" onClick={() => void store.loadBoards()}>
          Try again
        </button>
      </p>
    );
  }
  if (boards === null || players === null || tags === null) return <p className="muted">Loading…</p>;

  const sorted = sortBoards(boards);
  if (boardId === undefined && sorted.length > 0) return <Navigate to={`/boards/${encodeURIComponent(sorted[0]!.id)}`} replace />;
  const stored = boardId === undefined ? undefined : sorted.find((b) => b.id === boardId);
  // A board saved for the earlier card sizes is shown converted; it is stored only once the owner changes it.
  const board = stored && convertBoardLayout(stored);
  const index = stored ? sorted.indexOf(stored) : -1;
  // A board whose tactic has been deleted shows, and behaves, as No tactic.
  const tactic = board ? boardTactic(board, tactics) : undefined;
  const phase: PairPhase = board ? (phases[board.id] ?? readPhase(window.localStorage, board.id)) : 'both';

  function choosePhase(next: PairPhase) {
    if (!board) return;
    writePhase(window.localStorage, board.id, next);
    setPhases((p) => ({ ...p, [board.id]: next }));
  }

  function createBoard(name: string) {
    void run(store.createBoard(name)).then((id) => {
      if (id === undefined) return;
      setNaming(null);
      navigate(`/boards/${encodeURIComponent(id)}`);
    });
  }

  function onEdit(change: (b: BoardWithId) => BoardItemsEdit): Promise<boolean> {
    if (!board) return Promise.resolve(false);
    return run(store.editBoard(board.id, change).then(() => true)).then((ok) => ok === true);
  }

  return (
    <section className={styles.page}>
      <div className={styles.toolbar}>
        <nav className={styles.tabs} aria-label="Boards">
          {sorted.map((b) =>
            naming === 'rename' && b.id === board?.id ? (
              <NameInput
                key={b.id}
                initial={b.name}
                label="Board name"
                onCancel={() => setNaming(null)}
                onSave={(name) =>
                  void run(store.renameBoard(b.id, name).then(() => true)).then((ok) => {
                    if (ok) setNaming(null);
                  })
                }
              />
            ) : (
              <NavLink key={b.id} to={`/boards/${encodeURIComponent(b.id)}`} className="pill">
                {b.name}
              </NavLink>
            ),
          )}
          {naming === 'new' ? (
            <NameInput initial="" label="New board name" onCancel={() => setNaming(null)} onSave={createBoard} />
          ) : (
            <button type="button" className="pill" disabled={busy > 0} onClick={() => setNaming('new')}>
              + New board
            </button>
          )}
        </nav>
        {board && (
          <div className={styles.boardControls}>
            <button type="button" className="pill" disabled={busy > 0 || naming !== null} onClick={() => setNaming('rename')}>
              Rename
            </button>
            <button
              type="button"
              className="pill"
              aria-label="Move board left"
              title="Move board left"
              disabled={busy > 0 || index <= 0}
              onClick={() => void run(store.moveBoard(board.id, 'left'))}
            >
              ◀
            </button>
            <button
              type="button"
              className="pill"
              aria-label="Move board right"
              title="Move board right"
              disabled={busy > 0 || index >= sorted.length - 1}
              onClick={() => void run(store.moveBoard(board.id, 'right'))}
            >
              ▶
            </button>
            <button
              type="button"
              className={`pill ${styles.danger}`}
              disabled={busy > 0 || naming !== null}
              onClick={() => setDeleting(board)}
            >
              Delete
            </button>
            <span className={styles.sep} />
            <button
              type="button"
              className={`pill${board.snap ? ' active' : ''}`}
              aria-pressed={board.snap}
              disabled={busy > 0}
              onClick={() => void run(store.setBoardOptions(board.id, { snap: !board.snap }))}
            >
              Snap to grid
            </button>
            <span className={styles.sep} />
            <TacticPicker
              className={styles.select}
              tactics={tactics ?? []}
              value={tactic?.id ?? ''}
              error={tacticsError}
              disabled={busy > 0 || tactics === null}
              onChange={(id) => void run(store.setBoardOptions(board.id, { tacticId: id === '' ? null : id }))}
            />
            <div className={styles.phaseGroup} role="group" aria-label="Role pairs shown">
              {PHASE_CHOICES.map(([value, label]) => (
                <button key={value} type="button" className={`pill${phase === value ? ' active' : ''}`} aria-pressed={phase === value} onClick={() => choosePhase(value)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <span className="muted" aria-live="polite">
          {busy > 0 ? 'Saving…' : ''}
        </span>
      </div>

      {error && (
        <p role="alert" className={styles.error}>
          {error}{' '}
          <button type="button" className="pill" onClick={() => setError(null)}>
            Dismiss
          </button>
        </p>
      )}

      {sorted.length === 0 ? (
        <p className="muted">No boards in this save yet. Use + New board to add one.</p>
      ) : !board ? (
        <p className="muted">
          That board is not in this save. <Link to="/boards">Open the first board</Link>.
        </p>
      ) : (
        <div className={styles.main}>
          <SideList boardId={board.id} players={players} onBoard={board.cards} tags={tags} />
          <BoardCanvas
            board={board}
            players={players}
            tags={tags}
            roles={calcRoles}
            tactic={tactic}
            phase={phase}
            layoutSaved={!needsLayoutConversion(stored!)}
            lastGameDate={lastGameDate}
            storage={window.localStorage}
            onEdit={onEdit}
          />
        </div>
      )}

      <DeleteDialog
        board={deleting}
        onClose={() => setDeleting(null)}
        onDelete={() => {
          const target = deleting;
          if (!target) return;
          setDeleting(null);
          void run(store.deleteBoard(target.id).then(() => true)).then((ok) => {
            if (!ok) return;
            forgetView(window.localStorage, target.id);
            forgetSideTags(window.localStorage, target.id);
            forgetPhase(window.localStorage, target.id);
            navigate('/boards', { replace: true });
          });
        }}
      />
    </section>
  );
}
