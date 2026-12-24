# giraycoskun.com

Personal website built with Astro 7.x and TailwindCSS 4.x. The site is statically generated and includes pages for work, hikes, gallery, and a paginated/tagged blog.

## Tech Stack

- Astro 5.x (static site generation + file-based routing)
- TailwindCSS 4.x (via Vite plugin)
- TypeScript (strict config)
- React integration available for isolated interactive use
- `@astrojs/sitemap` for sitemap generation
- `pnpm` for package management

## Local Setup

### Prerequisites

- Node.js 20+
- pnpm

### Install

```sh
pnpm install
```

### Run in Development

```sh
pnpm dev
```

Starts Astro dev server at `http://localhost:4321`.

### Build and Typecheck

```sh
pnpm build
```

Build output is generated in `dist/`.

### Preview Production Build

```sh
pnpm preview
```

## Project Structure

```text
/
├── public/                  # Static assets (admin/ CMS, images/, fonts)
├── src/
│   ├── components/          # Reusable Astro UI components
│   ├── content/blog/        # Blog markdown content collection
│   ├── content/notebooks/   # Notebook overviews and pages
│   ├── data/                # Typed static data modules
│   ├── layouts/             # Shared layout (Layout.astro)
│   ├── pages/               # Route files
│   ├── styles/              # Global styles (Tailwind entry)
│   └── utils/               # Utilities (e.g., blog helpers)
├── workers/                 # Cloudflare Workers (Letterboxd, Hardcover, CMS auth)
├── astro.config.mjs         # Astro + integrations config
└── package.json
```

## Routing Overview

- `/` Home
- `/work` Work history and projects
- `/hikes` Hike records and trail details
- `/gallery` Photography gallery
- `/blog` Paginated blog index
- `/blog/[slug]` Blog post detail
- `/blog/tag/[tag]` Tag archive pages

## Content and Data Model

- Blog posts live in `src/content/blog/*.md`.
- Gallery photos live in `src/data/gallery.json` (typed helpers in `src/data/gallery.ts`).
- Notebooks live in `src/content/notebooks/` with an overview (`index.md` or `<name>.md`) and optional sibling pages.
- Site-managed media is stored under `public/images/{blog,gallery,notebooks}`.
- Other structured content lives in `src/data/`:
  - `types.ts`: shared TypeScript types
  - `hikes.ts`: hike records and related links
- Data is imported directly into Astro pages/components at build time (no client-side data fetching).

## Content Management (Sveltia CMS)

The admin interface is available at `/admin/` and is backed by GitHub commits. It
manages blog posts, gallery photos, and notebooks defined in `public/admin/config.yml`.

- **Admin page**: `public/admin/index.html` (Sveltia CMS is loaded from unpkg).
- **GitHub sign-in**: handled by the Cloudflare Worker in `workers/cms-auth/`, a copy
  of Sveltia CMS Authenticator. Deploy it once and connect a GitHub App by following
  [`workers/cms-auth/README.md`](workers/cms-auth/README.md) before signing in on
  production.
- **Uploads**: committed to `public/images/blog`, `public/images/gallery`, or
  `public/images/notebooks` and referenced from front matter or `gallery.json`.
- **Local preview**: run `pnpm dev` and open
  `http://localhost:4321/admin/index.html` in Chrome (the dev server does not serve
  folder index files at `/admin/`). Click **Work with Local Repository** and pick the
  project root to edit files without signing in. Use `pnpm cms:auth:dev` to test the
  auth Worker.
- **Commands**: `pnpm cms:auth:deploy`, `pnpm cms:auth:dev`, `pnpm cms:auth:check`.

## Conventions

- Prefer Astro components for static content.
- Use PascalCase for components (e.g., `Header.astro`).
- Use kebab-case for page filenames/routes.
- Wrap page content in `Layout.astro` with page `title` and `description`.
- Use Tailwind utility classes, including `dark:` variants for dark mode styling.

## Configuration Notes

- The homepage includes a Letterboxd card below the reading section with the four
  latest diary entries, a watchlist trend, and yearly film graphs. It displays dated
  snapshots by default. For live updates with a free Cloudflare Worker and KV, follow
  the [Letterboxd setup guide](workers/letterboxd/README.md). The Worker refreshes the
  diary and watchlist twice daily, retains 365 watchlist observations, and renders a
  90-day SVG chart. Its yearly graphs are proxied on read from the public
  [Chronicle](https://chronicle.vps.giraycoskun.dev/) profile graph, so blocked
  Letterboxd diary scraping no longer stalls them. Pages remains static.

- Site URL is configured as `https://giraycoskun.com` in `astro.config.mjs`.
- Remote image loading is allowed for `images.unsplash.com`.
- Integrations enabled:
  - `@astrojs/react`
  - `@astrojs/sitemap`
