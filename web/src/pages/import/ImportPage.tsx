import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_ORDER } from '../../calc/categories';
import { planImport, type ImportPlan } from '../../data/importPlan';
import { newImportId } from '../../data/imports';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import { MAX_FILE_CHARS, parseExport } from '../../import/parseExport';
import type { ParseResult } from '../../import/types';
import {
  canImport,
  canPreview,
  countsLine,
  dateLooksWrong,
  FILTERS,
  importLabel,
  previewRows,
  showDate,
  statusText,
  type PreviewFilter,
} from './preview';
import styles from './ImportPage.module.css';

// Import a squad or shortlist export into the current save (docs/FM27-DESIGN.md section 4). The
// file is read in the browser, when the owner presses Preview, and never uploaded. Nothing is
// written until the owner imports the preview (owner decisions, 2026-12-01 to 2026-12-05).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

interface LoadedFile {
  name: string;
  parsed: ParseResult;
  importId: string;
}

/** An import that was saved, kept so the page can show it after the players reload. */
interface Done {
  fileName: string;
  plan: ImportPlan;
}

const KIND_LABELS = { squad: 'Squad export', shortlist: 'Shortlist export' } as const;

export function ImportPage() {
  const store = useAppStore();
  const { saves, currentSaveId, players, tags } = useAppState();
  const [gameDate, setGameDate] = useState('');
  const [chosen, setChosen] = useState<File | null>(null);
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<readonly string[]>([]);
  const [groupChoices, setGroupChoices] = useState<ReadonlyMap<string, string>>(new Map());
  const [filter, setFilter] = useState<PreviewFilter>('all');
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const confirmDialog = useRef<HTMLDialogElement>(null);
  // Counts the files chosen, so a read that finishes after another file was chosen is dropped.
  const choice = useRef(0);
  const currentSave = saves?.find((s) => s.id === currentSaveId);
  const saveName = currentSave?.name;
  const lastGameDate = currentSave?.lastGameDate;
  const activeTags = (tags ?? []).filter((t) => !t.isArchived);

  const planned = useMemo((): { plan: ImportPlan | null; error: string | null } => {
    if (!file?.parsed.ok || players === null || gameDate === '') return { plan: null, error: null };
    try {
      const { kind, players: rows, skipped } = file.parsed;
      return {
        plan: planImport({ kind, players: rows, skipped, existing: players, gameDate, tagIds, importId: file.importId, groupChoices }),
        error: null,
      };
    } catch (e) {
      return { plan: null, error: messageOf(e) };
    }
  }, [file, players, gameDate, tagIds, groupChoices]);

  function clearPreview() {
    setFile(null);
    setFileError(null);
    setDone(null);
    setSaveError(null);
    setFilter('all');
    setGroupChoices(new Map());
  }

  function chooseFile(picked: File) {
    choice.current += 1;
    setChosen(picked);
    clearPreview();
  }

  async function readFile(picked: File) {
    const readFor = choice.current;
    setFile(null); // so an earlier preview can't be imported while the file is read again
    setDone(null);
    setSaveError(null);
    setFilter('all');
    setGroupChoices(new Map());
    if (!picked.name.toLowerCase().endsWith('.csv')) {
      setFile(null);
      setFileError('Choose the .csv file the exporter wrote, not the .html copy beside it.');
      return;
    }
    // A text file this many bytes is longer than the parser accepts, so it is not read at all.
    if (picked.size > MAX_FILE_CHARS * 4) {
      setFile(null);
      setFileError('The file is too large to be an export from FM View Exporter.');
      return;
    }
    try {
      const text = await picked.text();
      if (readFor !== choice.current) return;
      setFileError(null);
      setFile({ name: picked.name, parsed: parseExport(text), importId: newImportId(currentSaveId!) });
    } catch (e) {
      if (readFor !== choice.current) return;
      setFile(null);
      setFileError(`The file could not be read: ${messageOf(e)}`);
    }
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still counts as choosing it
    if (picked) chooseFile(picked);
  }

  function onDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setDragging(false);
    const picked = e.dataTransfer.files[0];
    if (picked) chooseFile(picked);
  }

  function toggleTag(id: string, on: boolean) {
    setTagIds((current) => (on ? [...current, id] : current.filter((t) => t !== id)));
  }

  function chooseGroup(uniqueId: string, group: string) {
    setGroupChoices((current) => {
      const next = new Map(current);
      if (group === '') next.delete(uniqueId);
      else next.set(uniqueId, group);
      return next;
    });
  }

  function onImportClick() {
    if (planned.plan && dateLooksWrong(planned.plan.gameDate, lastGameDate)) confirmDialog.current?.showModal();
    else onSave();
  }

  function onSave() {
    const plan = planned.plan;
    if (!plan || !file || currentSaveId === null) return;
    setSaving(true);
    setSaveError(null);
    store
      .importPlayers(currentSaveId, plan, file.name)
      .then(
        () => {
          setDone({ fileName: file.name, plan });
          setChosen(null);
          setFile(null);
          setTagIds([]);
          setGroupChoices(new Map());
          setFilter('all');
        },
        (e: unknown) =>
          setSaveError(
            `${messageOf(e)} Some players may already be saved. Importing the same file with the same date again is safe.`,
          ),
      )
      .finally(() => setSaving(false));
  }

  const shown = done?.plan ?? planned.plan;
  const parseError = file && !file.parsed.ok ? file.parsed.error : null;

  return (
    <section>
      <h1>Import</h1>
      <p className="muted">Save: {saveName ?? '…'}</p>

      <div className={styles.fields}>
        <label className={styles.field}>
          In-game date
          <input
            type="date"
            className={styles.input}
            value={gameDate}
            required
            disabled={saving}
            onChange={(e) => {
              setGameDate(e.target.value);
              setDone(null);
            }}
          />
        </label>

        <label
          className={`${styles.drop} ${dragging ? styles.dragging : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <span>{chosen ? chosen.name : 'Choose a .csv export, or drop it here'}</span>
          <input type="file" accept=".csv" className={styles.fileInput} disabled={saving} onChange={onPick} />
        </label>
        {file?.parsed.ok && <span className="muted">{KIND_LABELS[file.parsed.kind]}</span>}
      </div>

      {activeTags.length > 0 && (
        <fieldset className={styles.tags} disabled={saving}>
          <legend>Add tags</legend>
          {activeTags.map((t) => (
            <label key={t.id} className={styles.tag}>
              <input type="checkbox" checked={tagIds.includes(t.id)} onChange={(e) => toggleTag(t.id, e.target.checked)} />
              {t.name}
            </label>
          ))}
        </fieldset>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className="pill active"
          disabled={!canPreview(chosen !== null, gameDate, file?.parsed.ok === true, saving)}
          onClick={() => void readFile(chosen!)}
        >
          Preview
        </button>
        <button type="button" className="pill active" disabled={!canImport(planned.plan, saving)} onClick={onImportClick}>
          {importLabel(planned.plan)}
        </button>
        {planned.plan && <span>{countsLine(planned.plan.counts)}</span>}
        <span className="muted" aria-live="polite">
          {saving ? 'Saving…' : ''}
        </span>
      </div>

      {(fileError ?? parseError ?? planned.error ?? saveError) && (
        <p role="alert" className={styles.error}>
          {fileError ?? parseError ?? planned.error ?? saveError}
        </p>
      )}
      {file?.parsed.ok && gameDate === '' && <p className="muted">Enter the in-game date to see the preview.</p>}
      {file?.parsed.ok && players === null && <p className="muted">Loading the save&apos;s players…</p>}

      {done && (
        <p role="status" className={styles.done}>
          Imported {done.fileName}: {countsLine(done.plan.counts)}.
        </p>
      )}

      {shown && (
        <>
          <div className={styles.pills} role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`pill${filter === f.value ? ' active' : ''}`}
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Change</th>
                <th scope="col">Player</th>
                <th scope="col">Best Pos</th>
                <th scope="col">Group</th>
                <th scope="col">Status</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {previewRows(shown, filter).map((r) => (
                <tr key={r.key}>
                  <td>{r.change}</td>
                  <td>{done && r.row ? <Link to={`/player/${encodeURIComponent(r.row.uniqueId)}`}>{r.name}</Link> : r.name}</td>
                  <td>{r.row?.bestPos ?? '–'}</td>
                  <td>
                    {r.row && r.row.canChooseGroup && !done ? (
                      <select
                        className={styles.input}
                        aria-label={`Group for ${r.name}`}
                        value={groupChoices.get(r.row.uniqueId) ?? ''}
                        disabled={saving}
                        onChange={(e) => chooseGroup(r.row!.uniqueId, e.target.value)}
                      >
                        <option value="">No group</option>
                        {CATEGORY_ORDER.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    ) : (
                      (r.row?.positionGroup ?? (r.row ? 'No group' : '–'))
                    )}
                  </td>
                  <td>{r.row ? statusText(r.row) : '–'}</td>
                  <td className={r.row ? undefined : styles.reason}>{r.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <dialog ref={confirmDialog} className={styles.dialog} aria-labelledby="date-title">
        <h2 id="date-title">Check the in-game date</h2>
        <p>
          The date is {planned.plan ? showDate(planned.plan.gameDate) : ''}, but this save&apos;s last import was{' '}
          {lastGameDate ? showDate(lastGameDate) : ''}, more than a year apart. A wrong date can&apos;t be undone in
          the app, because each player keeps the latest date imported for them.
        </p>
        <form method="dialog" className={styles.dialogActions}>
          <button type="submit" className="pill" value="cancel">
            Change the date
          </button>
          <button type="submit" className="pill active" value="import" onClick={onSave}>
            Import anyway
          </button>
        </form>
      </dialog>
    </section>
  );
}
