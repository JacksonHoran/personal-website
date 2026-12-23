/** Lowers the cost of a frame one step at a time while the ride runs slowly. */
export interface QualityStep {
  pixelRatio: number;
  shadowSize: number;
  outlines: boolean;
}

/** Sharpness goes first, because it is the hardest to notice. Then shadows, then the ink on the trees. */
export const QUALITY_STEPS: readonly QualityStep[] = [
  { pixelRatio: 2, shadowSize: 2048, outlines: true },
  { pixelRatio: 1.5, shadowSize: 2048, outlines: true },
  { pixelRatio: 1, shadowSize: 2048, outlines: true },
  { pixelRatio: 1, shadowSize: 1024, outlines: true },
  { pixelRatio: 1, shadowSize: 1024, outlines: false },
];

const WARM_UP_FRAMES = 20;
const SAMPLE_FRAMES = 45;
/** Fifty frames per second. Anything slower is worth a step down. */
const SLOW_MS = 20;

export class QualityGovernor {
  private level = 0;
  private skip = WARM_UP_FRAMES;
  private frames = 0;
  private elapsed = 0;
  private firstAverage = 0;
  private settled = false;

  constructor(
    private readonly apply: (step: QualityStep) => void,
    private readonly steps = QUALITY_STEPS,
  ) {}

  get step() {
    return this.steps[this.level]!;
  }

  frame(ms: number) {
    // A long gap means the tab was hidden or the page was busy. It says nothing about the graphics card.
    if (this.settled || ms > 250) return;
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    this.elapsed += ms;
    if (++this.frames < SAMPLE_FRAMES) return;
    const average = this.elapsed / this.frames;
    this.frames = this.elapsed = 0;
    if (this.level === 0) this.firstAverage = average;
    if (average <= SLOW_MS) {
      this.settled = true;
    } else if (this.level < this.steps.length - 1) {
      this.move(this.level + 1);
    } else {
      this.settled = true;
      // Nothing helped, so the device is holding the rate down itself, as phones do to save power.
      if (average > this.firstAverage * 0.9) this.move(0);
    }
  }

  private move(level: number) {
    this.level = level;
    this.skip = WARM_UP_FRAMES;
    this.apply(this.step);
  }
}
