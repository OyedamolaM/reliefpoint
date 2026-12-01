begin;

-- Keep the public business address consistent across About, Contact and new receipts.
update public.settings
set public_data = coalesce(public_data, '{}'::jsonb)
  || jsonb_build_object('address', '50 Kudirat Abiola Way, Oregun, Ikeja, Lagos, Nigeria')
where id = true;

commit;
