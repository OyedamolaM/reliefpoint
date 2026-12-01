begin;

-- Replace known mismatched starter images with single-item product packshots.
update public.products
set name = 'Amoxil 500 mg Capsules',
    brand = 'Amoxil',
    detail = 'Amoxil (amoxicillin) capsules · pack of 21',
    image = 'https://healthplusnigeria.com/cdn/shop/files/Amoxil_20Beecham_20_28Amoxicillin_29_20500mg_20Blister_20Caps_20x10_19139a49-bd43-4955-b23b-840e2489af4d.webp?v=1773392761',
    image_alt = 'Amoxil Beecham 500 mg capsules',
    updated_at = now()
where slug = 'amoxicillin-500-capsules';

update public.products
set name = 'Ciprotab 500 mg Tablets',
    brand = 'Ciprotab',
    detail = 'Ciprotab (ciprofloxacin) tablets · pack of 10',
    image = 'https://precious-pharmacy.com/cdn/shop/products/ciprotab-500_503x503.jpg?v=1597149862',
    image_alt = 'Ciprotab 500 mg tablets',
    updated_at = now()
where slug = 'ciprofloxacin-500-tablets';

update public.products
set image = 'https://allschoolabs.com/wp-content/uploads/2024/04/1587990088979-lg.jpg',
    image_alt = 'Coartem 20/120 mg 24-tablet pack',
    updated_at = now()
where slug = 'coartem-20-120-tablets';

update public.products
set image = 'https://www.vitabioticsnigeria.com/wp-content/uploads/2025/05/Pack-Images-48.png',
    image_alt = 'Wellman vitamin drink can',
    updated_at = now()
where slug = 'wellman-vitamin-drink';

update public.products
set image = 'https://www.daravit.com/wp-content/uploads/2021/12/Daravit_Health_Drink_Can-removebg-preview.png',
    image_alt = 'Daravit health drink can',
    updated_at = now()
where slug in ('daravit-health-drink', 'daravit-health-drink-malt');

commit;
