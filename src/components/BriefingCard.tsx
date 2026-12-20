import type { IssueBriefing } from '../types/digest';

export function BriefingCard({ briefing }: { briefing: IssueBriefing }) {
  return (
    <aside className="briefing-card" aria-label="Quick briefing">
      <p className="module-kicker">Quick briefing · 30 seconds</p>
      <p className="briefing-hook">{briefing.hook}</p>
      <p className="briefing-why">
        <strong>Why it matters:</strong> {briefing.whyItMatters}
      </p>
      <dl className="briefing-terms">
        {briefing.keyTerms.map((k) => (
          <div key={k.term} className="briefing-term">
            <dt>{k.term}</dt>
            <dd>{k.plain}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
