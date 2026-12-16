revoke insert, update on table public.competitions from authenticated;
grant insert (organizer_id, name, season, start_date, end_date, venue, status)
	on table public.competitions to authenticated;
grant update (name, season, start_date, end_date, venue, status)
	on table public.competitions to authenticated;
