import site from '../../content/site.json' with { type: 'json' };

/** Matches every marker, and the link and email forms of one. */
export const MARKER = /(?:https:\/\/|mailto:)?zq\d+z(?:@example\.com|\.example)?/gi;

const KEEP = new Set(['id', 'top', 'bottom', 'schemaVersion']);

/** The real content with every string swapped for a marker, so anything hardcoded stands out. */
export function markerContent() {
  let count = 0;
  const swap = (value: unknown, key: string, parent: string): unknown => {
    if (Array.isArray(value)) return value.map((v) => swap(v, key, parent));
    if (typeof value === 'object' && value !== null)
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v, k, key)]));
    if (typeof value !== 'string' || KEEP.has(key) || (parent === 'sky' && key === 'text')) return value;
    const mark = `zq${++count}z`;
    if (key === 'email' && parent === 'person') return `${mark}@example.com`;
    if (value.startsWith('https://')) return `https://${mark}.example`;
    return value.includes('{stop}') ? `${mark} {stop}` : mark;
  };
  const content = swap(site, '', '') as typeof site;
  // Every stop is on show, so the hidden ones are checked too.
  for (const stop of content.stops) stop.visible = true;
  return content;
}
