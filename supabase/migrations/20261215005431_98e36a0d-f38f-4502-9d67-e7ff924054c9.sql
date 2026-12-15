DROP POLICY IF EXISTS "Anyone can view teams from verified organizations" ON public.teams;
DROP POLICY IF EXISTS "Organization members can view their teams" ON public.teams;
DROP POLICY IF EXISTS "Org admins manage their teams" ON public.teams;

CREATE POLICY "Anyone can view teams from verified organizations"
ON public.teams
FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1
    FROM public.organizations AS organization
    WHERE organization.id = teams.organization_id
      AND organization.verification_status = 'verified'::public.entity_status
  )
);

CREATE POLICY "Signed-in users can view verified or affiliated teams"
ON public.teams
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.organizations AS organization
    WHERE organization.id = teams.organization_id
      AND organization.verification_status = 'verified'::public.entity_status
  )
  OR public.is_org_admin(organization_id)
);

CREATE POLICY "Org admins can insert their teams"
ON public.teams
FOR INSERT
TO authenticated
WITH CHECK (public.is_org_admin(organization_id));

CREATE POLICY "Org admins can update their teams"
ON public.teams
FOR UPDATE
TO authenticated
USING (public.is_org_admin(organization_id))
WITH CHECK (public.is_org_admin(organization_id));

CREATE POLICY "Org admins can delete their teams"
ON public.teams
FOR DELETE
TO authenticated
USING (public.is_org_admin(organization_id));