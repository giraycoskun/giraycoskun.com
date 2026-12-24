import snapshot from '../../src/data/watchlistSnapshot.json' with { type: 'json' };
import diarySnapshot from '../../src/data/diarySnapshot.json' with { type: 'json' };
import type { DiarySnapshot } from '../../src/utils/diary.ts';
import { renderWatchlistSvg, type WatchlistHistory } from '../../src/utils/watchlist.ts';
import { emptyYearActivity, renderYearActivitySvg, type YearActivityHistory } from '../../src/utils/yearActivity.ts';
import { collectDiary, collectWatchlist, DIARY_KEY, HISTORY_KEY, type Env, YEAR_DIARY_KEY, yearDiaryArchiveKey } from './collector.ts';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=3600',
  'Access-Control-Allow-Origin': '*',
  'X-Content-Type-Options': 'nosniff',
};

const SVG_HEADERS = {
  'Content-Type': 'image/svg+xml; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  'Access-Control-Allow-Origin': '*',
};

export const DEFAULT_CHRONICLE_ORIGIN = 'https://chronicle.vps.giraycoskun.dev';
export const DEFAULT_CHRONICLE_USERNAME = 'giraycoskun';
const YEAR_GRAPH_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=3600';
const MAX_SVG_BYTES = 512_000;

export function chronicleWatchedGraphUrl(env: Pick<Env, 'CHRONICLE_ORIGIN' | 'CHRONICLE_USERNAME'>, year: number): string {
  const origin = (env.CHRONICLE_ORIGIN?.trim() || DEFAULT_CHRONICLE_ORIGIN).replace(/\/+$/, '');
  const username = env.CHRONICLE_USERNAME?.trim() || DEFAULT_CHRONICLE_USERNAME;
  const url = new URL(`/public/v1/profiles/${encodeURIComponent(username)}/graphs/watched.svg`, `${origin}/`);
  url.searchParams.set('year', String(year));
  return url.href;
}

export type ChronicleYearGraph =
  | { ok: true; svg: string }
  | { ok: false; missing: boolean; reason: string };

