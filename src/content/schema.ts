import { z } from 'zod';
import { DAYLIGHT_LUMINANCE, HEX, luminance } from './color';
import { hasPhoneNumber } from './phone';
import { plainText } from './rich-text';
import { STOP_IDS } from './stops';

export const SCHEMA_VERSION = 1;

/** Every sign painted inside the 3D world, with its name in the editor. */
export const SIGN_LABELS = {
  fenwayPark: 'Fenway Park name board',
  fenwayVisitors: 'Fenway scoreboard, top team',
  fenwayVisitorsScore: 'Fenway scoreboard, top score by inning',
  fenwayHome: 'Fenway scoreboard, bottom team',
  fenwayHomeScore: 'Fenway scoreboard, bottom score by inning',
  roadSignFar: 'Highway sign, top place',
  roadSignFarMiles: 'Highway sign, top distance',
  roadSignNear: 'Highway sign, bottom place',
  roadSignNearMiles: 'Highway sign, bottom distance',
  loyolaBanner: 'Campus lamp banners',
  rockWall: 'Climbing wall sign',
  seasonBudget: 'Presentation board title',
  pennygateScreen: 'Product screen title',
  internship: 'Office rooftop sign',
  departures: 'Airport terminal sign',
  signpostTop: 'Airport signpost, top arrow',
  signpostMiddle: 'Airport signpost, middle arrow',
  signpostBottom: 'Airport signpost, bottom arrow',
  whatsNext: 'Building site sign',
} as const;

/** Every button, heading and label outside the cards, with its name in the editor. */
export const UI_LABELS = {
  start: 'Start button',
  loading: 'Start button while the ride loads',
  keepRiding: 'Start button after the ride has begun',
  readResume: 'Read résumé button',
  resume: 'Résumé button in the header',
  linkedin: 'LinkedIn button, for screen readers',
  email: 'Email button, for screen readers',
  github: 'GitHub button, for screen readers',
  emailMe: 'Email button on the last card',
  emailCopied: 'Message after an email button has copied the address',
  map: 'Whole planet button',
  mapShort: 'Whole planet button on phones',
  play: 'Ride button',
  pause: 'Pause button',
  close: 'Close button',
  night: 'Night button, for screen readers',
  downloadPdf: 'Download PDF button',
  backToRide: 'Link from the résumé page to the ride',
  educationHeading: 'Résumé heading, education',
  experienceHeading: 'Résumé heading, experience',
  projectsHeading: 'Résumé heading, projects',
  leadershipHeading: 'Résumé heading, leadership',
  skillsHeading: 'Résumé heading, skills',
  interestsHeading: 'Résumé heading, interests',
  hintSpin: 'Hint over the whole planet, about turning it',
  hintTap: 'Hint over the whole planet, about tapping it',
  zoomIn: 'Zoom in button, for screen readers',
  zoomOut: 'Zoom out button, for screen readers',
  startOver: 'Globe button, for screen readers',
  sceneDescription: 'Description of the 3D scene, for screen readers',
  timelineLabel: 'Name of the timeline, for screen readers',
  rideTo: 'Timeline dots, for screen readers. {stop} becomes the stop',
  nowAt: 'Announcement at each stop, for screen readers. {stop} becomes the stop',
  no3d: 'Message when 3D cannot run',
  notFoundTitle: 'Page not found, heading',
  notFoundBody: 'Page not found, message',
} as const;

export type SignKey = keyof typeof SIGN_LABELS;
export type UiKey = keyof typeof UI_LABELS;

// Tabs and line breaks are the only control characters a person can type on purpose.
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

const text = (max: number, read = (typed: string) => typed) =>
  z
    .string()
    .max(max, `Keep this under ${max} characters`)
    .refine((s) => !CONTROL.test(s), 'This contains characters that cannot be shown')
    .refine((s) => !hasPhoneNumber(read(s)), 'This looks like a phone number. Phone numbers stay off the site');
/** Text that may be bold, italic or underlined. It is checked the way a visitor reads it, without the marks. */
const styled = (max: number) => text(max, plainText);
const needed = (max: number) => text(max).refine((s) => s.trim() !== '', 'This cannot be empty');

const protocolOf = (value: string) => (URL.canParse(value) ? new URL(value).protocol : null);
const link = z
  .string()
  .max(500)
  .refine(
    (s) => ['https:', 'mailto:'].includes(protocolOf(s) ?? ''),
    'Links must start with https:// or mailto:',
  );
