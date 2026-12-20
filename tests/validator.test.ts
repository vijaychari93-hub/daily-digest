import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateIssue } from '../scripts/lib/validator.mjs';

const ISSUES_DIR = path.resolve(process.cwd(), 'public', 'issues');

function loadSeedIssue(filename: string) {
  return JSON.parse(fs.readFileSync(path.join(ISSUES_DIR, filename), 'utf8'));
}

describe('Daily Digest issue validator', () => {
  it('accepts all three seed issues (anchor, bridge, wildcard)', () => {
    for (const file of ['2026-12-20.json', '2026-12-19.json', '2026-12-18.json']) {
      const issue = loadSeedIssue(file);
      const expectedDate = file.replace('.json', '');
      const result = validateIssue(issue, { expectedDate });
      expect(result.valid, `${file}: ${result.errors.join('; ')}`).toBe(true);
      expect(result.stats.totalWords).toBeGreaterThan(200);
      expect(result.stats.totalWords).toBeLessThanOrEqual(680);
    }
  });

  it('rejects missing required fields and malformed dates', () => {
    const broken = loadSeedIssue('2026-12-20.json');
    delete broken.wordOfTheDay;
    broken.date = '2026-02-30';
    const result = validateIssue(broken);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('wordOfTheDay'))).toBe(true);
    expect(result.errors.some((e: string) => e.includes('Invalid calendar date'))).toBe(true);
  });

  it('fails when scannability word-count caps are exceeded', () => {
    const bloated = loadSeedIssue('2026-12-20.json');
    bloated.caseStudy.context = Array(70).fill('extraction').join(' ');
    const result = validateIssue(bloated);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('Scannability cap exceeded'))).toBe(true);
  });

  it('blocks PII, receipts/order history, and enterprise/work references', () => {
    const emailLeak = loadSeedIssue('2026-12-20.json');
    emailLeak.caseStudy.takeaway = 'Reach out to person@example.com for roast specs.';
    expect(validateIssue(emailLeak).valid).toBe(false);

    const receiptLeak = loadSeedIssue('2026-12-19.json');
    receiptLeak.caseStudy.context = 'Checked Order #884122 from last week for timber bolts.';
    expect(validateIssue(receiptLeak).valid).toBe(false);

    const enterpriseLeak = loadSeedIssue('2026-12-18.json');
    enterpriseLeak.subtitle = 'Lessons from our Jira sprint retro and QBR deck on watch design.';
    expect(validateIssue(enterpriseLeak).valid).toBe(false);
  });

  it('catches broken referential integrity in levers and predictions', () => {
    const badRef = loadSeedIssue('2026-12-20.json');
    badRef.levers.outputs[0].weights.nonExistentControl = 2.0;
    badRef.predictions[0].correctOptionId = 'z';
    const result = validateIssue(badRef);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('nonExistentControl'))).toBe(true);
    expect(result.errors.some((e: string) => e.includes('correctOptionId'))).toBe(true);
  });
});
