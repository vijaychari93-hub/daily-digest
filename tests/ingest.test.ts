import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ingestIssueObject } from '../scripts/ingest-issue.mjs';

const SEED_PATH = path.resolve(process.cwd(), 'public', 'issues', '2026-12-20.json');
const tempDirs: string[] = [];

function createTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-digest-test-'));
  tempDirs.push(dir);
  return {
    issuesDir: path.join(dir, 'issues'),
    archivePath: path.join(dir, 'archive.json'),
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Daily Digest ingestion pipeline', () => {
  it('ingests a valid issue, updates archive.json, and prevents accidental duplicates', () => {
    const { issuesDir, archivePath } = createTempWorkspace();
    const issueA = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));

    const res1 = ingestIssueObject(issueA, { issuesDir, archivePath });
    expect(res1.issueCount).toBe(1);
    expect(fs.existsSync(path.join(issuesDir, '2026-12-20.json'))).toBe(true);
    expect(fs.existsSync(archivePath)).toBe(true);

    // Duplicate date must fail without --force
    expect(() => ingestIssueObject(issueA, { issuesDir, archivePath })).toThrow(
      /Duplicate issue prevented/,
    );

    // Duplicate slug on a different date must also fail
    const sameSlugDifferentDate = {
      ...issueA,
      date: '2026-12-21',
      publishedAt: '2026-12-21T05:00:00+11:00',
    };
    expect(() =>
      ingestIssueObject(sameSlugDifferentDate, { issuesDir, archivePath }),
    ).toThrow(/Slug collision prevented/);

    // Distinct date + slug appends cleanly and sorts descending
    const issueB = {
      ...issueA,
      date: '2026-12-21',
      publishedAt: '2026-12-21T05:00:00+11:00',
      slug: 'magnesium-calcium-balance-espresso',
    };
    const res2 = ingestIssueObject(issueB, { issuesDir, archivePath });
    expect(res2.issueCount).toBe(2);

    const manifest = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
    expect(manifest.issues.map((i: { date: string }) => i.date)).toEqual([
      '2026-12-21',
      '2026-12-20',
    ]);

    // Intentional overwrite works with force: true
    const resForce = ingestIssueObject(issueA, { issuesDir, archivePath, force: true });
    expect(resForce.issueCount).toBe(2);
  });
});
