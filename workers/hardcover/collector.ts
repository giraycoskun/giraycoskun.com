import { seedYearActivity, seedYearActivityHours, type YearActivityHistory } from '../../src/utils/yearActivity.ts';

const HARDCOVER_API_URL = 'https://api.hardcover.app/v1/graphql';
export const HARDCOVER_USERNAME = 'giraycoskun';
export const BOOKS_KEY = 'currently-reading:v1';
export const LAST_READ_KEY = 'last-read:v1';
export const YEAR_READS_KEY = 'read-this-year:v1';
export const LISTENED_YEAR_KEY = 'listened-this-year:v1';
export const yearReadsArchiveKey = (year: number) => `read-year:giraycoskun:${year}:v1`;
export const listenedYearArchiveKey = (year: number) => `listened-year:giraycoskun:${year}:v1`;

export interface HardcoverBook {
  book: {
    title: string;
    slug: string;
    image: { url: string } | null;
  };
}

export interface HardcoverBooks {
  count: number;
  books: HardcoverBook[];
  updatedAt: string;
}

interface GraphQLResponse {
  data?: {
    user_books?: HardcoverBook[];
    user_books_aggregate?: { aggregate?: { count?: number } | null };
    yearly_books?: Array<{
      book?: { cached_tags?: unknown; audio_seconds?: number | null } | null;
      edition?: { audio_seconds?: number | null; reading_format_id?: number | null } | null;
      user_book_reads?: Array<{
        finished_at?: string | null;
        edition?: { audio_seconds?: number | null; reading_format_id?: number | null } | null;
      }>;
    }>;
    recent_reads?: Array<
      HardcoverBook & { user_book_reads?: Array<{ finished_at?: string | null }> }
    >;
  };
  errors?: Array<{ message?: string }>;
}

export interface Env {
  HARDCOVER_API_TOKEN: string;
  HARDCOVER_BOOKS: {
    get<T>(key: string, type: 'json'): Promise<T | null>;
    put(key: string, value: string): Promise<void>;
  };
}

const QUERY = `
  query ReadingSnapshot($username: citext!, $yearStart: date!, $nextYearStart: date!) {
    user_books(
      where: { user: { username: { _eq: $username } }, status_id: { _eq: 2 } }
      order_by: { updated_at: desc }
      limit: 4
    ) {
      book {
        title
        slug
        image { url }
      }
    }
    user_books_aggregate(
      where: {
        user: { username: { _eq: $username } }
        user_book_reads: { finished_at: { _gte: $yearStart, _lt: $nextYearStart } }
      }
    ) {
      aggregate { count }
    }
    yearly_books: user_books(
      where: {
        user: { username: { _eq: $username } }
        user_book_reads: { finished_at: { _gte: $yearStart, _lt: $nextYearStart } }
      }
    ) {
      book {
        cached_tags(path: "Genre")
        audio_seconds
      }
      edition {
        audio_seconds
        reading_format_id
      }
      user_book_reads(
        where: { finished_at: { _gte: $yearStart, _lt: $nextYearStart } }
        order_by: { finished_at: asc }
      ) {
        finished_at
        edition {
          audio_seconds
          reading_format_id
        }
      }
    }
    recent_reads: user_books(
      where: {
        user: { username: { _eq: $username } }
        user_book_reads: { finished_at: { _is_null: false } }
      }
      order_by: { updated_at: desc }
      limit: 12
    ) {
      book {
        title
        slug
        image { url }
      }
      user_book_reads(order_by: { finished_at: desc }, limit: 1) {
        finished_at
      }
    }
  }
`;

/** Hardcover edition reading_format_id for audiobooks ("Listened"). */
const AUDIOBOOK_FORMAT_ID = 2;

interface ReadRow {
  finished_at?: string | null;
  edition?: { audio_seconds?: number | null; reading_format_id?: number | null } | null;
}

interface YearlyBookEntry {
  book?: { cached_tags?: unknown; audio_seconds?: number | null } | null;
  edition?: { audio_seconds?: number | null; reading_format_id?: number | null } | null;
  user_book_reads?: ReadRow[];
}

/** The read's format falls back to the book entry's edition, as Hardcover stats resolve it. */
function readFormatId(read: ReadRow, entry: YearlyBookEntry): number | null {
  return read.edition?.reading_format_id ?? entry.edition?.reading_format_id ?? null;
}

/** Listened seconds fall back to the book entry's edition, then the book, as Hardcover stats resolve them. */
function listenedSeconds(read: ReadRow, entry: YearlyBookEntry): number | null {
  return read.edition?.audio_seconds ?? entry.edition?.audio_seconds ?? entry.book?.audio_seconds ?? null;
}

/** True when the book is tagged Comics or Graphic Novels in its Hardcover genres. */
function isComicBook(cachedTags: unknown): boolean {
  let tags: unknown[] = [];
  if (typeof cachedTags === 'string') {
    try {
      cachedTags = JSON.parse(cachedTags);
    } catch {
      tags = [cachedTags];
    }
  }
  if (Array.isArray(cachedTags)) {
    tags = cachedTags;
  } else if (cachedTags && typeof cachedTags === 'object') {
    tags = [cachedTags];
  }
  return tags.some((tag) => {
    const name = typeof tag === 'string'
      ? tag
      : tag && typeof tag === 'object'
        ? ((tag as { tag?: unknown }).tag ?? (tag as { name?: unknown }).name)
        : undefined;
    return typeof name === 'string' && /comic|graphic novel/i.test(name);
  });
}

