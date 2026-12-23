import type { Stage } from '../stage';
import { buildAirport } from './airport';
import { buildAtlantic } from './atlantic';
import { buildBillboards } from './billboards';
import { buildBoston } from './boston';
import { buildChicago } from './chicago';
import { buildDrifters } from './drifters';
import { buildFarmland } from './farmland';
import { buildFenway } from './fenway';
import { buildInternship } from './internship';
import { buildLeadership } from './leadership';
import { buildLoyola } from './loyola';
import { buildMedway } from './medway';
import { buildNext } from './next';
import { buildPennygate } from './pennygate';
import { buildWall } from './wall';
import { buildWashington } from './washington';

/** One builder for each stretch of the road, in riding order. */
export const BUILDERS = [
  buildBoston,
  buildFenway,
  buildMedway,
  buildWashington,
  buildAtlantic,
  buildFarmland,
  buildChicago,
  buildLoyola,
  buildWall,
  buildLeadership,
  buildPennygate,
  buildInternship,
  buildBillboards,
  buildAirport,
  buildNext,
];

export function* buildPlaces(stage: Stage) {
  for (const [stretch, build] of BUILDERS.entries()) {
    // The heaviest places take breaks of their own.
    yield* build(stage.spot(stretch)) ?? [];
    yield;
  }
  yield* buildDrifters(stage);
}
