alter table public.association_memberships
	drop constraint association_memberships_assignment_source_check,
	add constraint association_memberships_assignment_source_check
		check (assignment_source in ('manual', 'legacy_role_backfill', 'role_sync'));

create or replace function private.sync_pssi_membership_from_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
	_association_id uuid;
begin
	select association.id into _association_id
	from public.associations association
	where association.code = 'PSSI-SULSEL';

	if tg_op = 'DELETE' then
		if old.role = 'association' then
			update public.association_memberships
			set membership_status = 'revoked'
			where association_id = _association_id
				and user_id = old.user_id
				and membership_status = 'active';
		end if;
		return old;
	end if;

	if new.role = 'association' then
		insert into public.association_memberships (
			association_id,
			user_id,
			membership_status,
			valid_from,
			valid_until,
			assignment_source
		) values (
			_association_id,
			new.user_id,
			'active',
			current_date,
			null,
			'role_sync'
		)
		on conflict (association_id, user_id) do update
		set membership_status = 'active',
			valid_from = current_date,
			valid_until = null,
			assignment_source = 'role_sync';
	elsif old.role = 'association' then
		update public.association_memberships
		set membership_status = 'revoked'
		where association_id = _association_id
			and user_id = old.user_id
			and membership_status = 'active';
	end if;
	return new;
end;
$$;

revoke all on function private.sync_pssi_membership_from_role() from public, anon, authenticated;

drop trigger if exists sync_pssi_membership_from_role on public.user_roles;
create trigger sync_pssi_membership_from_role
	after insert or update of role or delete on public.user_roles
	for each row execute function private.sync_pssi_membership_from_role();
