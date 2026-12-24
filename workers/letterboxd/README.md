# Letterboxd card

A separate Cloudflare Worker serves the Letterboxd watchlist trend, the four latest
diary entries, and the cumulative yearly film graphs used by the interests card and
gallery.

- **Watchlist and diary** are collected directly from Letterboxd at **06:00 and
  18:00 UTC** and stored in Workers KV. Letterboxd's bot protection occasionally
  403-challenges individual URLs, so each fetch retries up to three times with
  increasing backoff and the two collections run one after another. The second run
  gives a bad morning window a second chance.
- **Yearly graphs** no longer scrape Letterboxd's paginated diary pages. `GET
  /watched-this-year.svg` and `GET /watched-in/{year}.svg` proxy the public embedded
  graph from [Chronicle](https://chronicle.vps.giraycoskun.dev/):
  `GET /public/v1/profiles/<username>/graphs/watched.svg?year=YYYY`. Chronicle
  renders the cumulative weekly chart from its stored Letterboxd RSS and historical
  export data, without contacting Letterboxd on read and without credentials.

The Astro homepage embeds `/watchlist.svg` and `/watched-this-year.svg` charts and
fetches `/diary.json` to refresh the checked-in diary snapshot. The History
disclosure and gallery probe `/watched-in/{year}.svg`. No React, chart package, or
daily Pages build is needed.

The deployed chart is at
<https://giraycoskun-letterboxd.giraycoskun-dev.workers.dev/watchlist.svg>.
The diary snapshot is at the same origin under `/diary.json`.
The annual activity graph is at the same origin under `/watched-this-year.svg`.
Past years are at `/watched-in/{year}.svg` for the History disclosure and gallery.
The `giraycoskun-com` Pages project has `PUBLIC_LETTERBOXD_WORKER_URL` set for
production and preview builds. Pushing `main` deploys the production site.

## Data and limits

- The `watchlist:giraycoskun:v1` KV key holds the last successful update and
  `{ date: "YYYY-MM-DD", count: number }` observations.
- The `diary:giraycoskun:v1` key holds four entries parsed from the public
  Letterboxd RSS feed: title, year, watched date, rating, link, and poster URL.
- The legacy `diary-year:giraycoskun:v1` and
  `diary-year:giraycoskun:{year}:v1` keys may exist from the retired yearly diary
  scraper. The Worker only reads them as an outage fallback and never writes them.
- `GET /watched-this-year.svg` requests Chronicle's `watched.svg` graph with the
  current UTC year; `/watched-in/{year}.svg` passes that year explicitly. Responses
  are validated as `200`, `image/svg+xml`, and an `<svg>...</svg>` document under
  512 KB before being served with a five-minute cache, `stale-while-revalidate`,
  `Access-Control-Allow-Origin: *`, a restrictive CSP, and `nosniff`. `HEAD`
  returns the same headers with no body.
- For a past year, Chronicle returns `200` with a zero-film graph when it has no
  films for that year. The Worker treats that empty graph as missing so History and
  the gallery keep their previous `404` contract for years without data. A zero-film
  current year is valid and is served.
- If Chronicle returns `404`/`400`, is unavailable, times out, or returns malformed
  content, the Worker falls back to the legacy KV yearly history if one exists;
  otherwise the current year renders an awaiting-data state (`no-store`) and an
  archived year returns `404` (missing/empty) or `503` (upstream failure).
- Watchlist collection retains the latest **365 calendar days** (at most 365
  points). Its chart shows the last **90 calendar days**, with gaps for missed days.
- A failed watchlist or diary fetch, non-HTML/RSS response, wrong profile, missing
  total, or conflicting total throws without writing. The existing observation and
  its timestamp remain. Pruning occurs on the next successful collection, so outages
  preserve good data.
- Watchlist collection begins with the verified **97-film snapshot from 2026-10-14**.
  At the owner's request, the preceding 89 days (starting 2026-07-17) are filled
  with the same count and marked `estimated: true`. The chart uses a dashed line
  while estimates are visible. Actual observations override estimates; gaps after
  setup stay empty.
- Scheduled runs make two fixed collection requests, at most two KV writes per run
  and four per day. No yearly diary pagination runs, and HTTP reads never scrape
  Letterboxd or write KV. SVG and JSON responses are browser-cacheable; the JSON
  endpoint allows cross-origin reads and exposes only already-public diary data. No
  public collection endpoint exists.
- Dated bundled watchlist and recent-diary snapshots are used if KV is empty or
  unavailable. The watchlist chart is explicitly labeled “Snapshot”; live data over
  48 hours old says “Last successful update.” The annual graph comes from Chronicle
  when available, then falls back to legacy KV history or an awaiting-data state.
- Keep this on **Workers Free**: two fixed collection requests per run (four per
  day), at most two KV writes per run (four per day), and chart/JSON/proxy traffic.
  Free quotas are shared with your other Workers: 100,000 Worker requests/day; KV
  100,000 reads/day, 1,000 writes/day, 1 GB storage. Quota exhaustion can make the
  widget unavailable. Do not enable a paid plan for this feature.

Sources: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[KV pricing](https://developers.cloudflare.com/kv/platform/pricing/),
[Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

## Chronicle setup

No Chronicle code changes or credentials are required. Chronicle already exposes
the public profile embed graph used here. To make it available:

1. Make sure Chronicle has Giray's Letterboxd data: import the historical export
   ZIP/`diary.csv` for past years and connect the Letterboxd username in **Sources**
   so the daily RSS sync keeps the current year fresh.
2. Sign in to <https://chronicle.vps.giraycoskun.dev/>, open **Profile**, switch
   **Public profile** on, select **Films watched this year** (`watched`), and save.
   The public profile endpoint should then list `watched`, for example
   `GET /public/v1/profiles/giraycoskun` returning `graphs: ["watched"]`.
3. Verify the graph endpoints return SVG:

   ```sh
   curl -f 'https://chronicle.vps.giraycoskun.dev/public/v1/profiles/giraycoskun/graphs/watched.svg?year=2026' | head
   curl -f 'https://chronicle.vps.giraycoskun.dev/public/v1/profiles/giraycoskun/graphs/watched.svg?year=2025' | head
   ```

   A private profile, a different username, or an unselected `watched` graph
   returns `404` JSON (`Profile not found` or `Graph not found`).
4. The Worker's `wrangler.jsonc` sets `CHRONICLE_ORIGIN` to
   `https://chronicle.vps.giraycoskun.dev` and `CHRONICLE_USERNAME` to
   `giraycoskun`. Update `CHRONICLE_USERNAME` if the Chronicle account username
   differs, then deploy the Worker.
