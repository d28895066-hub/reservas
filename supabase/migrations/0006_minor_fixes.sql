-- 1) Un tramo puede terminar a las 24:00: la cita que acaba justo a medianoche es válida.
create or replace function public.book_appointment(
  p_slug text, p_service_id uuid, p_staff_id uuid, p_starts_at timestamptz,
  p_name text, p_phone text, p_email text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_biz public.businesses;
  v_duration int;
  v_ends timestamptz;
  v_local_start timestamp;
  v_local_end timestamp;
  v_end_time time;
  v_token uuid;
begin
  p_name := trim(coalesce(p_name, ''));
  p_phone := trim(coalesce(p_phone, ''));
  p_email := lower(trim(coalesce(p_email, '')));
  if p_name = '' or length(p_name) > 120
     or length(regexp_replace(p_phone, '\D', '', 'g')) not between 7 and 15
     or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email) > 200
     or p_starts_at is null then
    raise exception 'invalid_input';
  end if;

  select * into v_biz from public.businesses where slug = p_slug;
  if not found then raise exception 'invalid_input'; end if;

  select duration_min into v_duration from public.services
  where id = p_service_id and business_id = v_biz.id and active;
  if not found then raise exception 'invalid_input'; end if;

  perform 1 from public.staff where id = p_staff_id and business_id = v_biz.id and active;
  if not found then raise exception 'invalid_input'; end if;

  if p_starts_at <= now() then raise exception 'in_past'; end if;

  v_ends := p_starts_at + make_interval(mins => v_duration);
  v_local_start := p_starts_at at time zone v_biz.timezone;
  v_local_end := v_ends at time zone v_biz.timezone;
  -- terminar exactamente a medianoche cuenta como 24:00 del mismo día
  v_end_time := case when v_local_end = v_local_start::date + 1 then time '24:00' else v_local_end::time end;

  if (v_local_end::date <> v_local_start::date and v_end_time <> time '24:00')
     or exists (select 1 from public.time_off where staff_id = p_staff_id and day = v_local_start::date)
     or not exists (
       select 1 from public.working_hours
       where staff_id = p_staff_id
         and weekday = extract(dow from v_local_start)
         and start_time <= v_local_start::time
         and end_time >= v_end_time
     ) then
    raise exception 'outside_hours';
  end if;

  begin
    insert into public.appointments
      (business_id, staff_id, service_id, customer_name, customer_phone, customer_email, starts_at, ends_at)
    values (v_biz.id, p_staff_id, p_service_id, p_name, p_phone, p_email, p_starts_at, v_ends)
    returning cancel_token into v_token;
  exception when exclusion_violation then
    raise exception 'slot_taken';
  end;

  return v_token;
end;
$$;

-- 2) el panel obtiene el negocio propio sin filtrar por owner_id
create function public.my_business()
returns setof public.businesses
language sql stable security definer set search_path = ''
as $$ select * from public.businesses where owner_id = (select auth.uid()) $$;

revoke execute on function public.my_business from public, anon;
grant execute on function public.my_business to authenticated;

-- 3) Las altas sin confirmar no reservan un enlace para siempre: se borran a las 24 h
--    (el negocio cae en cascada por businesses.owner_id).
create function private.purge_unconfirmed()
returns void
language sql security definer set search_path = ''
as $$
  delete from auth.users
  where email_confirmed_at is null and created_at < now() - interval '1 day';
$$;

revoke execute on function private.purge_unconfirmed from public, anon, authenticated;

select cron.schedule('purge-unconfirmed', '15 * * * *', 'select private.purge_unconfirmed()');
