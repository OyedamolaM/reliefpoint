begin;

insert into public.categories(
  name,navigation_group,navigation_order,navigation_label,top_navigation_label,
  show_in_navigation,show_in_top_nav
) values (
  'Cosmetics','Beauty & everyday care',10,'Cosmetics','',true,false
)
on conflict(name) do update set
  navigation_group=excluded.navigation_group,
  navigation_order=excluded.navigation_order,
  navigation_label=excluded.navigation_label,
  top_navigation_label=excluded.top_navigation_label,
  show_in_navigation=excluded.show_in_navigation,
  show_in_top_nav=excluded.show_in_top_nav;

-- Skincare products are part of the Cosmetics department; keep the former category
-- available in administration for later use, but remove it from customer navigation.
update public.products set category='Cosmetics',updated_at=now() where category='Skincare';
update public.categories set show_in_navigation=false,show_in_top_nav=false where name='Skincare';

commit;
