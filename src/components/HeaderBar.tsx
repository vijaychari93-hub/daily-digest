import type { ThemePreference } from '../lib/storage';
import { formatTimerSeconds, getNextDropSummary } from '../lib/time';

interface HeaderBarProps {
  activeView: 'issue' | 'archive';
  onNavigateToday: () => void;
  onNavigateArchive: () => void;
  onOpenPreferences: () => void;
  theme: ThemePreference;
  onCycleTheme: () => void;
  elapsedSeconds: number;
  estimatedMinutes?: number;
  timerRunning: boolean;
  onToggleTimer: () => void;
  completedModules: number;
  totalModules: number;
  archiveCount: number;
}

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'Auto',
  light: 'Light',
  dark: 'Dark',
};

export function HeaderBar({
  activeView,
  onNavigateToday,
  onNavigateArchive,
  onOpenPreferences,
  theme,
  onCycleTheme,
  elapsedSeconds,
  estimatedMinutes,
  timerRunning,
  onToggleTimer,
  completedModules,
  totalModules,
  archiveCount,
}: HeaderBarProps) {
  const drop = getNextDropSummary();
  const progressPercent = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;

  return (
    <header className="site-header">
      <a href="#main-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <div className="header-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flexWrap: 'wrap' }}>
          <a
            href="#today"
            className="masthead"
            onClick={(e) => {
              e.preventDefault();
              onNavigateToday();
            }}
          >
            <span className="masthead-title">Daily Digest</span>
            <span className="masthead-edition">05:00 {drop.tzShort}</span>
          </a>

          <nav aria-label="Primary" className="primary-nav">
            <button
              type="button"
              className="nav-btn"
              aria-current={activeView === 'issue' ? 'page' : undefined}
              onClick={onNavigateToday}
            >
              Today
            </button>
            <button
              type="button"
              className="nav-btn"
              aria-current={activeView === 'archive' ? 'page' : undefined}
              onClick={onNavigateArchive}
            >
              Archive ({archiveCount})
            </button>
          </nav>
        </div>

        <div className="header-utilities">
          {activeView === 'issue' && estimatedMinutes ? (
            <div className="timer-pill" aria-label="Session time and progress">
              <span>
                {formatTimerSeconds(elapsedSeconds)} / {estimatedMinutes}m
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {completedModules}/{totalModules}
              </span>
              <button
                type="button"
                className="timer-toggle"
                onClick={onToggleTimer}
                aria-label={timerRunning ? 'Pause session timer' : 'Resume session timer'}
              >
                {timerRunning ? 'Pause' : 'Start'}
              </button>
            </div>
          ) : null}

          <button
            type="button"
            className="icon-btn"
            onClick={onCycleTheme}
            aria-label={`Color theme: ${THEME_LABELS[theme]}. Activate to switch.`}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☾' : theme === 'light' ? '☀' : '◐'}</span>
            <span>{THEME_LABELS[theme]}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onOpenPreferences}
          >
            <span>Preferences</span>
          </button>
        </div>
      </div>

      {activeView === 'issue' ? (
        <div
          className="progress-rail"
          role="progressbar"
          aria-label="Daily issue completion progress"
          aria-valuenow={completedModules}
          aria-valuemin={0}
          aria-valuemax={totalModules}
        >
          <div className="progress-rail-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      ) : null}
    </header>
  );
}
