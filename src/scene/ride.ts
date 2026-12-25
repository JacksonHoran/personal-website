import * as THREE from 'three';
import { nightSky, type Sky } from '@/content/color';
import type { SiteContent } from '@/content/schema';
import { STOP_IDS } from '@/content/stops';
import { careerStops } from '@/content/view';
import { Globe, gripAt } from './globe';
import { Swipe, Trail } from './hands';
import { Heavens, SKY } from './heavens';
import { Kit, WHITE, box, forgetShapes } from './kit';
import { buildLand } from './land';
import { INK, PAINT, uNight, uPixel, uTime } from './materials';
import { TAU, clamp, lerp, smooth, vec } from './math';
import { buildFarSide, buildOcean } from './beyond';
import { isDry } from './beyond/islands';
import { buildPlaces } from './places';
import { ARC, GAP, LAST, N, R, SPOTS, STRETCHES, WEST, stopAtStretch } from './planet';
import { buildPlants } from './plants';
import { QualityGovernor, type QualityStep } from './quality';
import { Rider } from './rider';
import type { Fonts } from './signs';
import { Stage } from './stage';

export interface Paint extends Sky {
  /** How far along the timeline he is, from 0 to 1. */
  progress: number;
}

/** How close the camera is while the planet is in view. */
export type Zoom = 'whole' | 'closer' | 'closest';

export interface RideEvents {
  /** The nearest stop changed. The number is a position in the list of stops. Before he sets off there is none. */
  onStop(stop: number | null): void;
  onAutoChange(riding: boolean): void;
  /** The camera is heading out to the whole planet, or down to the road. */
  onView(planet: boolean): void;
  /** The visitor started to turn the whole planet, or it came to rest again. */
  onTurning(turning: boolean): void;
  /** The visitor tapped something while the whole planet was in view. */
  onTap(): void;
  onZoom(zoom: Zoom): void;
  /** The visitor left the view that the page opens with, or is on the way back to it. */
  onHome(home: boolean): void;
  /** Called only when a color or the progress changed since the last frame. */
  onPaint(paint: Paint): void;
  /** A sign was clicked. The editor uses this to open its field. */
  onSign?(field: string): void;
}

/** A part of the picture, in pixels from its top left corner. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RideOptions extends RideEvents {
  /** The bare planet can be shown. The landmarks grow on it while the rest is being built. */
  onFirstLook(ride: Ride): void;
  canvas: HTMLCanvasElement;
  content: SiteContent;
  fonts: Fonts;
  calm: boolean;
  night: boolean;
  signal: AbortSignal;
}

const CRUISE = 1.8;
const STROLL = 0.36;
/** How quickly he stops pedalling, and how quickly the road catches up with the wheel. */
const FRICTION = 1.9;
const GLIDE = 12;
/** The fastest he goes after a push, and for the wheel. */
const TOP_SPEED = 26;
const TOP_SCROLL_SPEED = 40;
/** How quickly he catches up with a finger on the timeline, and the fastest he goes to do so. */
const SLIDE = { ease: 11, most: 120 };
/** How quickly everything goes back to how the page opens, and how far the planet is turned there. */
const HOMING = 2.6;
const FIRST_SPIN = -0.4;
/** The furthest the wheel can get ahead of him, so he stops soon after it does. */
const MOST_OWED = 12;
const FIELD_OF_VIEW = 30;
const HALF_VIEW = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
/** The whole planet never gets smaller than this many pixels, however little room the page leaves for it. */
const SMALLEST = 40;
/** Three.js divides light by pi. The scene was lit before it did. */
const LIGHT = Math.PI;

const DAYLIGHT = {
  direct: new THREE.Color('#fff6e4').multiplyScalar(0.72 * LIGHT),
  above: new THREE.Color('#ffffff').multiplyScalar(0.42 * LIGHT),
  below: new THREE.Color('#cfe3ff').multiplyScalar(0.42 * LIGHT),
};
const MOONLIGHT: typeof DAYLIGHT = {
  direct: new THREE.Color('#b4c4ff').multiplyScalar(0.38 * LIGHT),
  above: new THREE.Color('#8fa4ff').multiplyScalar(0.3 * LIGHT),
  below: new THREE.Color('#4a5cae').multiplyScalar(0.3 * LIGHT),
};

const DUSK_SECONDS = 1.6;

/** How far the camera stays from the ground when it is as close as it gets, and how far it leans back there. */
const CLOSEST = 15;
const TILT = 0.75;
/** How quickly a press on a zoom button is carried out. */
const ZOOMING = 7;
/** Fingers can stretch the zoom a little past its ends. It springs back when they let go. */
const STRETCH = 0.07;
const RESISTANCE = 0.25;
/** Where the light comes from on the road, and where it comes from close to the planet. */
const LIGHT_ON_ROAD = { from: vec(-11, R + 17, 15), to: vec(0, R - 2, -1), above: vec(0, 1, 0) };
const LIGHT_CLOSE: typeof LIGHT_ON_ROAD = {
  from: vec(-11, -15, R + 17),
  to: vec(0, 0, R - 2),
  above: vec(0, 0, 1),
};

const SLICE_MS = 5;

/**
 * Lets the browser handle clicks and draw before the next bit of work. A timer would do as well, but browsers make
 * each one wait 4 ms, which adds up to almost as much as the work. `scheduler.yield` goes the other way. It comes
 * back before anything else gets a turn, and then the planet is not drawn until everything on it is built.
 */