const webLink = z
  .string()
  .max(500)
  .refine((s) => protocolOf(s) === 'https:', 'This must be a full address starting with https://');

export const IMAGE_PATH = /^\/uploads\/[a-z0-9][a-z0-9-]{0,80}\.(?:webp|png|jpg)$/;
export const PDF_PATH = /^\/uploads\/[a-z0-9][a-z0-9-]{0,80}\.pdf$/;
const imagePath = z.string().regex(IMAGE_PATH, 'Choose an uploaded image');

const color = z.string().regex(HEX, 'Use a color like #ffd05c');
const daylight = color.refine(
  (hex) => !HEX.test(hex) || luminance(hex) >= DAYLIGHT_LUMINANCE,
  'This sky is too dark for the daylight ride. The night sky makes itself from this color',
);

const card = z.strictObject({
  heading: needed(80),
  organization: styled(120).optional(),
  dates: styled(60).optional(),
  body: styled(600).optional(),
  stats: z
    .array(z.strictObject({ value: needed(14), label: text(60) }))
    .max(3, 'A card fits three stats')
    .optional(),
  list: z
    .array(z.strictObject({ label: needed(30), text: styled(160) }))
    .max(6, 'A card fits six list rows')
    .optional(),
  image: z.strictObject({ src: imagePath, alt: needed(200) }).optional(),
  links: z
    .array(z.strictObject({ label: needed(40), url: link }))
    .max(4, 'A card fits four links')
    .optional(),
  /** Shows the email and résumé buttons at the bottom of the card. */
  contact: z.boolean().optional(),
});

const stop = z.strictObject({
  id: z.enum(STOP_IDS),
  visible: z.boolean(),
  banner: text(24).optional(),
  timelineLabel: text(20).optional(),
  sky: z.strictObject({ top: daylight, bottom: daylight, text: color }),
  card: card.optional(),
});

const entry = z.strictObject({
  title: needed(120),
  organization: styled(160),
  dates: styled(80).optional(),
  link: webLink.optional(),
  bullets: z.array(styled(500)).max(15, 'An entry fits fifteen bullets'),
  visible: z.boolean(),
});
const entries = z.array(entry).max(20, 'A section fits twenty entries');

const labels = <K extends string>(
  names: Record<K, string>,
  field: z.ZodType<string>,
  /** Words for labels that older versions of the content do not have, so those can still be opened. */
  added: Partial<Record<K, string>> = {},
) =>
  z.strictObject(
    Object.fromEntries(
      (Object.keys(names) as K[]).map((k) => [k, k in added ? field.default(added[k]!) : field]),
    ) as Record<K, z.ZodType<string>>,
  );

export const siteSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  person: z.strictObject({
    name: needed(60),
    tagline: needed(140),
    location: text(80).optional(),
    email: z.email('Enter a full email address').max(120),
    linkedin: webLink,
    github: webLink.optional(),
  }),
  seo: z.strictObject({
    title: needed(70),
    description: needed(200),
    shareImage: imagePath.optional(),
  }),
  ui: labels(UI_LABELS, needed(200), {
    night: 'Night mode',
    emailCopied: 'Email copied',
    hintSpin: 'Give my world a spin',
    hintTap: 'Tap around and explore',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    startOver: 'Back to the start',
  }),
  stops: z
    .array(stop)
    .refine(
      (stops) => stops.length === STOP_IDS.length && stops.every((s, i) => s.id === STOP_IDS[i]),
      'The places on the planet are fixed and must stay in order',
    ),
  signs: labels(SIGN_LABELS, text(40)),
  billboards: z
    .array(
      z.strictObject({ heading: needed(30), lines: z.array(text(40)).max(5, 'A billboard fits five lines') }),
    )
    .length(3, 'There are three billboards'),
  resume: z.strictObject({
    education: entries,
    experience: entries,
    projects: entries,
    leadership: entries,
    skills: z.array(text(60)).max(60),
    interests: styled(300),
    pdf: z.string().regex(PDF_PATH, 'Choose an uploaded PDF').optional(),
  }),
});

export type SiteContent = z.infer<typeof siteSchema>;
export type Stop = SiteContent['stops'][number];
export type Card = NonNullable<Stop['card']>;
export type Entry = SiteContent['resume']['education'][number];
export type Billboard = SiteContent['billboards'][number];
/** The part of the content that is painted inside the 3D world. */
export type SceneText = Pick<SiteContent, 'signs' | 'billboards'>;