5. The existing site build only needs `PUBLIC_LETTERBOXD_WORKER_URL` pointing at
   the Worker. Endpoint paths are unchanged, so no Pages rebuild is needed after a
   Worker-only deploy. If the variable is unset, the site still renders its static
   fallback.

## Local development

Use Node **22.23.4+ or 24+** for the native TypeScript tests and Wrangler, and run from
the repository root:

```sh
pnpm install
pnpm watchlist:check
pnpm watchlist:dev
```

The checked-in binding has `remote: true`, so local scheduled runs write to the
production KV namespace. Set `remote: false` in your local configuration to use
isolated local KV instead.
In another terminal, trigger the local scheduled handler and inspect all responses:

```sh
curl 'http://localhost:8787/__scheduled?cron=0+6+*+*+*'
curl -f http://localhost:8787/watchlist.svg
curl -f http://localhost:8787/diary.json
curl -f http://localhost:8787/watched-this-year.svg
curl -f http://localhost:8787/watched-in/2025.svg
```

During local development `/watched-this-year.svg` and `/watched-in/{year}.svg` call
the live Chronicle profile from `wrangler.jsonc` (or `CHRONICLE_ORIGIN` when
overridden). Unit tests stand in for Chronicle with `fetch` stubs.

To preview the live widget, set `PUBLIC_LETTERBOXD_WORKER_URL=http://localhost:8787`
in the root `.env`, then run `pnpm dev`. Without that variable, Astro generates a
static SVG from [the verified snapshot](../../src/data/watchlistSnapshot.json).
The card also renders [the dated diary snapshot](../../src/data/diarySnapshot.json),
while the annual graph displays an awaiting-data state. These still work in local
development and Pages previews before Worker setup.

## Deploy on the free tier

The Worker is deployed separately; the existing Cloudflare Pages build remains `pnpm build`.

1. Authenticate with `pnpm exec wrangler login` and confirm the selected account uses
   **Workers Free**. No Letterboxd or Chronicle credentials are required.
2. The existing namespace is already configured in [wrangler.jsonc](./wrangler.jsonc).
   For a new account only, run `pnpm watchlist:kv:create` and replace its namespace ID.
3. Run `pnpm watchlist:deploy`. This installs the twice-daily Cron Trigger and
   prints the Worker's `https://giraycoskun-letterboxd.<subdomain>.workers.dev` URL.
4. Open `<worker-url>/watchlist.svg`, `<worker-url>/diary.json`,
   `<worker-url>/watched-this-year.svg`, and `<worker-url>/watched-in/2025.svg`.
   The yearly endpoints should show Chronicle's current cumulative graph and past
   years. Until Chronicle's profile is public with the `watched` graph selected, the
   current year falls back to any legacy KV history (stale as of the last successful
   scraped update) or an awaiting-data state. Check Cron Trigger events/logs after
   the first watchlist/diary run: fetching from a local machine does not prove
   Letterboxd accepts Cloudflare IPs.
5. In **Cloudflare Pages → Settings → Variables and Secrets**, keep the public build
   variable `PUBLIC_LETTERBOXD_WORKER_URL` set to the Worker origin (no path).
   Redeploy Pages once only if that variable was missing or changed. Add it to
   preview builds too if desired.

Subsequent watchlist and diary updates and yearly graph changes appear without
rebuilding Pages. The Worker URL is public and is not a secret. Browser dark-mode
preferences also apply inside the SVGs.

If Letterboxd blocks the deployed watchlist/diary collector, keep the dated snapshots
and inspect the scheduled error. Do not treat a challenge page as an empty watchlist.
The parser requires the canonical profile URL and both the watchlist container total
and visible heading total to agree; the diary collector requires four complete RSS
entries. Markup changes may require updating a parser. Yearly graphs are independent
of Letterboxd's challenge windows because they come from Chronicle's stored data.
Check changes with `pnpm watchlist:check` and `pnpm build`; bundle-check with:

```sh
pnpm exec wrangler deploy --dry-run --config workers/letterboxd/wrangler.jsonc
```
