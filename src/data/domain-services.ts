import type { PlayerAffiliationRepository } from "@/data/affiliation-repository-contract";
import type { FootballIdentityRegistryService } from "@/data/identity-registry-service";
import { MockPlayerAffiliationRepository } from "@/data/mock-affiliation-repository";
import { createMockIdentityRegistryService } from "@/data/mock-identity-registry";
import type { GuardianVerificationService } from "@/data/guardian-verification-service";
import { mockGuardianVerificationService } from "@/data/mock-guardian-verification";
import type { GuardianConsentService } from "@/data/consent-service";
import { mockGuardianConsentService } from "@/data/mock-consent-service";

export interface DomainServices {
  affiliations: PlayerAffiliationRepository;
  identities: FootballIdentityRegistryService;
  guardianVerification: GuardianVerificationService;
  consents: GuardianConsentService;
}

export const createDomainServices = (
  affiliations: PlayerAffiliationRepository,
  identities: FootballIdentityRegistryService,
  guardianVerification: GuardianVerificationService,
  consents: GuardianConsentService,
): DomainServices => ({
  affiliations,
  identities,
  guardianVerification,
  consents,
});

export const domainServices = createDomainServices(
  new MockPlayerAffiliationRepository(),
  createMockIdentityRegistryService().service,
  mockGuardianVerificationService,
  mockGuardianConsentService,
);
