import type {
  LeverControl,
  LeverOutput,
  LeverRegime,
  LeversModuleData,
} from '../types/digest';

export type LeverValues = Record<string, number | boolean>;

export interface ComputedOutput {
  output: LeverOutput;
  value: number;
  formatted: string;
  percent: number;
  inIdealRange: boolean;
  idealStartPercent: number;
  idealWidthPercent: number;
}

export function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

export function getDefaultLeverValues(levers: LeversModuleData): LeverValues {
  const values: LeverValues = {};
  for (const control of levers.controls) {
    values[control.id] = control.defaultValue;
  }
  return values;
}

export function normalizeControlValue(
  control: LeverControl,
  rawValue: number | boolean | undefined,
): number {
  if (control.type === 'toggle') {
    const boolVal = typeof rawValue === 'boolean' ? rawValue : control.defaultValue;
    return boolVal ? 1 : 0;
  }
  const numVal = typeof rawValue === 'number' ? rawValue : control.defaultValue;
  const span = control.max - control.min;
  if (span <= 0) return 0;
  return clamp((numVal - control.min) / span, 0, 1);
}

export function evaluateOutputs(
  levers: LeversModuleData,
  values: LeverValues,
): ComputedOutput[] {
  const controlById = new Map(levers.controls.map((c) => [c.id, c]));

  return levers.outputs.map((output) => {
    let raw = output.baseValue;
    for (const [controlId, weight] of Object.entries(output.weights)) {
      const ctrl = controlById.get(controlId);
      if (!ctrl) continue;
      const normalized = normalizeControlValue(ctrl, values[controlId]);
      raw += normalized * weight;
    }

    const clamped = clamp(raw, output.min, output.max);
    const factor = 10 ** output.decimals;
    const rounded = Math.round(clamped * factor) / factor;
    const span = output.max - output.min;
    const percent = span > 0 ? clamp(((rounded - output.min) / span) * 100, 0, 100) : 0;
    const idealStartPercent =
      span > 0 ? clamp(((output.idealRange[0] - output.min) / span) * 100, 0, 100) : 0;
    const idealEndPercent =
      span > 0 ? clamp(((output.idealRange[1] - output.min) / span) * 100, 0, 100) : 100;

    return {
      output,
      value: rounded,
      formatted: rounded.toFixed(output.decimals),
      percent,
      inIdealRange: rounded >= output.idealRange[0] && rounded <= output.idealRange[1],
      idealStartPercent,
      idealWidthPercent: Math.max(0, idealEndPercent - idealStartPercent),
    };
  });
}

export function resolveActiveRegime(
  levers: LeversModuleData,
  computedOutputs: ComputedOutput[],
): LeverRegime | null {
  const byId = new Map(computedOutputs.map((c) => [c.output.id, c.value]));
  for (const regime of levers.regimes) {
    const metricVal = byId.get(regime.metricId);
    if (metricVal === undefined) continue;
    if (metricVal >= regime.min && metricVal <= regime.max) {
      return regime;
    }
  }
  // Fallback to closest regime boundary if floating rounding falls on an edge
  let closest: LeverRegime | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const regime of levers.regimes) {
    const metricVal = byId.get(regime.metricId);
    if (metricVal === undefined) continue;
    const dist =
      metricVal < regime.min
        ? regime.min - metricVal
        : metricVal > regime.max
          ? metricVal - regime.max
          : 0;
    if (dist < bestDist) {
      bestDist = dist;
      closest = regime;
    }
  }
  return closest;
}
