#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateIssue } from './lib/validator.mjs';
import {
  buildArchiveManifestFromDir,
  ISSUE_FILE_REGEX,
  listIssueFiles,
  writeArchiveManifestAtomic,
} from './lib/archive-builder.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    file: null,
    json: null,
    force: false,
    dryRun: false,
    issuesDir: path.join(ROOT_DIR, 'public', 'issues'),
    archivePath: path.join(ROOT_DIR, 'public', 'archive.json'),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--file' && argv[i + 1]) {
      args.file = argv[++i];
    } else if (token === '--json' && argv[i + 1]) {
      args.json = argv[++i];
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--issues-dir' && argv[i + 1]) {
      args.issuesDir = path.resolve(argv[++i]);
    } else if (token === '--archive-path' && argv[i + 1]) {
      args.archivePath = path.resolve(argv[++i]);
    }
  }
  return args;
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function ingestIssueObject(payload, options = {}) {
  const {
    issuesDir = path.join(ROOT_DIR, 'public', 'issues'),
    archivePath = path.join(ROOT_DIR, 'public', 'archive.json'),
    force = false,
    dryRun = false,
  } = options;

  const check = validateIssue(payload);
  if (!check.valid) {
    throw new Error(`Payload validation failed:\n- ${check.errors.join('\n- ')}`);
  }

  fs.mkdirSync(issuesDir, { recursive: true });
  const targetFilename = `${payload.date}.json`;
  const targetPath = path.join(issuesDir, targetFilename);

  if (fs.existsSync(targetPath) && !force) {
    throw new Error(
      `Duplicate issue prevented: ${targetFilename} already exists. Pass --force to overwrite intentionally.`,
    );
  }

  // Prevent slug collision across different dates
  for (const existingFile of listIssueFiles(issuesDir)) {
    const existingDate = existingFile.match(ISSUE_FILE_REGEX)[1];
    if (existingDate === payload.date) continue;
    const existingObj = JSON.parse(fs.readFileSync(path.join(issuesDir, existingFile), 'utf8'));
    if (existingObj.slug === payload.slug) {
      throw new Error(
        `Slug collision prevented: "${payload.slug}" is already used by ${existingFile}.`,
      );
    }
  }

  if (dryRun) {
    return {
      date: payload.date,
      slug: payload.slug,
      targetPath,
      totalWords: check.stats.totalWords,
      dryRun: true,
    };
  }

  // Atomic write to prevent corrupt partial files
  const tmpPath = `${targetPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, targetPath);

  // Rebuild and validate public/archive.json atomically
  const manifest = buildArchiveManifestFromDir(issuesDir);
  writeArchiveManifestAtomic(archivePath, manifest);

  return {
    date: payload.date,
    slug: payload.slug,
    targetPath,
    totalWords: check.stats.totalWords,
    issueCount: manifest.issueCount,
    dryRun: false,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let rawText = '';

  if (args.json) {
    rawText = args.json;
  } else if (args.file) {
    rawText = fs.readFileSync(path.resolve(args.file), 'utf8');
  } else if (!process.stdin.isTTY) {
    rawText = await readStdin();
  } else {
    console.error('Usage: node scripts/ingest-issue.mjs --file <issue.json> [--force] [--dry-run]');
    console.error('   or: cat issue.json | node scripts/ingest-issue.mjs [--force] [--dry-run]');
    process.exit(1);
  }

  let payload;
  try {
    payload = JSON.parse(rawText);
  } catch (err) {
    console.error(`ERROR: Failed to parse JSON payload: ${err.message}`);
    process.exit(1);
  }

  try {
    const res = ingestIssueObject(payload, args);
    if (res.dryRun) {
      console.log(`DRY-RUN PASS: ${res.date} (${res.slug}, ${res.totalWords} words) is valid and ready.`);
    } else {
      console.log(
        `INGESTED ${res.date} (${res.slug}, ${res.totalWords} words). Archive now contains ${res.issueCount} issue(s).`,
      );
    }
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
