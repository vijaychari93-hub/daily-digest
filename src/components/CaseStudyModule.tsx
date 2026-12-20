import { useId } from 'react';
import type { CaseStudyModuleData } from '../types/digest';

interface CaseStudyModuleProps {
  data: CaseStudyModuleData;
  isDone: boolean;
  onToggleDone: () => void;
}

export function CaseStudyModule({ data, isDone, onToggleDone }: CaseStudyModuleProps) {
  const baseId = useId();

  return (
    <section id="module-case-study" className="digest-module" aria-labelledby={`${baseId}-heading`}>
      <div className="module-header">
        <div>
          <p className="module-kicker">02 / Case Study Lens</p>
          <h2 id={`${baseId}-heading`} className="module-heading">
            {data.title}
          </h2>
        </div>
        <button
          type="button"
          className={`module-status-btn ${isDone ? 'module-status-btn--done' : ''}`}
          aria-pressed={isDone}
          onClick={onToggleDone}
        >
          <span aria-hidden="true">{isDone ? '✓' : '○'}</span>
          <span>{isDone ? 'Read' : 'Mark read'}</span>
        </button>
      </div>

      <div className="surface-card">
        <p className="case-context">{data.context}</p>

        <div className="constraint-box">
          <div>
            <p className="constraint-kicker">{data.constraint.label}</p>
            <p className="constraint-text">{data.constraint.statement}</p>
          </div>
          {data.constraint.metric ? (
            <span className="constraint-metric">{data.constraint.metric}</span>
          ) : null}
        </div>

        <div className="callouts-grid">
          {data.callouts.map((item) => (
            <article key={item.heading} className="callout-item">
              <h3 className="callout-heading">{item.heading}</h3>
              <p className="callout-detail">{item.detail}</p>
            </article>
          ))}
        </div>

        <div className="tradeoffs-table-wrap">
          <table className="tradeoffs-table">
            <caption>Real-world tradeoffs</caption>
            <thead>
              <tr>
                <th scope="col">What You Gain</th>
                <th scope="col">What It Costs</th>
              </tr>
            </thead>
            <tbody>
              {data.tradeoffs.map((row, idx) => (
                <tr key={idx}>
                  <td>{row.gain}</td>
                  <td>{row.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="takeaway-bar">
          <strong>Key Lens:</strong> {data.takeaway}
        </p>
      </div>
    </section>
  );
}
