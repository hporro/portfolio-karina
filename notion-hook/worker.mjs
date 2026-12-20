// Cloudflare Worker: a "Publish website" page for Karina, linked from Notion.
//
// Works on Notion's free plan: the Notion page just holds a link,
//   https://<worker>.workers.dev/#key=<HOOK_SECRET>
// The key sits in the URL fragment, which browsers never send to servers and
// link previews never see. The page shows the latest deploy status and a
// "Publish website" button; pressing it POSTs here with the key in the
// X-Publish-Secret header, and this worker starts the deploy workflow:
//   button --POST + X-Publish-Secret--> worker --"Run workflow"--> GitHub Actions
// (A Notion "Send webhook" button on a paid plan can POST the same way.)
//
// The GitHub token only needs the "Actions: read and write" permission on
// this one repository, so it can start a build but cannot change any code.
//
// Routes: GET / (page), GET /status (JSON), POST / (publish).
// Secrets (set with `wrangler secret put`): HOOK_SECRET, GITHUB_TOKEN.
// Vars (wrangler.toml): GITHUB_REPO, GITHUB_BRANCH, SITE_URL.

const GH = 'https://api.github.com';

function ghHeaders(env) {
  const h = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'notion-publish-hook',
  };
  if (env.GITHUB_TOKEN) h.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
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

// Latest run of the deploy workflow, as { state, updatedAt }.
// state: queued | running | published | failed | replaced | unknown
async function latestRun(env) {
  try {
    const r = await fetch(
      `${GH}/repos/${env.GITHUB_REPO}/actions/workflows/deploy.yml/runs?per_page=1`,
      { headers: ghHeaders(env) },
    );
    if (!r.ok) return { state: 'unknown' };
    const run = (await r.json()).workflow_runs?.[0];
    if (!run) return { state: 'unknown' };
    const state =
      run.status === 'queued' || run.status === 'waiting' || run.status === 'pending'
        ? 'queued'
        : run.status === 'in_progress'
          ? 'running'
          : { success: 'published', failure: 'failed', cancelled: 'replaced' }[run.conclusion] ??
            'unknown';
    return { state, updatedAt: run.updated_at };
  } catch {
    return { state: 'unknown' };
  }
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function page(env) {
  const site = escapeHtml(env.SITE_URL || '');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex">
<title>Publish website</title>
<style>
  body{font:18px/1.5 system-ui,sans-serif;background:#f5f3ee;color:#1f3a2e;max-width:30em;margin:12vh auto;padding:0 1.2em}
  h1{font-size:1.5em;margin:0 0 .2em} .sub{color:#5b6b62;margin:0 0 1.6em}
  button{font:inherit;font-weight:600;background:#1f3a2e;color:#fff;border:0;border-radius:999px;padding:.8em 1.8em;cursor:pointer}
  button[disabled]{opacity:.5;cursor:default}
  #status{margin:1.6em 0 .4em;font-weight:600} #when{color:#5b6b62;font-size:.85em}
  a{color:#9a3f1c} .err{color:#9a3f1c}
</style></head><body>
<h1>Publish website <span lang="es" style="font-weight:400">· Publicar sitio</span></h1>
<p class="sub">Puts your latest Notion edits on the site. Takes about two minutes.<br>
<span lang="es">Publica tus últimos cambios de Notion. Tarda unos dos minutos.</span></p>
<button id="go" hidden>Publish now · Publicar</button>
<p id="nokey" class="err" hidden>Open this page from the link in Notion to publish.<br>
<span lang="es">Abre esta página desde el enlace en Notion para publicar.</span></p>
<p id="status">…</p><p id="when"></p>
${site ? `<p><a href="${site}" target="_blank" rel="noopener">Open the website · Ver el sitio</a></p>` : ''}
<script>
const key = new URLSearchParams(location.hash.slice(1)).get('key');
const go = document.getElementById('go');
const TEXT = {
  queued: 'Waiting to start… · En espera…',
  running: 'Publishing now… · Publicando…',
  published: 'Published ✓ · Publicado ✓',
  failed: 'Publishing failed. Tell Heinich. · Falló la publicación. Avísale a Heinich.',
  replaced: 'Replaced by a newer publish · Reemplazado por una publicación más reciente',
  unknown: 'Status unavailable · Estado no disponible',
};
async function refresh() {
  try {
    const s = await (await fetch('status', { cache: 'no-store' })).json();
    document.getElementById('status').textContent = TEXT[s.state] || TEXT.unknown;
    document.getElementById('when').textContent = s.updatedAt ? new Date(s.updatedAt).toLocaleString() : '';
    if (key) go.disabled = s.state === 'queued' || s.state === 'running';
  } catch {}
}
if (key) go.hidden = false; else document.getElementById('nokey').hidden = false;
go.onclick = async () => {
  go.disabled = true;
  const r = await fetch('./', { method: 'POST', headers: { 'X-Publish-Secret': key } });
  if (!r.ok) {
    document.getElementById('status').textContent =
      r.status === 401 ? 'The link is out of date. Tell Heinich. · El enlace caducó. Avísale a Heinich.'
                       : TEXT.failed;
    go.disabled = false;
    return;
  }
  document.getElementById('status').textContent = TEXT.queued;
  setTimeout(refresh, 4000);
};
refresh();
setInterval(refresh, 10000);
</script></body></html>`;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (request.method === 'GET' && pathname === '/status') return json(await latestRun(env));
    if (request.method === 'GET' && pathname === '/') {
      return new Response(page(env), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (request.method === 'GET') return new Response('Not found', { status: 404 });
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
      // Don't echo GitHub's body back to the browser.
      console.log('GitHub dispatch failed', r.status, await r.text());
      return new Response('Could not start the publish', { status: 502 });
    }
    return new Response('Publishing started', { status: 200 });
  },
};
