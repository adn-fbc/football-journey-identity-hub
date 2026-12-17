import {
  ACCREDITATION_QUEUE,
  COACH_LICENCES,
  FEDERATION_METRICS,
  NATIONAL_SANCTIONS,
  PLAYER_PASSPORTS,
} from "./federation-mock";

export type {
  AccreditationRecord,
  CoachLicenceRecord,
  FederationMetrics,
  NationalSanction,
  PlayerPassportRecord,
} from "./federation-mock";

export const getFederationMetrics = () => ({ ...FEDERATION_METRICS });
export const listAccreditationQueue = () => ACCREDITATION_QUEUE.map((record) => ({ ...record }));
export const listNationalSanctions = () => NATIONAL_SANCTIONS.map((record) => ({ ...record }));
export const listPlayerPassports = () => PLAYER_PASSPORTS.map((record) => ({ ...record }));
export const listCoachLicences = () => COACH_LICENCES.map((record) => ({ ...record }));
