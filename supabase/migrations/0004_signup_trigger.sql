-- Al registrarse, el negocio se crea con los datos del formulario (guardados en user metadata).
-- Así funciona aunque el usuario aún no haya confirmado su email.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_user_meta_data ? 'slug' then
    insert into public.businesses (owner_id, name, slug)
    values (new.id, new.raw_user_meta_data ->> 'business_name', new.raw_user_meta_data ->> 'slug');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
