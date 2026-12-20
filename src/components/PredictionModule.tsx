import { ModuleDoneFooter } from './ModuleDoneFooter';
import { useId, useState } from 'react';
import type { PredictionItem } from '../types/digest';
import type { PredictionCommit } from '../lib/storage';

interface PredictionModuleProps {
  predictions: PredictionItem[];
  commits: Record<string, PredictionCommit>;
  isDone: boolean;
  onCommitPrediction: (predictionId: string, commit: PredictionCommit) => void;
}

export function PredictionModule({
  predictions,
  commits,
  isDone,
  onCommitPrediction,
}: PredictionModuleProps) {
  const baseId = useId();
  const [drafts, setDrafts] = useState<Record<string, string | number>>(() => {
    const initial: Record<string, string | number> = {};
    for (const item of predictions) {
      if (item.kind === 'numeric-range') {
        const midpoint = Math.round(((item.min + item.max) / 2) / item.step) * item.step;
        initial[item.id] = midpoint;
      }
    }
    return initial;
  });

  const committedCount = predictions.filter((p) => Boolean(commits[p.id])).length;
  const totalPoints = predictions.reduce((sum, p) => sum + (commits[p.id]?.points ?? 0), 0);
  const maxPoints = predictions.length * 100;

  const handleCommit = (item: PredictionItem) => {
    const raw = drafts[item.id];
    if (item.kind === 'multiple-choice') {
      if (typeof raw !== 'string' || !raw) return;
      const isExact = raw === item.correctOptionId;
      onCommitPrediction(item.id, {
        committedValue: raw,
        accuracy: isExact ? 'exact' : 'miss',
        points: isExact ? 100 : 0,
        committedAt: new Date().toISOString(),
      });
      return;
    }

    const numericGuess = Number(raw);
    if (Number.isNaN(numericGuess)) return;
    const distance = Math.abs(numericGuess - item.correctValue);
    let accuracy: 'exact' | 'close' | 'miss' = 'miss';
    let points = 0;
    if (distance <= item.tolerance) {
      accuracy = 'exact';
      points = 100;
    } else if (distance <= item.tolerance * 2) {
      accuracy = 'close';
      points = 60;
    }

    onCommitPrediction(item.id, {
      committedValue: numericGuess,
      accuracy,
      points,
      committedAt: new Date().toISOString(),
    });
  };

  return (
    <section
      id="module-predictions"
      className="digest-module"
      aria-labelledby={`${baseId}-heading`}
    >
      <div className="module-header">
        <div>
          <p className="module-kicker">03 / Prediction Challenge</p>
          <h2 id={`${baseId}-heading`} className="module-heading">
            Commit Before Reveal
          </h2>
        </div>
        <span
          className={`module-status-btn ${isDone ? 'module-status-btn--done' : ''}`}
          aria-live="polite"
        >
          <span aria-hidden="true">{isDone ? '✓' : '◎'}</span>
          <span>
            {committedCount}/{predictions.length} locked
            {committedCount > 0 ? ` · ${totalPoints}/${maxPoints} pts` : ''}
          </span>
        </span>
      </div>

      <div className="predictions-stack">
        {predictions.map((item, idx) => {
          const commit = commits[item.id];
          const isLocked = Boolean(commit);
          const draft = drafts[item.id];

          return (
            <article key={item.id} className="prediction-card">
              <div className="prediction-meta">
                <span>
                  Challenge {idx + 1} of {predictions.length} ·{' '}
                  {item.kind === 'multiple-choice' ? 'Multiple Choice' : 'Range Estimate'}
                </span>
                <span>{isLocked ? `Scored: ${commit.points}/100` : 'Explanation locked'}</span>
              </div>

              <h3 className="prediction-question">{item.question}</h3>
              {item.hint && !isLocked ? (
                <p className="prediction-hint">Hint: {item.hint}</p>
              ) : null}

              {item.kind === 'multiple-choice' ? (
                <fieldset className="mc-fieldset" disabled={isLocked}>
                  <legend className="visually-hidden">Select your prediction</legend>
                  {item.options.map((opt) => {
                    const optInputId = `${baseId}-${item.id}-${opt.id}`;
                    const selected = isLocked
                      ? commit.committedValue === opt.id
                      : draft === opt.id;
                    const showCorrect = isLocked && opt.id === item.correctOptionId;
                    const showWrong = isLocked && selected && opt.id !== item.correctOptionId;

                    let optionClass = 'mc-option';
                    if (showCorrect) optionClass += ' mc-option--correct';
                    else if (showWrong) optionClass += ' mc-option--wrong';
                    else if (selected) optionClass += ' mc-option--selected';

                    return (
                      <label key={opt.id} htmlFor={optInputId} className={optionClass}>
                        <input
                          id={optInputId}
                          type="radio"
                          name={`${baseId}-${item.id}`}
                          value={opt.id}
                          checked={selected}
                          onChange={() =>
                            setDrafts((prev) => ({ ...prev, [item.id]: opt.id }))
                          }
                        />
                        <span>
                          {opt.label}
                          {showCorrect ? ' (Correct)' : ''}
                          {showWrong ? ' (Your pick)' : ''}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ) : (
                <div className="numeric-guess-box">
                  <div className="control-label-row">
                    <label htmlFor={`${baseId}-${item.id}-range`} className="control-label">
                      Your numeric estimate
                    </label>
                    <span className="numeric-readout">
                      {isLocked ? commit.committedValue : draft} {item.unit}
                    </span>
                  </div>
                  <input
                    id={`${baseId}-${item.id}-range`}
                    type="range"
                    className="range-input"
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    disabled={isLocked}
                    value={Number(isLocked ? commit.committedValue : draft ?? item.min)}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [item.id]: Number(e.target.value) }))
                    }
                  />
                  <div className="range-bounds" aria-hidden="true">
                    <span>
                      {item.min} {item.unit}
                    </span>
                    <span>
                      {item.max} {item.unit}
                    </span>
                  </div>
                </div>
              )}

              {!isLocked ? (
                <button
                  type="button"
                  className="commit-btn"
                  disabled={item.kind === 'multiple-choice' && !draft}
                  onClick={() => handleCommit(item)}
                >
                  Lock in prediction &amp; reveal
                </button>
              ) : (
                <div className={`reveal-panel reveal-panel--${commit.accuracy}`} aria-live="polite">
                  <p className="reveal-verdict">
                    {commit.accuracy === 'exact' ? '✓ Bullseye (+100 pts)' : null}
                    {commit.accuracy === 'close' ? '▲ Close calibration (+60 pts)' : null}
                    {commit.accuracy === 'miss' ? '× Recalibration note (+0 pts)' : null}
                    {item.kind === 'numeric-range'
                      ? ` · Target: ${item.correctValue} ${item.unit} (±${item.tolerance})`
                      : ''}
                  </p>
                  <p className="reveal-explanation">{item.explanation}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <ModuleDoneFooter
        isDone={isDone}
        idleLabel=""
        doneLabel="All locked in"
        hint="Lock in every prediction to finish this section"
      />
    </section>
  );
}