const breathe = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

/**
 * Runs a long job a few milliseconds at a time and lets the browser do its own work in between. It says how long
 * both took.
 */
async function inSlices(
  job: Generator<void>,
  signal: AbortSignal,
  onSlice?: (worked: number, waited: number) => void,
) {
  let start = performance.now();
  while (!job.next().done) {
    const pause = performance.now();
    if (pause - start < SLICE_MS) continue;
    await breathe();
    signal.throwIfAborted();
    const end = performance.now();
    onSlice?.(pause - start, end - pause);
    start = end;
  }
}

/**
 * One of each kind of thing that is only built later: signs, and shapes drawn many at a time, with and without
 * colors of their own. Nobody ever sees these.
 */
function samples() {
  const shape = new Kit().add(box(1, 1, 1), WHITE).geometry();
  const colored = new THREE.InstancedMesh(shape, PAINT, 1);
  colored.setColorAt(0, new THREE.Color());
  const plain = new THREE.InstancedMesh(shape, PAINT, 1);
  colored.receiveShadow = plain.receiveShadow = true;
  const sign = new THREE.MeshBasicMaterial({ map: new THREE.Texture(), transparent: true });
  return new THREE.Group().add(
    colored,
    plain,
    new THREE.InstancedMesh(shape, INK, 1),
    new THREE.Mesh(shape, sign),
  );
}

