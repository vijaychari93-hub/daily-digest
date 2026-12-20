import { useId, useMemo, useState } from 'react';
import type { ArchiveManifest, RotationTier, TopicCluster } from '../types/digest';
import { CLUSTER_META, TIER_META } from '../types/digest';
import {
  countCompletedModules,
  getCompletionStatus,
  type DigestUserState,
} from '../lib/storage';
import { formatShortDate } from '../lib/time';

interface ArchiveViewProps {
  manifest: ArchiveManifest;
  userState: DigestUserState;
  onOpenIssue: (date: string) => void;
}

export function ArchiveView({ manifest, userState, onOpenIssue }: ArchiveViewProps) {
  const baseId = useId();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [clusterFilter, setClusterFilter] = useState<'all' | TopicCluster>('all');
  const [tierFilter, setTierFilter] = useState<'all' | RotationTier>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'in-progress' | 'unread'>(
    'all',
  );

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    const d = dateFilter.trim();

    return manifest.issues.filter((entry) => {
      if (d && !entry.date.startsWith(d)) return false;

      if (
        clusterFilter !== 'all' &&
        entry.primaryCluster !== clusterFilter &&
        entry.secondaryCluster !== clusterFilter
      ) {
        return false;
      }

      if (tierFilter !== 'all' && entry.tier !== tierFilter) return false;

      const status = getCompletionStatus(userState.progressByDate[entry.date]);
      if (statusFilter !== 'all' && status !== statusFilter) return false;

      if (q) {
        const haystack = [
          entry.title,
          entry.subtitle,
          entry.wordOfTheDay.word,
          entry.wordOfTheDay.definition,
          ...entry.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [manifest.issues, search, dateFilter, clusterFilter, tierFilter, statusFilter, userState]);

  const completedTotal = manifest.issues.filter(
    (e) => getCompletionStatus(userState.progressByDate[e.date]) === 'completed',
  ).length;

  const hasFilters =
    Boolean(search || dateFilter) ||
    clusterFilter !== 'all' ||
    tierFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setDateFilter('');
    setClusterFilter('all');
    setTierFilter('all');
    setStatusFilter('all');
  };

  return (
    <section aria-labelledby="main-heading">
      <header className="archive-header">
        <h1 id="main-heading" tabIndex={-1} className="archive-title">
          Zero-Guilt Archive
        </h1>
        <p className="archive-subtitle">
          {manifest.issueCount} published issues · {completedTotal} completed · Pick up any morning
          edition at your own pace. No streaks, no catch-up debt.
        </p>
      </header>

      <div className="archive-filters" role="search" aria-label="Filter archive issues">
        <div className="filter-field">
          <label htmlFor={`${baseId}-search`} className="filter-label">
            Vocabulary or Topic
          </label>
          <input
            id={`${baseId}-search`}
            type="search"
            className="filter-input"
            placeholder="e.g. pellucid, alkalinity, kigumi"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label htmlFor={`${baseId}-date`} className="filter-label">
            Date (YYYY or YYYY-MM)
          </label>
          <input
            id={`${baseId}-date`}
            type="text"
            className="filter-input"
            placeholder="e.g. 2026-12"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label htmlFor={`${baseId}-cluster`} className="filter-label">
            Topic Cluster
          </label>
          <select
            id={`${baseId}-cluster`}
            className="filter-select"
            value={clusterFilter}
            onChange={(e) => setClusterFilter(e.target.value as 'all' | TopicCluster)}
          >
            <option value="all">All clusters</option>
            {(Object.keys(CLUSTER_META) as TopicCluster[]).map((key) => (
              <option key={key} value={key}>
                {CLUSTER_META[key].shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor={`${baseId}-tier`} className="filter-label">
            Rotation Tier
          </label>
          <select
            id={`${baseId}-tier`}
            className="filter-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as 'all' | RotationTier)}
          >
            <option value="all">All tiers</option>
            <option value="anchor">Anchor ({manifest.rotationSummary.anchor})</option>
            <option value="bridge">Adjacent Bridge ({manifest.rotationSummary.bridge})</option>
            <option value="wildcard">Wildcard ({manifest.rotationSummary.wildcard})</option>
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor={`${baseId}-status`} className="filter-label">
            Completion Status
          </label>
          <select
            id={`${baseId}-status`}
            className="filter-select"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'completed' | 'in-progress' | 'unread')
            }
          >
            <option value="all">Any status</option>
            <option value="completed">Completed (4/4)</option>
            <option value="in-progress">In progress</option>
            <option value="unread">Unread</option>
          </select>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '0.9rem',
          fontSize: '0.86rem',
          color: 'var(--ink-secondary)',
        }}
        aria-live="polite"
      >
        <span>
          Showing {filteredIssues.length} of {manifest.issueCount} issues
        </span>
        {hasFilters ? (
          <button type="button" className="secondary-btn" onClick={resetFilters}>
            Clear filters
          </button>
        ) : null}
      </div>

      {filteredIssues.length === 0 ? (
        <div className="surface-card">
          <p style={{ margin: 0 }}>
            No archived issues match those filters. Try clearing a filter or searching another word.
          </p>
        </div>
      ) : (
        <ul className="archive-list" role="list">
          {filteredIssues.map((entry) => {
            const prog = userState.progressByDate[entry.date];
            const status = getCompletionStatus(prog);
            const doneCount = countCompletedModules(prog);
            const reactions = userState.reactionsByDate[entry.date] ?? [];

            return (
              <li key={entry.date} className="archive-card">
                <div className="archive-card-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <span className={`tier-tag tier-tag--${entry.tier}`}>
                      {TIER_META[entry.tier].label}
                    </span>
                    <span>
                      {CLUSTER_META[entry.primaryCluster].shortLabel}
                      {entry.secondaryCluster
                        ? ` × ${CLUSTER_META[entry.secondaryCluster].shortLabel}`
                        : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={entry.date}>{formatShortDate(entry.date)}</time>
                  </div>

                  <span>
                    {status === 'completed'
                      ? '✓ Completed (4/4)'
                      : status === 'in-progress'
                        ? `◐ In progress (${doneCount}/4)`
                        : `○ Unread · ${entry.estimatedMinutes}m`}
                  </span>
                </div>

                <h2 className="archive-card-title">
                  <button
                    type="button"
                    className="archive-card-link"
                    onClick={() => onOpenIssue(entry.date)}
                  >
                    {entry.title}
                  </button>
                </h2>

                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                  {entry.subtitle}
                </p>

                <div className="archive-card-footer">
                  <span>
                    <strong>Word:</strong> {entry.wordOfTheDay.word}{' '}
                    <span style={{ opacity: 0.75 }}>({entry.wordOfTheDay.partOfSpeech})</span> —{' '}
                    {entry.wordOfTheDay.definition}
                  </span>
                  {reactions.length > 0 ? (
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                      Signals: {reactions.join(', ')}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
