import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDiaryFeed } from '../../src/utils/diary.ts';
import { parseWatchlistCount, recordCount, renderWatchlistSvg } from '../../src/utils/watchlist.ts';
import { recordYearActivity, renderYearActivitySvg, seedYearActivity } from '../../src/utils/yearActivity.ts';
import worker, { chronicleWatchedGraphUrl } from './index.ts';
import { collectDiary, collectWatchlist, DIARY_KEY, HISTORY_KEY, YEAR_DIARY_KEY, yearDiaryArchiveKey } from './collector.ts';
import diarySnapshot from '../../src/data/diarySnapshot.json' with { type: 'json' };
import snapshot from '../../src/data/watchlistSnapshot.json' with { type: 'json' };

const html = (count, heading = count, noun = 'films') => `<head><meta content="https://letterboxd.com/giraycoskun/watchlist/" property="og:url"></head><body class="screen-member-child-page watchlist wide"><div class="cols-2 js-watchlist-content" data-num-entries="${count}"><span class="js-watchlist-count">${heading}&nbsp;${noun}</span></div></body>`;
const observation = (date, count = 97) => ({ username: 'giraycoskun', updatedAt: `${date}T06:00:00.000Z`, history: [{ date, count }] });
function storage(value = null, expectedKey = HISTORY_KEY) {
  const writes = [];
  return { writes, WATCHLIST: {
    async get(key) { assert.equal(key, expectedKey); return value; },
    async put(key, json) { assert.equal(key, expectedKey); writes.push(JSON.parse(json)); },
  } };
}

function mapStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const writes = [];
  return { writes, WATCHLIST: {
    async get(key) { return values.get(key) ?? null; },
    async put(key, json) { const parsed = JSON.parse(json); values.set(key, parsed); writes.push([key, parsed]); },
  } };
}

const feedItem = (index, overrides = '') => `<item><link>https://letterboxd.com/giraycoskun/film/film-${index}/</link><letterboxd:watchedDate>2026-10-${17 - index}</letterboxd:watchedDate><letterboxd:filmTitle>Film ${index} &amp; Friends</letterboxd:filmTitle><letterboxd:filmYear>202${index}</letterboxd:filmYear><letterboxd:memberRating>${index + 1}.0</letterboxd:memberRating><description><![CDATA[<p><img src="https://a.ltrbxd.com/resized/film-poster/${index}.jpg?v=test"/></p>]]></description>${overrides}</item>`;
const diaryFeed = (items = Array.from({ length: 4 }, (_, index) => feedItem(index)).join('')) => `<?xml version="1.0"?><rss><channel><link>https://letterboxd.com/giraycoskun/</link>${items}</channel></rss>`;
const CURRENT_YEAR = new Date().getUTCFullYear();
const chronicleSvg = (year, count) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="380" viewBox="0 0 480 380" role="img" aria-labelledby="title description">
  <title id="title">Watched in ${year}: ${count} films watched</title>
  <desc id="description">${count === 0 ? `No films watched in ${year}.` : `${count} films watched in ${year}. Cumulative weekly observations through ${year}-12-31.`}</desc>
  ${count > 0 ? '<path d="M0,0 L1,1" class="area"/><path d="M0,0 L1,1" fill="none" class="line"/>' : `<text x="240" y="200">No films watched in ${year}</text>`}
  <text x="24" y="366" class="muted" font-size="14">${count === 0 ? `No films logged in ${year}` : `Updated: ${year}-12-31`}</text>
