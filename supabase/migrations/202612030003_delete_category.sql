begin;

create or replace function public.delete_category(p_id uuid, p_actor uuid)
returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare category_name text;
begin
  if not exists(
    select 1 from public.staff_roles
    where user_id=p_actor and role in ('owner','admin')
  ) then raise exception 'FORBIDDEN'; end if;

  perform pg_advisory_xact_lock(827461091);
  select name into category_name from public.categories where id=p_id for update;
  if category_name is null then raise exception 'CATEGORY_UNAVAILABLE'; end if;

  update public.products
    set category='',subcategory_id=null,updated_at=now()
    where category=category_name;
  delete from public.categories where id=p_id;

  insert into public.audit_log(actor,action,resource,resource_id)
    values(p_actor,'category_deleted','categories',p_id::text);
end $$;

revoke all on function public.delete_category(uuid,uuid) from public,anon,authenticated;
grant execute on function public.delete_category(uuid,uuid) to service_role;
alter function public.delete_category(uuid,uuid) set statement_timeout='10s';

commit;
