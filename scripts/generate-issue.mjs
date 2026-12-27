#!/usr/bin/env node
// Generates today's Daily Digest issue with the Gemini API, validates it, retries on errors,
// and writes it via the same ingest path as manual publishing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateIssue } from './lib/validator.mjs';
import { pickRotation, sydneyToday } from './lib/rotation.mjs';
import { ingestIssueObject } from './ingest-issue.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Tried in order, one per attempt, so one overloaded model can't block the day's issue.
const MODELS = (process.env.GEMINI_MODELS || 'gemini-3-flash-preview,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.5-flash').split(',');
const MAX_ATTEMPTS = 4;

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const date = opt('--date') || sydneyToday();

const issuesDir = path.join(ROOT, 'public', 'issues');
const recent = fs
  .readdirSync(issuesDir)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .sort()
  .reverse()
  .slice(0, 14)
  .map((f) => JSON.parse(fs.readFileSync(path.join(issuesDir, f), 'utf8')))
  .map((i) => ({
    date: i.date,
    slug: i.slug,
    title: i.title,
    word: i.wordOfTheDay?.word,
    primaryCluster: i.rotation?.primaryCluster,
  }));

if (fs.existsSync(path.join(issuesDir, `${date}.json`))) {
  console.log(`Issue for ${date} already exists; nothing to do.`);
  process.exit(0);
}

const rotation = pickRotation(date, recent);
const schema = fs.readFileSync(path.join(ROOT, 'schemas', 'issue.schema.json'), 'utf8');
const exampleFile = fs
  .readdirSync(issuesDir)
  .sort()
  .reverse()
  .find((f) => {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(f)) return false;
    return JSON.parse(fs.readFileSync(path.join(issuesDir, f), 'utf8')).rotation.tier === rotation.tier;
  });
const example = fs.readFileSync(path.join(issuesDir, exampleFile ?? fs.readdirSync(issuesDir).sort()[0]), 'utf8');

function buildPrompt(previousErrors) {
  return `You write "Daily Digest": a personal 5-10 minute interactive learning issue for one curious adult.
Return ONE JSON object only, matching the JSON Schema below exactly (no extra keys, no markdown).

TODAY
- date: ${date} (Australia/Sydney). publishedAt: ${date}T05:00:00+11:00. schemaVersion "1.0".
- rotation: ${JSON.stringify(rotation)} (bridge = hop between the two clusters; wildcard = any topic outside the four anchors, framed around a concrete real-world constraint).
- Anchor clusters: specialty coffee extraction & water chemistry; strength & mobility biomechanics; Japanese architecture & cultural systems; guitar theory & signal/tone craft.

STYLE (important)
- Accessible, not technical. Assume a smart reader who is new to the topic. Everyday words; explain any term in the briefing.
- "briefing": 40-65 word hook that starts from an everyday experience, one "why it matters" line, and 2-4 plain-English key terms.
- Levers: a real working model (sliders/toggles, presets, regimes, causal links) with consistent numbers. Case study: one concrete constraint with scannable callouts and tradeoffs. 3 predictions (commit-before-reveal; mix multiple-choice and numeric-range). One uncommon, useful Word of the Day with IPA, etymology, register note, example, and a tie-in.
- Obey the word caps: hook <=65 words, each callout <=32, prediction explanation <=65, total prose <=780.
- Strictly personal topics. No work/enterprise/corporate references, no personal data, no receipts or orders.
- Must NOT repeat these recent issues (topics, slugs, words): ${JSON.stringify(recent)}

JSON SCHEMA:
${schema}

EXAMPLE OF A VALID ISSUE (different topic; match its structure and quality, not its content):
${example}
${previousErrors ? `\nYOUR PREVIOUS ATTEMPT FAILED VALIDATION. Fix all of these and return the full corrected JSON:\n- ${previousErrors.join('\n- ')}\n` : ''}`;
}

async function callGemini(prompt, model) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set.');
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(150_000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 400)}`);
  const body = await res.json();
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Gemini returned no content.');
  return text;
}

if (flag('--print-prompt')) {
  console.log(buildPrompt(null));
  process.exit(0);
}

let errors = null;
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
  const model = MODELS[(attempt - 1) % MODELS.length];
  console.log(`Attempt ${attempt}/${MAX_ATTEMPTS} (${model}, ${JSON.stringify(rotation)})`);
  let issue;
  try {
    issue = JSON.parse(await callGemini(buildPrompt(errors), model));
  } catch (e) {
    errors = [`Output was not usable JSON or the API failed: ${e.message}`];
    console.error(errors[0]);
    continue;
  }
  // Deterministic fields are enforced in code, not trusted to the model.
  issue.schemaVersion = '1.0';
  issue.date = date;
  issue.publishedAt = `${date}T05:00:00+11:00`;
  issue.rotation = { ...(issue.rotation ?? {}), ...rotation };
  const check = validateIssue(issue);
  if (!check.valid) {
    errors = check.errors.slice(0, 15);
    console.error(`Validation failed:\n- ${errors.join('\n- ')}`);
    continue;
  }
  const result = ingestIssueObject(issue, { dryRun: flag('--dry-run') });
  console.log(`Published ${result.date} (${result.slug}), ${result.totalWords} words.`);
  fs.writeFileSync(
    process.env.GITHUB_OUTPUT || '/dev/null',
    `issue_date=${issue.date}\nissue_title=${issue.title.replace(/\n/g, ' ')}\n`,
    { flag: 'a' },
  );
  process.exit(0);
}
console.error('All attempts failed; leaving the previous issue live.');
process.exit(1);
