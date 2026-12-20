import type { ReactionType } from '../types/digest';

interface ReactionBarProps {
  activeReactions: ReactionType[];
  onToggleReaction: (reaction: ReactionType) => void;
}

const REACTIONS: Array<{ id: ReactionType; label: string; symbol: string }> = [
  { id: 'more-like-this', label: 'More like this', symbol: '↗' },
  { id: 'too-basic', label: 'Too basic', symbol: '↓' },
  { id: 'too-dense', label: 'Too dense', symbol: '≡' },
  { id: 'rabbit-hole', label: 'Rabbit hole', symbol: '◎' },
];

export function ReactionBar({ activeReactions, onToggleReaction }: ReactionBarProps) {
  return (
    <section className="reaction-section" aria-labelledby="reaction-heading">
      <div className="reaction-header">
        <h2 id="reaction-heading" className="reaction-heading">
          Tune future issues
        </h2>
        <p className="reaction-hint">
          Saved locally in this browser. Export JSON from Preferences anytime.
        </p>
      </div>
      <div className="reaction-buttons" role="group" aria-label="Issue feedback reactions">
        {REACTIONS.map((item) => {
          const pressed = activeReactions.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className="reaction-btn"
              aria-pressed={pressed}
              onClick={() => onToggleReaction(item.id)}
            >
              <span aria-hidden="true">{item.symbol}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
