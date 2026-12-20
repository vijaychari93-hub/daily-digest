import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DailyIssue } from '../src/types/digest';
import {
  evaluateOutputs,
  getDefaultLeverValues,
  resolveActiveRegime,
} from '../src/lib/levers';

const ISSUES_DIR = path.resolve(process.cwd(), 'public', 'issues');

function loadIssue(file: string): DailyIssue {
  return JSON.parse(fs.readFileSync(path.join(ISSUES_DIR, file), 'utf8')) as DailyIssue;
}

describe('First-Principles Levers engine', () => {
  it('evaluates defaults cleanly within bounds for all seed issues', () => {
    for (const file of ['2026-12-20.json', '2026-12-19.json', '2026-12-18.json']) {
      const issue = loadIssue(file);
      const defaults = getDefaultLeverValues(issue.levers);
      const outputs = evaluateOutputs(issue.levers, defaults);
      expect(outputs.length).toBe(issue.levers.outputs.length);
      for (const comp of outputs) {
        expect(comp.value).toBeGreaterThanOrEqual(comp.output.min);
        expect(comp.value).toBeLessThanOrEqual(comp.output.max);
      }
      const regime = resolveActiveRegime(issue.levers, outputs);
      expect(regime).not.toBeNull();
    }
  });

  it('shifts perceived acidity and regime as water alkalinity moves from soft to hard', () => {
    const coffee = loadIssue('2026-12-20.json');
    const soft = evaluateOutputs(coffee.levers, {
      ...getDefaultLeverValues(coffee.levers),
      alkalinity: 5,
    });
    const hard = evaluateOutputs(coffee.levers, {
      ...getDefaultLeverValues(coffee.levers),
      alkalinity: 120,
    });

    const softAcidity = soft.find((o) => o.output.id === 'perceivedAcidity')!;
    const hardAcidity = hard.find((o) => o.output.id === 'perceivedAcidity')!;
    expect(softAcidity.value).toBeGreaterThan(hardAcidity.value);

    const softRegime = resolveActiveRegime(coffee.levers, soft);
    const hardRegime = resolveActiveRegime(coffee.levers, hard);
    expect(softRegime?.id).toBe('sharp-unbuffered');
    expect(hardRegime?.id).toBe('muted-buffered');
  });
});
