import type { Card, Entry, SceneText, SignKey, SiteContent, Stop } from './schema';
import { BILLBOARD_PLACE, SIGN_PLACES, type StopId } from './stops';

/** Small questions about the content that the site, the scene and the editor all ask. */

export const filled = (text: string | undefined): text is string => Boolean(text?.trim());

/** Career stops have a card. They sit on the timeline, and the rider slows down for them. */
export const isCareerStop = (stop: Stop): stop is Stop & { card: Card } => stop.visible && Boolean(stop.card);

export const careerStops = (content: Pick<SiteContent, 'stops'>) =>
  content.stops.flatMap((stop, index) => (isCareerStop(stop) ? [index] : []));

export const stopLabel = (stop: Stop) =>
  [stop.timelineLabel, stop.card?.heading, stop.banner].find(filled) ?? '';

export const fillIn = (template: string, stop: string) => template.replaceAll('{stop}', stop);

/** The parts of the résumé that are lists of entries, in the order they appear. */
export const RESUME_SECTIONS = ['education', 'experience', 'projects', 'leadership'] as const;
export type ResumeSection = (typeof RESUME_SECTIONS)[number];

export const shownEntries = (entries: Entry[]) => entries.filter((e) => e.visible);

/** "https://www.linkedin.com/in/name/" becomes "linkedin.com/in/name". */
export const shortLink = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

/** The address in a mailto: link. Other links have none. */
export const mailAddress = (url: string) => /^\s*mailto:([^?]+)/i.exec(url)?.[1]?.trim();

/** Where the download buttons lead: to the uploaded PDF, or else to the one the site makes itself. */
export const resumePdf = (resume: SiteContent['resume']) => resume.pdf ?? '/resume.pdf';

/**
 * The text sizes a PDF tries, to stay on one page. Slightly smaller text is better than a second page with two
 * lines on it. Much smaller text is not.
 */
export const PAGE_SCALES = [1, 0.98, 0.96, 0.94, 0.92];

/** Words as a file name that works everywhere. It is empty when none of the words can be used. */
export const fileNameOf = (words: string) =>
  words
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The name a downloaded résumé gets, such as "Jackson-Horan-Resume.pdf". */
export const resumeFileName = ({ person, ui }: Pick<SiteContent, 'person' | 'ui'>) =>
  `${fileNameOf(`${person.name} ${ui.resume}`) || 'resume'}.pdf`;

/** The résumé without its hidden entries. */
export const publicResume = (resume: SiteContent['resume']): SiteContent['resume'] => ({
  ...resume,
  education: shownEntries(resume.education),
  experience: shownEntries(resume.experience),
  projects: shownEntries(resume.projects),
  leadership: shownEntries(resume.leadership),
});

/**
 * Whether switching a stop off also emptied its signs. A stop without a card is scenery. It is switched off to
 * begin with, and its signs are part of the view.
 */
export const hasBlankSigns = (content: Pick<SiteContent, 'stops'>, place: StopId) =>
  content.stops.some((stop) => stop.id === place && !stop.visible && stop.card !== undefined);

/** The words painted in the 3D world, without those of hidden stops. */
export function shownSigns(content: SiteContent): SceneText {
  const signs = Object.entries(content.signs).map(([key, words]) => [
    key,
    hasBlankSigns(content, SIGN_PLACES[key as SignKey]) ? '' : words,
  ]);
  return {
    signs: Object.fromEntries(signs) as SiteContent['signs'],
    billboards: hasBlankSigns(content, BILLBOARD_PLACE)
      ? content.billboards.map(() => ({ heading: '', lines: [] }))
      : content.billboards,
  };
}

/**
 * What the public may receive. Everything hidden is removed on the server, so it cannot be found by reading
 * the page source.
 */
export function publicContent(content: SiteContent): SiteContent {
  return {
    ...content,
    ...shownSigns(content),
    stops: content.stops.map((stop) =>
      stop.visible ? stop : { id: stop.id, visible: false, sky: stop.sky },
    ),
    resume: publicResume(content.resume),
  };
}