export interface HardcoverSnapshot {
  books: HardcoverBooks;
  recentReads: HardcoverBooks;
  yearlyReads: YearActivityHistory;
  yearlyListening: YearActivityHistory;
}

export async function archiveCompletedReadingYear(
  env: Env,
  now = new Date(),
  sourceKey: string = YEAR_READS_KEY,
  archiveKeyFor: (year: number) => string = yearReadsArchiveKey,
): Promise<YearActivityHistory | null> {
  const previous = await env.HARDCOVER_BOOKS.get<YearActivityHistory>(sourceKey, 'json');
  if (!previous || previous.year >= now.getUTCFullYear()) return null;
  await env.HARDCOVER_BOOKS.put(archiveKeyFor(previous.year), JSON.stringify(previous));
  return previous;
}

export async function collectReadingSnapshot(
  env: Env,
  now = new Date(),
  fetcher: typeof fetch = fetch,
): Promise<HardcoverSnapshot> {
  if (!env.HARDCOVER_API_TOKEN) throw new Error('HARDCOVER_API_TOKEN is not configured');

  const year = now.getUTCFullYear();

  const response = await fetcher(HARDCOVER_API_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.HARDCOVER_API_TOKEN}`,
      'User-Agent': 'GirayHardcover/1.0 (+https://giraycoskun.com)',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        username: HARDCOVER_USERNAME,
        yearStart: `${year}-01-01`,
        nextYearStart: `${year + 1}-01-01`,
      },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) throw new Error(`Hardcover returned HTTP ${response.status}`);
  const payload = (await response.json()) as GraphQLResponse;
  if (payload.errors?.length) {
    throw new Error(`Hardcover GraphQL error: ${payload.errors.map((error) => error.message ?? 'unknown error').join('; ')}`);
  }

  const books = payload.data?.user_books;
  if (!Array.isArray(books)) throw new Error('Hardcover returned an invalid books response');
  const yearlyCount = payload.data?.user_books_aggregate?.aggregate?.count;
  if (typeof yearlyCount !== 'number' || !Number.isSafeInteger(yearlyCount) || yearlyCount < 0) {
    throw new Error('Hardcover returned an invalid yearly read count');
  }
  const yearlyBooks = payload.data?.yearly_books;
  if (!Array.isArray(yearlyBooks) || yearlyBooks.length !== yearlyCount) {
    throw new Error('Hardcover returned incomplete yearly read dates');
  }
  // Counted reads, as Hardcover's stats resolve them: every read finished in the
  // year, with format and seconds falling back to the book entry's edition.
  const yearlyEntries = yearlyBooks.map((entry) => {
    const reads = entry.user_book_reads ?? [];
    if (reads.length === 0) throw new Error('Hardcover returned no reads for a finished book');
    const comic = isComicBook(entry.book?.cached_tags);
    const readDates: string[] = [];
    const listened: Array<{ date: string; audioSeconds: number | null }> = [];
    for (const read of reads) {
      const finishedAt = read.finished_at;
      if (typeof finishedAt !== 'string') throw new Error('Hardcover returned an invalid finished date');
      const date = finishedAt.slice(0, 10);
      if (readFormatId(read, entry) === AUDIOBOOK_FORMAT_ID) {
        listened.push({ date, audioSeconds: listenedSeconds(read, entry) });
      } else if (!comic) {
        // The books-read chart counts physical and e-book reads only; audiobooks
        // feed the listening-hours chart and comics/graphic novels count in
        // neither. A book counts once, at its earliest counted read.
        readDates.push(date);
      }
    }
    return { comic, readDates, listened };
  });
  const yearlyDates = yearlyEntries.flatMap(entry => entry.readDates.slice(0, 1));
  const listenedRecords = yearlyEntries.flatMap(entry => entry.listened);

  const result: HardcoverBooks = {
    count: books.length,
    books,
    updatedAt: now.toISOString(),
  };

  const recentRaw = payload.data?.recent_reads;
  if (!Array.isArray(recentRaw)) {
    throw new Error('Hardcover returned an invalid recent reads response');
  }
  const recentBooks = recentRaw
    .map((entry) => ({
      book: entry.book,
      finishedAt: entry.user_book_reads?.[0]?.finished_at ?? null,
    }))
    .filter((entry): entry is { book: HardcoverBook['book']; finishedAt: string } =>
      typeof entry.finishedAt === 'string' && Boolean(entry.book?.title && entry.book?.slug),
    )
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
    .slice(0, 4)
    .map(({ book }) => ({ book }));
  const recentReads: HardcoverBooks = {
    count: recentBooks.length,
    books: recentBooks,
    updatedAt: now.toISOString(),
  };

  const yearlyReads = seedYearActivity(HARDCOVER_USERNAME, yearlyDates, now);
  const yearlyListening = seedYearActivityHours(HARDCOVER_USERNAME, listenedRecords, now);
  await env.HARDCOVER_BOOKS.put(BOOKS_KEY, JSON.stringify(result));
  await env.HARDCOVER_BOOKS.put(LAST_READ_KEY, JSON.stringify(recentReads));
  await env.HARDCOVER_BOOKS.put(YEAR_READS_KEY, JSON.stringify(yearlyReads));
  await env.HARDCOVER_BOOKS.put(LISTENED_YEAR_KEY, JSON.stringify(yearlyListening));
  return { books: result, recentReads, yearlyReads, yearlyListening };
}
