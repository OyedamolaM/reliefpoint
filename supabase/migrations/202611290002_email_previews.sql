-- Preserve the exact customer-facing message after the provider accepts it.
alter table public.notification_outbox
  add column sent_html text,
  add column sent_text text;