export async function fetchChronicleYearGraph(
  env: Pick<Env, 'CHRONICLE_ORIGIN' | 'CHRONICLE_USERNAME'>,
  year: number,
  fetcher: typeof fetch = fetch,
): Promise<ChronicleYearGraph> {
  try {
    const url = chronicleWatchedGraphUrl(env, year);
    const response = await fetcher(url, {
      headers: { Accept: 'image/svg+xml' },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      return {
        ok: false,
        missing: response.status === 400 || response.status === 404,
        reason: `Chronicle returned HTTP ${response.status}`,
      };
    }
    const contentType = response.headers.get('Content-Type')?.toLowerCase() ?? '';
    if (!contentType.includes('image/svg+xml')) {
      return { ok: false, missing: false, reason: `Chronicle returned ${contentType || 'no content type'} instead of SVG` };
    }
    const svg = await response.text();
    if (svg.length > MAX_SVG_BYTES || !/^\s*(?:<\?xml[^>]*\?>\s*)?<svg[\s>]/i.test(svg) || !svg.trimEnd().endsWith('</svg>')) {
      return { ok: false, missing: false, reason: 'Chronicle returned malformed SVG' };
    }
    return { ok: true, svg };
  } catch (error) {
    return { ok: false, missing: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/** Chronicle omits the graph line and says "No films watched" for years without films. */
function chronicleYearGraphHasData(svg: string, year: number): boolean {
  return svg.includes('class="line"') || !svg.includes(`No films watched in ${year}`);
}

function svgResponse(request: Request, svg: string, cacheControl = YEAR_GRAPH_CACHE_CONTROL): Response {
  return new Response(request.method === 'HEAD' ? null : svg, {
    headers: { ...SVG_HEADERS, 'Cache-Control': cacheControl },
  });
}

function yearGraphOptions(archivedYear: number | null, snapshot = false) {
  return {
    title: archivedYear === null ? 'Letterboxd films watched this year' : `Letterboxd films watched in ${archivedYear}`,
    unit: 'films watched',
    accent: '#047857',
    darkAccent: '#34d399',
    snapshot,
    archived: archivedYear !== null,
  };
}

async function readLegacyYearGraph(env: Env, year: number, archived: boolean): Promise<YearActivityHistory | null> {
  try {
    const stored = archived
      ? await env.WATCHLIST.get<YearActivityHistory>(yearDiaryArchiveKey(year), 'json')
        ?? await env.WATCHLIST.get<YearActivityHistory>(YEAR_DIARY_KEY, 'json')
      : await env.WATCHLIST.get<YearActivityHistory>(YEAR_DIARY_KEY, 'json');
    return stored?.year === year ? stored : null;
  } catch (error) {
    console.error('Unable to read legacy yearly diary history', error);
    return null;
  }
}

async function handleYearGraph(
  request: Request,
  env: Env,
  now: Date,
  archivedYear: number | null,
  fetcher: typeof fetch,
): Promise<Response> {
  const year = archivedYear ?? now.getUTCFullYear();
  const chronicle = await fetchChronicleYearGraph(env, year, fetcher);
  if (chronicle.ok && (archivedYear === null || chronicleYearGraphHasData(chronicle.svg, year))) {
    return svgResponse(request, chronicle.svg);
  }
  if (!chronicle.ok && !chronicle.missing) {
    console.error('Chronicle yearly graph unavailable', chronicle.reason);
  }

  const legacy = await readLegacyYearGraph(env, year, archivedYear !== null);
  if (legacy) {
    return svgResponse(request, renderYearActivitySvg(legacy, yearGraphOptions(archivedYear), now));
  }
  if (archivedYear !== null) {
    const missing = chronicle.ok || chronicle.missing;
    return new Response(request.method === 'HEAD' ? null : missing ? 'Archived year not found' : 'Unable to read archived year', {
      status: missing ? 404 : 503,
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  }
  const svg = renderYearActivitySvg(emptyYearActivity('giraycoskun', now), yearGraphOptions(null, true), now);
  return svgResponse(request, svg, 'no-store');
}

export default {
  async scheduled(_event: unknown, env: Env, _ctx: unknown, fetcher: typeof fetch = fetch) {
    // Run one after another so a burst of simultaneous requests cannot trip Letterboxd's bot
    // protection, and continue past failures so one source never prevents the other updates.
    // Yearly film graphs come from Chronicle on read rather than scraping Letterboxd's diary pages.
    const collectors = { watchlist: () => collectWatchlist(env, new Date(), fetcher), diary: () => collectDiary(env, new Date(), fetcher) };
    const reasons: string[] = [];
    for (const [name, collect] of Object.entries(collectors)) {
      try {
        await collect();
      } catch (reason) {
        reasons.push(`${name}: ${String(reason)}`);
      }
    }
    if (reasons.length) {
      const summary = reasons.join('; ');
      console.error('Letterboxd collection failures', summary);
      throw new AggregateError(reasons, `One or more Letterboxd collections failed (${summary})`);
    }
  },

  async fetch(request: Request, env: Env, _ctx?: unknown, fetcher: typeof fetch = fetch): Promise<Response> {
    const path = new URL(request.url).pathname;
    const archiveMatch = path.match(/^\/watched-in\/(\d{4})\.svg$/);
    if (path !== '/watchlist.svg' && path !== '/diary.json' && path !== '/watched-this-year.svg' && !archiveMatch) {
      return new Response('Not found', { status: 404 });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    if (path === '/diary.json') {
      try {
        const stored = await env.WATCHLIST.get<DiarySnapshot>(DIARY_KEY, 'json');
        return new Response(request.method === 'HEAD' ? null : JSON.stringify(stored ?? diarySnapshot), { headers: JSON_HEADERS });
      } catch (error) {
        console.error('Unable to read diary snapshot', error);
        return new Response(request.method === 'HEAD' ? null : JSON.stringify(diarySnapshot), {
          headers: { ...JSON_HEADERS, 'Cache-Control': 'no-store' },
        });
      }
    }
    if (path === '/watched-this-year.svg' || archiveMatch) {
      return handleYearGraph(request, env, new Date(), archiveMatch ? Number(archiveMatch[1]) : null, fetcher);
    }
    try {
      const stored = await env.WATCHLIST.get<WatchlistHistory>(HISTORY_KEY, 'json');
      return new Response(request.method === 'HEAD' ? null : renderWatchlistSvg(stored ?? snapshot, new Date(), !stored), {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        },
      });
    } catch (error) {
      console.error('Unable to read watchlist history', error);
      return new Response(request.method === 'HEAD' ? null : renderWatchlistSvg(snapshot, new Date(), true), {
        headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
  },
};
