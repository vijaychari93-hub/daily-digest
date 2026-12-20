import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ArchiveEntry, DailyIssue } from '../types/digest';
import {
  buildExportedPreferences,
  parseImportedPreferences,
  type DigestUserState,
} from '../lib/storage';
import { attachDialogLightDismissFallback } from '../lib/polyfills';

interface PreferencesDialogProps {
  open: boolean;
  onClose: () => void;
  userState: DigestUserState;
  archiveEntries: ArchiveEntry[];
  onImportState: (nextState: DigestUserState) => void;
  onResetState: () => void;
  onLoadPastedPreview: (issue: DailyIssue) => void;
}

export function PreferencesDialog({
  open,
  onClose,
  userState,
  archiveEntries,
  onImportState,
  onResetState,
  onLoadPastedPreview,
}: PreferencesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const importId = useId();
  const previewId = useId();

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [previewJsonText, setPreviewJsonText] = useState('');

  const exported = useMemo(
    () => buildExportedPreferences(userState, archiveEntries),
    [userState, archiveEntries],
  );
  const exportedString = useMemo(() => JSON.stringify(exported, null, 2), [exported]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const detachFallback = attachDialogLightDismissFallback(dialog);
    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    return () => {
      detachFallback();
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStatusMessage(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportedString);
      setStatusMessage('Copied preferences JSON to clipboard.');
    } catch {
      setStatusMessage('Clipboard blocked — copy directly from the export preview or download.');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportedString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daily-digest-preferences-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Downloaded preferences JSON file.');
  };

  const handleImport = () => {
    try {
      const next = parseImportedPreferences(importText);
      onImportState(next);
      setImportText('');
      setStatusMessage('Preferences restored cleanly.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Invalid preferences JSON.');
    }
  };

  const handlePreviewPaste = () => {
    try {
      const parsed = JSON.parse(previewJsonText) as DailyIssue;
      if (
        !parsed ||
        parsed.schemaVersion !== '1.0' ||
        !parsed.levers ||
        !parsed.caseStudy ||
        !Array.isArray(parsed.predictions) ||
        !parsed.wordOfTheDay
      ) {
        throw new Error('JSON is missing required Daily Digest modules (levers, caseStudy, predictions, wordOfTheDay).');
      }
      onLoadPastedPreview(parsed);
      setPreviewJsonText('');
      dialogRef.current?.close();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not parse issue JSON.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id={titleId} className="dialog-title">
          Preferences &amp; Packet Tools
        </h1>
        <form method="dialog">
          <button type="submit" value="close" className="icon-btn" autoFocus>
            Close
          </button>
        </form>
      </div>

      <div className="dialog-body">
        {statusMessage ? (
          <p
            role="status"
            style={{
              margin: 0,
              padding: '0.6rem 0.85rem',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--accent-cedar-soft)',
              color: 'var(--ink-primary)',
              fontSize: '0.86rem',
            }}
          >
            {statusMessage}
          </p>
        ) : null}

        <section>
          <h2 style={{ margin: '0 0 0.4rem', fontSize: '1rem' }}>
            Local Signals &amp; Export (Zero-PII)
          </h2>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            Export your reaction weights and completed issue dates as clean JSON to feed back into
            future morning topic rotations or back up locally.
          </p>
          <div className="dialog-actions" style={{ marginBottom: '0.75rem' }}>
            <button type="button" className="commit-btn" onClick={handleCopyJson}>
              Copy JSON
            </button>
            <button type="button" className="secondary-btn" onClick={handleDownloadJson}>
              Download .json
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                onResetState();
                setStatusMessage('Cleared local reactions and reading progress.');
              }}
            >
              Reset local data
            </button>
          </div>
          <textarea
            aria-label="Exported preferences JSON"
            className="dialog-textarea"
            readOnly
            value={exportedString}
          />
        </section>

        <section>
          <label htmlFor={importId} style={{ display: 'block', fontWeight: 650, marginBottom: '0.35rem' }}>
            Restore Exported Preferences JSON
          </label>
          <textarea
            id={importId}
            className="dialog-textarea"
            style={{ minHeight: '90px', marginBottom: '0.5rem' }}
            placeholder="Paste previously exported Daily Digest preferences JSON..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
          <button
            type="button"
            className="secondary-btn"
            disabled={!importText.trim()}
            onClick={handleImport}
          >
            Import preferences
          </button>
        </section>

        <section style={{ paddingTop: '0.75rem', borderTop: '1px solid var(--border-hairline)' }}>
          <label htmlFor={previewId} style={{ display: 'block', fontWeight: 650, marginBottom: '0.35rem' }}>
            Preview a Daily JSON Packet Locally
          </label>
          <p style={{ margin: '0 0 0.5rem', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            Paste a raw 5:00 AM daily JSON packet here to inspect all interactive sliders, case
            study callouts, predictions, and Word of the Day in-browser before publishing.
          </p>
          <textarea
            id={previewId}
            className="dialog-textarea"
            style={{ minHeight: '95px', marginBottom: '0.5rem' }}
            placeholder='{"schemaVersion": "1.0", "date": "2026-12-21", ...}'
            value={previewJsonText}
            onChange={(e) => setPreviewJsonText(e.target.value)}
          />
          <button
            type="button"
            className="secondary-btn"
            disabled={!previewJsonText.trim()}
            onClick={handlePreviewPaste}
          >
            Load interactive preview
          </button>
        </section>
      </div>
    </dialog>
  );
}