/** The ride: camera, autopilot, sky and input. It knows nothing about the page around it. */
export class Ride {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 3, SKY + 100);
  /** By night this is the moon. */
  private readonly sunlight = new THREE.DirectionalLight();
  private readonly skylight = new THREE.HemisphereLight();
  private readonly heavens = new Heavens();
  private readonly rider = new Rider();
  private readonly globe: Globe;
  private readonly stage: Stage;
  private readonly quality: QualityGovernor;
  private readonly calm: boolean;
  private readonly events: RideEvents;
  private readonly canvas: HTMLCanvasElement;
  private readonly cleanUp = new AbortController();
  private readonly resizing: ResizeObserver;

  private career: number[] = [];
  private palette: Record<'day' | 'night', Record<keyof Sky, THREE.Color>>[] = [];

  /** Distance ridden along the road. It keeps counting past a full lap. */
  private position = 0;
  private velocity = 0;
  private goal: number | null = null;
  /** How much of a hurry he is in to get to the goal. Without any he rides there at his own pace. */
  private hurry = 0;
  /** Where that finger is, from 0 at the first dot to 1 at the last. */
  private slid: number | null = null;
  /** How far the timeline is ahead of him. It stays under the finger, and then waits for him to catch up. */
  private ahead = 0;
  private auto = false;
  private started = false;
  private paused = false;
  /** He just set off from the last stop, so arriving there must not stop him at once. */
  private leaving = false;
  private stop = -1;
  /** 1 shows the whole planet, 0 is down on the road. */
  private distance = 1;
  private distanceGoal = 1;
  /** 1 is night, 0 is day. */
  private night = 0;
  private nightGoal = 0;
  private spin = FIRST_SPIN;
  private lean = 0;
  private leanGoal = 0;
  /** How much the planet turns by itself. It waits while someone holds it, and then slowly starts again. */
  private drift = 1;
  private turning = false;
  /** 0 shows the whole planet, 1 is as close as the camera gets to it. */
  private zoom = 0;
  private zoomGoal = 0;
  /** The spot of the window that stays where it is while the zoom changes. Without one it is the middle. */
  private zoomSpot: { x: number; y: number } | null = null;
  /** The landmark that moves to the middle while the camera comes closer. */
  private zoomSight: THREE.Object3D | null = null;
  private announcedZoom: Zoom = 'whole';
  /** Everything is still on its way back to the view that the page opens with. */
  private homing = false;
  /** How far the camera is from what it looks at. */
  private away = 1;
  /** The finger or mouse that moves the scene, and where it was last. */
  private hand: { x: number; y: number; swipe: Swipe; trail: Trail } | null = null;
  private wheel = new Swipe();
  /** Distance the visitor asked for and he has not ridden yet. */
  private owed = 0;

  private width = 1;
  private height = 1;
  /** Where the page wants the whole planet. Without a wish it fills the picture. */
  private planetFrame: Frame | null = null;
  /** Which landmark shows itself off next. */
  private turnToShow = 0;
  private frameRequest = 0;
  private lastFrame = 0;
  private painted = '';
  /** How much night the lights were last set for. */
  private lightedFor = -1;
  private held = false;
  /** What is left to build behind the planet. Nobody has to wait for it. */
  private farSide: Generator<void> | null = null;
  /** Milliseconds until that work starts. The page finishes loading first. */
  private settling = 900;

  /** Milliseconds that may go into drawing while the rest is still being built. See `create`. */
  private toDraw = 0;

  /**
   * Builds the scene in short slices, so the page stays responsive while it loads. The planet comes first and is
   * shown as soon as the graphics card is ready for it, and everything else grows on it.
   */
  static async create(options: RideOptions) {
    const { signal } = options;
    await breathe();
    const ride = new Ride(options);
    const { renderer, scene, camera, stage } = ride;
    let firstLook: Promise<void> | undefined;
    try {
      await breathe();
      await inSlices(ride.buildPlanet(), signal);
      firstLook = renderer.compileAsync(scene, camera).then(() => {
        if (signal.aborted) return;
        ride.resize();
        options.onFirstLook(ride);
        ride.toDraw = 0;
        ride.listen();
        ride.resume();
      });
      // Drawing gets half as much time as building. Otherwise a slow device would hardly do anything but draw.
      await inSlices(ride.buildRest(), signal, (worked, waited) => {
        ride.toDraw = Math.min(ride.toDraw + worked / 2 - waited, 50);
      });
      await firstLook;
      signal.throwIfAborted();
      stage.opening = false;
      ride.toDraw = Infinity;
      return ride;
    } catch (error) {
      // The graphics card may still be busy with what is about to go.
      await firstLook?.catch(() => {});
      ride.dispose();
      throw error;
    }
  }

  private constructor({ canvas, content, fonts, calm, night, ...events }: RideOptions) {
    this.canvas = canvas;
    this.calm = calm;
    this.globe = new Globe(calm);
    this.events = events;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.stage = new Stage(content, fonts, calm);
    this.stage.opening = true;
    this.night = this.nightGoal = night ? 1 : 0;
    this.quality = new QualityGovernor((step) => this.applyQuality(step));
    this.resizing = new ResizeObserver(() => this.resize());
    this.setContent(content);
  }

  private *buildPlanet() {
    const { sunlight, skylight, stage, scene, globe } = this;
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunlight.shadow.camera, { left: -17, right: 17, top: 13, bottom: -11, near: 2, far: 60 });
    sunlight.shadow.bias = -0.0005;
    sunlight.shadow.normalBias = 0.045;
    globe.object.add(stage.world, stage.clouds, this.rider.object);
    scene.add(globe.object, skylight, sunlight, sunlight.target, this.heavens.object);
    this.rider.object.traverse((o) => {
      if (o instanceof THREE.Mesh) stage.picks.push({ object: o, hit: () => this.rider.jump() });
    });
    // The graphics card prepares for each kind of material by itself, while the rest of this goes on.
    this.renderer.compile(scene, this.camera);
    yield;
    yield* buildLand(stage);
  }

  private *buildRest() {
    const { stage } = this;
    this.renderer.compile(samples(), this.camera, this.scene);
    yield;
    yield* buildPlaces(stage);
    yield* buildPlants(stage);
    yield* buildOcean(stage);
    this.farSide = buildFarSide(stage);
  }

  // --- what the page can ask for

  /** Applies new words and colors without rebuilding anything. */
  setContent(content: SiteContent) {
    this.career = careerStops(content);
    this.palette = STRETCHES.map((id) => {
      const { sky } = content.stops[STOP_IDS.indexOf(id)]!;
      const colors = ({ top, bottom, text }: Sky) => ({
        top: new THREE.Color(top),
        bottom: new THREE.Color(bottom),
        text: new THREE.Color(text),
      });
      return { day: colors(sky), night: colors(nightSky(sky)) };
    });
    this.stage.setText(content);
    this.painted = '';
  }

  /** Swoops down to the rider and sets off. */
  start() {
    this.setView(0);
    this.started = true;
    if (!this.calm) this.setOff();
  }

  showPlanet() {
    this.setView(1);
    this.zoomGoal = 0;
    this.zoomSpot = this.zoomSight = null;
  }

  /** Brings back the view that the page opens with, wherever the visitor has got to. */
  reset() {
    this.takeOver();
    this.showPlanet();
    this.globe.stop();
    this.hand = this.slid = null;
    this.owed = this.velocity = this.drift = 0;
    // The first stop again, the short way round.
    this.goal = Math.round(this.position / ARC) * ARC;
    this.hurry = HOMING;
    if (this.calm) this.position = this.goal;
    this.rider.faceForward();
    this.started = false;
    this.stop = -1;
    this.events.onStop(null);
    this.setHome(true);
  }

  /** Says it every time, so the page can never go on believing something else. */
  private setHome(home: boolean) {
    this.homing = home;
    this.events.onHome(home);
  }

  /** The planet fills the picture, and can be turned and zoomed. */
  get onPlanet() {
    return this.distanceGoal > 0;
  }

  /** Makes the planet this many times larger. A spot of the window stays where it is, if there is one. */
  zoomBy(times: number, spot?: { x: number; y: number }) {
    if (!this.onPlanet) return;
    this.globe.stop();
    const goal = clamp(this.zoomGoal + this.zoomFor(times), 0, 1);
    if (goal === this.zoomGoal) return;
    this.setHome(false);
    this.zoomGoal = goal;
    this.zoomSpot = spot ?? null;
    this.zoomSight = !spot && times > 1 ? this.nearestSight() : null;
  }

  /** The landmark closest to the middle of the picture. The middle itself is often nothing but water. */
  private nearestSight() {
    const { camera, stage } = this;
    const viewer = camera.position.clone().normalize();
    let nearest = Infinity;
    let sight: THREE.Object3D | null = null;
    for (const { object } of stage.picks) {
      const at = object.getWorldPosition(vec());
      // Whatever flies or swims would only lead away from the sights.
      const flies = at.length() > R + 4;
      if (flies || !this.shows(object) || !isDry(stage.world.worldToLocal(at.clone()).normalize())) continue;
      if (at.clone().normalize().dot(viewer) < 0.4) continue;
      const { x, y } = at.project(camera);
      const off = Math.hypot(x * camera.aspect, y);
      if (off >= nearest || Math.max(Math.abs(x), Math.abs(y)) > 0.9) continue;
      nearest = off;
      sight = object;
    }
    return sight;
  }

  /** Rides to a stop, forward or back. */
  go(stop: number) {
    if (this.started) this.setView(0);
    else this.start();
    const { along } = this;
    const spot = SPOTS[stop]!;
    // Past the last stop, the first ones are just ahead. He need not go all the way back for them.
    const ahead = along > LAST && along - spot > N / 2;
    this.goal = this.position + (spot - along + (ahead ? N : 0)) * GAP;
    this.owed = 0;
    this.hurry = 0;
    if (this.calm) this.position = this.goal;
    if (SPOTS[stop] === LAST) this.setAuto(false);
  }

  /** Rides to the next or the previous career stop. */
  goBy(direction: 1 | -1) {
    if (!this.started || this.distanceGoal) return;
    // The goal may be some laps away. All the spots are whole or half stretches.
    const from = this.goal === null ? this.along : lap(Math.round((this.goal / GAP) * 2) / 2);
    const stops = direction > 0 ? this.career : [...this.career].reverse();
    const to = stops.find((s) => (SPOTS[s]! - from) * direction > 0.1);
    if (to !== undefined) this.go(to);
  }

  /** Follows a finger along the timeline, from 0 to 1. Without one he rolls on to the closest dot. */
  slide(at: number | null) {
    const gaps = this.career.length - 1;
    if (gaps < 1 || (at ?? this.slid) === null) return;
    if (this.slid === null) {
      this.takeOver();
      // Past the last dot he is on his way to the first one, and the timeline shows him there.
      this.position = (this.along > LAST + 0.5 ? this.along - N : this.along) * GAP;
      this.velocity = this.owed = 0;
    }
    this.goal = this.roadAt(at ?? Math.round(this.slid! * gaps) / gaps) * GAP;
    this.hurry = SLIDE.ease;
    this.slid = at;
    if (this.calm) this.position = this.goal;
  }

  /** Switches the autopilot without touching anything else. */
  setAuto(auto: boolean) {
    if (auto === this.auto) return;
    this.auto = auto;
    this.events.onAutoChange(auto);
  }

  toggleAuto() {
    if (this.auto) return this.setAuto(false);
    this.goal = null;
    this.setOff();
  }

  /** Hands over to the autopilot. From the last stop he goes on to the first one. */
  private setOff() {
    if (Math.abs(this.along - LAST) < 0.2) {
      this.position += 0.02;
      this.leaving = true;
    }
    this.setAuto(true);
  }

  /** Turns day into night, or back. */
  setNight(night: boolean) {
    this.nightGoal = night ? 1 : 0;
  }

  /** Fits the whole planet into a part of the picture, so nothing on the page has to cover it. */
  setPlanetFrame(frame: Frame) {
    this.planetFrame = frame;
  }

  /** Sways the whole planet a little, as an invitation to turn it. */
  sway() {
    if (this.distanceGoal) this.globe.beckon();
  }

  /** Lets one of the landmarks in view show what a tap does. Returns where that is in the picture. */
  showOff(): { x: number; y: number } | null {
    const { camera, stage, width, height } = this;
    // While the camera is still on its way out, nothing stays in one spot of the picture.
    if (!this.distanceGoal || this.distance < 0.98 || this.calm) return null;
    const viewer = origin.clone().add(camera.position).normalize();
    const spot = ({ object }: { object: THREE.Object3D }) => object.getWorldPosition(vec());
    const facing = stage.tricks.filter((s) => this.shows(s.object) && spot(s).normalize().dot(viewer) > 0.4);
    if (!facing.length) return null;
    const next = facing[this.turnToShow++ % facing.length]!;
    next.hit();
    const at = spot(next);
    at.setLength(at.length() + 1).project(camera);
    return { x: ((at.x + 1) / 2) * width, y: ((1 - at.y) / 2) * height };
  }

  /** Holds the ride while something covers it, such as the résumé. */
  setPaused(paused: boolean) {
    this.paused = paused;
  }

  dispose() {
    this.cleanUp.abort();
    this.resizing.disconnect();
    cancelAnimationFrame(this.frameRequest);
    this.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      o.geometry.dispose();
      const material = o.material as THREE.Material & { map?: THREE.Texture | null };
      material.map?.dispose();
      material.dispose();
    });
    this.sunlight.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // --- for tests and screenshots, which need the same picture every time

  /** Stops the clock and stands the rider at one point of the road, counted in stretches. */
  hold(stretch: number) {
    this.held = true;
    this.started = true;
    this.position = stretch * GAP;
    this.velocity = 0;
    this.owed = 0;
    this.goal = this.slid = null;
    this.ahead = 0;
    this.setView(0);
    this.distance = 0;
    this.zoom = this.zoomGoal = 0;
    this.spin = 0;
    this.globe.reset();
    this.stage.growUp();
    this.setAuto(false);
  }

  release() {
    this.held = false;
  }

  get info() {
    const { calls, triangles } = this.renderer.info.render;
    return {
      along: this.along,
      velocity: this.velocity,
      facing: this.rider.facing,
      riding: this.auto,
      turned: this.globe.tilt,
      zoom: this.zoom,
      calls,
      triangles,
      quality: this.quality.step,
    };
  }

  // --- one frame

  private get building() {
    return this.farSide !== null && this.distanceGoal > 0;
  }

  /** Moves the ride by dt seconds and draws it. */
  step(dt: number, t: number) {
    this.pose(dt, t);
    this.renderer.render(this.scene, this.camera);
  }

  /** Puts everything where it belongs. t is the time on the clock, which drives everything that sways. */
  private pose(dt: number, t: number) {
    uTime.value = this.calm ? 0 : t;
    const before = this.position;
    this.move(dt);
    // The ground stays where a finger holds it, even while he rides on. Before he has set off nobody sees him
    // ride, so the way back to the first stop must not turn it either.
    if (this.distanceGoal && !this.homing && (this.hand || !this.started))
      this.spin -= (WEST * (this.position - before)) / R;
    if (this.slid !== null) this.ahead = this.slid - this.progress;
    else this.ahead *= Math.abs(this.ahead) < 0.0005 ? 0 : Math.exp(-dt * SLIDE.ease);
    this.lightUp(dt);
    this.globe.update(dt, !this.distanceGoal || this.homing);
    if (this.globe.turning !== this.turning) this.events.onTurning((this.turning = this.globe.turning));
    this.drift = this.turning ? 0 : lerp(this.drift, 1, 1 - Math.exp(-dt * 0.7));
    const { world, clouds, ticks } = this.stage;
    // Close by, whatever the visitor is looking at must not slip away.
    if (this.homing) this.goHome(dt);
    else if (this.distanceGoal) this.spin -= this.calm ? 0 : dt * 0.06 * this.drift * (1 - this.closeness);
    else this.spin = lerp(this.spin, Math.round(this.spin / TAU) * TAU, 1 - Math.exp(-dt * 2.6));
    this.distance = lerp(this.distance, this.distanceGoal, 1 - Math.exp(-dt * 2.1));
    // Visitors who asked for less motion get a straight cut instead of a swoop.
    if (this.calm || Math.abs(this.distance - this.distanceGoal) < 0.0004) this.distance = this.distanceGoal;
    if (this.calm && !this.distanceGoal) this.spin = 0;
    if (!this.distance) this.zoom = this.zoomGoal = 0;
    world.rotation.z = (WEST * this.position) / R + this.spin;
    clouds.rotation.z = (WEST * this.position * 0.72) / R + this.spin + (this.calm ? 0 : t * 0.006);
    this.rider.update(this.velocity, dt, t, this.calm);
    for (const tick of ticks) tick(dt, t);
    if (this.distance > 0.02) {
      world.updateWorldMatrix(true, false);
      const viewer = world.worldToLocal(spare.copy(this.camera.position)).normalize();
      this.stage.showNearSide(world.rotation.z, viewer);
    } else this.stage.showNearSide(world.rotation.z, null);
    this.canvas.dataset.facing = this.rider.facing;
    if (this.started) this.announceStop();
    this.paint();
    this.zoomIn(dt);
    this.aimCamera(dt);
  }

  /** Turns the planet back to where it was when the page opened. The globe and the zoom see to themselves. */
  private goHome(dt: number) {
    const goal = FIRST_SPIN + Math.round((this.spin - FIRST_SPIN) / TAU) * TAU;
    this.spin = lerp(this.spin, goal, this.calm ? 1 : 1 - Math.exp(-dt * HOMING));
    this.drift = 0;
    const left =
      Math.abs(this.spin - goal) +
      this.globe.tilt +
      Math.abs((this.goal ?? this.position) - this.position) / R;
    if (left < 0.01) this.homing = false;
  }

  /** Brings the camera closer, or further away, a little in every frame. */
  private zoomIn(dt: number) {
    const { zoomGoal, zoomSpot, zoomSight } = this;
    // On the way out the page waits for the camera, so nothing it hides or shows gets in the way.
    const whole = Math.max(this.zoom, zoomGoal) < 0.03;
    const zoom = whole ? 'whole' : zoomGoal > 0.97 ? 'closest' : 'closer';
    if (zoom !== this.announcedZoom) this.events.onZoom((this.announcedZoom = zoom));
    if (this.zoom === zoomGoal) return;
    const before = zoomSpot && this.groundAt(zoomSpot);
    const left = 1 - this.zoom;
    this.zoom = lerp(this.zoom, zoomGoal, this.calm ? 1 : 1 - Math.exp(-dt * ZOOMING));
    if (Math.abs(this.zoom - zoomGoal) < 0.001) this.zoom = zoomGoal;
    this.aimCamera(0);
    const after = before && zoomSpot && this.groundAt(zoomSpot);
    if (after) this.globe.bring(before, after);
    if (!zoomSight) return;
    // It arrives in the middle when the camera is as close as it gets.
    const from = zoomSight.getWorldPosition(vec()).normalize();
    const way = from.angleTo(FRONT) * clamp((left - (1 - this.zoom)) / left, 0, 1);
    this.globe.bring(from, from.clone().applyAxisAngle(spare.crossVectors(from, FRONT).normalize(), way));
  }

  /** How much of the zoom makes the planet this many times larger. */
  private zoomFor(times: number) {
    return Math.log(times) / Math.log((this.farthest - R) / CLOSEST);
  }

  /** The same as the zoom, but it starts and ends gently. The view changes its angle along with it. */
  private get closeness() {
    return smooth(0, 1, this.zoom);
  }

  /** Where he is, in stretches from 0 up to N. */
  private get along() {
    return lap(this.position / GAP);
  }

  private get nearestStop() {
    return stopAtStretch(Math.round(this.along));
  }

  private setView(distance: 0 | 1) {
    if (distance === this.distanceGoal) return;
    this.distanceGoal = distance;
    if (!distance) this.setHome(false);
    this.events.onView(distance === 1);
  }

  private move(dt: number) {
    const along = this.along;
    if (this.goal !== null && this.hurry) {
      const left = this.goal - this.position;
      const most = SLIDE.most * dt;
      const step = clamp(left * (1 - Math.exp(-dt * this.hurry)), -most, most);
      this.position += step;
      // The last bit to the dot is no reason to turn round. Neither is the way back to the start.
      const rides = this.started && (this.slid !== null || Math.abs(left) > GAP);
      this.velocity = rides && dt ? clamp(step / dt, -TOP_SCROLL_SPEED, TOP_SCROLL_SPEED) : 0;
      if (Math.abs(left) < 0.02) {
        this.position = this.goal;
        this.goal = null;
        this.velocity = 0;
      }
      return;
    }
    if (this.goal !== null) {
      const left = this.goal - this.position;
      const limit = 9 + Math.abs(left) * 0.35;
      this.velocity = lerp(this.velocity, clamp(left * 1.5, -limit, limit), 1 - Math.exp(-dt * 5));
      if (Math.abs(left) < 0.02) {
        this.position = this.goal;
        this.goal = null;
        this.velocity = 0;
      }
    } else if (this.hand || this.owed) {
      // A finger moves the road exactly as far as it moves itself. The wheel jumps, so its jumps are evened out.
      const exact = this.hand || this.calm || Math.abs(this.owed) < 0.002;
      const most = TOP_SCROLL_SPEED * dt;
      const step = exact ? this.owed : clamp(this.owed * (1 - Math.exp(-dt * GLIDE)), -most, most);
      this.owed -= step;
      this.position += step;
      this.velocity = dt ? step / dt : 0;
      return;
    } else if (this.auto && this.started && !this.distanceGoal && !this.paused) {
      const stop = this.nearestStop;
      const away = Math.abs(along - SPOTS[stop]!) * GAP;
      const speed = this.career.includes(stop) ? lerp(STROLL, CRUISE, smooth(0.7, 3.2, away)) : CRUISE;
      this.velocity = lerp(this.velocity, speed, 1 - Math.exp(-dt * 1.6));
      const fromEnd = Math.abs(along - LAST) * GAP;
      if (!this.leaving && fromEnd < 0.12) this.setAuto(false);
      if (this.leaving && fromEnd > 0.6) this.leaving = false;
    } else {
      // For visitors who asked for less motion, nothing rolls on.
      this.velocity *= this.calm ? 0 : Math.exp(-dt * FRICTION);
    }
    this.position += this.velocity * dt;
  }

  private announceStop() {
    const stop = this.nearestStop;
    if (stop === this.stop) return;
    this.stop = stop;
    this.events.onStop(stop);
  }

  /** How far the timeline is filled. Each gap between dots covers however much road lies between them. */
  private get progress() {
    const { career, along } = this;
    if (career.length < 2 || along > LAST + 0.5) return 0;
    for (let k = 0; k < career.length - 1; k++) {
      const from = SPOTS[career[k]!]!;
      const to = SPOTS[career[k + 1]!]!;
      if (along <= to) return clamp((k + (along - from) / (to - from)) / (career.length - 1), 0, 1);
    }
    return 1;
  }

  /** The other way round: the stretch of road that belongs to a place on the timeline. */
  private roadAt(progress: number) {
    const at = progress * (this.career.length - 1);
    const k = Math.min(Math.floor(at), this.career.length - 2);
    return lerp(SPOTS[this.career[k]!]!, SPOTS[this.career[k + 1]!]!, at - k);
  }

  /** Moves the lights toward day or night at a steady pace. */
  private lightUp(dt: number) {
    const change = this.calm ? 1 : dt / DUSK_SECONDS;
    this.night += clamp(this.nightGoal - this.night, -change, change);
    const night = smooth(0, 1, this.night);
    if (night === this.lightedFor) return;
    this.lightedFor = night;
    uNight.value = night;
    this.sunlight.color.lerpColors(DAYLIGHT.direct, MOONLIGHT.direct, night);
    this.skylight.color.lerpColors(DAYLIGHT.above, MOONLIGHT.above, night);
    this.skylight.groundColor.lerpColors(DAYLIGHT.below, MOONLIGHT.below, night);
    this.stage.setNight(night);
  }

  private paint() {
    const along = this.along;
    const from = this.palette[Math.floor(along)]!;
    const to = this.palette[(Math.floor(along) + 1) % N]!;
    const blend = smooth(0.28, 0.72, along % 1);
    const mix = (key: keyof Sky) => {
      tint.copy(from.day[key]).lerp(to.day[key], blend);
      dark.copy(from.night[key]).lerp(to.night[key], blend);
      return `#${tint.lerp(dark, uNight.value).getHexString()}`;
    };
    const paint = {
      top: mix('top'),
      bottom: mix('bottom'),
      text: mix('text'),
      progress: Math.round(clamp(this.progress + this.ahead, 0, 1) * 2000) / 2000,
    };
    const key = Object.values(paint).join();
    if (key === this.painted) return;
    this.painted = key;
    this.events.onPaint(paint);
  }

  /** A phone held upright. The camera stands further back there. */
  private get tall() {
    return this.width / this.height < 0.9;
  }

  /** How much road passes under one pixel at the rider. */
  private get roadPerPixel() {
    return (2 * HALF_VIEW * (this.tall ? 29.4 : 24.1)) / this.height;
  }

  /** The part of the picture that the whole planet has to fit into. */
  private get frameOnPage(): Frame {
    return this.planetFrame ?? { x: 0, y: 0, width: this.width, height: this.height };
  }

  /** How many pixels wide the whole planet is. */
  private get room() {
    const { width, height } = this.frameOnPage;
    return Math.max(SMALLEST, Math.min(width, height) * 0.98);
  }

  /** How far the camera is from the center when it shows the whole planet. */
  private get farthest() {
    return ((R + 7.4) / HALF_VIEW) * (this.height / this.room);
  }

  private aimCamera(dt: number) {
    const { camera, width, height, tall, sunlight, skylight, closeness, room } = this;
    this.lean = lerp(this.lean, this.leanGoal, 1 - Math.exp(-dt * 2.5));
    const aspect = width / height;
    const k = smooth(0, 1, this.distance);
    // On a phone held sideways the card covers the right half, so the rider moves to the middle of the left half.
    const aside = height <= 500 && aspect >= 1.25 ? width * 0.24 : 0;
    const frame = this.frameOnPage;
    // Close by, the planet fills the window, and the middle of the window is the middle of the view.
    const shiftX = lerp(aside, (width / 2 - (frame.x + frame.width / 2)) * (1 - closeness), k);
    const shiftY = lerp(0, (height / 2 - (frame.y + frame.height / 2)) * (1 - closeness), k);
    if (shiftX || shiftY) camera.setViewOffset(width, height, shiftX, shiftY, width, height);
    else if (camera.view?.enabled) camera.clearViewOffset();
    // It comes down over the side that faces the viewer, and leans back until the landmarks stand up.
    const above = CLOSEST * ((this.farthest - R) / CLOSEST) ** (1 - this.zoom);
    const tilt = TILT * closeness;
    const overPlanet = spare.set(0, -above * Math.sin(tilt), R + above * Math.cos(tilt));
    camera.position.set(this.lean * 1.6, R + 6.6, tall ? 29 : 23.5).lerp(overPlanet, k);
    // On the way down to the road it stays clear of the towers.
    if (camera.position.length() < R + 12) camera.position.setLength(R + 12);
    const lookAt = spare.set(this.lean * 0.3, R + (tall ? -0.6 : 0.55), 0);
    camera.lookAt(lookAt.lerp(seen.set(0, 0, R * closeness), k));
    this.away = camera.position.distanceTo(lookAt);
    uPixel.value =
      ((2 * HALF_VIEW) / height) * lerp(1.9, 1.2, k * (1 - closeness)) * (height < 560 ? 0.85 : 1);
    camera.updateMatrixWorld();
    // The light goes along, so the landmarks look the way they do from the road. The clouds make room.
    const along = k * closeness;
    sunlight.position.lerpVectors(LIGHT_ON_ROAD.from, LIGHT_CLOSE.from, along);
    sunlight.target.position.lerpVectors(LIGHT_ON_ROAD.to, LIGHT_CLOSE.to, along);
    skylight.position.lerpVectors(LIGHT_ON_ROAD.above, LIGHT_CLOSE.above, along);
    this.stage.clouds.scale.setScalar(1 + 0.5 * along);
    // An upright phone has no empty corner, so there the sun looks out from behind the planet.
    const beside = tall
      ? {
          x: ((frame.x + frame.width / 2 + room * 0.37) / width) * 2 - 1,
          y: 1 - ((frame.y + frame.height / 2 - room * 0.37) / height) * 2,
        }
      : { x: 0.8, y: 0.5 };
    this.heavens.update({ camera, distance: k, tall, beside, turn: this.stage.world.rotation.z });
  }

  // --- size and quality

  private resize() {
    // If the styles fail to load, the canvas takes its size from this very code. The limit stops it growing.
    this.width = Math.min(this.canvas.clientWidth, window.innerWidth) || 1;
    this.height = Math.min(this.canvas.clientHeight, window.innerHeight) || 1;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(this.quality.step.pixelRatio, window.devicePixelRatio || 1));
    this.renderer.setSize(this.width, this.height, false);
    this.heavens.setPixelRatio(this.renderer.getPixelRatio());
    // Resizing clears the canvas. Drawing again right away avoids a flash.
    if (this.lastFrame) this.renderer.render(this.scene, this.camera);
  }

  private applyQuality({ shadowSize, outlines }: QualityStep) {
    const { shadow } = this.sunlight;
    if (shadow.mapSize.x !== shadowSize) {
      shadow.mapSize.set(shadowSize, shadowSize);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.stage.showOutlines(outlines);
    this.resize();
  }

  private readonly frame = (now: number) => {
    this.frameRequest = requestAnimationFrame(this.frame);
    if (this.toDraw < 0) return;
    const ms = this.lastFrame ? now - this.lastFrame : 16;
    this.lastFrame = now;
    if (this.held) return;
    // Frames with building work in them say nothing about how fast this device draws.
    if (this.started && !this.building) this.quality.frame(ms);
    // One piece in every frame, and only from space. The ride never slows down for it.
    if (this.building && (this.settling -= ms) < 0 && this.farSide!.next().done) {
      this.farSide = null;
      forgetShapes();
    }
    this.stage.growUp(ms / 1000);
    this.step(Math.min(0.05, ms / 1000), now / 1000);
  };

  private resume() {
    cancelAnimationFrame(this.frameRequest);
    this.lastFrame = 0;
    if (!document.hidden) this.frameRequest = requestAnimationFrame(this.frame);
  }

  // --- hands on

  private listen() {
    const { canvas } = this;
    const { signal } = this.cleanUp;
    this.resizing.observe(canvas);
    document.addEventListener('visibilitychange', () => this.resume(), { signal });
  }

  /** Leans the camera toward the mouse. */
  look(x: number) {
    if (!this.calm) this.leanGoal = this.point(x, 0).x;
  }

  /** A hand on the scene stops whatever still rolls from the last push. Returns whether that was the planet. */
  press() {
    const rolled = this.globe.turning;
    this.globe.stop();
    this.zoomSpot = this.zoomSight = null;
    if (!this.auto && this.goal === null) this.owed = this.velocity = 0;
    return rolled;
  }

  /** The hand starts to move the scene. Positions are in the window, times are those of the events. */
  grab(x: number, y: number, time: number) {
    this.hand = { x, y, swipe: new Swipe(), trail: new Trail(time) };
    this.canvas.style.cursor = 'grabbing';
    if (!this.distanceGoal) return this.takeOver();
    this.setHome(false);
    this.globe.grab(this.rayAt(x, y), time);
  }

  pull(x: number, y: number, time: number) {
    const { hand } = this;
    if (!hand) return;
    const along = hand.swipe.read(x - hand.x, y - hand.y) * this.roadPerPixel;
    hand.x = x;
    hand.y = y;
    if (this.distanceGoal) return this.globe.pull(this.rayAt(x, y), time);
    this.goal = null;
    this.owed += along;
    hand.trail.add(spare.set(along, 0, 0), time);
  }

  /** Two fingers hold the planet by the spot between them. It grows as they part, and turns when they do. */
  pinch(x: number, y: number, times: number, twist: number, time: number) {
    if (!this.hand || !this.onPlanet) return;
    const step = this.zoomFor(times);
    const past = step > 0 ? this.zoom > 1 : this.zoom < 0;
    this.zoom = clamp(this.zoom + step * (past ? RESISTANCE : 1), -STRETCH, 1 + STRETCH);
    this.zoomGoal = this.zoom;
    this.aimCamera(0);
    this.globe.pull(this.rayAt(x, y), time, twist);
  }

  /** Lets the scene roll on as fast as the hand was going. */
  letGo(time: number) {
    const { hand } = this;
    if (!hand) return;
    this.hand = null;
    this.zoomGoal = clamp(this.zoomGoal, 0, 1);
    this.zoomSpot = this.zoomSight = null;
    this.canvas.style.cursor = '';
    this.globe.letGo(time);
    if (this.distanceGoal || this.goal !== null) return;
    this.position += this.owed;
    this.owed = 0;
    this.velocity = this.calm ? 0 : clamp(hand.trail.speed(time).x, -TOP_SPEED, TOP_SPEED);
  }

  /** Scrolling moves the scene the way it would move a page. A fresh scroll may pick a new direction. */
  scroll(deltaX: number, deltaY: number, fresh: boolean) {
    if (this.distanceGoal) {
      this.setHome(false);
      const radius = (this.height / 2) * (R / this.away / HALF_VIEW);
      this.globe.roll(-deltaX / radius, -deltaY / radius);
      return;
    }
    this.takeOver();
    if (fresh) this.wheel = new Swipe();
    const along = this.wheel.read(-deltaX, -deltaY) * this.roadPerPixel;
    this.owed = clamp(this.owed + along, -MOST_OWED, MOST_OWED);
  }

  /** The visitor rides now. The autopilot would only pull him away from what they are looking at. */
  private takeOver() {
    this.goal = null;
    this.setAuto(false);
  }

  tap(x: number, y: number) {
    // Whatever lies under the finger is only passing by.
    if (this.homing) return;
    this.rayAt(x, y);
    const { picks } = this.stage;
    const [first] = raycaster.intersectObjects(
      picks.map((p) => p.object).filter((o) => this.shows(o)),
      false,
    );
    const pick = first && picks.find((p) => p.object === first.object);
    if (!pick) return;
    const field: unknown = pick.object.userData.field;
    if (typeof field === 'string') this.events.onSign?.(field);
    if (this.distanceGoal) this.events.onTap();
    // From space, a landmark by the road is somewhere to go. The rest is there to play with.
    if (this.distanceGoal && pick.stretch !== undefined) this.go(stopAtStretch(pick.stretch));
    else pick.hit();
  }

  /** Whether something is part of the picture. Rays also hit what is hidden. */
  private shows(object: THREE.Object3D) {
    let o: THREE.Object3D | null = object;
    while (o?.visible && o !== this.scene) o = o.parent;
    return o === this.scene;
  }

  private point(x: number, y: number) {
    const box = this.canvas.getBoundingClientRect();
    return pointer.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
  }

  /** The direction from the center to the ground at a spot of the window, or nothing in the sky. */
  private groundAt({ x, y }: { x: number; y: number }) {
    const ray = this.rayAt(x, y);
    return ray.distanceToPoint(origin) < R ? gripAt(ray) : null;
  }

  private rayAt(x: number, y: number) {
    raycaster.setFromCamera(this.point(x, y), this.camera);
    return raycaster.ray;
  }
}

/** The same spot of the road, counted in stretches from 0 up to N. */
const lap = (stretches: number) => ((stretches % N) + N) % N;

// Scratch objects, reused every frame.
const tint = new THREE.Color();
const dark = new THREE.Color();
const spare = vec();
const seen = vec();
const origin = vec();
/** The side of the planet that faces the viewer. */
const FRONT = vec(0, 0, 1);
const pointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