</svg>`;
const chronicleEnv = (initial = {}) => ({ ...mapStorage(initial), CHRONICLE_ORIGIN: 'https://chronicle.test', CHRONICLE_USERNAME: 'giraycoskun' });
const chronicleResponse = (svg, init = {}) => new Response(svg, { ...init, headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', ...(init.headers ?? {}) } });

test('extracts verified totals from the current page shape including zero and thousands', () => {
  assert.equal(parseWatchlistCount(html(97)), 97);
  assert.equal(parseWatchlistCount(html(1234, '1,234')), 1234);
  assert.equal(parseWatchlistCount(html(0)), 0);
  assert.equal(parseWatchlistCount(html(88, 88, 'titles')), 88);
});

test('rejects challenges, wrong profiles, missing totals and conflicting totals', () => {
  for (const page of ['<html>Challenge</html>', html(97).replace('giraycoskun', 'another-user'), html(97).replace('js-watchlist-count', 'poster-count'), html(97, 96), html(97, 97, 'movies')]) {
    assert.throws(() => parseWatchlistCount(page));
  }
});

test('replaces the same UTC day and keeps precisely the last 365 calendar days', () => {
  const previous = observation('2025-10-14');
  previous.history.push({ date: '2025-10-15', count: 90 }, { date: '2026-10-14', count: 96 });
  const next = recordCount(previous, 97, new Date('2026-10-14T12:00:00Z'));
  assert.deepEqual(next.history, [{ date: '2025-10-15', count: 90 }, { date: '2026-10-14', count: 97 }]);
  assert.equal(next.updatedAt, '2026-10-14T12:00:00.000Z');
  assert.equal(previous.history.length, 3);
  const full = { ...previous, history: Array.from({ length: 400 }, (_, i) => ({ date: new Date(Date.UTC(2026, 9, 14 - i)).toISOString().slice(0, 10), count: 97 })) };
  assert.equal(recordCount(full, 98, new Date('2026-10-14')).history.length, 365);
});

test('collector writes one observation only after a successful verified fetch', async () => {
  const env = storage(observation('2026-10-13', 96));
  const result = await collectWatchlist(env, new Date('2026-10-14T06:00:00Z'), async (url, options) => {
    assert.equal(url, 'https://letterboxd.com/giraycoskun/watchlist/');
    assert.equal(options.redirect, 'manual');
    return new Response(html(97), { headers: { 'Content-Type': 'text/html;charset=utf-8' } });
  });
  assert.equal(env.writes.length, 1);
  assert.deepEqual(result.history.slice(-2), [{ date: '2026-10-13', count: 96 }, { date: '2026-10-14', count: 97 }]);
  assert.equal(result.history.length, 90);
  assert.equal(result.history[0].estimated, true);
});

test('seeded history has 89 estimates and one observed day, and real observations replace estimates', () => {
  assert.equal(snapshot.history.length, 90);
  assert.equal(snapshot.history.filter(point => point.estimated).length, 89);
  assert.ok(snapshot.history.every(point => point.count === 97));
  assert.equal(snapshot.history[0].date, '2026-07-17');
  const updated = recordCount(snapshot, 98, new Date('2026-10-14T18:00:00Z'));
  assert.deepEqual(updated.history.at(-1), { date: '2026-10-14', count: 98 });
  const svg = renderWatchlistSvg(snapshot, new Date('2026-10-14'));
  assert.doesNotMatch(svg, /backfill/i);
  assert.match(svg, /stroke-dasharray="5 4"/);
});

test('blocked, malformed and timed-out fetches leave history untouched', async () => {
  const env = storage(observation('2026-10-13'));
  for (const response of [new Response(null, { status: 302, headers: { Location: '/login/' } }), new Response('blocked', { status: 403 }), new Response('Challenge', { headers: { 'Content-Type': 'text/html' } }), new Response(html(97), { headers: { 'Content-Type': 'application/json' } })]) {
    await assert.rejects(collectWatchlist(env, new Date(), async () => response, 1));
  }
  await assert.rejects(collectWatchlist(env, new Date(), async () => { throw new Error('timeout'); }));
  assert.equal(env.writes.length, 0);
});

test('a transient 403 is retried with backoff and the collector recovers', async () => {
  const env = storage(observation('2026-10-13', 96));
  let calls = 0;
  const result = await collectWatchlist(env, new Date('2026-10-14T06:00:00Z'), async () => {
    calls += 1;
    return calls === 1
      ? new Response('blocked', { status: 403 })
      : new Response(html(97), { headers: { 'Content-Type': 'text/html;charset=utf-8' } });
  }, 1);
  assert.equal(calls, 2);
  assert.equal(env.writes.length, 1);
  assert.equal(result.history.at(-1).count, 97);
});

test('a persistent 403 still fails after three attempts', async () => {
  const env = storage(observation('2026-10-13', 96));
  let calls = 0;
  await assert.rejects(collectWatchlist(env, new Date(), async () => {
    calls += 1;
    return new Response('blocked', { status: 403 });
  }, 1));
  assert.equal(calls, 3);
  assert.equal(env.writes.length, 0);
});

test('parses and validates the four latest diary entries', () => {
  const films = parseDiaryFeed(diaryFeed());
  assert.equal(films.length, 4);
  assert.equal(films[0].title, 'Film 0 & Friends');
  assert.equal(films[0].watchedDate, '2026-10-17');
  assert.equal(films[3].rating, 4);
  assert.throws(() => parseDiaryFeed('<rss><channel></channel></rss>'));
  assert.throws(() => parseDiaryFeed(diaryFeed(feedItem(0))));
});

test('diary collector stores only a complete, verified feed', async () => {
  const env = storage(null, DIARY_KEY);
  const result = await collectDiary(env, new Date('2026-10-18T06:00:00Z'), async (url, options) => {
    assert.equal(url, 'https://letterboxd.com/giraycoskun/rss/');
    assert.equal(options.redirect, 'manual');
    return new Response(diaryFeed(), { headers: { 'Content-Type': 'application/rss+xml' } });
  });
  assert.equal(result.updatedAt, '2026-10-18T06:00:00.000Z');
  assert.equal(env.writes.length, 1);
  assert.equal(env.writes[0].films.length, 4);
  await assert.rejects(collectDiary(env, new Date(), async () => new Response(diaryFeed(), { headers: { 'Content-Type': 'text/html' } })));
  assert.equal(env.writes.length, 1);
});

test('year activity history resets at New Year and renders an accessible cumulative SVG', () => {
  const first = recordYearActivity(null, 'giraycoskun', 12, new Date('2026-12-31T06:00:00Z'));
  const next = recordYearActivity(first, 'giraycoskun', 1, new Date('2027-01-01T06:00:00Z'));
  assert.equal(next.year, 2027);
  assert.deepEqual(next.history, [{ date: '2027-01-01', count: 1 }]);
  const svg = renderYearActivitySvg(next, { title: 'Films watched', unit: 'films watched', accent: '#000', darkAccent: '#fff' }, new Date('2027-01-01'));
  assert.match(svg, /Films watched: 1 films watched in 2027/);
  assert.doesNotMatch(svg, /<tspan/);
  assert.match(svg, /viewBox="0 0 480 380"/);
  assert.match(svg, /class="area"/);
  assert.match(svg, /class="line"/);
  assert.match(svg, /stroke-dasharray="5 4"/);
  assert.doesNotMatch(svg, /<circle/);
  assert.doesNotMatch(svg, /<polygon/);
  assert.match(svg, /Jan/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});

test('year activity seed turns dated records into cumulative weekly history', () => {
  const seeded = seedYearActivity('giraycoskun', ['2026-01-02', '2026-01-02', '2026-01-04', '2026-01-11'], new Date('2026-01-12T06:00:00Z'));
  assert.deepEqual(seeded.history, [
    { date: '2026-01-04', count: 3 },
    { date: '2026-01-11', count: 4 },
    { date: '2026-01-12', count: 4 },
  ]);
  assert.throws(() => seedYearActivity('giraycoskun', ['2025-12-31'], new Date('2026-01-05')));
});

test('SVG connects observations across missing days, labels every y-axis value and handles single, flat and stale history', () => {
  const data = observation('2026-10-10', 96);
  data.history.push({ date: '2026-10-11', count: 97 }, { date: '2026-10-14', count: 99 });
  const svg = renderWatchlistSvg(data, new Date('2026-10-14'));
  const path = svg.match(/<path d="([^"]*)"/)[1];
  assert.equal((path.match(/M/g) ?? []).length, 1);
  assert.equal((path.match(/L/g) ?? []).length, 2);
  assert.doesNotMatch(svg, /[+-]\d+ since/);
  assert.deepEqual([...svg.matchAll(/class="muted y-tick" font-size="14">(\d+)<\/text>/g)].map(match => Number(match[1])), [94, 95, 96, 97, 98, 99, 100, 101]);
  assert.match(svg, /Last successful update/);
  assert.match(renderWatchlistSvg(observation('2026-10-14'), new Date('2026-10-14')), /r="4"/);
  assert.match(renderWatchlistSvg(observation('2025-10-14'), new Date('2026-10-14')), /No recent observations/);
  const flat = observation('2026-10-13');
  flat.history.push({ date: '2026-10-14', count: 97 });
  assert.doesNotMatch(renderWatchlistSvg(flat, new Date('2026-10-14')), /NaN|Infinity/);
});

test('SVG grows with y-axis labels and keeps wide ranges readable', () => {
  const now = new Date('2026-10-14');
  const flat = renderWatchlistSvg(observation('2026-10-14', 97), now);
  const data = observation('2026-10-10', 96);
  data.history.push({ date: '2026-10-14', count: 99 });
  const growing = renderWatchlistSvg(data, now);
  const height = svg => Number(svg.match(/viewBox="0 0 480 (\d+)"/)[1]);
  assert.ok(height(growing) > height(flat));

  for (const count of [99, 9999, 1000000]) {
    data.history[1].count = count;
    const svg = renderWatchlistSvg(data, now);
    const ticks = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="end" class="muted y-tick" font-size="14">(\d+)<\/text>/g)];
    assert.ok(ticks.length >= 2 && ticks.length <= 10);
    for (let index = 1; index < ticks.length; index++) {
      assert.ok(Number(ticks[index - 1][2]) - Number(ticks[index][2]) >= 28);
    }
    for (const tick of ticks) {
      assert.ok(Number(tick[1]) - tick[3].length * 9 >= 24, 'labels fit inside the SVG');
    }
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
});

test('public handler serves SVG and HEAD, rejects writes, and falls back when uninitialized', async () => {
  const env = storage();
  const response = await worker.fetch(new Request('https://worker.test/watchlist.svg'), env);
  assert.equal(response.headers.get('Content-Type'), 'image/svg+xml; charset=utf-8');
  assert.match(await response.text(), /Snapshot: 2026-10-14/);
  assert.equal((await worker.fetch(new Request('https://worker.test/watchlist.svg', { method: 'POST' }), env)).status, 405);
  assert.equal((await worker.fetch(new Request('https://worker.test/unknown'), env)).status, 404);
  assert.equal(await (await worker.fetch(new Request('https://worker.test/watchlist.svg', { method: 'HEAD' }), env)).text(), '');
  assert.equal(env.writes.length, 0);
});

test('public diary endpoint serves JSON with CORS and a checked-in fallback', async () => {
  const env = storage(null, DIARY_KEY);
  const response = await worker.fetch(new Request('https://worker.test/diary.json'), env);
  assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.deepEqual(await response.json(), diarySnapshot);
  assert.equal(await (await worker.fetch(new Request('https://worker.test/diary.json', { method: 'HEAD' }), env)).text(), '');
});

test('chronicle graph URL targets the profile watched graph with an explicit year', () => {
  assert.equal(
    chronicleWatchedGraphUrl({}, 2025),
    'https://chronicle.vps.giraycoskun.dev/public/v1/profiles/giraycoskun/graphs/watched.svg?year=2025',
  );
  assert.equal(
    chronicleWatchedGraphUrl({ CHRONICLE_ORIGIN: 'https://chronicle.test/', CHRONICLE_USERNAME: 'giray+test' }, 2024),
    'https://chronicle.test/public/v1/profiles/giray%2Btest/graphs/watched.svg?year=2024',
  );
});

test('current-year graph is proxy-fetched from Chronicle and served as SVG with HEAD support', async () => {
  const env = chronicleEnv();
  let requestUrl;
  let requestInit;
  const fetcher = async (url, init) => {
    requestUrl = url;
    requestInit = init;
    return chronicleResponse(chronicleSvg(CURRENT_YEAR, 235));
  };
  const response = await worker.fetch(new Request('https://worker.test/watched-this-year.svg'), env, undefined, fetcher);
  assert.equal(requestUrl, `https://chronicle.test/public/v1/profiles/giraycoskun/graphs/watched.svg?year=${CURRENT_YEAR}`);
  assert.equal(requestInit.headers.Accept, 'image/svg+xml');
  assert.equal(requestInit.redirect, 'manual');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'image/svg+xml; charset=utf-8');
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=300, stale-while-revalidate=3600');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.match(response.headers.get('Content-Security-Policy'), /default-src 'none'/);
  assert.match(await response.text(), new RegExp(`Watched in ${CURRENT_YEAR}: 235 films watched`));
  const head = await worker.fetch(new Request('https://worker.test/watched-this-year.svg', { method: 'HEAD' }), env, undefined, fetcher);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(env.writes.length, 0);
});

