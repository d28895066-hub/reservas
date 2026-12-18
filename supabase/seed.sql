-- Cuenta demo. Se puede volver a ejecutar para reiniciar la demo: borra y recrea todo.
-- La contraseña es pública a propósito: la usa el botón "Probar demo" (DEMO_PASSWORD).
do $$
declare
  v_user uuid := gen_random_uuid();
  v_biz uuid;
  v_tz text := 'America/Mexico_City';
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_staff uuid[];
  v_svc uuid[];
  v_dur int[] := array[30, 20, 45];
  v_names text[] := array['Ana López', 'Carlos Ruiz', 'María Pérez', 'Jorge Díaz', 'Sofía Torres', 'Diego Ramírez'];
  v_day date;
  v_slot int;
  v_i int := 0;
  v_start timestamptz;
begin
  delete from auth.users where email = 'demo@reservas.test';

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values (v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'demo@reservas.test', extensions.crypt('Demo-ew3yuyzpktUR', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_user::text, v_user, jsonb_build_object('sub', v_user::text, 'email', 'demo@reservas.test', 'email_verified', true),
    'email', now(), now(), now());

  insert into public.businesses (owner_id, name, slug, timezone)
  values (v_user, 'Barbería Demo', 'barberia-demo', v_tz) returning id into v_biz;

  insert into public.services (business_id, name, duration_min, price) values
    (v_biz, 'Corte', 30, 150), (v_biz, 'Barba', 20, 100), (v_biz, 'Corte + barba', 45, 220);
  select array[(select id from public.services where business_id = v_biz and name = 'Corte'),
               (select id from public.services where business_id = v_biz and name = 'Barba'),
               (select id from public.services where business_id = v_biz and name = 'Corte + barba')]
  into v_svc;

  insert into public.staff (business_id, name) values (v_biz, 'Juan'), (v_biz, 'Pedro'), (v_biz, 'Luis');
  select array[(select id from public.staff where business_id = v_biz and name = 'Juan'),
               (select id from public.staff where business_id = v_biz and name = 'Pedro'),
               (select id from public.staff where business_id = v_biz and name = 'Luis')]
  into v_staff;

  -- lunes a sábado, 10–14 y 15–19 (descanso para comer)
  insert into public.working_hours (staff_id, weekday, start_time, end_time)
  select st, d, t.s, t.e
  from unnest(v_staff) st, generate_series(1, 6) d,
       (values (time '10:00', time '14:00'), (time '15:00', time '19:00')) t(s, e);

  -- unas 12 citas repartidas en los días cercanos a hoy (algunas ya pasadas)
  for v_day in select generate_series(v_today - 2, v_today + 4, interval '1 day')::date loop
    continue when extract(dow from v_day) = 0;
    foreach v_slot in array array[10, 12, 16] loop
      v_i := v_i + 1;
      continue when v_i % 3 = 0; -- deja huecos libres
      v_start := (v_day + make_time(v_slot, 0, 0)) at time zone v_tz;
      insert into public.appointments (business_id, staff_id, service_id, customer_name, customer_phone,
        customer_email, starts_at, ends_at, status)
      values (v_biz, v_staff[1 + v_i % 3], v_svc[1 + v_i % 3], v_names[1 + v_i % 6], '55' || lpad((v_i * 7919)::text, 8, '0'),
        'cliente' || v_i || '@example.com', v_start, v_start + make_interval(mins => v_dur[1 + v_i % 3]),
        case when v_day < v_today and v_i % 4 = 0 then 'no_show' else 'booked' end);
    end loop;
  end loop;
end $$;

select count(*) as citas_demo from public.appointments a
join public.businesses b on b.id = a.business_id where b.slug = 'barberia-demo';
