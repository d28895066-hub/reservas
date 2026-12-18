-- Pruebas de las reglas de reserva. Todo se deshace al final (rollback).
begin;

do $$
declare
  v_user uuid := gen_random_uuid();
  v_biz uuid;
  v_staff uuid;
  v_svc30 uuid;
  v_svc45 uuid;
  v_tz text := 'America/Mexico_City';
  v_tomorrow date := ((now() at time zone 'America/Mexico_City')::date + 1);
  v_11 timestamptz;
  v_token uuid;
  v_err text;
  v_res text;
begin
  v_11 := (v_tomorrow + time '11:00') at time zone v_tz;

  insert into auth.users (id, instance_id, aud, role, email)
  values (v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-' || v_user || '@reservas.test');
  insert into businesses (owner_id, name, slug) values (v_user, 'Prueba', 'prueba-reglas') returning id into v_biz;
  insert into staff (business_id, name) values (v_biz, 'Ana') returning id into v_staff;
  insert into services (business_id, name, duration_min, price) values (v_biz, 'Corte', 30, 150) returning id into v_svc30;
  insert into services (business_id, name, duration_min, price) values (v_biz, 'Largo', 45, 200) returning id into v_svc45;
  insert into working_hours (staff_id, weekday, start_time, end_time)
  select v_staff, d, '10:00', '14:00' from generate_series(0, 6) d;

  -- reserva válida
  v_token := book_appointment('prueba-reglas', v_svc30, v_staff, v_11, 'Luis', '5550000000', 'luis@example.com');
  assert v_token is not null, 'la reserva válida debe devolver token';

  -- (a) mismo hueco
  begin
    perform book_appointment('prueba-reglas', v_svc30, v_staff, v_11, 'Otro', '5551111111', 'o@example.com');
    raise exception 'FALLO: se permitió reservar el mismo hueco';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'slot_taken', 'mismo hueco: esperaba slot_taken, obtuve ' || v_err;
  end;

  -- (b) solape parcial con otra duración (10:45 + 45 min pisa 11:00-11:30)
  begin
    perform book_appointment('prueba-reglas', v_svc45, v_staff, v_11 - interval '15 minutes', 'Otro', '5551111111', 'o@example.com');
    raise exception 'FALLO: se permitió un solape parcial';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'slot_taken', 'solape: esperaba slot_taken, obtuve ' || v_err;
  end;

  -- (c1) en el pasado
  begin
    perform book_appointment('prueba-reglas', v_svc30, v_staff, now() - interval '1 day', 'Otro', '5551111111', 'o@example.com');
    raise exception 'FALLO: se permitió reservar en el pasado';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'in_past', 'pasado: esperaba in_past, obtuve ' || v_err;
  end;

  -- (c2) se sale del horario (13:45 + 30 min termina 14:15)
  begin
    perform book_appointment('prueba-reglas', v_svc30, v_staff, (v_tomorrow + time '13:45') at time zone v_tz, 'Otro', '5551111111', 'o@example.com');
    raise exception 'FALLO: se permitió reservar fuera de horario';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'outside_hours', 'horario: esperaba outside_hours, obtuve ' || v_err;
  end;

  -- (c3) día libre
  insert into time_off (staff_id, day) values (v_staff, v_tomorrow + 1);
  begin
    perform book_appointment('prueba-reglas', v_svc30, v_staff, v_11 + interval '1 day', 'Otro', '5551111111', 'o@example.com');
    raise exception 'FALLO: se permitió reservar en día libre';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'outside_hours', 'día libre: esperaba outside_hours, obtuve ' || v_err;
  end;

  -- (c4) datos vacíos
  begin
    perform book_appointment('prueba-reglas', v_svc30, v_staff, v_11 + interval '1 hour', '  ', '5551111111', 'o@example.com');
    raise exception 'FALLO: se aceptó un nombre vacío';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'invalid_input', 'nombre vacío: esperaba invalid_input, obtuve ' || v_err;
  end;

  -- get_busy solo devuelve horas
  assert (select count(*) from get_busy('prueba-reglas', v_staff, now(), now() + interval '3 days')) = 1, 'get_busy debe ver 1 cita';

  -- (d) cancelar
  v_res := cancel_appointment(v_token);
  assert v_res = 'ok', 'cancelar: esperaba ok, obtuve ' || v_res;
  v_res := cancel_appointment(v_token);
  assert v_res = 'already_cancelled', 'recancelar: esperaba already_cancelled, obtuve ' || v_res;
  v_res := cancel_appointment(gen_random_uuid());
  assert v_res = 'not_found', 'token falso: esperaba not_found, obtuve ' || v_res;

  -- (e) el hueco cancelado vuelve a estar libre
  v_token := book_appointment('prueba-reglas', v_svc30, v_staff, v_11, 'Luis', '5550000000', 'luis@example.com');
  assert v_token is not null, 'el hueco cancelado debe poder reservarse';

  -- (g) un tramo que termina a las 24:00 admite el último hueco, pero no cruzar medianoche
  insert into staff (business_id, name) values (v_biz, 'Nocturno') returning id into v_staff;
  insert into working_hours (staff_id, weekday, start_time, end_time)
  select v_staff, d, '23:00', '24:00' from generate_series(0, 6) d;
  v_token := book_appointment('prueba-reglas', v_svc30, v_staff, (v_tomorrow + time '23:30') at time zone v_tz, 'Noe', '5552222222', 'n@example.com');
  assert v_token is not null, '24:00: la reserva 23:30-24:00 debe aceptarse';
  begin
    perform book_appointment('prueba-reglas', v_svc30, v_staff, (v_tomorrow + time '23:45') at time zone v_tz, 'Otro', '5551111111', 'o@example.com');
    raise exception 'FALLO: se permitió cruzar medianoche';
  exception when others then
    get stacked diagnostics v_err = message_text;
    assert v_err = 'outside_hours', 'medianoche: esperaba outside_hours, obtuve ' || v_err;
  end;

  raise notice 'TODAS LAS PRUEBAS PASARON';
end $$;

rollback;
