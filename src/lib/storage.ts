import type { ArchiveEntry, ReactionType, TopicCluster } from '../types/digest';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface PredictionCommit {
  committedValue: string | number;
  accuracy: 'exact' | 'close' | 'miss';
  points: number;
  committedAt: string;
}

export interface IssueProgress {
  leversExplored: boolean;
  caseStudyRead: boolean;
  predictionsDone: boolean;
  wordLearned: boolean;
  elapsedSeconds: number;
  completedAt?: string;
  predictionCommits: Record<string, PredictionCommit>;
}

export interface DigestUserState {
  version: 1;
  theme: ThemePreference;
  reactionsByDate: Record<string, ReactionType[]>;
  progressByDate: Record<string, IssueProgress>;
}

const STORAGE_KEY = 'daily-digest:state:v1';

export function createEmptyProgress(): IssueProgress {
  return {
    leversExplored: false,
    caseStudyRead: false,
    predictionsDone: false,
    wordLearned: false,
    elapsedSeconds: 0,
    predictionCommits: {},
  };
}

export function createDefaultState(): DigestUserState {
  return {
    version: 1,
    theme: 'system',
    reactionsByDate: {},
    progressByDate: {},
  };
}

export function loadUserState(): DigestUserState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<DigestUserState>;
    if (parsed && parsed.version === 1) {
      return {
        version: 1,
        theme:
          parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
            ? parsed.theme
            : 'system',
        reactionsByDate: parsed.reactionsByDate ?? {},
        progressByDate: parsed.progressByDate ?? {},
      };
    }
  } catch {
    // Ignore corrupt local storage and reset gracefully
  }
  return createDefaultState();
}

export function saveUserState(state: DigestUserState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function countCompletedModules(progress: IssueProgress | undefined): number {
  if (!progress) return 0;
  let count = 0;
  if (progress.leversExplored) count += 1;
  if (progress.caseStudyRead) count += 1;
  if (progress.predictionsDone) count += 1;
  if (progress.wordLearned) count += 1;
  return count;
}

export function getCompletionStatus(
  progress: IssueProgress | undefined,
): 'unread' | 'in-progress' | 'completed' {
  const count = countCompletedModules(progress);
  if (count >= 4) return 'completed';
  if (count > 0 || (progress && Object.keys(progress.predictionCommits).length > 0)) {
    return 'in-progress';
  }
  return 'unread';
}

export interface ExportedPreferences {
  schemaVersion: '1.0';
  exportedAt: string;
  note: string;
  reactionTotals: Record<ReactionType, number>;
  clusterSignals: Partial<Record<TopicCluster, Record<ReactionType, number>>>;
  reactionsByDate: Record<string, ReactionType[]>;
  completedDates: string[];
  state: DigestUserState;
}

export function buildExportedPreferences(
  state: DigestUserState,
  archiveEntries: ArchiveEntry[],
): ExportedPreferences {
  const byDate = new Map(archiveEntries.map((e) => [e.date, e]));
  const reactionTotals: Record<ReactionType, number> = {
    'more-like-this': 0,
    'too-basic': 0,
    'too-dense': 0,
    'rabbit-hole': 0,
  };
  const clusterSignals: Partial<Record<TopicCluster, Record<ReactionType, number>>> = {};

  for (const [date, reactions] of Object.entries(state.reactionsByDate)) {
    const entry = byDate.get(date);
    for (const r of reactions) {
      reactionTotals[r] = (reactionTotals[r] ?? 0) + 1;
      if (entry) {
        const current = clusterSignals[entry.primaryCluster] ?? {
          'more-like-this': 0,
          'too-basic': 0,
          'too-dense': 0,
          'rabbit-hole': 0,
        };
        current[r] += 1;
        clusterSignals[entry.primaryCluster] = current;
      }
    }
  }

  const completedDates = Object.entries(state.progressByDate)
    .filter(([, p]) => countCompletedModules(p) >= 4)
    .map(([date]) => date)
    .sort((a, b) => b.localeCompare(a));

  return {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    note: 'Personal Daily Digest preference signals (no PII). Can be fed into the morning topic-rotation prompt.',
    reactionTotals,
    clusterSignals,
    reactionsByDate: state.reactionsByDate,
    completedDates,
    state,
  };
}

export function parseImportedPreferences(rawJson: string): DigestUserState {
  const parsed = JSON.parse(rawJson) as Partial<ExportedPreferences & DigestUserState>;
  const candidate = parsed.state ?? parsed;
  if (!candidate || candidate.version !== 1 || typeof candidate.reactionsByDate !== 'object') {
    throw new Error('JSON does not match Daily Digest exported preferences format.');
  }
  return {
    version: 1,
    theme:
      candidate.theme === 'light' || candidate.theme === 'dark' || candidate.theme === 'system'
        ? candidate.theme
        : 'system',
    reactionsByDate: candidate.reactionsByDate ?? {},
    progressByDate: candidate.progressByDate ?? {},
  };
}
