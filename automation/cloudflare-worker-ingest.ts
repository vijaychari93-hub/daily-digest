/**
 * Optional Cloudflare Worker Webhook Bridge for Daily Digest Ingestion
 *
 * Accepts a raw Daily Digest JSON payload via authenticated POST (e.g., from a 5:00 AM AEDT
 * Gemini Task / Apps Script / automation trigger) and dispatches GitHub's `repository_dispatch`
 * event `daily-digest-ingest`, where schema, scannability, privacy, and duplicate checks run.
 *
 * Required Cloudflare Worker Secrets:
 *   - INGEST_BEARER_TOKEN : Random high-entropy shared secret for webhook callers
 *   - GITHUB_PAT          : Fine-grained PAT with `contents: write` on the Daily Digest repo
 *   - GITHUB_REPO         : "<owner>/<repo>" (e.g. "your-user/daily-digest")
 */

export interface Env {
  INGEST_BEARER_TOKEN: string;
  GITHUB_PAT: string;
  GITHUB_REPO: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const auth = request.headers.get('Authorization') || '';
    const expected = `Bearer ${env.INGEST_BEARER_TOKEN}`;
    if (!env.INGEST_BEARER_TOKEN || auth !== expected) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let payload: Record<string, unknown>;
    try {
      payload = (await request.json()) as Record<string, unknown>;
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    // Support either raw issue JSON or { issue, publish_mode, force_overwrite }
    const issue =
      payload.issue && typeof payload.issue === 'object'
        ? (payload.issue as Record<string, unknown>)
        : payload;

    if (issue.schemaVersion !== '1.0' || typeof issue.date !== 'string') {
      return Response.json(
        { error: 'Payload must include schemaVersion "1.0" and YYYY-MM-DD date.' },
        { status: 422 },
      );
    }

    const publishMode = payload.publish_mode === 'pr' ? 'pr' : 'direct';
    const forceOverwrite = payload.force_overwrite === true;

    const ghRes = await fetch(
      `https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${env.GITHUB_PAT}`,
          'User-Agent': 'daily-digest-ingest-worker',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          event_type: 'daily-digest-ingest',
          client_payload: {
            issue,
            publish_mode: publishMode,
            force_overwrite: forceOverwrite,
          },
        }),
      },
    );

    if (!ghRes.ok) {
      const detail = await ghRes.text();
      return Response.json(
        { error: 'GitHub dispatch failed', status: ghRes.status, detail },
        { status: 502 },
      );
    }

    return Response.json(
      { ok: true, dispatchedDate: issue.date, publishMode },
      { status: 202 },
    );
  },
};
