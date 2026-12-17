export interface ScoutOverviewProspect {
  id: string;
  name: string;
  position: string;
  ageGroup: string;
  guardianApproved: boolean;
  scoutingVisible: boolean;
}

export function getConsentApprovedProspects(prospects: ScoutOverviewProspect[]) {
  return prospects.filter((prospect) => prospect.guardianApproved && prospect.scoutingVisible);
}
