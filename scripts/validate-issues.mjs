#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateArchiveManifest, validateIssue } from './lib/validator.mjs';
import { buildArchiveManifestFromDir, ISSUE_FILE_REGEX, listIssueFiles } from './lib/archive-builder.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ISSUES_DIR = path.join(ROOT_DIR, 'public', 'issues');
const ARCHIVE_PATH = path.join(ROOT_DIR, 'public', 'archive.json');

let hasErrors = false;
const files = listIssueFiles(ISSUES_DIR);

if (files.length === 0) {
  console.error('ERROR: No issue files found in public/issues/YYYY-MM-DD.json');
  process.exit(1);
}

console.log(`Validating ${files.length} Daily Digest issue(s)...`);

const seenSlugs = new Map();

for (const filename of files) {
  const expectedDate = filename.match(ISSUE_FILE_REGEX)[1];
  const fullPath = path.join(ISSUES_DIR, filename);

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (err) {
    console.error(`FAIL ${filename}: Invalid JSON (${err.message})`);
    hasErrors = true;
    continue;
  }

  const result = validateIssue(parsed, { expectedDate });
  if (!result.valid) {
    console.error(`FAIL ${filename}:`);
    for (const msg of result.errors) {
      console.error(`  - ${msg}`);
    }
    hasErrors = true;
  } else {
    if (seenSlugs.has(parsed.slug)) {
      console.error(
        `FAIL ${filename}: Duplicate slug "${parsed.slug}" already used by ${seenSlugs.get(parsed.slug)}.`,
      );
      hasErrors = true;
    } else {
      seenSlugs.set(parsed.slug, filename);
      console.log(
        `PASS ${filename} [${parsed.rotation.tier}/${parsed.rotation.primaryCluster}] (${result.stats.totalWords} words)`,
      );
    }
  }
}

// Validate public/archive.json exists, conforms to schema, and matches disk
if (!fs.existsSync(ARCHIVE_PATH)) {
  console.error('FAIL public/archive.json: File is missing. Run `npm run build:archive`.');
  hasErrors = true;
} else {
  try {
    const existingArchive = JSON.parse(fs.readFileSync(ARCHIVE_PATH, 'utf8'));
    const schemaResult = validateArchiveManifest(existingArchive);
    if (!schemaResult.valid) {
      console.error('FAIL public/archive.json:');
      for (const msg of schemaResult.errors) {
        console.error(`  - ${msg}`);
      }
      hasErrors = true;
    } else if (!hasErrors) {
      const expectedArchive = buildArchiveManifestFromDir(ISSUES_DIR);
      const a = JSON.stringify(existingArchive.issues);
      const b = JSON.stringify(expectedArchive.issues);
      if (a !== b || existingArchive.issueCount !== expectedArchive.issueCount) {
        console.error(
          'FAIL public/archive.json: Manifest is out of sync with public/issues/. Run `npm run build:archive`.',
        );
        hasErrors = true;
      } else {
        console.log(
          `PASS public/archive.json (${existingArchive.issueCount} issues; anchor=${existingArchive.rotationSummary.anchor}, bridge=${existingArchive.rotationSummary.bridge}, wildcard=${existingArchive.rotationSummary.wildcard})`,
        );
      }
    }
  } catch (err) {
    console.error(`FAIL public/archive.json: ${err.message}`);
    hasErrors = true;
  }
}

if (hasErrors) {
  process.exit(1);
}
console.log('All Daily Digest validations passed.');
