-- Add the 23 indexes reported by the Supabase performance advisor.
CREATE INDEX IF NOT EXISTS association_memberships_assigned_by_fk_idx ON public.association_memberships (assigned_by);
CREATE INDEX IF NOT EXISTS competition_sanction_events_actor_user_id_fk_idx ON public.competition_sanction_events (actor_user_id);
CREATE INDEX IF NOT EXISTS competition_sanction_requests_decided_by_user_id_fk_idx ON public.competition_sanction_requests (decided_by_user_id);
CREATE INDEX IF NOT EXISTS competition_sanction_requests_submitted_by_user_id_fk_idx ON public.competition_sanction_requests (submitted_by_user_id);
CREATE INDEX IF NOT EXISTS invoices_fee_plan_id_fk_idx ON public.invoices (fee_plan_id);
CREATE INDEX IF NOT EXISTS organization_admin_assignment_events_registration_application_id_fk_idx ON public.organization_admin_assignment_events (registration_application_id);
CREATE INDEX IF NOT EXISTS organization_admin_assignment_events_actor_user_id_fk_idx ON public.organization_admin_assignment_events (actor_user_id);
CREATE INDEX IF NOT EXISTS organization_admin_assignment_events_user_id_fk_idx ON public.organization_admin_assignment_events (user_id);
CREATE INDEX IF NOT EXISTS organization_members_approved_by_fk_idx ON public.organization_members (approved_by);
CREATE INDEX IF NOT EXISTS organization_registration_applications_reviewed_by_fk_idx ON public.organization_registration_applications (reviewed_by);
CREATE INDEX IF NOT EXISTS organization_registration_documents_reviewed_by_fk_idx ON public.organization_registration_documents (reviewed_by);
CREATE INDEX IF NOT EXISTS organization_registration_review_events_document_id_fk_idx ON public.organization_registration_review_events (document_id);
CREATE INDEX IF NOT EXISTS organization_registration_review_events_reviewer_user_id_fk_idx ON public.organization_registration_review_events (reviewer_user_id);
CREATE INDEX IF NOT EXISTS organization_reviewer_scopes_assigned_by_fk_idx ON public.organization_reviewer_scopes (assigned_by);
CREATE INDEX IF NOT EXISTS person_identities_created_by_user_id_fk_idx ON public.person_identities (created_by_user_id);
CREATE INDEX IF NOT EXISTS person_identities_verified_by_fk_idx ON public.person_identities (verified_by);
CREATE INDEX IF NOT EXISTS role_application_documents_reviewed_by_fk_idx ON public.role_application_documents (reviewed_by);
CREATE INDEX IF NOT EXISTS role_application_review_events_reviewer_user_id_fk_idx ON public.role_application_review_events (reviewer_user_id);
CREATE INDEX IF NOT EXISTS role_applications_account_identity_id_fk_idx ON public.role_applications (account_identity_id);
CREATE INDEX IF NOT EXISTS role_applications_organization_id_fk_idx ON public.role_applications (organization_id);
CREATE INDEX IF NOT EXISTS role_applications_reviewed_by_fk_idx ON public.role_applications (reviewed_by);
CREATE INDEX IF NOT EXISTS team_coach_assignments_assigned_by_fk_idx ON public.team_coach_assignments (assigned_by);
CREATE INDEX IF NOT EXISTS training_session_staff_notes_updated_by_fk_idx ON public.training_session_staff_notes (updated_by);

-- Preserve the existing visibility rules while combining permissive SELECT policies.
CREATE POLICY "Authenticated users can read allowed competitions"
ON public.competitions FOR SELECT TO authenticated
USING (
  status = ANY (ARRAY['active'::public.entity_status, 'completed'::public.entity_status])
  OR (SELECT auth.uid()) = organizer_id
  OR EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role = ANY (ARRAY['association'::public.app_role, 'competition_organizer'::public.app_role])
  )
  OR EXISTS (
    SELECT 1 FROM public.competition_sanction_requests request
    WHERE request.competition_id = competitions.id
      AND (SELECT private.is_active_association_official(request.association_id, (SELECT auth.uid())))
  )
);
DROP POLICY "Competitions viewable if published or organizer" ON public.competitions;
DROP POLICY "Assigned Association officials can read competitions under review" ON public.competitions;

CREATE POLICY "Applicants and authorized reviewers can read role application documents"
ON public.role_application_documents FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.role_applications application
    WHERE application.id = role_application_documents.application_id
      AND application.applicant_user_id = (SELECT auth.uid())
  )
  OR (SELECT private.can_review_role_application_documents(role_application_documents.application_id))
);
DROP POLICY "Applicants can view their own application documents" ON public.role_application_documents;
DROP POLICY "Association reviewers can view supported adult application documents" ON public.role_application_documents;

CREATE POLICY "Applicants and association reviewers can read role applications"
ON public.role_applications FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) = applicant_user_id
  OR (SELECT public.has_role((SELECT auth.uid()), 'association'::public.app_role))
);
DROP POLICY "Applicants can view their own role applications" ON public.role_applications;
DROP POLICY "Association reviewers can view role applications" ON public.role_applications;