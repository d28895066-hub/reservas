-- Recrea la cuenta demo desde cero (la función está en migrations/0005_hardening.sql).
-- También se ejecuta sola cada día vía pg_cron.
select private.reset_demo();

select count(*) as citas_demo from public.appointments a
join public.businesses b on b.id = a.business_id where b.slug = 'barberia-demo';
