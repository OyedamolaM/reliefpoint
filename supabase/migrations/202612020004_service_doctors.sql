begin;

create table if not exists public.service_doctors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (char_length(phone) between 7 and 40),
  service_type text not null default 'doctor' check (service_type in ('doctor', 'pharmacist')),
  specialty text not null default 'Doctor' check (char_length(specialty) between 2 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_doctors_active_name on public.service_doctors(active, name);
alter table public.service_doctors enable row level security;
revoke all on public.service_doctors from public, anon, authenticated;
grant select, insert, update on public.service_doctors to service_role;

commit;
