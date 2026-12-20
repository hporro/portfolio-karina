// Cloudflare Worker: lets a Notion "Send webhook" button publish the site.
//
// Notion can only POST its own JSON body, but GitHub needs
// {"event_type": "..."} to start a workflow. This relay sits in between:
//   Notion button --POST + X-Publish-Secret--> this worker
//   this worker --"Run workflow" on deploy.yml--> GitHub Actions
//
// The GitHub token only needs the "Actions: read and write" permission on
// this one repository, so it can start a build but cannot change any code.
//
// A plain GET (open the URL in a browser) shows the latest deploy status.
//
// Secrets (set with `wrangler secret put`): HOOK_SECRET, GITHUB_TOKEN.
// Vars (wrangler.toml): GITHUB_REPO, GITHUB_BRANCH, SITE_URL.

const GH = 'https://api.github.com';

function ghHeaders(env, auth = true) {
  const h = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'notion-publish-hook',
  };
  if (auth && env.GITHUB_TOKEN) h.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  return h;
}

// Compare without leaking the secret's length or prefix through timing.
async function sameSecret(a, b) {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ua = new Uint8Array(x);
  const ub = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0;
}

const STATUS_TEXT = {
  queued: 'Waiting to start…',
  in_progress: 'Publishing now…',
  completed: null,
};

const RESULT_TEXT = {
  success: 'Published',
  failure: 'Failed',
  cancelled: 'Replaced by a newer publish',
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

async function statusPage(env) {
  let line = 'Could not read the status right now.';
  let when = '';
  try {
    const r = await fetch(
      `${GH}/repos/${env.GITHUB_REPO}/actions/workflows/deploy.yml/runs?per_page=1`,
      { headers: ghHeaders(env) },
    );
    if (r.ok) {
      const run = (await r.json()).workflow_runs?.[0];
      if (run) {
        line =
          STATUS_TEXT[run.status] ??
          RESULT_TEXT[run.conclusion] ??
          run.conclusion ??
          run.status;
        when = new Date(run.updated_at).toUTCString();
      }
    }
  } catch {
    /* keep the fallback line */
  }
  const site = env.SITE_URL ? `<p><a href="${escapeHtml(env.SITE_URL)}">Open the website</a></p>` : '';
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="refresh" content="20"><title>Website status</title>
<body style="font:18px/1.5 system-ui;max-width:32em;margin:3em auto;padding:0 1em">
<h1 style="font-size:1.4em">Website status</h1>
<p><strong>${escapeHtml(line)}</strong>${when ? `<br><small>${escapeHtml(when)}</small>` : ''}</p>
<p><small>This page refreshes by itself. A publish takes about two minutes.</small></p>${site}`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}

export default {
  async fetch(request, env) {
    if (request.method === 'GET') return statusPage(env);
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

    if (!(await sameSecret(request.headers.get('x-publish-secret'), env.HOOK_SECRET))) {
      return new Response('Unauthorized', { status: 401 });
    }

    const r = await fetch(
      `${GH}/repos/${env.GITHUB_REPO}/actions/workflows/deploy.yml/dispatches`,
      {
        method: 'POST',
        headers: { ...ghHeaders(env), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: env.GITHUB_BRANCH || 'main' }),
      },
    );
    if (r.status !== 204) {
      // Notion pauses the button's automation on a non-2xx answer, which
      // makes the problem visible. Don't echo GitHub's body back.
      console.log('GitHub dispatch failed', r.status, await r.text());
      return new Response('Could not start the publish', { status: 502 });
    }
    return new Response('Publishing started', { status: 200 });
  },
};
