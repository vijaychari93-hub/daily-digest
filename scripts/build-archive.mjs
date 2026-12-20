#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildArchiveManifestFromDir, writeArchiveManifestAtomic } from './lib/archive-builder.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ISSUES_DIR = path.join(ROOT_DIR, 'public', 'issues');
const ARCHIVE_PATH = path.join(ROOT_DIR, 'public', 'archive.json');

const manifest = buildArchiveManifestFromDir(ISSUES_DIR);
writeArchiveManifestAtomic(ARCHIVE_PATH, manifest);
console.log(`Generated public/archive.json with ${manifest.issueCount} issue(s).`);
