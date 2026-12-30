'use client';

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { nightSky } from '@/content/color';
import type { SiteContent } from '@/content/schema';
import { fillIn, filled, isCareerStop, stopLabel } from '@/content/view';
import type { Paint } from '@/scene/ride';
import { CardView } from './CardView';
import { CopyEmail } from './CopyEmail';
import { GitHubLink } from './GitHubLink';
import { Hint, useHints } from './Hint';
import { useMark } from './edit-context';
import { PreloadRide } from './PreloadRide';
import { ResumeBody } from './Resume';
import { ResumeDialog } from './ResumeDialog';
import { ThemeToggle, useNight } from './ThemeToggle';
import { Timeline } from './Timeline';
import { useHands } from './use-hands';
import { usePlanetFrame } from './use-planet-frame';
import { useRide } from './use-ride';
import { ZoomButtons } from './ZoomButtons';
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
  /** Something lies over the site, so it stands still and cannot be used. */
  resting?: boolean;
}

/** The time a card takes to leave before the next one enters. It matches the CSS. */
const SWAP_MS = 380;
/** How far a finger may slip off the globe button and still press it. */
const SLIP = 24;
/** The time the planet takes to appear. It matches the CSS. */
const APPEAR_MS = 300;

export function Site({ content, onReady, onSign, resting = false }: Props) {
  const mark = useMark();
  const { person, ui, stops } = content;
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const planet = useRef<HTMLDivElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const toStartButton = useRef(false);
  const play = useRef<HTMLButtonElement>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [sliding, setSliding] = useState(false);

  // Sky and progress change on every frame of the ride, so they skip React.
  const onPaint = ({ top, bottom, text, progress }: Paint) => {
    if (sky.current) sky.current.style.background = `linear-gradient(${top}, ${bottom} 74%)`;
    root.current?.style.setProperty('--ink', text);
    track.current?.style.setProperty('--at', `${progress * 100}%`);
  };
  const night = useNight();
  const hints = useHints();
  const { ride, state, stop, riding, fromSpace, zoom, home } = useRide({
    canvas,
    planet,
    content,
    night,
    onPaint,
    onSign,
    onTurning: hints.onTurning,
    onTap: hints.onTap,
  });
  const shown = useDelayed(stop, SWAP_MS);
  const showing = state === 'growing' || state === 'ready';
  const appeared = useDelayed(showing, APPEAR_MS);

  useEffect(() => {
    if (state === 'loading' || state === 'growing') return;
    onReady?.({
      go(index) {
        ride.current?.go(index);
        ride.current?.setAuto(false);
      },
      showPlanet: () => ride.current?.showPlanet(),
      showResume: setResumeOpen,
    });
  }, [state, ride, onReady]);
  const paused = resumeOpen || resting;
  // The state is here because there may not have been a ride to pause yet.
  useEffect(() => ride.current?.setPaused(paused), [paused, state, ride]);

  const start = () => {
    ride.current?.start();
    // The Start button is about to disappear. Keyboard focus moves to the control that replaces it.
    requestAnimationFrame(() => play.current?.focus({ preventScroll: true }));
  };
  const showPlanet = () => ride.current?.showPlanet();
  const startOver = (e: MouseEvent) => {
    // The button disappears with this. A press on the keyboard goes on from the Start button, once that is back.
    toStartButton.current = !e.detail;
    ride.current?.reset();
  };
  // A browser drops the click when the finger slips, or when it was swiping a moment ago. It always says when the
  // finger lifts. If the click comes as well, there is nothing left to do for it.
  const liftOff = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = e;
    if (x > left - SLIP && x < right + SLIP && y > top - SLIP && y < bottom + SLIP) ride.current?.reset();
  };
  useEffect(() => {
    if (!home || zoom !== 'whole' || !toStartButton.current) return;
    toStartButton.current = false;
    startButton.current?.focus({ preventScroll: true });
  }, [home, zoom]);
  const openResume = (e: MouseEvent) => {
    // A new tab or window still gets the résumé page.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setResumeOpen(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || paused || state !== 'ready') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      // He rides to the left, so left is forward.
      const direction = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : null;
      if (direction) ride.current?.goBy(direction);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, state, ride]);

  useHands(root, ride, state === 'ready');
  usePlanetFrame(planet, ride, showing);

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
      <GitHubLink person={person} ui={ui} />
      <ThemeToggle ui={ui} />
    </>
  );

  if (state === 'failed')
    return (
      <main className="no-3d" inert={resting}>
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
  const setOff = started ? 'keepRiding' : 'start';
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
      className={`ride ${fromSpace ? 'from-space' : ''} ${fromSpace && zoom !== 'whole' ? 'zoomed' : ''} ${state}`}
      style={firstSky as CSSProperties}
      inert={resting}
    >
      <div ref={sky} className="sky" />
      <p
        className={`banner ${arrived && filled(banner) ? '' : 'out'}`}
        style={{ '--letters': Math.max(1, banner.length) } as CSSProperties}
        {...(shown === null ? {} : mark(`stops.${shown}.banner`))}
      >
        {banner}
      </p>
      <canvas
        ref={canvas}
        role="img"
        aria-label={ui.sceneDescription}
        data-stop={stop === null ? '' : stops[stop]!.id}
      />

      <section
        className={`intro ${fromSpace ? '' : 'off'}`}
        style={{ '--letters': person.name.length } as CSSProperties}
      >
        <div className="words">
          <h1 {...mark('person.name')}>{person.name}</h1>
          <p {...mark('person.tagline')}>{person.tagline}</p>
        </div>
        <div ref={planet} className="planet">
          {!appeared && <div className="ocean" />}
        </div>
        <Hint
          ui={ui}
          ride={ride}
          hints={hints}
          active={state === 'ready' && fromSpace && zoom === 'whole' && !resumeOpen}
        />
        <div className="actions">
          <button
            ref={startButton}
            className="go start"
            disabled={state !== 'ready'}
            onClick={start}
            {...mark(state === 'ready' ? `ui.${setOff}` : 'ui.loading')}
          >
            {state === 'ready' ? ui[setOff] : ui.loading}
          </button>
          <a className="btn" href="/resume" onClick={openResume} {...mark('ui.readResume')}>
            {ui.readResume}
          </a>
        </div>
        <ZoomButtons ui={ui} zoom={zoom} onZoom={(times) => ride.current?.zoomBy(times)} />
      </section>

      <header className="site-header">
        {/* It is taken out of the page, not faded out. An iPhone went on showing the button after a fade. */}
        {!home && (
          <button
            className="home"
            aria-label={ui.startOver}
            title={ui.startOver}
            onClick={startOver}
            onPointerUp={liftOff}
            {...mark('ui.startOver')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8.8" />
              <path d="M3.2 12h17.6M12 3.2c-5 5-5 12.6 0 17.6M12 3.2c5 5 5 12.6 0 17.6" />
            </svg>
          </button>
        )}
        {links}
      </header>

      <section className="controls" aria-label={ui.timelineLabel}>
        <div className={`card ${arrived && card && !sliding ? '' : 'out'}`}>
          {shown !== null && <CardView content={content} stop={shown} onResume={openResume} />}
        </div>
        <Timeline
          content={content}
          stop={stop ?? -1}
          riding={riding}
          onGo={(index) => ride.current?.go(index)}
          onSlide={(at) => {
            setSliding(at !== null);
            ride.current?.slide(at);
          }}
          onMap={showPlanet}
          onToggle={() => ride.current?.toggleAuto()}
          trackRef={track}
          playRef={play}
        />
      </section>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <ResumeDialog content={content} open={resumeOpen} onClose={() => setResumeOpen(false)} />
      <PreloadRide />
    </main>
  );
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
