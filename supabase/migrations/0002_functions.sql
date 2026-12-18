-- Horas ocupadas de un empleado (sin datos del cliente): lo único que el público puede ver de las citas.
create function public.get_busy(p_slug text, p_staff_id uuid, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select a.starts_at, a.ends_at
  from public.appointments a
  join public.businesses b on b.id = a.business_id
  where b.slug = p_slug and a.staff_id = p_staff_id and a.status <> 'cancelled'
    and a.starts_at < p_to and a.ends_at > p_from
  order by a.starts_at
$$;

create function public.book_appointment(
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

  if v_local_end::date <> v_local_start::date
     or exists (select 1 from public.time_off where staff_id = p_staff_id and day = v_local_start::date)
     or not exists (
       select 1 from public.working_hours
       where staff_id = p_staff_id
         and weekday = extract(dow from v_local_start)
         and start_time <= v_local_start::time
         and end_time >= v_local_end::time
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

create function public.get_appointment_by_token(p_token uuid)
returns table (business_name text, slug text, service_name text, staff_name text,
               starts_at timestamptz, status text, timezone text)
language sql stable security definer set search_path = ''
as $$
  select b.name, b.slug, s.name, st.name, a.starts_at, a.status, b.timezone
  from public.appointments a
  join public.businesses b on b.id = a.business_id
  join public.services s on s.id = a.service_id
  join public.staff st on st.id = a.staff_id
  where a.cancel_token = p_token
$$;

create function public.cancel_appointment(p_token uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_appt public.appointments;
begin
  select * into v_appt from public.appointments where cancel_token = p_token for update;
  if not found then return 'not_found'; end if;
  if v_appt.status = 'cancelled' then return 'already_cancelled'; end if;
  if v_appt.starts_at <= now() then return 'in_past'; end if;
  update public.appointments set status = 'cancelled' where id = v_appt.id;
  return 'ok';
end;
$$;

grant execute on function public.get_busy, public.book_appointment,
  public.get_appointment_by_token, public.cancel_appointment to anon, authenticated;
