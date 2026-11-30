# Hardcover Worker

This Worker fetches Giray's currently-reading books and the number of unique books
finished in the current UTC year from the official Hardcover GraphQL API once per
day. A single GraphQL request stores both successful results in Workers KV. The
browser only reads cached JSON/SVG responses; the Hardcover API token never reaches
the client.

Public endpoints:

- `/api/books/currently-reading/giraycoskun` — current book JSON.
- `/api/books/read-this-year/giraycoskun.svg` — cumulative weekly observations for
  the current year's completed-book count. The books-read chart counts physical
  and e-book reads only: audiobook listens are excluded (they feed the
  listening-hours chart) and comics/graphic novels are excluded from both charts.
  Counted reads mirror Hardcover's own stats: every read finished in the year
  (re-reads included, one entry per book), with a read's format and listened
  seconds falling back to the book's edition and then the book itself.
- `/api/books/read-in/{year}/giraycoskun.svg` — a permanent completed-year chart
  used by the gallery.

The year boundaries are generated from the scheduled run date. On every successful
run, the Worker reads the current year's exact finish dates and rebuilds cumulative
calendar-week snapshots through today. This seeds a new installation immediately,
repairs gaps after missed runs, and starts a new history automatically on January 1.
Before the first collection of a new year, the Worker archives the completed prior
year so `/gallery` can retain it as a year-in-review card.

## Setup

1. Create a KV namespace and put its ID in `wrangler.jsonc`:

   ```sh
   pnpm exec wrangler kv namespace create HARDCOVER_BOOKS --config workers/hardcover/wrangler.jsonc
   ```

2. Add the Hardcover API token as a Worker secret:

   ```sh
   pnpm exec wrangler secret put HARDCOVER_API_TOKEN --config workers/hardcover/wrangler.jsonc
   ```

3. Deploy the Worker:

   ```sh
   pnpm exec wrangler deploy --config workers/hardcover/wrangler.jsonc
   ```

4. Set `PUBLIC_HARDCOVER_WORKER_URL` in the site build environment to the
   deployed Worker URL, then rebuild the Astro site.

The daily Cron runs at **06:00 UTC**. To test locally:

```sh
pnpm exec wrangler dev --config workers/hardcover/wrangler.jsonc --test-scheduled
curl "http://localhost:8787/cdn-cgi/local/scheduled"
```

Before starting, create the ignored `workers/hardcover/.dev.vars` file with a
`HARDCOVER_API_TOKEN="your-token"` line. It keeps the token out of source control.
Because the KV binding has `remote: true`, this local scheduled request also seeds the production
annual history. Set `remote: false` in a temporary local configuration if you only
want an isolated preview.

If the secret is already configured on the deployed Worker, remote preview can use
it directly without a local token file:

```sh
pnpm exec wrangler dev --remote --config workers/hardcover/wrangler.jsonc --test-scheduled
curl 'http://localhost:8787/__scheduled?cron=0+6+*+*+*'
```
