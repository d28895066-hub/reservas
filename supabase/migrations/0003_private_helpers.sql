-- Las funciones auxiliares de RLS no deben poder llamarse desde la API pública.
create schema if not exists private;
grant usage on schema private to authenticated;
alter function public.owns_business(uuid) set schema private;
alter function public.owns_staff(uuid) set schema private;
revoke execute on function private.owns_business(uuid), private.owns_staff(uuid) from public, anon;
grant execute on function private.owns_business(uuid), private.owns_staff(uuid) to authenticated;
