begin;

alter table public.upload_tickets
  drop constraint if exists upload_tickets_kind_check;
alter table public.upload_tickets
  add constraint upload_tickets_kind_check
  check (kind in ('media','prescription','payment','prescription_request','ebook'));

create table public.digital_resources (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 500),
  access_mode text not null default 'free' check (access_mode in ('free','paid')),
  price_kobo bigint not null default 0 check (price_kobo >= 0),
  file_path text not null,
  active boolean not null default false,
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((access_mode = 'free' and price_kobo = 0) or (access_mode = 'paid' and price_kobo >= 100))
);
create index digital_resources_public on public.digital_resources(active,created_at desc);
alter table public.digital_resources enable row level security;
revoke all on public.digital_resources from public,anon,authenticated;
grant select,insert,update,delete on public.digital_resources to service_role;

create table public.digital_resource_purchases (
  id uuid primary key default gen_random_uuid(),
  request_id uuid unique not null,
  resource_id uuid not null references public.digital_resources,
  reference text unique,
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) between 3 and 180),
  phone text not null check (char_length(phone) between 7 and 30),
  amount_kobo bigint not null check (amount_kobo >= 0),
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  authorization_url text,
  provider_transaction_id text unique,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index digital_resource_purchases_pending on public.digital_resource_purchases(status,created_at);
alter table public.digital_resource_purchases enable row level security;
revoke all on public.digital_resource_purchases from public,anon,authenticated;
grant select,insert,update on public.digital_resource_purchases to service_role;

create table public.digital_resource_download_tokens (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  purchase_id uuid not null references public.digital_resource_purchases on delete cascade,
  expires_at timestamptz not null,
  download_count integer not null default 0 check (download_count >= 0),
  max_downloads integer not null default 5 check (max_downloads between 1 and 10),
  created_at timestamptz not null default now()
);
alter table public.digital_resource_download_tokens enable row level security;
revoke all on public.digital_resource_download_tokens from public,anon,authenticated;
grant select,insert,update,delete on public.digital_resource_download_tokens to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('digital-resources','digital-resources',false,10485760,array['application/pdf'])
on conflict(id) do nothing;

create or replace function public.consume_digital_resource_download(p_token_hash text)
returns table(file_path text,title text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare token_row public.digital_resource_download_tokens;
begin
  select * into token_row from public.digital_resource_download_tokens
  where token_hash=p_token_hash and expires_at>now() and download_count<max_downloads
  for update;
  if not found then raise exception 'RESOURCE_LINK_UNAVAILABLE'; end if;

  update public.digital_resource_download_tokens
  set download_count=download_count+1 where token_hash=p_token_hash;

  return query
  select r.file_path,r.title
  from public.digital_resource_purchases p
  join public.digital_resources r on r.id=p.resource_id
  where p.id=token_row.purchase_id and p.status='paid' and r.active;
  if not found then raise exception 'RESOURCE_LINK_UNAVAILABLE'; end if;
end $$;
revoke all on function public.consume_digital_resource_download(text) from public,anon,authenticated;
grant execute on function public.consume_digital_resource_download(text) to service_role;
alter function public.consume_digital_resource_download(text) set statement_timeout='10s';

commit;
