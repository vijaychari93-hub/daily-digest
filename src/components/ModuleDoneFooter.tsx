interface ModuleDoneFooterProps {
  isDone: boolean;
  idleLabel: string;
  doneLabel: string;
  onToggle?: () => void;
  /** Non-interactive status (e.g. predictions auto-complete once all are locked). */
  hint?: string;
}

export function ModuleDoneFooter({ isDone, idleLabel, doneLabel, onToggle, hint }: ModuleDoneFooterProps) {
  return (
    <div className="module-footer">
      {onToggle ? (
        <button
          type="button"
          className={`module-done-btn ${isDone ? 'module-done-btn--done' : ''}`}
          aria-pressed={isDone}
          onClick={onToggle}
        >
          <span aria-hidden="true">{isDone ? '✓' : '○'}</span>
          <span>{isDone ? doneLabel : idleLabel}</span>
        </button>
      ) : (
        <p className={`module-done-status ${isDone ? 'module-done-status--done' : ''}`} aria-live="polite">
          <span aria-hidden="true">{isDone ? '✓' : '◎'}</span> {isDone ? doneLabel : hint}
        </p>
      )}
    </div>
  );
}
