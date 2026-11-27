import { emptyYearActivity, renderYearActivitySvg } from '../utils/yearActivity';

export function GET() {
  const now = new Date();
  return new Response(renderYearActivitySvg(emptyYearActivity('giraycoskun', now), {
    title: 'Hardcover hours listened this year',
    unit: 'hours listened',
    countUnit: 'hours',
    accent: '#0e7490',
    darkAccent: '#22d3ee',
    snapshot: true,
  }, now), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
}
