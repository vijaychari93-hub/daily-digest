import { BriefingCard } from './BriefingCard';
import type { ArchiveEntry, DailyIssue, ReactionType } from '../types/digest';
import { CLUSTER_META, TIER_META } from '../types/digest';
import type { IssueProgress, PredictionCommit } from '../lib/storage';
import { formatEditorialDate, formatShortDate } from '../lib/time';
import { LeversModule } from './LeversModule';
import { CaseStudyModule } from './CaseStudyModule';
import { PredictionModule } from './PredictionModule';
import { WordOfDayModule } from './WordOfDayModule';
import { ReactionBar } from './ReactionBar';

interface IssueViewProps {
  issue: DailyIssue;
  isPreviewMode: boolean;
  isLatestIssue: boolean;
  progress: IssueProgress;
  reactions: ReactionType[];
  prevIssue?: ArchiveEntry;
  nextIssue?: ArchiveEntry;
  onExitPreview: () => void;
  onSelectIssueDate: (date: string) => void;
  onMarkLeversExplored: () => void;
  onToggleModuleFlag: (flag: 'leversExplored' | 'caseStudyRead' | 'wordLearned') => void;
  onCommitPrediction: (predictionId: string, commit: PredictionCommit) => void;
  onToggleReaction: (reaction: ReactionType) => void;
}

export function IssueView({
  issue,
  isPreviewMode,
  isLatestIssue,
  progress,
  reactions,
  prevIssue,
  nextIssue,
  onExitPreview,
  onSelectIssueDate,
  onMarkLeversExplored,
  onToggleModuleFlag,
  onCommitPrediction,
  onToggleReaction,
}: IssueViewProps) {
  const tierMeta = TIER_META[issue.rotation.tier];
  const primaryClusterMeta = CLUSTER_META[issue.rotation.primaryCluster];
  const secondaryClusterMeta = issue.rotation.secondaryCluster
    ? CLUSTER_META[issue.rotation.secondaryCluster]
    : null;

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      {isPreviewMode ? (
        <div className="notice-banner" role="status">
          <span>
            <strong>Local Packet Preview:</strong> Viewing an unpublished Daily Digest JSON payload
            before committing to the archive.
          </span>
          <button type="button" className="secondary-btn" onClick={onExitPreview}>
            Exit preview
          </button>
        </div>
      ) : null}

      <article>
        <header className="issue-hero">
          <div className="issue-meta-row">
            <span className={`tier-tag tier-tag--${issue.rotation.tier}`}>
              {tierMeta.label}
            </span>
            <span>
              {primaryClusterMeta.shortLabel}
              {secondaryClusterMeta ? ` × ${secondaryClusterMeta.shortLabel}` : ''}
            </span>
            <span aria-hidden="true">·</span>
            <time dateTime={issue.date}>{formatEditorialDate(issue.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{issue.estimatedMinutes} min routine</span>
            {isLatestIssue && !isPreviewMode ? (
              <>
                <span aria-hidden="true">·</span>
                <span>Latest issue</span>
              </>
            ) : null}
          </div>

          <h1 id="main-heading" tabIndex={-1} className="issue-title">
            {issue.title}
          </h1>
          <p className="issue-subtitle">{issue.subtitle}</p>

          <div className="issue-progress-strip" aria-label="Jump to issue modules">
            <button
              type="button"
              className={`module-step-btn ${progress.leversExplored ? 'module-step-btn--done' : ''}`}
              onClick={() => jumpTo('module-levers')}
            >
              <span>
                <span className="module-step-num">01</span> Levers
              </span>
              <span aria-hidden="true">{progress.leversExplored ? '✓' : '→'}</span>
            </button>
            <button
              type="button"
              className={`module-step-btn ${progress.caseStudyRead ? 'module-step-btn--done' : ''}`}
              onClick={() => jumpTo('module-case-study')}
            >
              <span>
                <span className="module-step-num">02</span> Case Study
              </span>
              <span aria-hidden="true">{progress.caseStudyRead ? '✓' : '→'}</span>
            </button>
            <button
              type="button"
              className={`module-step-btn ${progress.predictionsDone ? 'module-step-btn--done' : ''}`}
              onClick={() => jumpTo('module-predictions')}
            >
              <span>
                <span className="module-step-num">03</span> Predict
              </span>
              <span aria-hidden="true">{progress.predictionsDone ? '✓' : '→'}</span>
            </button>
            <button
              type="button"
              className={`module-step-btn ${progress.wordLearned ? 'module-step-btn--done' : ''}`}
              onClick={() => jumpTo('module-word')}
            >
              <span>
                <span className="module-step-num">04</span> {issue.wordOfTheDay.word}
              </span>
              <span aria-hidden="true">{progress.wordLearned ? '✓' : '→'}</span>
            </button>
          </div>
        </header>

        <BriefingCard briefing={issue.briefing} />

        <LeversModule
          key={`${issue.date}-levers`}
          data={issue.levers}
          isDone={progress.leversExplored}
          onMarkExplored={onMarkLeversExplored}
          onToggleDone={() => onToggleModuleFlag('leversExplored')}
        />

        <CaseStudyModule
          data={issue.caseStudy}
          isDone={progress.caseStudyRead}
          onToggleDone={() => onToggleModuleFlag('caseStudyRead')}
        />

        <PredictionModule
          key={`${issue.date}-predictions`}
          predictions={issue.predictions}
          commits={progress.predictionCommits}
          isDone={progress.predictionsDone}
          onCommitPrediction={onCommitPrediction}
        />

        <WordOfDayModule
          data={issue.wordOfTheDay}
          isDone={progress.wordLearned}
          onToggleDone={() => onToggleModuleFlag('wordLearned')}
        />

        <ReactionBar activeReactions={reactions} onToggleReaction={onToggleReaction} />

        {!isPreviewMode && (prevIssue || nextIssue) ? (
          <nav
            aria-label="Adjacent issues"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '0.75rem',
              marginTop: '1.75rem',
              flexWrap: 'wrap',
            }}
          >
            {prevIssue ? (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onSelectIssueDate(prevIssue.date)}
              >
                ← Older: {formatShortDate(prevIssue.date)} ({prevIssue.wordOfTheDay.word})
              </button>
            ) : (
              <span />
            )}
            {nextIssue ? (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onSelectIssueDate(nextIssue.date)}
              >
                Newer: {formatShortDate(nextIssue.date)} ({nextIssue.wordOfTheDay.word}) →
              </button>
            ) : null}
          </nav>
        ) : null}
      </article>
    </div>
  );
}
