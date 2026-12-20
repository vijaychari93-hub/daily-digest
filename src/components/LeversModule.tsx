import { useId, useMemo, useState } from 'react';
import type { LeversModuleData } from '../types/digest';
import {
  evaluateOutputs,
  getDefaultLeverValues,
  normalizeControlValue,
  resolveActiveRegime,
  type LeverValues,
} from '../lib/levers';

interface LeversModuleProps {
  data: LeversModuleData;
  isDone: boolean;
  onMarkExplored: () => void;
  onToggleDone: () => void;
}

const REGIME_ICONS: Record<'optimal' | 'caution' | 'extreme', string> = {
  optimal: '●',
  caution: '▲',
  extreme: '■',
};

export function LeversModule({
  data,
  isDone,
  onMarkExplored,
  onToggleDone,
}: LeversModuleProps) {
  const baseId = useId();
  const [values, setValues] = useState<LeverValues>(() => getDefaultLeverValues(data));
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const computedOutputs = useMemo(() => evaluateOutputs(data, values), [data, values]);
  const activeRegime = useMemo(
    () => resolveActiveRegime(data, computedOutputs),
    [data, computedOutputs],
  );

  const handleControlChange = (controlId: string, nextValue: number | boolean) => {
    setActivePresetId(null);
    setValues((prev) => ({ ...prev, [controlId]: nextValue }));
    if (!isDone) onMarkExplored();
  };

  const handlePresetSelect = (presetId: string, presetValues: LeverValues) => {
    setActivePresetId(presetId);
    setValues((prev) => ({ ...prev, ...presetValues }));
    if (!isDone) onMarkExplored();
  };

  const handleReset = () => {
    setActivePresetId(null);
    setValues(getDefaultLeverValues(data));
  };

  // Layout coordinates for the interactive SVG cause-and-effect diagram
  const svgWidth = 420;
  const rowCount = Math.max(data.controls.length, data.outputs.length);
  const svgHeight = Math.max(180, rowCount * 52 + 24);
  const leftPositions = new Map<string, { x: number; y: number; norm: number; label: string }>();
  const rightPositions = new Map<string, { x: number; y: number; label: string; reading: string }>();

  data.controls.forEach((ctrl, idx) => {
    const step = svgHeight / (data.controls.length + 1);
    leftPositions.set(ctrl.id, {
      x: 118,
      y: step * (idx + 1),
      norm: normalizeControlValue(ctrl, values[ctrl.id]),
      label: ctrl.label,
    });
  });

  computedOutputs.forEach((comp, idx) => {
    const step = svgHeight / (computedOutputs.length + 1);
    rightPositions.set(comp.output.id, {
      x: 302,
      y: step * (idx + 1),
      label: comp.output.label,
      reading: `${comp.formatted}${comp.output.unit}`,
    });
  });

  return (
    <section id="module-levers" className="digest-module" aria-labelledby={`${baseId}-heading`}>
      <div className="module-header">
        <div>
          <p className="module-kicker">01 / First-Principles Levers</p>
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
          <span>{isDone ? 'Explored' : 'Mark explored'}</span>
        </button>
      </div>

      <div className="surface-card">
        <p className="levers-prompt">{data.prompt}</p>

        {data.presets && data.presets.length > 0 ? (
          <div className="presets-row" role="group" aria-label="Scenario presets">
            <span className="presets-label">Presets:</span>
            {data.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="preset-btn"
                aria-pressed={activePresetId === preset.id}
                onClick={() => handlePresetSelect(preset.id, preset.values)}
                title={preset.description}
              >
                {preset.label}
              </button>
            ))}
            <button type="button" className="preset-btn" onClick={handleReset}>
              Reset
            </button>
          </div>
        ) : null}

        <div className="levers-grid">
          <div className="controls-stack">
            {data.controls.map((ctrl) => {
              const inputId = `${baseId}-ctrl-${ctrl.id}`;
              const descId = `${baseId}-desc-${ctrl.id}`;

              if (ctrl.type === 'toggle') {
                const checked = Boolean(values[ctrl.id]);
                return (
                  <div key={ctrl.id} className="control-block">
                    <div className="switch-row">
                      <label htmlFor={inputId} className="control-label">
                        {ctrl.label}
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span className="control-value">
                          {checked ? ctrl.onLabel : ctrl.offLabel}
                        </span>
                        <input
                          id={inputId}
                          type="checkbox"
                          className="native-switch"
                          checked={checked}
                          aria-describedby={descId}
                          onChange={(e) => handleControlChange(ctrl.id, e.target.checked)}
                          {...({ switch: '' } as Record<string, string>)}
                        />
                      </div>
                    </div>
                    <p id={descId} className="control-effect">
                      {ctrl.effectSummary}
                    </p>
                  </div>
                );
              }

              const numVal = Number(values[ctrl.id] ?? ctrl.defaultValue);
              return (
                <div key={ctrl.id} className="control-block">
                  <div className="control-label-row">
                    <label htmlFor={inputId} className="control-label">
                      {ctrl.label}
                    </label>
                    <output htmlFor={inputId} className="control-value">
                      {numVal} {ctrl.unit}
                    </output>
                  </div>
                  <input
                    id={inputId}
                    type="range"
                    className="range-input"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={numVal}
                    aria-describedby={descId}
                    onChange={(e) => handleControlChange(ctrl.id, Number(e.target.value))}
                  />
                  <div className="range-bounds" aria-hidden="true">
                    <span>{ctrl.lowLabel}</span>
                    <span>{ctrl.highLabel}</span>
                  </div>
                  <p id={descId} className="control-effect">
                    {ctrl.effectSummary}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="telemetry-panel">
            {activeRegime ? (
              <div
                className={`regime-callout regime-callout--${activeRegime.status}`}
                aria-live="polite"
              >
                <div className="regime-badge-row">
                  <span aria-hidden="true">{REGIME_ICONS[activeRegime.status]}</span>
                  <span>
                    {data.systemLabel}: {activeRegime.label}
                  </span>
                </div>
                <p className="regime-insight">{activeRegime.insight}</p>
                <p className="regime-cue">
                  <strong>Signal:</strong> {activeRegime.cue}
                </p>
              </div>
            ) : null}

            <div className="outputs-list">
              {computedOutputs.map((comp) => (
                <div key={comp.output.id} className="output-meter">
                  <div className="output-meter-top">
                    <span className="output-meter-label">{comp.output.label}</span>
                    <span
                      className={`output-meter-val ${
                        comp.inIdealRange ? 'output-meter-val--ideal' : ''
                      }`}
                    >
                      {comp.formatted} {comp.output.unit}{' '}
                      <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>
                        {comp.inIdealRange ? '✓ target' : '○ drift'}
                      </span>
                    </span>
                  </div>
                  <div className="meter-track" aria-hidden="true">
                    <div
                      className="meter-ideal-band"
                      style={{
                        left: `${comp.idealStartPercent}%`,
                        width: `${comp.idealWidthPercent}%`,
                      }}
                    />
                    <div className="meter-marker" style={{ left: `${comp.percent}%` }} />
                  </div>
                  <div className="output-meter-meta">
                    <span>{comp.output.description}</span>
                    <span style={{ whiteSpace: 'nowrap', fontFamily: 'var(--font-mono)' }}>
                      Target {comp.output.idealRange[0]}–{comp.output.idealRange[1]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <figure className="causal-diagram-box" style={{ margin: 0 }}>
              <figcaption className="causal-diagram-title">
                Cause-and-Effect Map ({data.systemLabel})
              </figcaption>
              <svg
                role="img"
                aria-label={`Cause-and-effect diagram showing how ${data.controls.length} input levers influence ${data.outputs.length} system outputs.`}
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="causal-svg"
              >
                {data.causalLinks.map((link) => {
                  const from = leftPositions.get(link.fromControlId);
                  const to = rightPositions.get(link.toOutputId);
                  if (!from || !to) return null;
                  const midX = (from.x + to.x) / 2;
                  const strokeWidth = 1.5 + from.norm * 2.5;
                  const isPos = link.polarity === 'positive';
                  const strokeColor = isPos ? 'var(--accent-cedar)' : 'var(--accent-terracotta)';

                  return (
                    <g key={`${link.fromControlId}-${link.toOutputId}`}>
                      <path
                        d={`M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={isPos ? undefined : '5 3'}
                        opacity={0.45 + from.norm * 0.5}
                      />
                      <circle
                        cx={midX}
                        cy={(from.y + to.y) / 2}
                        r="9"
                        fill="var(--bg-surface)"
                        stroke={strokeColor}
                        strokeWidth="1.25"
                      />
                      <text
                        x={midX}
                        y={(from.y + to.y) / 2 + 3.5}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                        fill={strokeColor}
                      >
                        {isPos ? '+' : '−'}
                      </text>
                    </g>
                  );
                })}

                {Array.from(leftPositions.entries()).map(([id, pos]) => (
                  <g key={id}>
                    <rect
                      x="6"
                      y={pos.y - 16}
                      width="112"
                      height="32"
                      rx="6"
                      fill="var(--bg-surface)"
                      stroke="var(--border-strong)"
                      strokeWidth="1"
                    />
                    <text
                      x="14"
                      y={pos.y + 4}
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="var(--font-sans)"
                      fill="var(--ink-primary)"
                    >
                      {pos.label.length > 15 ? `${pos.label.slice(0, 14)}…` : pos.label}
                    </text>
                  </g>
                ))}

                {Array.from(rightPositions.entries()).map(([id, pos]) => (
                  <g key={id}>
                    <rect
                      x="302"
                      y={pos.y - 18}
                      width="112"
                      height="36"
                      rx="6"
                      fill="var(--bg-subtle)"
                      stroke="var(--border-hairline)"
                      strokeWidth="1"
                    />
                    <text
                      x="310"
                      y={pos.y - 2}
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="var(--font-sans)"
                      fill="var(--ink-secondary)"
                    >
                      {pos.label.length > 16 ? `${pos.label.slice(0, 15)}…` : pos.label}
                    </text>
                    <text
                      x="310"
                      y={pos.y + 12}
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                      fill="var(--ink-primary)"
                    >
                      {pos.reading}
                    </text>
                  </g>
                ))}
              </svg>
              <ul className="causal-legend">
                {data.causalLinks.map((link) => (
                  <li key={`${link.fromControlId}-${link.toOutputId}-note`}>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>
                      {link.polarity === 'positive' ? '[+]' : '[−]'}
                    </strong>{' '}
                    {link.mechanism}
                  </li>
                ))}
              </ul>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
