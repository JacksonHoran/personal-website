import { SIGN_LABELS, UI_LABELS, type SignKey, type SiteContent, type UiKey } from './schema';
import { PLACE_NAMES } from './stops';

/** One difference between two versions. A list that grew or shrank counts as one change. */
export interface Change {
  path: string;
  label: string;
  from: unknown;
  to: unknown;
}

export function findChanges(from: SiteContent, to: SiteContent): Change[] {
  const changes: Change[] = [];
  const compare = (a: unknown, b: unknown, path: string) => {
    if (same(a, b)) return;
    const keys = sharedKeys(a, b);
    if (keys) for (const key of keys) compare(at(a, key), at(b, key), path ? `${path}.${key}` : key);
    else changes.push({ path, label: fieldLabel(path, to), from: a, to: b });
  };
  compare(from, to, '');
  return changes;
}

/**
 * The choices to offer when a draft and the published version both moved on from the same start. Most are single
 * fields. Items of a list have no names of their own, only positions, so a list that was reordered is one choice
 * as a whole. Otherwise my bullets could end up under someone else's job.
 */
export function findConflicts(start: SiteContent, published: SiteContent, draft: SiteContent): Change[] {
  const conflicts: Change[] = [];
  const compare = (base: unknown, theirs: unknown, mine: unknown, path: string, inList: boolean) => {
    if (same(theirs, mine)) return;
    const lists = [base, theirs, mine].filter((v): v is unknown[] => Array.isArray(v));
    const moved = lists.some((a, i) => lists.slice(i + 1).some((b) => hasMoved(a, b)));
    // They put another item in this place, or renamed it, and I worked on the one that was here.
    const replaced =
      inList &&
      itemName(theirs) !== itemName(base) &&
      itemName(theirs) !== itemName(mine) &&
      !same(mine, base);
    const keys = moved || replaced ? null : sharedKeys(theirs, mine);
    if (!keys) {
      conflicts.push({ path, label: fieldLabel(path, draft), from: theirs, to: mine });
      return;
    }
    const isList = Array.isArray(mine);
    for (const key of keys)
      compare(at(base, key), at(theirs, key), at(mine, key), path ? `${path}.${key}` : key, isList);
  };
  compare(start, published, draft, '', false);
  return conflicts;
}

/** What tells one item of a list from another: its title and organization, its label, or the text itself. */
function itemName(item: unknown): string {
  if (!isObject(item)) return String(item);
  return JSON.stringify([item.id ?? item.title ?? item.heading ?? item.label, item.organization]);
}

/** Whether something in one list sits at a different place in the other. */
const hasMoved = (a: unknown[], b: unknown[]) =>
  // Two jobs can have the same name, so an exact copy at another place counts as well.
  [itemName, (item: unknown) => JSON.stringify(item)].some((read) => {
    const there = b.map(read);
    return a.map(read).some((item, i) => there[i] !== item && there.includes(item));
  });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const at = (v: unknown, key: string) => (isObject(v) ? v[key] : undefined);

function sharedKeys(a: unknown, b: unknown): string[] | null {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length ? Object.keys(a) : null;
  if (!isObject(a) || !isObject(b)) return null;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])];
}

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!isObject(a) || !isObject(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => same(a[key], b[key]));
}

const NAMES: Record<string, string> = {
  tagline: 'opening line',
  github: 'GitHub link',
  linkedin: 'LinkedIn link',
  timelineLabel: 'timeline label',
  organization: 'organization',
  body: 'paragraph',
  sky: 'colors',
  top: 'sky at the top',
  bottom: 'sky at the bottom',
  text: 'text',
  list: 'list',
  contact: 'contact buttons',
  visible: 'visibility',
  shareImage: 'share image',
  pdf: 'résumé PDF',
  url: 'link',
  alt: 'description',
};
const ONE_OF: Record<string, string> = {
  stats: 'stat',
  list: 'row',
  links: 'link',
  bullets: 'bullet',
  lines: 'line',
  skills: 'skill',
};

/** The plain name of a field on its own, such as "Opening line". */
export function fieldName(path: string): string {
  const name = nameOf(path.split('.').slice(-1));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function nameOf(keys: string[]): string {
  const words: string[] = [];
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    const next = keys[i + 1];
    if (next !== undefined && /^\d+$/.test(next)) {
      words.push(`${ONE_OF[key] ?? key} ${Number(next) + 1}`);
      i++;
    } else words.push(NAMES[key] ?? key);
  }
  return words.join(' ');
}

/** The plain name of a field and where it is, such as "Medway: card stat 1 value". */
export function fieldLabel(path: string, content: SiteContent): string {
  const [area = '', key = '', ...rest] = path.split('.');
  if (area === 'person') return `Profile: ${nameOf([key])}`;
  if (area === 'seo') return `Sharing: ${nameOf([key])}`;
  if (area === 'ui') return `Label: ${UI_LABELS[key as UiKey] ?? key}`;
  if (area === 'signs') return `Sign: ${SIGN_LABELS[key as SignKey] ?? key}`;
  if (area === 'billboards') return key ? `Billboard ${Number(key) + 1}: ${nameOf(rest)}` : 'Billboards';
  if (area === 'stops') {
    const stop = content.stops[Number(key)];
    const inSky = rest[0] === 'sky';
    const name = inSky ? (rest[1] === 'text' ? 'banner color' : nameOf(rest.slice(1))) : nameOf(rest);
    return `${stop ? PLACE_NAMES[stop.id] : 'Stop'}: ${name}`;
  }
  if (area === 'resume') {
    const [index, ...field] = rest;
    const entries: unknown = content.resume[key as keyof SiteContent['resume']];
    const entry: unknown = Array.isArray(entries) ? entries[Number(index)] : undefined;
    if (isObject(entry)) return `Résumé, ${String(entry.title) || key}: ${nameOf(field) || 'entry'}`;
    return `Résumé: ${nameOf([key, ...rest])}`;
  }
  return path;
}

/** Any value as plain text, for showing two versions next to each other. */
export function valueText(value: unknown): string {
  if (value === undefined || value === '') return '(empty)';
  if (value === true) return 'On';
  if (value === false) return 'Off';
  if (Array.isArray(value)) return value.length ? value.map(valueText).join('\n') : '(empty)';
  if (isObject(value))
    return Object.values(value)
      .filter((v) => typeof v !== 'boolean' && v !== '')
      .map(valueText)
      .join(', ');
  return String(value);
}
