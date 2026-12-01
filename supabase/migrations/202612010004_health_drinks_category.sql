begin;

insert into public.categories(
  name,navigation_group,navigation_order,navigation_label,top_navigation_label,
  show_in_navigation,show_in_top_nav
) values (
  'Health Drinks','Medicines & health',45,'Health drinks','',true,false
)
on conflict(name) do update set
  navigation_group=excluded.navigation_group,
  navigation_order=excluded.navigation_order,
  navigation_label=excluded.navigation_label,
  top_navigation_label=excluded.top_navigation_label,
  show_in_navigation=excluded.show_in_navigation,
  show_in_top_nav=excluded.show_in_top_nav;

commit;
