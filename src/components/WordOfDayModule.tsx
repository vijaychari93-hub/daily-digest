import { useId } from 'react';
import type { WordOfTheDayData } from '../types/digest';

interface WordOfDayModuleProps {
  data: WordOfTheDayData;
  isDone: boolean;
  onToggleDone: () => void;
}

export function WordOfDayModule({ data, isDone, onToggleDone }: WordOfDayModuleProps) {
  const baseId = useId();
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const handleSpeak = () => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(data.word);
    utterance.lang = 'en-AU';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section id="module-word" className="digest-module" aria-labelledby={`${baseId}-heading`}>
      <div className="module-header">
        <div>
          <p className="module-kicker">04 / Word of the Day</p>
          <h2 id={`${baseId}-heading`} className="module-heading">
            Precision Vocabulary
          </h2>
        </div>
        <button
          type="button"
          className={`module-status-btn ${isDone ? 'module-status-btn--done' : ''}`}
          aria-pressed={isDone}
          onClick={onToggleDone}
        >
          <span aria-hidden="true">{isDone ? '✓' : '○'}</span>
          <span>{isDone ? 'Logged' : 'Mark learned'}</span>
        </button>
      </div>

      <article className="wotd-plate">
        <div className="wotd-head-row">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h3 className="wotd-word">{data.word}</h3>
            <span className="wotd-pos">{data.partOfSpeech}</span>
          </div>

          <div className="wotd-pronunciation">
            <span>{data.ipa}</span>
            <span aria-hidden="true">·</span>
            <span>{data.pronunciation}</span>
            {canSpeak ? (
              <button
                type="button"
                className="icon-btn"
                onClick={handleSpeak}
                aria-label={`Pronounce ${data.word}`}
              >
                <span aria-hidden="true">♪</span>
                <span>Listen</span>
              </button>
            ) : null}
          </div>
        </div>

        <p className="wotd-def">{data.definition}</p>

        <div className="wotd-details-grid">
          <div className="wotd-detail-card">
            <p className="wotd-detail-label">Etymology</p>
            <p className="wotd-detail-body">{data.etymology}</p>
          </div>
          <div className="wotd-detail-card">
            <p className="wotd-detail-label">Register &amp; Usage</p>
            <p className="wotd-detail-body">{data.registerNote}</p>
          </div>
        </div>

        <blockquote className="wotd-example">“{data.example}”</blockquote>

        {data.thematicTieIn ? (
          <p className="wotd-tiein">
            <strong>Today&apos;s tie-in:</strong> {data.thematicTieIn}
          </p>
        ) : null}
      </article>
    </section>
  );
}
