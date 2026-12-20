import fs from 'node:fs';
import path from 'node:path';
import { validateArchiveManifest, validateIssue } from './validator.mjs';

export const ISSUE_FILE_REGEX = /^(\d{4}-\d{2}-\d{2})\.json$/;

export function listIssueFiles(issuesDir) {
  if (!fs.existsSync(issuesDir)) return [];
  return fs
    .readdirSync(issuesDir)
    .filter((name) => ISSUE_FILE_REGEX.test(name))
    .sort((a, b) => b.localeCompare(a));
}

export function buildArchiveManifestFromDir(issuesDir) {
  const files = listIssueFiles(issuesDir);
  const entries = [];
  const seenDates = new Set();
  const seenSlugs = new Set();
  const rotationSummary = { anchor: 0, bridge: 0, wildcard: 0 };

  for (const filename of files) {
    const match = filename.match(ISSUE_FILE_REGEX);
    const expectedDate = match[1];
    const fullPath = path.join(issuesDir, filename);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const issue = JSON.parse(raw);

    const check = validateIssue(issue, { expectedDate });
    if (!check.valid) {
      throw new Error(`Invalid issue ${filename}:\n- ${check.errors.join('\n- ')}`);
    }

    if (seenDates.has(issue.date)) {
      throw new Error(`Duplicate issue date "${issue.date}".`);
    }
    if (seenSlugs.has(issue.slug)) {
      throw new Error(`Duplicate issue slug "${issue.slug}" in ${filename}.`);
    }
    seenDates.add(issue.date);
    seenSlugs.add(issue.slug);

    rotationSummary[issue.rotation.tier] += 1;

    const entry = {
      date: issue.date,
      publishedAt: issue.publishedAt,
      slug: issue.slug,
      title: issue.title,
      subtitle: issue.subtitle,
      estimatedMinutes: issue.estimatedMinutes,
      tier: issue.rotation.tier,
      primaryCluster: issue.rotation.primaryCluster,
      tags: issue.rotation.tags,
      wordOfTheDay: {
        word: issue.wordOfTheDay.word,
        partOfSpeech: issue.wordOfTheDay.partOfSpeech,
        definition: issue.wordOfTheDay.definition,
      },
      path: `issues/${filename}`,
    };

    if (issue.rotation.secondaryCluster) {
      entry.secondaryCluster = issue.rotation.secondaryCluster;
    }

    entries.push(entry);
  }

  entries.sort((a, b) => b.date.localeCompare(a.date));

  const latestTimestamp =
    entries.length > 0 ? entries[0].publishedAt : new Date().toISOString();

  const manifest = {
    schemaVersion: '1.0',
    generatedAt: latestTimestamp,
    timezone: 'Australia/Sydney',
    dropTimeLocal: '05:00',
    issueCount: entries.length,
    rotationSummary,
    issues: entries,
  };

  const archiveCheck = validateArchiveManifest(manifest);
  if (!archiveCheck.valid) {
    throw new Error(`Generated archive failed validation:\n- ${archiveCheck.errors.join('\n- ')}`);
  }

  return manifest;
}

export function writeArchiveManifestAtomic(archivePath, manifest) {
  const dir = path.dirname(archivePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${archivePath}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, archivePath);
}
