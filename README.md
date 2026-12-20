# Daily Digest

A calm, hosted, archiving web application built for a **5–10 minute interactive morning learning routine** aligned with a **5:00 AM AEDT (`Australia/Sydney`)** daily drop.

## Features
- **Tri-Modal Interactive Routine + Vocabulary:**
  1. **First-Principles Levers:** Sliders, native switches, presets, computed meters, and a live SVG cause-and-effect map.
  2. **Case Study Lens:** Compact real-world constraint breakdown, scannable callouts, and gain/cost tradeoff table.
  3. **Prediction Challenge:** Strict commit-before-reveal multiple-choice and numeric range challenges with local scoring.
  4. **Word of the Day:** Uncommon, high-utility vocabulary with IPA, syllable stress, etymology, register note, and example.
- **80/20 Topic Engine:** Anchor clusters (`coffee-extraction`, `strength-mobility`, `japanese-architecture`, `guitar-tone`), Adjacent Bridges, and Outside-Orbit Wildcards.
- **Zero-Guilt Archive:** Filter by date, topic cluster, rotation tier, completion status, and vocabulary search.
- **Local-First Preferences:** Persistent reactions (`More like this`, `Too basic`, `Too dense`, `Rabbit hole`) in `localStorage` with zero-PII JSON export/import.
- **Strict Quality & Privacy Gate:** `npm run validate:issues` enforces JSON Schema Draft 2020-12, scannability word-count caps, referential integrity, and zero PII / receipts / enterprise references.

## Local Development & Packet Preview
```bash
npm install
npm run dev                  # Local dev server (http://127.0.0.1:5173)
npm run validate:issues      # Schema + scannability + privacy + archive check
npm test                     # Vitest suite
npm run build                # Typecheck + validate:issues + static Vite build
```

### Preview a Pasted Daily JSON Packet Before Publishing
```bash
# Interactive paste (press Ctrl+D when done)
npm run preview:packet

# Or validate and preview a file
npm run preview:packet -- --file ./draft-2026-12-21.json
```
You can also paste raw JSON directly inside the web app via **Preferences → Preview a Daily JSON Packet Locally**.

## Connecting the 5:00 AM AEDT Gemini Task to Publish Automatically
1. **Direct GitHub `repository_dispatch` (recommended for zero extra infra):**
   Configure your 5:00 AM AEDT scheduler / Apps Script / webhook step to POST the generated JSON to:
   ```bash
   curl -X POST \
     -H "Accept: application/vnd.github+json" \
     -H "Authorization: Bearer $GITHUB_PAT" \
     https://api.github.com/repos/<OWNER>/<REPO>/dispatches \
     -d '{
       "event_type": "daily-digest-ingest",
       "client_payload": {
         "publish_mode": "direct",
         "issue": { ...DailyIssueJSON... }
       }
     }'
   ```
2. **Optional Cloudflare Worker Webhook (`automation/cloudflare-worker-ingest.ts`):**
   If your task runner can only POST a raw JSON body with a simple Bearer token, deploy `automation/cloudflare-worker-ingest.ts` with secrets `INGEST_BEARER_TOKEN`, `GITHUB_PAT`, and `GITHUB_REPO`.
3. **Manual UI Trigger:**
   Run **Actions → Ingest Daily Digest Issue → Run workflow** and paste the JSON payload (supports `publish_mode: pr` or `direct`).

## Static Hosting Setup
- **GitHub Pages (default):** Enable *Settings → Pages → Source: GitHub Actions*. Every push to `main` (and every automated daily ingest) runs `.github/workflows/ci-deploy.yml` and publishes `dist/`.
- **Cloudflare Pages (drop-in alternative):** Connect the repository with build command `VITE_BASE_PATH=/ npm run build` and output directory `dist` (`wrangler.toml`, `public/_headers`, and `public/_redirects` are already configured).

## Rolling Back a Bad Daily Issue
1. Revert the ingestion commit cleanly:
   ```bash
   git log -n 5 --oneline
   git revert <BAD_ISSUE_COMMIT_SHA>
   git push origin main
   ```
2. Or remove the file manually and rebuild the manifest:
   ```bash
   rm public/issues/YYYY-MM-DD.json
   npm run build:archive
   npm run validate:issues
   git add public/issues public/archive.json
   git commit -m "revert(issue): remove YYYY-MM-DD"
   git push origin main
   ```
Both options trigger `ci-deploy.yml` and restore the live site within ~60 seconds.

## Payload note: `briefing` (required)
Every issue must include `briefing: { hook, whyItMatters, keyTerms[2-4] }` — a plain-English warm-up (no jargon, ≤65-word hook) shown before the modules. Include this in the 5:00 AM Gemini Task prompt.
