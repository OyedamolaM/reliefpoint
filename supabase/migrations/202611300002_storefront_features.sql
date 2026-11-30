begin;

alter table public.categories
  add column navigation_group text not null default 'Other' check (navigation_group in ('Medicines & health','Beauty & everyday care','Other')),
  add column navigation_order integer not null default 100 check (navigation_order between 0 and 999),
  add column navigation_label text not null default '',
  add column top_navigation_label text not null default '',
  add column show_in_navigation boolean not null default false,
  add column show_in_top_nav boolean not null default false;

insert into public.categories(name,navigation_group,navigation_order,navigation_label,top_navigation_label,show_in_navigation,show_in_top_nav) values
 ('Prescriptions','Medicines & health',10,'Prescription medicines','Medicines',true,true),
 ('OTC','Medicines & health',20,'Pain relief & OTC','',true,false),
 ('Vitamins','Medicines & health',30,'Vitamins & supplements','Vitamins & supplements',true,true),
 ('Medical Devices','Medicines & health',40,'Medical devices','',true,false),
 ('First Aid','Medicines & health',50,'First aid essentials','',true,false),
 ('Skincare','Beauty & everyday care',10,'Skincare','Beauty & skincare',true,true),
 ('Personal Care','Beauty & everyday care',20,'Body & personal care','',true,false),
 ('Mother & Child','Beauty & everyday care',30,'Mother & child','',true,false),
 ('Oral Care','Beauty & everyday care',40,'Oral care','',true,false)
on conflict(name) do update set
 navigation_group=excluded.navigation_group,navigation_order=excluded.navigation_order,
 navigation_label=excluded.navigation_label,top_navigation_label=excluded.top_navigation_label,
 show_in_navigation=excluded.show_in_navigation,show_in_top_nav=excluded.show_in_top_nav;

commit;

begin;

create table public.store_reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check(length(trim(customer_name)) between 2 and 100),
  rating smallint not null check(rating between 1 and 5),
  review_text text not null check(length(trim(review_text)) between 10 and 1200),
  status text not null default 'hidden' check(status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.store_reviews enable row level security;
revoke all on public.store_reviews from public,anon,authenticated;
grant select on public.store_reviews to service_role;
create index store_reviews_public on public.store_reviews(status,created_at desc);

create table public.newsletter_subscriptions (
  email text primary key check(email=lower(email) and length(email)<=180),
  status text not null default 'pending' check(status in ('pending','subscribed','unsubscribed')),
  confirm_hash text not null,
  unsubscribe_hash text not null,
  token_expires_at timestamptz not null,
  consent_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.newsletter_subscriptions enable row level security;
revoke all on public.newsletter_subscriptions from public,anon,authenticated;
grant all on public.newsletter_subscriptions to service_role;
create index newsletter_status_created on public.newsletter_subscriptions(status,created_at desc);

commit;
