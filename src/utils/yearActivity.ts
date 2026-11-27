export interface YearActivityPoint {
  date: string;
  count: number;
}

export interface YearActivityHistory {
  username: string;
  year: number;
  updatedAt: string;
  history: YearActivityPoint[];
}

const DAY_MS = 86_400_000;

const weekStart = (date: string): string => {
  const value = new Date(`${date}T00:00:00Z`);
  const daysSinceMonday = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - daysSinceMonday);
  return value.toISOString().slice(0, 10);
};

const weeklyPoints = (points: YearActivityPoint[]): YearActivityPoint[] => {
  const latestByWeek = new Map<string, YearActivityPoint>();
  for (const point of points) {
    const key = weekStart(point.date);
    const previous = latestByWeek.get(key);
    if (!previous || point.date > previous.date) latestByWeek.set(key, point);
  }
  return [...latestByWeek.values()].sort((a, b) => a.date.localeCompare(b.date));
};

export function emptyYearActivity(username: string, now = new Date()): YearActivityHistory {
  return {
    username,
    year: now.getUTCFullYear(),
    updatedAt: now.toISOString(),
    history: [],
  };
}

export function recordYearActivity(
  previous: YearActivityHistory | null,
  username: string,
  count: number,
  now = new Date(),
): YearActivityHistory {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid yearly activity count');
  const date = now.toISOString().slice(0, 10);
  const year = now.getUTCFullYear();
  const start = `${year}-01-01`;
  const currentWeek = weekStart(date);
  const points = (previous?.year === year ? previous.history : [])
    .filter(point => point.date >= start && point.date <= date && weekStart(point.date) !== currentWeek);
  points.push({ date, count });
  return {
    username,
    year,
    updatedAt: now.toISOString(),
    history: weeklyPoints(points),
  };
}

/** Build cumulative calendar-week snapshots from dated source records. */
export function seedYearActivity(
  username: string,
  dates: string[],
  now = new Date(),
): YearActivityHistory {
  const year = now.getUTCFullYear();
  const today = now.toISOString().slice(0, 10);
  const start = `${year}-01-01`;
  const dailyTotals = new Map<string, number>();

  for (const date of dates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)
      || date < start
      || date > today
      || !Number.isFinite(Date.parse(date))
      || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
      throw new Error(`Invalid ${year} activity date`);
    }
    dailyTotals.set(date, (dailyTotals.get(date) ?? 0) + 1);
  }

  const history: YearActivityPoint[] = [];
  let count = 0;
  for (let time = Date.UTC(year, 0, 1); time <= Date.parse(today); time += DAY_MS) {
    const date = new Date(time).toISOString().slice(0, 10);
    count += dailyTotals.get(date) ?? 0;
    const isSunday = new Date(time).getUTCDay() === 0;
    if (isSunday || date === today) history.push({ date, count });
  }

  return { username, year, updatedAt: now.toISOString(), history };
}

/** Build cumulative calendar-week snapshots of listened hours from dated audiobook reads. */
export function seedYearActivityHours(
  username: string,
  reads: Array<{ date: string; audioSeconds: number | null }>,
  now = new Date(),
): YearActivityHistory {
  const year = now.getUTCFullYear();
  const today = now.toISOString().slice(0, 10);
  const start = `${year}-01-01`;
  const secondsByDate = new Map<string, number>();

  for (const read of reads) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(read.date)
      || read.date < start
      || read.date > today
      || !Number.isFinite(Date.parse(read.date))
      || new Date(`${read.date}T00:00:00Z`).toISOString().slice(0, 10) !== read.date) {
      throw new Error(`Invalid ${year} listening date`);
    }
    if (typeof read.audioSeconds !== 'number' || !Number.isFinite(read.audioSeconds) || read.audioSeconds < 0) continue;
    secondsByDate.set(read.date, (secondsByDate.get(read.date) ?? 0) + read.audioSeconds);
  }

  const history: YearActivityPoint[] = [];
  let hours = 0;
  for (let time = Date.UTC(year, 0, 1); time <= Date.parse(today); time += DAY_MS) {
    const date = new Date(time).toISOString().slice(0, 10);
    hours += (secondsByDate.get(date) ?? 0) / 3600;
    const isSunday = new Date(time).getUTCDay() === 0;
    if (isSunday || date === today) history.push({ date, count: Math.round(hours * 10) / 10 });
  }

  return { username, year, updatedAt: now.toISOString(), history };
}

const escapeXml = (value: string) => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
}[char]!));

interface YearActivitySvgOptions {
  title: string;
  unit: string;
  accent: string;
  darkAccent: string;
  snapshot?: boolean;
  archived?: boolean;
  /** Optional unit appended to the headline number, e.g. "hours". */
  countUnit?: string;
}

