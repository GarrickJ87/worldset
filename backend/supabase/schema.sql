-- World Set AI — Supabase schema
-- Run in the Supabase SQL editor or via `supabase db push`.

-- Enable UUID extension (already enabled on Supabase by default)
create extension if not exists "pgcrypto";

-- ─────────────────────────────────────────────
-- Profiles (one row per auth.users row)
-- ─────────────────────────────────────────────
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  role        text not null default 'Parent A' check (role in ('Parent A', 'Parent B')),
  created_at  timestamptz not null default now()
);

-- Automatically create a profile on sign-up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─────────────────────────────────────────────
-- Children
-- ─────────────────────────────────────────────
create table if not exists children (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  age         int  not null check (age between 0 and 25),
  color       text not null default '#2F6FB0',
  created_at  timestamptz not null default now()
);

create index if not exists children_owner_idx on children(owner_id);

-- ─────────────────────────────────────────────
-- Custody events
-- ─────────────────────────────────────────────
create table if not exists custody_events (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references auth.users(id) on delete cascade,
  child_id            uuid not null references children(id) on delete cascade,
  exchange_date       date not null,
  time                text not null,
  location            text not null,
  responsible_parent  text not null check (responsible_parent in ('Parent A', 'Parent B')),
  notes               text not null default '',
  created_at          timestamptz not null default now()
);

create index if not exists custody_owner_date_idx on custody_events(owner_id, exchange_date);

-- ─────────────────────────────────────────────
-- Evidence vault
-- ─────────────────────────────────────────────
create table if not exists evidence (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  child_id    uuid not null references children(id) on delete cascade,
  date        date not null,
  category    text not null check (category in ('Communication','Receipt','Attendance','Medical','School','Other')),
  notes       text not null,
  file_path   text,
  file_name   text,
  created_at  timestamptz not null default now()
);

create index if not exists evidence_owner_date_idx on evidence(owner_id, date desc);

-- ─────────────────────────────────────────────
-- School events
-- ─────────────────────────────────────────────
create table if not exists school_events (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  child_id    uuid not null references children(id) on delete cascade,
  title       text not null,
  date        date not null,
  time        text not null default '',
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

create index if not exists school_owner_date_idx on school_events(owner_id, date);

-- ─────────────────────────────────────────────
-- Medical appointments
-- ─────────────────────────────────────────────
create table if not exists medical_appointments (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  child_id    uuid not null references children(id) on delete cascade,
  title       text not null,
  date        date not null,
  provider    text not null default '',
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

create index if not exists medical_owner_date_idx on medical_appointments(owner_id, date);

-- ─────────────────────────────────────────────
-- Marketplace providers (admin-managed, not per-user)
-- ─────────────────────────────────────────────
create table if not exists providers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null,
  location    text not null,
  rating      numeric(2,1) not null default 0.0 check (rating between 0 and 5),
  price       text not null,
  contact     text not null,
  created_at  timestamptz not null default now()
);

-- Track when a user contacts a provider (for analytics)
create table if not exists provider_contacts (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references providers(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- AI message rewrite history
-- ─────────────────────────────────────────────
create table if not exists message_rewrites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  original    text not null,
  rewritten   text not null,
  created_at  timestamptz not null default now()
);

create index if not exists rewrites_user_idx on message_rewrites(user_id, created_at desc);

-- ─────────────────────────────────────────────
-- Storage bucket (run via Supabase dashboard or CLI, not SQL)
-- ─────────────────────────────────────────────
-- supabase storage create evidence --public=false

-- ─────────────────────────────────────────────
-- Row Level Security
-- All tables use owner_id = auth.uid() so users only see their own data.
-- ─────────────────────────────────────────────
alter table profiles enable row level security;
alter table children enable row level security;
alter table custody_events enable row level security;
alter table evidence enable row level security;
alter table school_events enable row level security;
alter table medical_appointments enable row level security;
alter table message_rewrites enable row level security;

-- Providers are public-read, admin-write
alter table providers enable row level security;
alter table provider_contacts enable row level security;

-- Profiles
create policy "users read own profile" on profiles for select using (auth.uid() = id);
create policy "users update own profile" on profiles for update using (auth.uid() = id);

-- Children
create policy "users manage own children" on children for all using (auth.uid() = owner_id);

-- Custody
create policy "users manage own custody" on custody_events for all using (auth.uid() = owner_id);

-- Evidence
create policy "users manage own evidence" on evidence for all using (auth.uid() = owner_id);

-- School
create policy "users manage own school" on school_events for all using (auth.uid() = owner_id);

-- Medical
create policy "users manage own medical" on medical_appointments for all using (auth.uid() = owner_id);

-- Message rewrites
create policy "users manage own rewrites" on message_rewrites for all using (auth.uid() = user_id);

-- Providers: any authenticated user may read
create policy "authenticated users read providers" on providers for select using (auth.role() = 'authenticated');

-- Provider contacts: users log own contacts
create policy "users manage own contacts" on provider_contacts for all using (auth.uid() = user_id);

-- ─────────────────────────────────────────────
-- Seed demo providers
-- ─────────────────────────────────────────────
insert into providers (name, category, location, rating, price, contact) values
  ('Bright Minds Tutoring',      'Tutor',        '2.1 mi away', 4.9, '$35/hr',  'hello@brightminds.example'),
  ('Dragon Path Karate',         'Karate',        '3.4 mi away', 4.7, '$90/mo',  'info@dragonpath.example'),
  ('Sunny Days Babysitting',     'Babysitter',    '1.2 mi away', 4.8, '$22/hr',  'care@sunnydays.example'),
  ('Adventure Kids Summer Camp', 'Camp',          '5.0 mi away', 4.6, '$240/wk', 'camp@adventurekids.example'),
  ('Northside After-School Club','After-school',  '0.8 mi away', 4.5, '$160/mo', 'club@northside.example')
on conflict do nothing;
