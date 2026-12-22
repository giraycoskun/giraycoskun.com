# Sveltia CMS GitHub OAuth Worker

Cloudflare Worker that handles GitHub sign-in for the Sveltia CMS admin page at
`/admin/`. It is the [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth)
(source copied under `src/`, MIT license) deployed as the `giraycoskun-cms-auth`
Worker.

The admin page is static (`public/admin/index.html` + `public/admin/config.yml`)
and talks to this Worker at:

```
https://giraycoskun-cms-auth.giraycoskun-dev.workers.dev
```

## One-time setup

1. Deploy the Worker:

   ```sh
   pnpm cms:auth:deploy
   ```

2. Register a GitHub App for the CMS:
   - Open <https://github.com/settings/apps/new?name=Sveltia+CMS+Auth+giraycoskun.com&url=https://github.com/sveltia/sveltia-cms-auth&webhook_active=false&contents=write&pull_requests=write>.
   - Set **Redirect URI** to `https://giraycoskun-cms-auth.giraycoskun-dev.workers.dev/callback`.
   - Keep **Expire user authorization tokens** checked and **Webhook > Active** unchecked.
   - Repository permissions: **Contents: Read and write**, **Pull requests: Read and write**, **Metadata: Read-only**.
   - Create the app, then copy its **Client ID** and generate a **Client secret**.

3. Install the GitHub App on `giraycoskun/giraycoskun.com` (Only select repositories).

4. Store the credentials as Worker secrets:

   ```sh
   pnpm exec wrangler secret put GITHUB_CLIENT_ID --config workers/cms-auth/wrangler.jsonc
   pnpm exec wrangler secret put GITHUB_CLIENT_SECRET --config workers/cms-auth/wrangler.jsonc
   ```

   For local Worker development, copy `.dev.vars.example` to `.dev.vars` and fill
   in the same values.

5. Open <https://giraycoskun.com/admin/> and choose **Sign in with GitHub**.
   `ALLOWED_DOMAINS` in `wrangler.jsonc` already allows the production domain,
   Cloudflare Pages preview domains, and localhost. Update it if the site moves
   to a custom domain.

## Local development

You do not need OAuth or this Worker to edit content locally. Start the Astro
dev server with `pnpm dev`, open
<http://localhost:4321/admin/index.html> in Chrome, click **Work with Local
Repository**, and select the project root.

To test the auth Worker itself, copy `.dev.vars.example` to `.dev.vars`, fill in
the GitHub App credentials, and run `pnpm cms:auth:dev`.
