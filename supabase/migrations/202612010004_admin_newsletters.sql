begin;

create table public.newsletter_campaigns (
  id uuid primary key,
  created_by uuid not null references auth.users,
  subject text not null check(length(subject) between 5 and 160),
  body text not null check(length(body) between 10 and 5000),
  recipient_count integer not null default 0 check(recipient_count>=0),
  created_at timestamptz not null default now()
);
alter table public.newsletter_campaigns enable row level security;
revoke all on public.newsletter_campaigns from public,anon,authenticated;
grant all on public.newsletter_campaigns to service_role;
create index newsletter_campaigns_recent on public.newsletter_campaigns(created_at desc);

-- Keep old campaign unsubscribe links valid when future campaigns are sent.
create table public.newsletter_unsubscribe_tokens (
  token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'),
  email text not null references public.newsletter_subscriptions(email) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.newsletter_unsubscribe_tokens enable row level security;
revoke all on public.newsletter_unsubscribe_tokens from public,anon,authenticated;
grant all on public.newsletter_unsubscribe_tokens to service_role;
create index newsletter_unsubscribe_email on public.newsletter_unsubscribe_tokens(email);

create function public.queue_newsletter_campaign(
  p_actor uuid,p_campaign uuid,p_subject text,p_body text,p_recipients jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_inserted integer; v_count integer;
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role in ('owner','admin')) then
    raise exception 'FORBIDDEN';
  end if;
  if p_campaign is null or length(trim(coalesce(p_subject,''))) not between 5 and 160
     or p_subject ~ '[\r\n]' or length(trim(coalesce(p_body,''))) not between 10 and 5000
     or jsonb_typeof(p_recipients) is distinct from 'array' then
    raise exception 'NEWSLETTER_INVALID';
  end if;
  if jsonb_array_length(p_recipients)>10000 then raise exception 'NEWSLETTER_INVALID'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_recipients) as r(email text,token_hash text,unsubscribe_url text)
    where r.email is null or r.token_hash !~ '^[a-f0-9]{64}$' or r.unsubscribe_url is null
      or length(r.unsubscribe_url)>1000
  ) then raise exception 'NEWSLETTER_INVALID'; end if;

  insert into public.newsletter_campaigns(id,created_by,subject,body)
    values(p_campaign,p_actor,trim(p_subject),trim(p_body)) on conflict(id) do nothing;
  get diagnostics v_inserted=row_count;
  if v_inserted=0 then
    select recipient_count into v_count from public.newsletter_campaigns where id=p_campaign;
    return jsonb_build_object('queued',coalesce(v_count,0),'already_queued',true);
  end if;

  insert into public.newsletter_unsubscribe_tokens(token_hash,email)
  select r.token_hash,r.email
    from jsonb_to_recordset(p_recipients) as r(email text,token_hash text,unsubscribe_url text)
    join public.newsletter_subscriptions s on s.email=r.email and s.status='subscribed'
  on conflict(token_hash) do nothing;

  insert into public.notification_outbox(dedupe,email,subject,body,kind)
  select 'newsletter-campaign:'||p_campaign::text||':'||md5(s.email),s.email,trim(p_subject),
         trim(p_body)||E'\n\nUnsubscribe: '||r.unsubscribe_url,'newsletter_campaign'
    from jsonb_to_recordset(p_recipients) as r(email text,token_hash text,unsubscribe_url text)
    join public.newsletter_subscriptions s on s.email=r.email and s.status='subscribed'
  on conflict(dedupe) do nothing;
  get diagnostics v_count=row_count;
  update public.newsletter_campaigns set recipient_count=v_count where id=p_campaign;
  insert into public.audit_log(actor,action,resource,resource_id)
    values(p_actor,'newsletter_campaign_queued','newsletter_campaigns',p_campaign::text);
  return jsonb_build_object('queued',v_count,'already_queued',false);
end $$;
revoke all on function public.queue_newsletter_campaign(uuid,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.queue_newsletter_campaign(uuid,uuid,text,text,jsonb) to service_role;
alter function public.queue_newsletter_campaign(uuid,uuid,text,text,jsonb) set statement_timeout='20s';

commit;