/** Render a cumulative count chart across the calendar year. */
export function renderYearActivitySvg(
  data: YearActivityHistory,
  options: YearActivitySvgOptions,
  now = new Date(),
): string {
  const year = data.year;
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1) - DAY_MS;
  const today = options.archived
    ? end
    : Math.min(Math.max(Date.parse(now.toISOString().slice(0, 10)), start), end);
  const points = weeklyPoints(data.history.filter(point => {
    const time = Date.parse(point.date);
    return Number.isFinite(time) && time >= start && time <= today && Number.isFinite(point.count) && point.count >= 0;
  }));
  const latest = points.at(-1);
  const count = latest ? latest.count.toLocaleString('en-US', { maximumFractionDigits: 1 }) : '—';
  const maximumValue = Math.max(1, ...points.map(point => point.count));
  const roughStep = maximumValue / 4;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, roughStep)));
  const step = [1, 2, 5, 10].find(value => value * magnitude >= roughStep)! * magnitude;
  const maximum = Math.max(step, Math.ceil(maximumValue / step) * step);
  const ticks = Array.from({ length: Math.round(maximum / step) + 1 }, (_, index) => index * step);
  const plotLeft = Math.max(48, String(maximum).length * 9 + 32);
  const plotRight = 456;
  const plotTop = 112;
  const plotBottom = 308;
  const width = plotRight - plotLeft;
  const x = (date: string) => plotLeft + ((Date.parse(date) - start) / (end - start)) * width;
  const y = (value: number) => plotBottom - (value / maximum) * (plotBottom - plotTop);
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(point.date).toFixed(2)},${y(point.count).toFixed(2)}`).join(' ');
  const areaPath = points.length > 0
    ? `M${x(points[0].date).toFixed(2)},${plotBottom} ${path.replace(/^M/, 'L')} L${x(points.at(-1)!.date).toFixed(2)},${plotBottom} Z`
    : '';
  const xTicks = [
    { time: Date.UTC(year, 0, 1), label: 'Jan', anchor: 'start' },
    { time: Date.UTC(year, 3, 1), label: 'Apr', anchor: 'middle' },
    { time: Date.UTC(year, 6, 1), label: 'Jul', anchor: 'middle' },
    { time: Date.UTC(year, 9, 1), label: 'Oct', anchor: 'middle' },
    { time: end, label: 'Dec', anchor: 'end' },
  ];
  const stale = now.getTime() - Date.parse(data.updatedAt) > 2 * DAY_MS;
  const status = options.archived ? 'Final update' : options.snapshot ? 'Awaiting live data' : stale ? 'Last successful update' : 'Updated';
  const updated = `${status}: ${data.updatedAt.slice(0, 10)}`;
  const description = latest
    ? `${count} ${options.unit} in ${year}. Cumulative weekly observations through ${latest.date}.`
    : `No ${options.unit} observations are available for ${year} yet.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="380" viewBox="0 0 480 380" role="img" aria-labelledby="title description">
  <title id="title">${escapeXml(options.title)}: ${count} ${escapeXml(options.unit)} in ${year}</title>
  <desc id="description">${escapeXml(description)}</desc>
  <style>
    :root { color-scheme: light dark; }
    text { font-family: system-ui, sans-serif; fill: #111827; }
    .muted { fill: #4b5563; } .grid { stroke: #d1d5db; } .area { fill: ${options.accent}; opacity: .16; } .line { stroke: ${options.accent}; }
    @media (prefers-color-scheme: dark) { text { fill: #f3f4f6; } .muted { fill: #d1d5db; } .grid { stroke: #4b5563; } .area { fill: ${options.darkAccent}; opacity: .2; } .line { stroke: ${options.darkAccent}; } }
  </style>
  <text x="24" y="43" font-size="40" font-weight="700">${count}${options.countUnit ? `<tspan class="muted" font-size="20"> ${escapeXml(options.countUnit)}</tspan>` : ''}</text>
  <text x="456" y="39" text-anchor="end" font-size="16" class="muted">${year}</text>
  ${ticks.map(value => `<line x1="${plotLeft}" x2="${plotRight}" y1="${y(value)}" y2="${y(value)}" class="grid" stroke-dasharray="3 5"/><text x="${plotLeft - 10}" y="${y(value) + 5}" text-anchor="end" class="muted" font-size="14">${value}</text>`).join('')}
  ${areaPath ? `<path d="${areaPath}" class="area"/>` : ''}
  ${path ? `<path d="${path}" fill="none" class="line" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  ${points.length === 0 ? `<text x="${(plotLeft + plotRight) / 2}" y="${(plotTop + plotBottom) / 2}" text-anchor="middle" class="muted" font-size="16">Awaiting first observation</text>` : ''}
  ${xTicks.map(tick => `<text x="${plotLeft + ((tick.time - start) / (end - start)) * width}" y="333" text-anchor="${tick.anchor}" class="muted" font-size="14">${tick.label}</text>`).join('')}
  <text x="24" y="366" class="muted" font-size="14">${escapeXml(updated)}</text>
</svg>`;
}