test('archived graphs query Chronicle by year and preserve the 404 contract for empty years', async () => {
  const env = chronicleEnv();
  let requested = '';
  const archived = await worker.fetch(new Request('https://worker.test/watched-in/2025.svg'), env, undefined, async (url) => {
    requested = url;
    return chronicleResponse(chronicleSvg(2025, 321));
  });
  assert.equal(requested, 'https://chronicle.test/public/v1/profiles/giraycoskun/graphs/watched.svg?year=2025');
  assert.equal(archived.status, 200);
  assert.match(await archived.text(), /Watched in 2025: 321 films watched/);

  const empty = await worker.fetch(new Request('https://worker.test/watched-in/2024.svg'), env, undefined, async () => chronicleResponse(chronicleSvg(2024, 0)));
  assert.equal(empty.status, 404);
  assert.equal(await empty.text(), 'Archived year not found');

  const currentEmpty = await worker.fetch(new Request('https://worker.test/watched-this-year.svg'), env, undefined, async () => chronicleResponse(chronicleSvg(CURRENT_YEAR, 0)));
  assert.equal(currentEmpty.status, 200);
  assert.match(await currentEmpty.text(), new RegExp(`No films watched in ${CURRENT_YEAR}`));
});

test('unavailable, malformed or missing Chronicle graphs fall back to legacy KV history or an empty state', async () => {
  const currentHistory = {
    username: 'giraycoskun',
    year: CURRENT_YEAR,
    updatedAt: new Date().toISOString(),
    history: [{ date: `${CURRENT_YEAR}-01-01`, count: 200 }],
  };
  const failures = [
    async () => new Response('Profile not found', { status: 404 }),
    async () => new Response('Unavailable', { status: 503 }),
    async () => new Response('<html>Challenge</html>', { headers: { 'Content-Type': 'text/html' } }),
    async () => chronicleResponse('<html>not svg</html>'),
    async () => { throw new Error('timeout'); },
  ];
  for (const fetcher of failures) {
    const env = chronicleEnv({ [YEAR_DIARY_KEY]: currentHistory });
    const response = await worker.fetch(new Request('https://worker.test/watched-this-year.svg'), env, undefined, fetcher);
    assert.equal(response.status, 200);
    assert.match(await response.text(), new RegExp(`Letterboxd films watched this year: 200 films watched in ${CURRENT_YEAR}`));
    assert.equal(env.writes.length, 0);
  }

  const archivedHistory = {
    username: 'giraycoskun',
    year: 2023,
    updatedAt: '2023-12-31T06:00:00.000Z',
    history: [{ date: '2023-12-31', count: 150 }],
  };
  const archivedEnv = chronicleEnv({ [yearDiaryArchiveKey(2023)]: archivedHistory });
  const archived = await worker.fetch(new Request('https://worker.test/watched-in/2023.svg'), archivedEnv, undefined, async () => new Response('Not found', { status: 404 }));
  assert.equal(archived.status, 200);
  assert.match(await archived.text(), /Letterboxd films watched in 2023: 150 films watched in 2023/);

  const unavailable = await worker.fetch(new Request('https://worker.test/watched-in/2022.svg'), chronicleEnv(), undefined, async () => new Response('Unavailable', { status: 503 }));
  assert.equal(unavailable.status, 503);

  const awaiting = await worker.fetch(new Request('https://worker.test/watched-this-year.svg'), chronicleEnv(), undefined, async () => new Response('Profile not found', { status: 404 }));
  assert.equal(awaiting.status, 200);
  assert.match(await awaiting.text(), /Awaiting first observation/);
  assert.equal(awaiting.headers.get('Cache-Control'), 'no-store');
});

test('the scheduled run collects only watchlist and diary, names failures, and keeps successes', async () => {
  const env = mapStorage();
  const urls = [];
  const fetcher = async (url) => {
    urls.push(url);
    if (url === 'https://letterboxd.com/giraycoskun/watchlist/') {
      return new Response('Challenge', { headers: { 'Content-Type': 'text/html' } });
    }
    if (url === 'https://letterboxd.com/giraycoskun/rss/') {
      return new Response(diaryFeed(), { headers: { 'Content-Type': 'application/rss+xml' } });
    }
    throw new Error(`Unexpected Letterboxd request: ${url}`);
  };
  await assert.rejects(worker.scheduled(null, env, undefined, fetcher), error => {
    assert.ok(error instanceof AggregateError);
    assert.match(error.message, /One or more Letterboxd collections failed \(watchlist: Error: Letterboxd did not return the expected public watchlist\)/);
    return true;
  });
  assert.deepEqual(urls, [
    'https://letterboxd.com/giraycoskun/watchlist/',
    'https://letterboxd.com/giraycoskun/rss/',
  ]);
  assert.deepEqual(env.writes.map(([key]) => key), [DIARY_KEY]);
});
