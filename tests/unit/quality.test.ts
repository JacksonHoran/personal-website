import { expect, test } from 'vitest';
import { QUALITY_STEPS, QualityGovernor, type QualityStep } from '@/scene/quality';

/** Feeds frames to the governor. The device gets faster or slower depending on the step it is given. */
function ride(speed: (step: QualityStep) => number, frames = 1000) {
  const applied: QualityStep[] = [];
  const governor = new QualityGovernor((step) => applied.push(step));
  for (let i = 0; i < frames; i++) governor.frame(speed(governor.step));
  return { applied, final: governor.step };
}

test('a fast device keeps everything', () => {
  expect(ride(() => 16.7).applied).toEqual([]);
});

test('a slow device loses sharpness first, then shadows, then tree outlines', () => {
  const { applied, final } = ride((step) => (step.outlines ? 34 : 18));
  expect(applied).toEqual(QUALITY_STEPS.slice(1));
  expect(final).toEqual({ pixelRatio: 1, shadowSize: 1024, outlines: false });
});

test('it stops lowering as soon as the ride is smooth', () => {
  expect(ride((step) => (step.pixelRatio > 1.5 ? 30 : 17)).final).toBe(QUALITY_STEPS[1]);
});

test('a phone that caps its own frame rate gets full quality back', () => {
  expect(ride(() => 33.3).final).toBe(QUALITY_STEPS[0]);
});

test('coming back to a hidden tab does not count as slow', () => {
  const { applied } = ride(() => 5000, 200);
  expect(applied).toEqual([]);
});
