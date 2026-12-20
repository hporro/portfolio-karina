# Notion "Publish website" button

Lets Karina publish her Notion edits right away instead of waiting for the
hourly rebuild. Works with **free Notion**: the Notion page holds a plain link
to a small "Publish website" page with a button and the live status.

```
Notion link ─▶ Publish page (Cloudflare Worker) ─button─▶ GitHub "Run workflow" on deploy.yml
```

`worker.mjs` is a Cloudflare Worker (free plan is plenty). The link looks like
`https://karina-site-publish.<you>.workers.dev/#key=<HOOK_SECRET>`. The key is in
the `#` part, which browsers never send to servers and link previews never see;
the page only sends it when the button is pressed.

## One-time setup

### 1. GitHub token (only allowed to start builds)

1. GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token.
2. Repository access: **Only select repositories** → `portfolio-karina`.
3. Repository permissions: **Actions → Read and write**. Nothing else.
4. Pick an expiry (max 1 year) and put a reminder in your calendar to renew it.
5. Copy the token.

### 2. Deploy the worker

Needs a free Cloudflare account and Node 22.

```sh
cd notion-hook
npx wrangler login
npx wrangler deploy                      # prints https://karina-site-publish.<you>.workers.dev
npx wrangler secret put GITHUB_TOKEN     # paste the token from step 1
openssl rand -hex 24                     # copy this: it's the button's password
npx wrangler secret put HOOK_SECRET      # paste that value
```

Open the printed URL in a browser: you should see the publish page with "Published ✓".

### 3. Add the link in Notion

1. On the **Karina's website** page, add a link (or `/bookmark`) titled
   **Publish website**, pointing to
   `https://karina-site-publish.<you>.workers.dev/#key=<HOOK_SECRET>`.
2. Open it, press **Publish now**: the status goes "Publishing now…" and then
   "Published ✓" after about two minutes.

Opened without the `#key=…` part, the page only shows the status.

## Notes

- Anyone who can see that Notion page can see the key. It only lets them start
  a rebuild, which is harmless. To change it: `npx wrangler secret put HOOK_SECRET`
  and update the link.
- If GitHub refuses (expired token, wrong permission), the page says publishing
  failed. Renew the token with `npx wrangler secret put GITHUB_TOKEN`.
- On a paid Notion plan, a "Send webhook" button can POST to the same URL with
  header `X-Publish-Secret` instead of using the link.
- Pressing several times is fine: GitHub keeps only the newest waiting build.
- Tests: `npm test` at the repo root runs `worker.test.mjs` too.
