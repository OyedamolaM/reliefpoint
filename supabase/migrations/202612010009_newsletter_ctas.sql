begin;

alter table public.newsletter_campaigns
  add column if not exists cta_label text,
  add column if not exists cta_url text;

alter table public.notification_outbox
  add column if not exists cta_label text,
  add column if not exists cta_url text;

create function public.queue_newsletter_campaign_with_cta(
  p_actor uuid,
  p_campaign uuid,
  p_subject text,
  p_body text,
  p_recipients jsonb,
  p_cta_label text,
  p_cta_url text
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
  v_result jsonb;
begin
  if (p_cta_label is null) <> (p_cta_url is null)
     or (p_cta_label is not null and length(trim(p_cta_label)) not between 1 and 40)
     or (p_cta_url is not null and length(trim(p_cta_url)) > 1000) then
    raise exception 'NEWSLETTER_INVALID';
  end if;

  if p_cta_url is not null
     and p_cta_url !~* '^https://[^/@[:space:]]+(/[^[:space:]]*)?$'
     and p_cta_url !~ '^/[^/[:space:]][^[:space:]]*$'
     and p_cta_url <> '/' then
    raise exception 'NEWSLETTER_INVALID';
  end if;

  v_result := public.queue_newsletter_campaign(
    p_actor, p_campaign, p_subject, p_body, p_recipients
  );

  if coalesce((v_result->>'already_queued')::boolean, false) = false then
    update public.newsletter_campaigns
    set cta_label = nullif(trim(p_cta_label), ''),
        cta_url = nullif(trim(p_cta_url), '')
    where id = p_campaign;

    update public.notification_outbox
    set cta_label = nullif(trim(p_cta_label), ''),
        cta_url = nullif(trim(p_cta_url), '')
    where dedupe like 'newsletter-campaign:' || p_campaign::text || ':%';
  end if;

  return v_result;
end;
$$;

revoke all on function public.queue_newsletter_campaign_with_cta(uuid,uuid,text,text,jsonb,text,text)
  from public,anon,authenticated;
grant execute on function public.queue_newsletter_campaign_with_cta(uuid,uuid,text,text,jsonb,text,text)
  to service_role;
alter function public.queue_newsletter_campaign_with_cta(uuid,uuid,text,text,jsonb,text,text)
  set statement_timeout='20s';

commit;
