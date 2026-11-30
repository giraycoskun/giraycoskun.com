import { emptyYearActivity, renderYearActivitySvg, type YearActivityHistory } from '../../src/utils/yearActivity.ts';
import {
  archiveCompletedReadingYear,
  BOOKS_KEY,
  collectReadingSnapshot,
  LAST_READ_KEY,
  listenedYearArchiveKey,
  LISTENED_YEAR_KEY,
  type Env,
  type HardcoverBooks,
  YEAR_READS_KEY,
  yearReadsArchiveKey,
} from './collector.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders,
      ...init.headers,
    },
  });
}

export default {
  async scheduled(_event: unknown, env: Env) {
    // Preserve the completed prior years before the current-year keys are replaced.
    await archiveCompletedReadingYear(env);
    await archiveCompletedReadingYear(env, new Date(), LISTENED_YEAR_KEY, listenedYearArchiveKey);
    // Keep the previous successful value if Hardcover is temporarily unavailable.
    await collectReadingSnapshot(env);
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'GET, HEAD, OPTIONS' } });
    }

    const pathname = new URL(request.url).pathname;
    const booksPath = '/api/books/currently-reading/giraycoskun';
    const lastReadPath = '/api/books/last-read/giraycoskun';
    const yearPath = '/api/books/read-this-year/giraycoskun.svg';
    const listenedPath = '/api/books/listened-this-year/giraycoskun.svg';
    const archiveMatch = pathname.match(/^\/api\/books\/read-in\/(\d{4})\/giraycoskun\.svg$/);
    const listenedArchiveMatch = pathname.match(/^\/api\/books\/listened-in\/(\d{4})\/giraycoskun\.svg$/);
    if (pathname !== booksPath && pathname !== lastReadPath && pathname !== yearPath && pathname !== listenedPath && !archiveMatch && !listenedArchiveMatch) {
      return jsonResponse({ error: 'Not found' }, { status: 404 });
    }

    if (pathname === yearPath || pathname === listenedPath || archiveMatch || listenedArchiveMatch) {
      const now = new Date();
      const isListened = pathname === listenedPath || listenedArchiveMatch !== null;
      const currentKey = isListened ? LISTENED_YEAR_KEY : YEAR_READS_KEY;
      const archiveKeyFor = isListened ? listenedYearArchiveKey : yearReadsArchiveKey;
      const archivedYear = archiveMatch ? Number(archiveMatch[1]) : listenedArchiveMatch ? Number(listenedArchiveMatch[1]) : null;
      const stored = archivedYear === null
        ? await env.HARDCOVER_BOOKS.get<YearActivityHistory>(currentKey, 'json')
        : await env.HARDCOVER_BOOKS.get<YearActivityHistory>(archiveKeyFor(archivedYear), 'json')
          ?? await env.HARDCOVER_BOOKS.get<YearActivityHistory>(currentKey, 'json');
      if (archivedYear !== null && stored?.year !== archivedYear) {
        return jsonResponse({ error: 'Archived year not found' }, { status: 404 });
      }
      const activity = archivedYear === null && stored?.year !== now.getUTCFullYear()
        ? emptyYearActivity('giraycoskun', now)
        : stored!;
      const svg = renderYearActivitySvg(activity, {
        title: archivedYear === null
          ? isListened ? 'Hardcover hours listened this year' : 'Hardcover books read this year (audiobooks and comics excluded)'
          : isListened ? `Hardcover hours listened in ${archivedYear}` : `Hardcover books read in ${archivedYear} (audiobooks and comics excluded)`,
        unit: isListened ? 'hours listened' : 'books read',
        countUnit: isListened ? 'hours' : undefined,
        accent: isListened ? '#0e7490' : '#7c3aed',
        darkAccent: isListened ? '#22d3ee' : '#a78bfa',
        snapshot: archivedYear === null && activity !== stored,
        archived: archivedYear !== null,
      }, now);
      return new Response(request.method === 'HEAD' ? null : svg, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          ...corsHeaders,
        },
      });
    }

    const storedBooks = await env.HARDCOVER_BOOKS.get<HardcoverBooks>(
      pathname === lastReadPath ? LAST_READ_KEY : BOOKS_KEY,
      'json',
    );
    if (!storedBooks) return jsonResponse({ error: 'Books have not been collected yet' }, { status: 503 });
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(storedBooks), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
        'X-Content-Type-Options': 'nosniff',
        ...corsHeaders,
      },
    });
  },
};
