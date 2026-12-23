import type { Card, Entry, SiteContent, Stop } from './schema';

/** Small questions about the content that the site, the scene and the editor all ask. */

export const filled = (text: string | undefined): text is string => Boolean(text?.trim());

/** Career stops have a card. They sit on the timeline, and the rider slows down for them. */
export const isCareerStop = (stop: Stop): stop is Stop & { card: Card } => stop.visible && Boolean(stop.card);

export const careerStops = (content: Pick<SiteContent, 'stops'>) =>
  content.stops.flatMap((stop, index) => (isCareerStop(stop) ? [index] : []));

export const stopLabel = (stop: Stop) =>
  [stop.timelineLabel, stop.card?.heading, stop.banner].find(filled) ?? '';

export const fillIn = (template: string, stop: string) => template.replaceAll('{stop}', stop);

export const shownEntries = (entries: Entry[]) => entries.filter((e) => e.visible);

/**
 * What the public may receive. Everything hidden is removed on the server, so it cannot be found by reading
 * the page source.
 */
export function publicContent(content: SiteContent): SiteContent {
  const { resume } = content;
  return {
    ...content,
    stops: content.stops.map((stop) =>
      stop.visible ? stop : { id: stop.id, visible: false, sky: stop.sky },
    ),
    resume: {
      ...resume,
      education: shownEntries(resume.education),
      experience: shownEntries(resume.experience),
      projects: shownEntries(resume.projects),
      leadership: shownEntries(resume.leadership),
    },
  };
}
