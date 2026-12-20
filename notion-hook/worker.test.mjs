import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const env = {
  HOOK_SECRET: 's3cret',
  GITHUB_TOKEN: 'tok',
  GITHUB_REPO: 'owner/repo',
  SITE_URL: 'https://example.org/',
};
let calls;
let reply;
beforeEach(() => {
  calls = [];
  reply = () => new Response(null, { status: 204 });
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return reply(url);
  };
});

const post = (secret) =>
  new Request('https://hook.test/', {
    method: 'POST',
    headers: secret ? { 'x-publish-secret': secret } : {},
    body: '{"source":"notion"}',
  });

test('right secret runs the deploy workflow on main', async () => {
  const res = await worker.fetch(post('s3cret'), env);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.github.com/repos/owner/repo/actions/workflows/deploy.yml/dispatches');
  assert.deepEqual(JSON.parse(calls[0].init.body), { ref: 'main' });
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tok');
});

test('wrong or missing secret is refused without calling GitHub', async () => {
  assert.equal((await worker.fetch(post('nope'), env)).status, 401);
  assert.equal((await worker.fetch(post(), env)).status, 401);
  assert.equal((await worker.fetch(post('x'), { ...env, HOOK_SECRET: '' })).status, 401);
  assert.equal(calls.length, 0);
});

test('GitHub failure gives 502', async () => {
  reply = () => new Response('bad creds', { status: 401 });
  assert.equal((await worker.fetch(post('s3cret'), env)).status, 502);
});

test('GET /status reports the latest run', async () => {
  reply = () =>
    Response.json({
      workflow_runs: [{ status: 'completed', conclusion: 'success', updated_at: '2026-12-20T16:00:00Z' }],
    });
  const res = await worker.fetch(new Request('https://hook.test/status'), env);
  assert.deepEqual(await res.json(), { state: 'published', updatedAt: '2026-12-20T16:00:00Z' });
  assert.match(calls[0].url, /actions\/workflows\/deploy\.yml\/runs/);
});

test('GET /status maps running and GitHub errors', async () => {
  reply = () => Response.json({ workflow_runs: [{ status: 'in_progress', conclusion: null }] });
  assert.equal((await (await worker.fetch(new Request('https://hook.test/status'), env)).json()).state, 'running');
  reply = () => new Response('nope', { status: 500 });
  assert.equal((await (await worker.fetch(new Request('https://hook.test/status'), env)).json()).state, 'unknown');
});

test('GET / serves the publish page without the secret in it', async () => {
  const res = await worker.fetch(new Request('https://hook.test/'), env);
  const html = await res.text();
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(html, /Publish now/);
  assert.match(html, /example\.org/);
  assert.doesNotMatch(html, /s3cret/);
  assert.equal(calls.length, 0);
  assert.equal((await worker.fetch(new Request('https://hook.test/other'), env)).status, 404);
});

test('other methods are refused', async () => {
  const res = await worker.fetch(new Request('https://hook.test/', { method: 'PUT' }), env);
  assert.equal(res.status, 405);
});
