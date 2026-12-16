create or replace function public.get_my_association_workspace()
returns table (id uuid, code text, name text, province text)
language sql
stable
security invoker
set search_path = ''
as $$
	select association.id, association.code, association.name, association.province
	from public.associations association
	where association.code = 'PSSI-SULSEL'
		and association.status = 'active'
		and (select private.is_active_association_official(association.id, (select auth.uid())));
$$;

revoke all on function public.get_my_association_workspace() from public, anon;
grant execute on function public.get_my_association_workspace() to authenticated;

create policy "Assigned Association officials can read competitions under review"
	on public.competitions for select to authenticated
	using (
		exists (
			select 1
			from public.competition_sanction_requests request
			where request.competition_id = competitions.id
				and (select private.is_active_association_official(request.association_id, (select auth.uid())))
		)
	);
