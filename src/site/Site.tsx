'use client';

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { nightSky } from '@/content/color';
import type { SiteContent } from '@/content/schema';
import { fillIn, filled, isCareerStop, stopLabel } from '@/content/view';
import type { Paint } from '@/scene/ride';
import { CardView } from './CardView';
import { CopyEmail } from './CopyEmail';
import { useMark } from './edit-context';
import { ResumeBody } from './Resume';
import { ResumeDialog } from './ResumeDialog';
import { ThemeToggle, useNight } from './ThemeToggle';
import { Timeline } from './Timeline';
import { useRide } from './use-ride';
import './site.css';

/** What the editor's preview can ask the site to do. */
export interface SiteHandle {
  /** Rides to a stop and waits there. */
  go(stop: number): void;
  showPlanet(): void;
  showResume(open: boolean): void;
}

interface Props {
  content: SiteContent;
  /** Called once the ride is running, or has failed to start. */
  onReady?(site: SiteHandle): void;
  onSign?(field: string): void;
}

/** The time a card takes to leave before the next one enters. It matches the CSS. */
const SWAP_MS = 380;
/** Wheel events closer together than this are one turn of the wheel, or one swipe on a trackpad. */
const WHEEL_PAUSE_MS = 200;

export function Site({ content, onReady, onSign }: Props) {
  const mark = useMark();
  const { person, ui, stops } = content;
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const [resumeOpen, setResumeOpen] = useState(false);

  // Sky and progress change on every frame of the ride, so they skip React.
  const onPaint = ({ top, bottom, text, progress }: Paint) => {
    if (sky.current) sky.current.style.background = `linear-gradient(${top}, ${bottom} 74%)`;
    root.current?.style.setProperty('--ink', text);
    if (fill.current) fill.current.style.width = `${progress * 100}%`;
  };
  const night = useNight();
  const { ride, state, stop, riding, fromSpace } = useRide({ canvas, content, night, onPaint, onSign });
  const shown = useDelayed(stop, SWAP_MS);

  useEffect(() => {
    if (state === 'loading') return;
    onReady?.({
      go(index) {
        ride.current?.go(index);
        ride.current?.setAuto(false);
      },
      showPlanet: () => ride.current?.showPlanet(),
      showResume: setResumeOpen,
    });
  }, [state, ride, onReady]);
  useEffect(() => ride.current?.setPaused(resumeOpen), [resumeOpen, ride]);

  const start = () => {
    ride.current?.start();
    // The Start button is about to disappear. Keyboard focus moves to the control that replaces it.
    requestAnimationFrame(() => play.current?.focus({ preventScroll: true }));
  };
  const showPlanet = () => ride.current?.showPlanet();
  const openResume = (e: MouseEvent) => {
    // A new tab or window still gets the résumé page.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setResumeOpen(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || resumeOpen) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      // He rides to the left, so left is forward.
      const direction = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : null;
      if (direction) ride.current?.goBy(direction);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resumeOpen, ride]);

  useEffect(() => {
    const el = root.current;
    let last = -Infinity;
    let inCard = false;
    // React listens for wheel events passively, and a passive listener cannot stop the page from moving.
    const onWheel = (e: WheelEvent) => {
      // A pinch on a trackpad arrives as a wheel with Ctrl held down. Both are for making the page larger.
      if (e.ctrlKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('dialog')) return;
      // A turn that starts in a tall card stays there, so he does not ride off when the card reaches its end.
      if (e.timeStamp - last > WHEEL_PAUSE_MS) inCard = canScroll(target?.closest('.card'), e.deltaY);
      last = e.timeStamp;
      if (inCard) return;
      if (ride.current?.scroll(e.deltaY + e.deltaX)) e.preventDefault();
    };
    el?.addEventListener('wheel', onWheel, { passive: false });
    return () => el?.removeEventListener('wheel', onWheel);
  }, [ride, state]);

  const links = (
    <>
      <a className="btn dark" href="/resume" onClick={openResume} {...mark('ui.resume')}>
        {ui.resume}
      </a>
      <a className="btn" href={person.linkedin} {...mark('ui.linkedin')}>
        {ui.linkedin}
      </a>
      <CopyEmail className="btn" address={person.email} ui={ui} {...mark('ui.email')}>
        {ui.email}
      </CopyEmail>
      <ThemeToggle ui={ui} />
    </>
  );

  if (state === 'failed')
    return (
      <main className="no-3d">
        <header className="site-header">{links}</header>
        <div className="no-3d-intro">
          <h1 {...mark('person.name')}>{person.name}</h1>
          <p {...mark('person.tagline')}>{person.tagline}</p>
        </div>
        <div className="no-3d-resume">
          <p className="note" {...mark('ui.no3d')}>
            {ui.no3d}
          </p>
          <ResumeBody content={content} withName={false} />
        </div>
        <ResumeDialog content={content} open={resumeOpen} onClose={() => setResumeOpen(false)} />
      </main>
    );

  // He has a stop as soon as he has set off once.
  const started = stop !== null;
  const here = shown === null ? undefined : stops[shown];
  const arrived = shown === stop && !fromSpace;
  const banner = here?.visible ? (here.banner ?? '') : '';
  const card = here && isCareerStop(here);
  const announcement =
    arrived && here?.visible && filled(stopLabel(here)) ? fillIn(ui.nowAt, stopLabel(here)) : '';
  const day = stops[0]!.sky;
  const dark = nightSky(day);
  const firstSky = {
    '--day-top': day.top,
    '--day-bottom': day.bottom,
    '--day-text': day.text,
    '--night-top': dark.top,
    '--night-bottom': dark.bottom,
    '--night-text': dark.text,
  };
  return (
    <main
      ref={root}
      className={`ride ${fromSpace ? 'from-space' : ''} ${state}`}
      style={firstSky as CSSProperties}
    >
      <div ref={sky} className="sky" />
      <p
        className={`banner ${arrived && filled(banner) ? '' : 'out'}`}
        style={{ '--letters': Math.max(1, banner.length) } as CSSProperties}
        {...(shown === null ? {} : mark(`stops.${shown}.banner`))}
      >
        {banner}
      </p>
      <div className="ocean" />
      <canvas
        ref={canvas}
        role="img"
        aria-label={ui.sceneDescription}
        data-stop={stop === null ? '' : stops[stop]!.id}
      />

      <section className={`intro ${fromSpace ? '' : 'off'}`}>
        <h1 {...mark('person.name')}>{person.name}</h1>
        <p {...mark('person.tagline')}>{person.tagline}</p>
        <div className="actions">
          <button
            className="go start"
            disabled={state === 'loading'}
            onClick={start}
            {...mark(state === 'loading' ? 'ui.loading' : started ? 'ui.keepRiding' : 'ui.start')}
          >
            {state === 'loading' ? ui.loading : started ? ui.keepRiding : ui.start}
          </button>
          <a className="btn" href="/resume" onClick={openResume} {...mark('ui.readResume')}>
            {ui.readResume}
          </a>
        </div>
      </section>

      <header className="site-header">
        <button className="who" onClick={showPlanet} {...mark('person.name')}>
          {person.name}
        </button>
        {links}
      </header>

      <section className="controls" aria-label={ui.timelineLabel}>
        <div className={`card ${arrived && card ? '' : 'out'}`}>
          {shown !== null && <CardView content={content} stop={shown} onResume={openResume} />}
        </div>
        <Timeline
          content={content}
          stop={stop ?? -1}
          riding={riding}
          onGo={(index) => ride.current?.go(index)}
          onMap={showPlanet}
          onToggle={() => ride.current?.toggleAuto()}
          fillRef={fill}
          playRef={play}
        />
      </section>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <ResumeDialog content={content} open={resumeOpen} onClose={() => setResumeOpen(false)} />
    </main>
  );
}

/** Whether there is more to see in the direction of the wheel. */
function canScroll(el: Element | null | undefined, deltaY: number) {
  if (!el || !deltaY) return false;
  // Browsers round these numbers, so the end may be a pixel away.
  return deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
}

/** Follows a value a moment later, so the old card can leave before the new one arrives. */
function useDelayed<T>(value: T, ms: number) {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setDelayed(value), calm ? 0 : ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return delayed;
}
