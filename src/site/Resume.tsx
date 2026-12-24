'use client';

import type { Entry, SiteContent } from '@/content/schema';
import { RESUME_SECTIONS, filled, shortLink, type ResumeSection } from '@/content/view';
import { CopyEmail } from './CopyEmail';
import { useMark } from './edit-context';
import { RichText } from './RichText';

/** The whole résumé. The panel, the résumé page and the no-3D fallback all show this. */
export function ResumeBody({ content, withName = true }: { content: SiteContent; withName?: boolean }) {
  const mark = useMark();
  const { person, resume, ui } = content;
  return (
    <div className="resume">
      {withName && <h1 {...mark('person.name')}>{person.name}</h1>}
      <address>
        {filled(person.location) && <span {...mark('person.location')}>{person.location}</span>}
        <CopyEmail address={person.email} ui={ui} {...mark('person.email')}>
          {person.email}
        </CopyEmail>
        <a href={person.linkedin} {...mark('person.linkedin')}>
          {shortLink(person.linkedin)}
        </a>
        {person.github && (
          <a href={person.github} {...mark('person.github')}>
            {shortLink(person.github)}
          </a>
        )}
      </address>
      {RESUME_SECTIONS.map((section) => (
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
          <p {...mark('resume.interests')}>
            <RichText text={resume.interests} />
          </p>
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
  section: ResumeSection;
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
                  <RichText text={entry.dates} />
                </span>
              )}
            </h3>
            {(filled(entry.organization) || entry.link) && (
              <div className="place">
                {filled(entry.organization) && (
                  <p {...mark(`${field}.organization`)}>
                    <RichText text={entry.organization} />
                  </p>
                )}
                {entry.link && (
                  <a href={entry.link} {...mark(`${field}.link`)}>
                    {shortLink(entry.link)}
                  </a>
                )}
              </div>
            )}
            {entry.bullets.some(filled) && (
              <ul>
                {entry.bullets.map(
                  (bullet, j) =>
                    filled(bullet) && (
                      <li key={j} {...mark(`${field}.bullets.${j}`)}>
                        <RichText text={bullet} />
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
