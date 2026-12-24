import type { SignKey } from './schema';

/** The fixed places on the planet, in riding order. Each one matches landmarks in the 3D scene. */
export const STOP_IDS = [
  'boston',
  'fenway',
  'medway',
  'washington',
  'atlantic',
  'west',
  'loyola',
  'wall',
  'leadership',
  'pennygate',
  'internship',
  'skills',
  'airport',
  'next',
] as const;

export type StopId = (typeof STOP_IDS)[number];

/** What each place is called in the editor. Visitors never see these. */
export const PLACE_NAMES: Record<StopId, string> = {
  boston: 'Boston',
  fenway: 'Fenway Park',
  medway: 'Medway house',
  washington: 'Mount Washington',
  atlantic: 'Atlantic beach',
  west: 'Farmland',
  loyola: 'Chicago and Loyola',
  wall: 'Climbing wall',
  leadership: 'Championship green',
  pennygate: 'Product screen',
  internship: 'Office',
  skills: 'Billboards',
  airport: 'Airport',
  next: 'Balloon and crane',
};

/** Where each sign stands. The preview rides there, and a sign goes blank along with its stop. */
export const SIGN_PLACES: Record<SignKey, StopId> = {
  fenwayPark: 'fenway',
  fenwayVisitors: 'fenway',
  fenwayVisitorsScore: 'fenway',
  fenwayHome: 'fenway',
  fenwayHomeScore: 'fenway',
  roadSignFar: 'west',
  roadSignFarMiles: 'west',
  roadSignNear: 'west',
  roadSignNearMiles: 'west',
  loyolaBanner: 'loyola',
  rockWall: 'wall',
  seasonBudget: 'leadership',
  pennygateScreen: 'pennygate',
  internship: 'internship',
  departures: 'airport',
  signpostTop: 'airport',
  signpostMiddle: 'airport',
  signpostBottom: 'airport',
  whatsNext: 'next',
};
export const BILLBOARD_PLACE: StopId = 'skills';
