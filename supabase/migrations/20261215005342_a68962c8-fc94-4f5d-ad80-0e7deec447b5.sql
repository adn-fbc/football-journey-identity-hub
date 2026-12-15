DROP POLICY IF EXISTS "Teams are readable by all authenticated users" ON public.teams;

CREATE POLICY "Anyone can view teams from verified organizations"
ON public.teams
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.organizations AS organization
    WHERE organization.id = teams.organization_id
      AND organization.verification_status = 'verified'::public.entity_status
  )
);

CREATE POLICY "Organization members can view their teams"
ON public.teams
FOR SELECT
TO authenticated
USING (public.is_org_admin(organization_id));