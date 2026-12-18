-- Se aplica después de desplegar el código que usa my_business().
-- owner_id (uuid de auth.users) deja de ser legible desde la API.
revoke select on public.businesses from anon, authenticated;
grant select (id, name, slug, timezone, created_at) on public.businesses to anon, authenticated;

