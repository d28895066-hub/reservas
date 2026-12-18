create extension if not exists btree_gist with schema extensions;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  timezone text not null default 'America/Mexico_City',
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  duration_min int not null check (duration_min between 5 and 480),
  price numeric(10, 2) not null default 0 check (price >= 0),
  active boolean not null default true
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  active boolean not null default true
);

create table public.working_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = domingo
  start_time time not null,
  end_time time not null,
  check (start_time < end_time)
);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  day date not null,
  unique (staff_id, day)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'cancelled', 'no_show')),
  cancel_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  check (starts_at < ends_at),
  -- la regla central: un empleado nunca tiene dos citas activas que se solapen
  constraint no_overlap exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelled')
);

create index on public.services (business_id);
create index on public.staff (business_id);
create index on public.working_hours (staff_id);
create index on public.appointments (business_id, starts_at);

-- Row Level Security
alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.working_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.appointments enable row level security;

create function public.owns_business(p_business_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.businesses where id = p_business_id and owner_id = (select auth.uid())) $$;

create function public.owns_staff(p_staff_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff s join public.businesses b on b.id = s.business_id
                     where s.id = p_staff_id and b.owner_id = (select auth.uid())) $$;

-- lectura pública de lo que una página de reservas necesita mostrar
create policy "public read" on public.businesses for select using (true);
create policy "public read" on public.services for select using (true);
create policy "public read" on public.staff for select using (true);
create policy "public read" on public.working_hours for select using (true);
create policy "public read" on public.time_off for select using (true);

create policy "owner insert" on public.businesses for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner update" on public.businesses for update to authenticated using (owner_id = (select auth.uid()));

create policy "owner write" on public.services for all to authenticated
  using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner write" on public.staff for all to authenticated
  using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner write" on public.working_hours for all to authenticated
  using (public.owns_staff(staff_id)) with check (public.owns_staff(staff_id));
create policy "owner write" on public.time_off for all to authenticated
  using (public.owns_staff(staff_id)) with check (public.owns_staff(staff_id));

-- citas: solo el dueño lee y actualiza; las altas pasan por book_appointment()
create policy "owner read" on public.appointments for select to authenticated using (public.owns_business(business_id));
create policy "owner update" on public.appointments for update to authenticated
  using (public.owns_business(business_id)) with check (public.owns_business(business_id));
