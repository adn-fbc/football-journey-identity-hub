-- New accounts receive a profile only; role assignment requires a trusted workflow.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
	_full_name text;
begin
	_full_name := coalesce(
		nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
		nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
		nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
		nullif(btrim(new.phone), ''),
		'New user'
	);

	insert into public.profiles (id, full_name, phone, avatar_url)
	values (
		new.id,
		_full_name,
		nullif(btrim(new.phone), ''),
		nullif(btrim(new.raw_user_meta_data ->> 'avatar_url'), '')
	)
	on conflict (id) do nothing;

	return new;
end;
$$;
