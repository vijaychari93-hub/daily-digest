import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ArchiveManifest, DailyIssue, ReactionType } from './types/digest';
import {
  countCompletedModules,
  createDefaultState,
  createEmptyProgress,
  loadUserState,
  saveUserState,
  type DigestUserState,
  type PredictionCommit,
  type ThemePreference,
} from './lib/storage';
import { getNextDropSummary, getSydneyTodayIso } from './lib/time';
import { HeaderBar } from './components/HeaderBar';
import { IssueView } from './components/IssueView';
import { ArchiveView } from './components/ArchiveView';
import { PreferencesDialog } from './components/PreferencesDialog';

const BASE_URL = import.meta.env.BASE_URL || '/';

function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return `${BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`}${clean}`;
}

function readRouteFromLocation(): { view: 'issue' | 'archive'; date: string | null; preview: boolean } {
  const params = new URLSearchParams(window.location.search);
  const preview = params.get('preview') === '1';
  const hash = window.location.hash.replace(/^#/, '');

  if (hash === 'archive') {
    return { view: 'archive', date: null, preview: false };
  }
  if (hash.startsWith('issue/')) {
    const date = hash.slice('issue/'.length);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { view: 'issue', date, preview: false };
    }
  }
  return { view: 'issue', date: null, preview };
}

export function App() {
  const issueCacheRef = useRef<Map<string, DailyIssue>>(new Map());
  const [userState, setUserState] = useState<DigestUserState>(() => loadUserState());
  const [manifest, setManifest] = useState<ArchiveManifest | null>(null);
  const [activeView, setActiveView] = useState<'issue' | 'archive'>(
    () => readRouteFromLocation().view,
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(
    () => readRouteFromLocation().date,
  );
  const [previewIssue, setPreviewIssue] = useState<DailyIssue | null>(null);
  const [isCliPreview, setIsCliPreview] = useState<boolean>(
    () => readRouteFromLocation().preview,
  );
  const [activeIssue, setActiveIssue] = useState<DailyIssue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [timerRunning, setTimerRunning] = useState<boolean>(true);
  const [prefsOpen, setPrefsOpen] = useState<boolean>(false);
  const [announcement, setAnnouncement] = useState<string>('');

  // Persist user state to localStorage
  useEffect(() => {
    saveUserState(userState);
  }, [userState]);

  // Apply explicit theme attribute on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (userState.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', userState.theme);
    }
  }, [userState.theme]);

  // Load public/archive.json manifest on mount
  useEffect(() => {
    let cancelled = false;
    fetch(assetUrl('archive.json'))
      .then((res) => {
        if (!res.ok) throw new Error(`Unable to load archive manifest (${res.status}).`);
        return res.json() as Promise<ArchiveManifest>;
      })
      .then((data) => {
        if (cancelled) return;
        setManifest(data);
        setSelectedDate((current) => {
          if (current) return current;
          const sydneyToday = getSydneyTodayIso();
          const todayEntry = data.issues.find((i) => i.date === sydneyToday);
          return todayEntry ? todayEntry.date : (data.issues[0]?.date ?? null);
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load archive.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load active issue JSON whenever selectedDate or preview mode changes
  useEffect(() => {
    if (previewIssue) {
      setActiveIssue(previewIssue);
      setLoadError(null);
      setLoading(false);
      return;
    }

    if (isCliPreview) {
      let cancelled = false;
      setLoading(true);
      fetch(assetUrl('issues/_preview.json'))
        .then((res) => {
          if (!res.ok) {
            throw new Error(
              'No staged preview packet found. Run `npm run preview:packet` or paste JSON in Preferences.',
            );
          }
          return res.json() as Promise<DailyIssue>;
        })
        .then((issue) => {
          if (!cancelled) {
            setActiveIssue(issue);
            setLoadError(null);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setLoadError(err instanceof Error ? err.message : 'Failed to load preview.');
            setLoading(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }

    if (!selectedDate) return;

    const cached = issueCacheRef.current.get(selectedDate);
    if (cached) {
      setActiveIssue(cached);
      setLoadError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(assetUrl(`issues/${selectedDate}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Issue for ${selectedDate} could not be loaded.`);
        return res.json() as Promise<DailyIssue>;
      })
      .then((issue) => {
        if (!cancelled) {
          issueCacheRef.current.set(selectedDate, issue);
          setActiveIssue(issue);
          setLoadError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load issue.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, isCliPreview, previewIssue]);

  // Sync browser back/forward hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const route = readRouteFromLocation();
      setActiveView(route.view);
      if (route.date) {
        setPreviewIssue(null);
        setIsCliPreview(false);
        setSelectedDate(route.date);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Update <title> per active screen (Modern Web Guidance accessibility)
  useEffect(() => {
    if (activeView === 'archive') {
      document.title = 'Archive | Daily Digest';
    } else if (activeIssue) {
      document.title = `${activeIssue.title} | Daily Digest`;
    } else {
      document.title = 'Daily Digest — Morning Learning Journal';
    }
  }, [activeView, activeIssue]);

  const currentIssueKey = activeIssue?.date ?? '';
  const currentProgress = useMemo(
    () =>
      (currentIssueKey ? userState.progressByDate[currentIssueKey] : undefined) ??
      createEmptyProgress(),
    [userState.progressByDate, currentIssueKey],
  );
  const completedModules = countCompletedModules(currentProgress);

  // Calm session timer ticking while reading an issue
  useEffect(() => {
    if (activeView !== 'issue' || !currentIssueKey || !timerRunning || completedModules >= 4) {
      return;
    }
    const id = window.setInterval(() => {
      setUserState((prev) => {
        const existing = prev.progressByDate[currentIssueKey] ?? createEmptyProgress();
        return {
          ...prev,
          progressByDate: {
            ...prev.progressByDate,
            [currentIssueKey]: {
              ...existing,
              elapsedSeconds: existing.elapsedSeconds + 1,
            },
          },
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeView, currentIssueKey, timerRunning, completedModules]);

  const updateCurrentProgress = useCallback(
    (updater: (prev: ReturnType<typeof createEmptyProgress>) => ReturnType<typeof createEmptyProgress>) => {
      if (!currentIssueKey) return;
      setUserState((prev) => {
        const current = prev.progressByDate[currentIssueKey] ?? createEmptyProgress();
        const updated = updater(current);
        const doneNow = countCompletedModules(updated) >= 4;
        return {
          ...prev,
          progressByDate: {
            ...prev.progressByDate,
            [currentIssueKey]: {
              ...updated,
              completedAt: doneNow ? (updated.completedAt ?? new Date().toISOString()) : undefined,
            },
          },
        };
      });
    },
    [currentIssueKey],
  );

  const handleMarkLeversExplored = useCallback(() => {
    updateCurrentProgress((p) => ({ ...p, leversExplored: true }));
  }, [updateCurrentProgress]);

  const handleToggleModuleFlag = useCallback(
    (flag: 'leversExplored' | 'caseStudyRead' | 'wordLearned') => {
      updateCurrentProgress((p) => ({ ...p, [flag]: !p[flag] }));
    },
    [updateCurrentProgress],
  );

  const handleCommitPrediction = useCallback(
    (predictionId: string, commit: PredictionCommit) => {
      if (!activeIssue) return;
      updateCurrentProgress((p) => {
        const nextCommits = { ...p.predictionCommits, [predictionId]: commit };
        const allLocked = activeIssue.predictions.every((item) => Boolean(nextCommits[item.id]));
        return {
          ...p,
          predictionCommits: nextCommits,
          predictionsDone: allLocked,
        };
      });
      setAnnouncement('Prediction locked in and explanation revealed.');
    },
    [activeIssue, updateCurrentProgress],
  );

  const handleToggleReaction = useCallback(
    (reaction: ReactionType) => {
      if (!currentIssueKey) return;
      setUserState((prev) => {
        const current = prev.reactionsByDate[currentIssueKey] ?? [];
        const exists = current.includes(reaction);
        const next = exists ? current.filter((r) => r !== reaction) : [...current, reaction];
        return {
          ...prev,
          reactionsByDate: {
            ...prev.reactionsByDate,
            [currentIssueKey]: next,
          },
        };
      });
    },
    [currentIssueKey],
  );

  const handleCycleTheme = () => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    setUserState((prev) => {
      const next = order[(order.indexOf(prev.theme) + 1) % order.length];
      setAnnouncement(`Color theme switched to ${next}.`);
      return { ...prev, theme: next };
    });
  };

  const handleNavigateToday = () => {
    setPreviewIssue(null);
    setIsCliPreview(false);
    setActiveView('issue');
    if (manifest && manifest.issues.length > 0) {
      const sydneyToday = getSydneyTodayIso();
      const todayMatch = manifest.issues.find((i) => i.date === sydneyToday);
      const targetDate = todayMatch ? todayMatch.date : manifest.issues[0].date;
      setSelectedDate(targetDate);
      window.history.replaceState(null, '', `#issue/${targetDate}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateArchive = () => {
    setActiveView('archive');
    window.history.replaceState(null, '', '#archive');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenIssue = (date: string) => {
    setPreviewIssue(null);
    setIsCliPreview(false);
    setSelectedDate(date);
    setActiveView('issue');
    window.history.pushState(null, '', `#issue/${date}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitPreview = () => {
    setPreviewIssue(null);
    setIsCliPreview(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('preview');
    window.history.replaceState(null, '', url.pathname + url.hash);
    handleNavigateToday();
  };

  // Compute adjacent archive navigation
  const { prevIssue, nextIssue, isLatestIssue } = useMemo(() => {
    if (!manifest || !activeIssue) {
      return { prevIssue: undefined, nextIssue: undefined, isLatestIssue: false };
    }
    const idx = manifest.issues.findIndex((i) => i.date === activeIssue.date);
    return {
      isLatestIssue: idx === 0,
      nextIssue: idx > 0 ? manifest.issues[idx - 1] : undefined,
      prevIssue: idx >= 0 && idx < manifest.issues.length - 1 ? manifest.issues[idx + 1] : undefined,
    };
  }, [manifest, activeIssue]);

  const dropInfo = getNextDropSummary();

  return (
    <div className="app-shell">
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <HeaderBar
        activeView={activeView}
        onNavigateToday={handleNavigateToday}
        onNavigateArchive={handleNavigateArchive}
        onOpenPreferences={() => setPrefsOpen(true)}
        theme={userState.theme}
        onCycleTheme={handleCycleTheme}
        elapsedSeconds={currentProgress.elapsedSeconds}
        estimatedMinutes={activeIssue?.estimatedMinutes}
        timerRunning={timerRunning}
        onToggleTimer={() => setTimerRunning((v) => !v)}
        completedModules={completedModules}
        totalModules={4}
        archiveCount={manifest?.issueCount ?? 0}
      />

      <main className="main-content">
        {loadError ? (
          <div className="surface-card" role="alert">
            <h1 id="main-heading" tabIndex={-1} className="issue-title">
              Could not load issue
            </h1>
            <p>{loadError}</p>
            <button type="button" className="secondary-btn" onClick={handleNavigateToday}>
              Return to latest issue
            </button>
          </div>
        ) : activeView === 'archive' && manifest ? (
          <ArchiveView
            manifest={manifest}
            userState={userState}
            onOpenIssue={handleOpenIssue}
          />
        ) : loading || !activeIssue ? (
          <div className="surface-card">
            <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
              Loading morning edition…
            </p>
          </div>
        ) : (
          <IssueView
            issue={activeIssue}
            isPreviewMode={Boolean(previewIssue || isCliPreview)}
            isLatestIssue={isLatestIssue}
            progress={currentProgress}
            reactions={userState.reactionsByDate[activeIssue.date] ?? []}
            prevIssue={prevIssue}
            nextIssue={nextIssue}
            onExitPreview={handleExitPreview}
            onSelectIssueDate={handleOpenIssue}
            onMarkLeversExplored={handleMarkLeversExplored}
            onToggleModuleFlag={handleToggleModuleFlag}
            onCommitPrediction={handleCommitPrediction}
            onToggleReaction={handleToggleReaction}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            Daily Digest · 5:00 AM {dropInfo.tzShort} daily drop · Next issue in{' '}
            {dropInfo.hoursUntilDrop}h {dropInfo.minutesUntilDrop}m
          </span>
          <span>Personal learning archive · Stored locally, zero tracking</span>
        </div>
      </footer>

      <PreferencesDialog
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        userState={userState}
        archiveEntries={manifest?.issues ?? []}
        onImportState={(next) => {
          setUserState(next);
          setAnnouncement('Imported preferences.');
        }}
        onResetState={() => {
          setUserState(createDefaultState());
          setAnnouncement('Local data reset.');
        }}
        onLoadPastedPreview={(issue) => {
          setPreviewIssue(issue);
          setActiveView('issue');
          setAnnouncement(`Loaded local preview for ${issue.date}.`);
        }}
      />
    </div>
  );
}
