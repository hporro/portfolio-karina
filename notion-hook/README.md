# Notion "Publish website" button

Lets Karina publish her Notion edits right away, from a button in Notion,
instead of waiting for the hourly rebuild.

```
Notion button ──POST + X-Publish-Secret──▶ Cloudflare Worker ──"Run workflow"──▶ GitHub Actions deploy
```

Notion's webhook can't send the body GitHub expects, so `worker.mjs` (a
Cloudflare Worker, free plan is plenty) relays it. Opening the worker's URL in
a browser shows the status of the latest publish.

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

Open the printed URL in a browser: you should see "Website status: Published".

### 3. Add the button in Notion

Webhook buttons need a paid Notion plan (Plus or above) on the workspace that
holds "Karina's website".

1. On the **Karina's website** page, type `/button`.
2. Name it **Publish website**.
3. Action: **Send webhook**. URL: the worker URL from step 2.
4. **Add custom header**: key `X-Publish-Secret`, value: the `HOOK_SECRET` from step 2.
5. Below the button, add a link to the worker URL titled **Check website status**.

Press the button, then open the status link: it shows "Publishing now…" and
then "Published" after about two minutes.

## Notes

- Anyone who can edit that Notion page can see the header value. That only
  lets them start a rebuild, which is harmless.
- If GitHub refuses (expired token, wrong permission), the worker answers 502 and
  Notion pauses the button with a warning icon. Renew the token with
  `npx wrangler secret put GITHUB_TOKEN`, then resume the button in Notion.
- Pressing several times is fine: GitHub keeps only the newest waiting build.
- Tests: `npm test` at the repo root runs `worker.test.mjs` too.
