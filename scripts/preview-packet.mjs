#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateIssue } from './lib/validator.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PREVIEW_PATH = path.join(ROOT_DIR, 'public', 'issues', '_preview.json');

function parseArgs(argv) {
  const args = { file: null, serve: true };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if ((token === '--file' || token === '-f') && argv[i + 1]) {
      args.file = argv[++i];
    } else if (token === '--no-serve') {
      args.serve = false;
    }
  }
  return args;
}

async function readStdin(promptUser) {
  if (promptUser) {
    console.log('Paste your Daily Digest JSON packet below, then press Ctrl+D (EOF) to validate and preview:\n');
  }
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const raw = args.file
    ? fs.readFileSync(path.resolve(args.file), 'utf8')
    : await readStdin(Boolean(process.stdin.isTTY));

  if (!raw.trim()) {
    console.error('ERROR: Empty input. Provide a JSON packet via stdin or --file <path>.');
    process.exit(1);
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (err) {
    console.error(`ERROR: Invalid JSON syntax: ${err.message}`);
    process.exit(1);
  }

  const check = validateIssue(payload);
  if (!check.valid) {
    console.error('\nPREVIEW VALIDATION FAILED:');
    for (const err of check.errors) {
      console.error(`  ✗ ${err}`);
    }
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(PREVIEW_PATH), { recursive: true });
  fs.writeFileSync(PREVIEW_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  console.log('\n✓ Daily Digest packet passed schema, scannability, and privacy checks!');
  console.log(`  Date:     ${payload.date}`);
  console.log(`  Title:    ${payload.title}`);
  console.log(`  Rotation: ${payload.rotation.tier} / ${payload.rotation.primaryCluster}`);
  console.log(`  Budget:   ${check.stats.totalWords} words (~${payload.estimatedMinutes} min)`);
  console.log(`  Word:     ${payload.wordOfTheDay.word} (${payload.wordOfTheDay.ipa})`);
  console.log(`  Staged:   public/issues/_preview.json (gitignored)`);

  if (!args.serve) {
    console.log('\nStart the dev server and open /?preview=1 to inspect interactively.');
    return;
  }

  console.log('\nLaunching local preview server on http://127.0.0.1:5173/?preview=1 ...');
  const child = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', '5173'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}

main();
