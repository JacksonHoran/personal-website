'use client';

import type { Entry, SiteContent } from '@/content/schema';
import { filled } from '@/content/view';
import { useMark } from './edit-context';

type Section = 'education' | 'experience' | 'projects' | 'leadership';
const SECTIONS = ['education', 'experience', 'projects', 'leadership'] as const satisfies readonly Section[];

/** "https://www.linkedin.com/in/name/" becomes "linkedin.com/in/name". */
const shortLink = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

/** The whole résumé. The panel, the résumé page and the no-3D fallback all show this. */
export function ResumeBody({ content, withName = true }: { content: SiteContent; withName?: boolean }) {
  const mark = useMark();
  const { person, resume, ui } = content;
  return (
    <div className="resume">
      {withName && <h1 {...mark('person.name')}>{person.name}</h1>}
      <address>
        {filled(person.location) && <span {...mark('person.location')}>{person.location}</span>}
        <a href={`mailto:${person.email}`} {...mark('person.email')}>
          {person.email}
        </a>
        <a href={person.linkedin} {...mark('person.linkedin')}>
          {shortLink(person.linkedin)}
        </a>
        {person.github && (
          <a href={person.github} {...mark('person.github')}>
            {shortLink(person.github)}
          </a>
        )}
      </address>
      {SECTIONS.map((section) => (
        <EntrySection
          key={section}
          section={section}
          heading={ui[`${section}Heading`]}
          entries={resume[section]}
        />
      ))}
      {resume.skills.some(filled) && (
        <section>
          <h2 {...mark('ui.skillsHeading')}>{ui.skillsHeading}</h2>
          <ul className="tags">
            {resume.skills.map(
              (skill, i) =>
                filled(skill) && (
                  <li key={i} {...mark(`resume.skills.${i}`)}>
                    {skill}
                  </li>
                ),
            )}
          </ul>
        </section>
      )}
      {filled(resume.interests) && (
        <section>
          <h2 {...mark('ui.interestsHeading')}>{ui.interestsHeading}</h2>
          <p {...mark('resume.interests')}>{resume.interests}</p>
        </section>
      )}
    </div>
  );
}

function EntrySection({
  section,
  heading,
  entries,
}: {
  section: Section;
  heading: string;
  entries: Entry[];
}) {
  const mark = useMark();
  if (!entries.some((e) => e.visible)) return null;
  return (
    <section>
      <h2 {...mark(`ui.${section}Heading`)}>{heading}</h2>
      {entries.map((entry, i) => {
        if (!entry.visible) return null;
        const field = `resume.${section}.${i}`;
        return (
          <article key={i}>
            <h3>
              <span {...mark(`${field}.title`)}>{entry.title}</span>
              {filled(entry.dates) && (
                <span className="when" {...mark(`${field}.dates`)}>
                  {entry.dates}
                </span>
              )}
            </h3>
            {filled(entry.organization) && <p {...mark(`${field}.organization`)}>{entry.organization}</p>}
            {entry.bullets.some(filled) && (
              <ul>
                {entry.bullets.map(
                  (bullet, j) =>
                    filled(bullet) && (
                      <li key={j} {...mark(`${field}.bullets.${j}`)}>
                        {bullet}
                      </li>
                    ),
                )}
              </ul>
            )}
          </article>
        );
      })}
    </section>
  );
}
