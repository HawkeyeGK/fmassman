import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import styles from './PlayerPage.module.css';

// A button that opens a small floating panel under it: the + Tags checklist and the … menu. Escape
// (focus returns to the button) or a click outside closes it. Both work with the keyboard.

export function Popover({
  label,
  buttonText,
  buttonClass,
  panelClass,
  role,
  disabled = false,
  children,
}: {
  /** The button's accessible name. */
  label: string;
  buttonText: ReactNode;
  buttonClass?: string;
  panelClass?: string;
  role: 'dialog' | 'menu';
  disabled?: boolean;
  /** The panel's content; close() shuts it. */
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);

  // Focus moves into the panel on open, so a keyboard user reaches the items at once.
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>('input, button')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    }
    function onPointer(e: PointerEvent) {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  // Tabbing to another control closes the panel (a click on blank space inside it does not).
  function onBlur(e: React.FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (open && to && wrap.current && !wrap.current.contains(to)) setOpen(false);
  }

  return (
    <span className={styles.popoverWrap} ref={wrap} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        className={`pill ${buttonClass ?? ''}`}
        aria-label={label}
        aria-haspopup={role}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        {buttonText}
      </button>
      {open && (
        <div ref={panel} id={panelId} role={role} aria-label={label} className={`${styles.popover} ${panelClass ?? ''}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </span>
  );
}
