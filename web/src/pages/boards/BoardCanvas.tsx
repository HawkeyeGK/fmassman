import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import type { Role } from '../../calc/roleFit';
import {
  addHeading,
  moveItems,
  placeCard,
  removeItems,
  renameHeading,
  type BoardItemsEdit,
  type BoardWithId,
} from '../../data/boardConfig';
import type { KeyValueStorage } from '../../data/store';
import type { BoardPoint, Player, Tactic, TagWithId } from '../../data/types';
import { BoardCard } from './BoardCard';
import {
  boxBetween,
  fitView,
  idsInBox,
  screenToBoard,
  snapPoint,
  zoomAt,
  type Rect,
  type View,
} from './boardGeometry';
import { CARD_HEIGHT, CARD_WIDTH, cardContent, type CardContent, type PairPhase } from './cardModel';
import { PLAYER_DRAG_TYPE } from './sidePlayers';
import { readView, writeView } from './viewMemory';
import styles from './BoardsPage.module.css';

// The board itself: pan, zoom and Fit, cards and headings that move by dragging, Shift-click and
// Shift-drag selection, headings added and renamed by double-clicking, and removal with the
// Delete key or the Remove button (docs/FM27-DESIGN.md section 12). Every change is one write,
// sent when a drag ends; until it is stored the items show where they were dropped.

/** A pointer must move this many screen pixels before a press becomes a drag. */
const DRAG_THRESHOLD = 3;
const HEADING_HEIGHT = 30;

/** Items are keyed by kind, so a card and a heading can never share a key. */
const cardKey = (uniqueId: string) => `c:${uniqueId}`;
const headingKey = (id: string) => `h:${id}`;

function headingWidth(text: string): number {
  // An estimate for Fit and box selection; headings are 18px text with a little padding.
  return Math.max(40, text.length * 10 + 16);
}

type Drag =
  | { kind: 'pan'; start: BoardPoint; view: View; moved: boolean }
  | { kind: 'move'; key: string; start: BoardPoint; origins: Record<string, BoardPoint>; moved: boolean; now?: Record<string, BoardPoint> }
  | { kind: 'box'; start: BoardPoint; moved: boolean; now?: Rect };

type Editing = { kind: 'new'; at: BoardPoint } | { kind: 'rename'; id: string } | null;

function newId(): string {
  return crypto.randomUUID();
}

export function BoardCanvas({
  board,
  players,
  tags,
  roles,
  tactic,
  phase,
  lastGameDate,
  layoutSaved,
  storage,
  onEdit,
}: {
  board: BoardWithId;
  players: ReadonlyMap<string, Player>;
  tags: readonly TagWithId[];
  roles: readonly Role[] | null;
  /** The board's tactic; undefined for No tactic. */
  tactic: Pick<Tactic, 'inRoles' | 'outRoles'> | undefined;
  /** The phase of possession the role pairs show. */
  phase: PairPhase;
  lastGameDate: string | undefined;
  /** False while the board is still stored for the earlier card sizes: its remembered view belongs to those positions. */
  layoutSaved: boolean;
  storage: KeyValueStorage;
  /** Writes a change; resolves once stored, rejects (and the page shows why) when it fails. */
  onEdit: (change: (board: BoardWithId) => BoardItemsEdit) => Promise<boolean>;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  // The view is held with the board it belongs to, so switching boards never shows or remembers
  // one board's view under another's id.
  const [shown, setShown] = useState<{ boardId: string; view: View } | null>(null);
  const view = shown?.boardId === board.id ? shown.view : null;
  const setView = (next: View) => setShown({ boardId: board.id, view: next });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  // Positions while dragging (live) and after a drop until the write is stored (pending).
  const [live, setLive] = useState<Record<string, BoardPoint> | null>(null);
  const [pending, setPending] = useState<Record<string, BoardPoint> | null>(null);
  const [box, setBox] = useState<Rect | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const drag = useRef<Drag | null>(null);

  const viewNow = view ?? { x: 40, y: 40, zoom: 1 };

  // Cards whose player is not in the save are not drawn: the player has been deleted.
  const cardIds = useMemo(() => {
    const ids = new Set(Object.keys(board.cards));
    for (const key of Object.keys(pending ?? {})) if (key.startsWith('c:')) ids.add(key.slice(2));
    return [...ids].filter((id) => players.has(id));
  }, [board.cards, pending, players]);

  const contents = useMemo(() => {
    const map = new Map<string, CardContent>();
    for (const id of cardIds) map.set(id, cardContent(players.get(id)!, tags, roles, lastGameDate, tactic, phase));
    return map;
  }, [cardIds, players, tags, roles, lastGameDate, tactic, phase]);

  const positionOf = useCallback(
    (key: string, stored: BoardPoint | undefined): BoardPoint | undefined => live?.[key] ?? pending?.[key] ?? stored,
    [live, pending],
  );

  /** Every item with its rectangle in board coordinates. */
  const items = useMemo(() => {
    const list: { id: string; rect: Rect }[] = [];
    for (const id of cardIds) {
      const p = positionOf(cardKey(id), board.cards[id]);
      if (p) list.push({ id: cardKey(id), rect: { x: p.x, y: p.y, width: CARD_WIDTH, height: CARD_HEIGHT } });
    }
    for (const h of board.headings) {
      const p = positionOf(headingKey(h.id), h)!;
      list.push({ id: headingKey(h.id), rect: { x: p.x, y: p.y, width: headingWidth(h.text), height: HEADING_HEIGHT } });
    }
    return list;
  }, [cardIds, board.cards, board.headings, positionOf]);

  // Selection only ever holds items still on the board.
  const present = useMemo(() => new Set(items.map((i) => i.id)), [items]);
  const selection = useMemo(() => new Set([...selected].filter((k) => present.has(k))), [selected, present]);

  function screenSize() {
    const r = viewport.current?.getBoundingClientRect();
    return { width: r?.width ?? 0, height: r?.height ?? 0 };
  }

  function screenPoint(clientX: number, clientY: number): BoardPoint {
    const r = viewport.current!.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }

  // Opening a board shows its remembered view, or fits it the first time. A board not yet stored for
  // the fixed card is shown converted, so a view remembered for its old positions would show empty
  // space; it is fitted instead (owner decision, 2026-12-06).
  useLayoutEffect(() => {
    setSelected(new Set());
    setEditing(null);
    setLive(null);
    setPending(null);
    setView((layoutSaved ? readView(storage, board.id) : null) ?? fitView(items.map((i) => i.rect), screenSize()));
    // Only on opening a board: later item changes must not move the view.
  }, [board.id, storage]);

  useEffect(() => {
    if (shown) writeView(storage, shown.boardId, shown.view);
  }, [shown, storage]);

  // The wheel zooms at the pointer. React's wheel handler cannot stop the page scrolling, so this
  // listener is added directly.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const at = screenPoint(e.clientX, e.clientY);
      setShown((s) => (s ? { ...s, view: zoomAt(s.view, s.view.zoom * Math.exp(-e.deltaY * 0.0015), at) } : s));
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /**
   * Sends a change, showing the given positions until it is stored or fails. Positions from
   * earlier drops still being written stay shown; each write clears only its own.
   */
  function commit(change: (b: BoardWithId) => BoardItemsEdit, positions: Record<string, BoardPoint>) {
    setPending((p) => ({ ...p, ...positions }));
    void onEdit(change).finally(() =>
      setPending((p) => {
        if (!p) return p;
        const next = { ...p };
        for (const [k, at] of Object.entries(positions)) if (next[k] === at) delete next[k];
        return Object.keys(next).length > 0 ? next : null;
      }),
    );
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || editing) return;
    const target = e.target as Element;
    if (target.closest('[data-ui]')) return;
    viewport.current?.focus();
    const start = screenPoint(e.clientX, e.clientY);
    const key = target.closest('[data-key]')?.getAttribute('data-key') ?? null;
    if (key) {
      if (e.shiftKey) {
        setSelected((s) => {
          const next = new Set([...s].filter((k) => present.has(k)));
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        });
        return;
      }
      const moving = selection.has(key) ? selection : new Set([key]);
      if (!selection.has(key)) setSelected(moving);
      const origins: Record<string, BoardPoint> = {};
      for (const i of items) if (moving.has(i.id)) origins[i.id] = { x: i.rect.x, y: i.rect.y };
      drag.current = { kind: 'move', key, start, origins, moved: false };
    } else if (e.shiftKey) {
      drag.current = { kind: 'box', start, moved: false };
    } else {
      drag.current = { kind: 'pan', start, view: viewNow, moved: false };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const now = screenPoint(e.clientX, e.clientY);
    const dx = now.x - d.start.x;
    const dy = now.y - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    d.moved = true;
    if (d.kind === 'pan') {
      setView({ ...d.view, x: d.view.x + dx, y: d.view.y + dy });
    } else if (d.kind === 'move') {
      const next: Record<string, BoardPoint> = {};
      for (const [k, p] of Object.entries(d.origins)) next[k] = { x: p.x + dx / viewNow.zoom, y: p.y + dy / viewNow.zoom };
      d.now = next;
      setLive(next);
    } else {
      d.now = boxBetween(d.start, now);
      setBox(d.now);
    }
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === 'pan' && !d.moved) setSelected(new Set());
    // A click on an item without dragging selects just that item, even inside a larger selection.
    if (d.kind === 'move' && !d.moved) setSelected(new Set([d.key]));
    if (d.kind === 'box') {
      const shown = d.now;
      if (shown) {
        const corner = screenToBoard({ x: shown.x, y: shown.y }, viewNow);
        const inBoard = { ...corner, width: shown.width / viewNow.zoom, height: shown.height / viewNow.zoom };
        const hit = idsInBox(inBoard, items);
        setSelected((s) => new Set([...s, ...hit]));
      }
      setBox(null);
    }
    if (d.kind === 'move' && d.moved && d.now) {
      const finals: Record<string, BoardPoint> = {};
      const cards: Record<string, BoardPoint> = {};
      const headings: Record<string, BoardPoint> = {};
      for (const [k, p] of Object.entries(d.now)) {
        const at = snapPoint(p, board.snap);
        finals[k] = at;
        if (k.startsWith('c:')) cards[k.slice(2)] = at;
        else headings[k.slice(2)] = at;
      }
      setLive(null);
      commit((b) => moveItems(b, cards, headings), finals);
    }
  }

  /** A cancelled pointer (for example the browser taking over a touch) drops the drag unsaved. */
  function onPointerCancel() {
    drag.current = null;
    setLive(null);
    setBox(null);
  }

  function removeSelected() {
    if (selection.size === 0) return;
    const cards = [...selection].filter((k) => k.startsWith('c:')).map((k) => k.slice(2));
    const headings = [...selection].filter((k) => k.startsWith('h:')).map((k) => k.slice(2));
    void onEdit((b) => removeItems(b, cards, headings)).then((ok) => {
      if (ok) setSelected(new Set());
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.target as Element).closest('input')) return;
    // Only when the board itself has focus, so Backspace on a focused button removes nothing.
    if ((e.key === 'Delete' || e.key === 'Backspace') && e.target === e.currentTarget) {
      e.preventDefault();
      removeSelected();
    } else if (e.key === 'Escape') {
      setSelected(new Set());
    }
  }

  function onDoubleClick(e: MouseEvent<HTMLDivElement>) {
    // Pointer capture makes the board the event's target, so look up what is under the pointer.
    const target = document.elementFromPoint(e.clientX, e.clientY) ?? (e.target as Element);
    if (target.closest('[data-ui]') || target.closest('input')) return;
    const key = target.closest('[data-key]')?.getAttribute('data-key');
    if (key?.startsWith('h:')) {
      setEditing({ kind: 'rename', id: key.slice(2) });
    } else if (!key) {
      const at = snapPoint(screenToBoard(screenPoint(e.clientX, e.clientY), viewNow), board.snap);
      setEditing({ kind: 'new', at });
    }
  }

  function finishHeading(text: string) {
    const was = editing;
    setEditing(null);
    if (!was || text.trim() === '') return;
    if (was.kind === 'new') {
      const id = newId();
      void onEdit((b) => addHeading(b, id, text, was.at));
    } else {
      const old = board.headings.find((h) => h.id === was.id);
      if (old && old.text !== text.trim()) void onEdit((b) => renameHeading(b, was.id, text));
    }
  }

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    if (e.dataTransfer.types.includes(PLAYER_DRAG_TYPE)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    const uniqueId = e.dataTransfer.getData(PLAYER_DRAG_TYPE);
    if (!uniqueId || !players.has(uniqueId)) return;
    e.preventDefault();
    const point = screenToBoard(screenPoint(e.clientX, e.clientY), viewNow);
    // The card's top-left corner lands so the pointer is near the top middle of the card.
    const at = snapPoint({ x: point.x - CARD_WIDTH / 2, y: point.y - 11 }, board.snap);
    setSelected(new Set([cardKey(uniqueId)]));
    commit(() => placeCard(uniqueId, at), { [cardKey(uniqueId)]: at });
  }

  function zoomBy(factor: number) {
    const s = screenSize();
    setView(zoomAt(viewNow, viewNow.zoom * factor, { x: s.width / 2, y: s.height / 2 }));
  }

  const editingHeading = editing?.kind === 'rename' ? board.headings.find((h) => h.id === editing.id) : undefined;

  return (
    <div
      ref={viewport}
      className={styles.viewport}
      tabIndex={0}
      aria-label={`Board ${board.name}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
      onDoubleClick={onDoubleClick}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div
        className={styles.world}
        style={{ transform: `translate(${viewNow.x}px, ${viewNow.y}px) scale(${viewNow.zoom})`, visibility: view ? 'visible' : 'hidden' }}
      >
        {board.headings.map((h) => {
          const p = positionOf(headingKey(h.id), h)!;
          if (editingHeading?.id === h.id) return null;
          return (
            <div
              key={h.id}
              className={`${styles.heading} ${selection.has(headingKey(h.id)) ? styles.selected : ''}`}
              style={{ left: p.x, top: p.y }}
              data-key={headingKey(h.id)}
            >
              {h.text}
            </div>
          );
        })}
        {cardIds.map((id) => {
          const p = positionOf(cardKey(id), board.cards[id])!;
          return (
            <BoardCard
              key={id}
              itemKey={cardKey(id)}
              player={players.get(id)!}
              content={contents.get(id)!}
              x={p.x}
              y={p.y}
              selected={selection.has(cardKey(id))}
            />
          );
        })}
        {editing && (
          <HeadingInput
            at={editing.kind === 'new' ? editing.at : (editingHeading ?? { x: 0, y: 0 })}
            initial={editingHeading?.text ?? ''}
            onDone={finishHeading}
            onCancel={() => setEditing(null)}
          />
        )}
      </div>
      {box && <div className={styles.box} style={{ left: box.x, top: box.y, width: box.width, height: box.height }} />}
      {cardIds.length === 0 && board.headings.length === 0 && !editing && (
        <p className={`muted ${styles.empty}`}>Drag players from the list onto the board.</p>
      )}
      <div className={styles.help} data-ui>
        Drag a player from the list onto the board · drag cards to move · Shift-click or Shift-drag to select several · drag
        empty space to pan · wheel to zoom · double-click empty space to add a heading, or a heading to rename it · Delete
        removes the selection
      </div>
      <div className={styles.zoom} data-ui>
        <button type="button" className="pill" disabled={selection.size === 0} onClick={removeSelected}>
          Remove from board{selection.size > 0 ? ` (${selection.size})` : ''}
        </button>
        <button type="button" className="pill" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.2)}>
          −
        </button>
        <span className={styles.zoomLevel}>{Math.round(viewNow.zoom * 100)}%</span>
        <button type="button" className="pill" aria-label="Zoom in" onClick={() => zoomBy(1.2)}>
          +
        </button>
        <button type="button" className="pill" onClick={() => setView(fitView(items.map((i) => i.rect), screenSize()))}>
          Fit
        </button>
      </div>
    </div>
  );
}

function HeadingInput({
  at,
  initial,
  onDone,
  onCancel,
}: {
  at: BoardPoint;
  initial: string;
  onDone: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  const done = useRef(false);
  function finish(cancel: boolean) {
    if (done.current) return;
    done.current = true;
    if (cancel) onCancel();
    else onDone(text);
  }
  return (
    <input
      className={styles.headingInput}
      style={{ left: at.x, top: at.y }}
      value={text}
      autoFocus
      aria-label="Heading"
      placeholder="Heading"
      onChange={(e) => setText(e.target.value)}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(false);
        else if (e.key === 'Escape') finish(true);
      }}
      onBlur={() => finish(false)}
    />
  );
}
