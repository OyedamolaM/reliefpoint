begin;

-- Seed a balanced starter catalog. The pharmacy has confirmed these starter
-- items are stocked; availability is staff-controlled in this application.
with seed(name, slug, detail, category, brand, price_kobo, image, image_alt, prescription) as (
  values
  ('Coartem 20/120 mg Tablets', 'coartem-20-120-tablets', 'Artemether and lumefantrine tablets · pack of 24', 'Prescriptions', 'Coartem', 1850000, 'https://allschoolabs.com/wp-content/uploads/2024/04/1587990088979-lg.jpg', 'Coartem 20/120 mg 24-tablet pack', true),
  ('Amoxil 500 mg Capsules', 'amoxicillin-500-capsules', 'Amoxil (amoxicillin) capsules · pack of 21', 'Prescriptions', 'Amoxil', 420000, 'https://healthplusnigeria.com/cdn/shop/files/Amoxil_20Beecham_20_28Amoxicillin_29_20500mg_20Blister_20Caps_20x10_19139a49-bd43-4955-b23b-840e2489af4d.webp?v=1773392761', 'Amoxil Beecham 500 mg capsules', true),
  ('Ciprotab 500 mg Tablets', 'ciprofloxacin-500-tablets', 'Ciprotab (ciprofloxacin) tablets · pack of 10', 'Prescriptions', 'Ciprotab', 350000, 'https://precious-pharmacy.com/cdn/shop/products/ciprotab-500_503x503.jpg?v=1597149862', 'Ciprotab 500 mg tablets', true),
  ('Amlodipine 5 mg Tablets', 'amlodipine-5-tablets', 'Amlodipine tablets · pack of 30', 'Prescriptions', 'Generic', 280000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative image for amlodipine tablets', true),
  ('Metformin 500 mg Tablets', 'metformin-500-tablets', 'Metformin tablets · pack of 30', 'Prescriptions', 'Generic', 250000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative image for metformin tablets', true),

  ('Emzor Paracetamol 500 mg', 'emzor-paracetamol-500', 'Paracetamol tablets · pack of 96', 'OTC', 'Emzor', 550000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Emzor paracetamol retail pack', false),
  ('Panadol Advance 500 mg', 'panadol-advance-500', 'Paracetamol tablets · pack of 100', 'OTC', 'Panadol', 450000, 'https://healthplusnigeria.com/cdn/shop/files/Panadol_20Pain_20and_20Fever_20500mg_20x100_20Tablets_34e22846-da0e-4bfa-845d-c7e65debb8f7.webp?v=1784135628&width=1000', 'Panadol pain and fever tablets pack', false),
  ('ORS Rehydration Sachets', 'ors-rehydration-sachets', 'Oral rehydration salts · sachets', 'OTC', 'Generic', 120000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative image for oral rehydration salts', false),
  ('Cetirizine 10 mg Tablets', 'cetirizine-10-tablets', 'Cetirizine tablets · pack of 10', 'OTC', 'Generic', 150000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative image for cetirizine tablets', false),
  ('Gaviscon Advance Liquid', 'gaviscon-advance-liquid', 'Alginate reflux relief liquid · 150 ml', 'OTC', 'Gaviscon', 950000, 'https://media.naheed.pk/catalog/product/cache/ff36c7bc52e2e5dbc63cd67fba513679/a/b/ab1058302-1.jpg', 'Gaviscon Advance liquid bottle', false),

  ('Wellman Original', 'wellman-original-30', 'Men’s multivitamin tablets · 30 tablets', 'Vitamins', 'Wellman', 1450000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Wellman Original multivitamin pack', false),
  ('Wellwoman Original', 'wellwoman-original-30', 'Women’s multivitamin tablets · 30 tablets', 'Vitamins', 'Wellwoman', 1699999, 'https://commercefiles.lon1.cdn.digitaloceanspaces.com/product/2024-08-14-66bd095a977e7.webp', 'Wellwoman Original multivitamin pack', false),
  ('Vitamin C 1000 mg', 'vitamin-c-1000-30', 'Vitamin C tablets · 30 tablets', 'Vitamins', 'Generic', 890000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack', false),
  ('Vitamin D3 1000 IU', 'vitamin-d3-1000-30', 'Vitamin D3 softgels · 30 softgels', 'Vitamins', 'Generic', 750000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack', false),
  ('Omega-3 Fish Oil', 'omega-3-fish-oil-30', 'Fish oil softgels · 30 softgels', 'Vitamins', 'Generic', 1250000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack', false),

  ('CeraVe Moisturising Cream', 'cerave-moisturising-cream', 'Moisturising cream · 340 g', 'Cosmetics', 'CeraVe', 1850000, 'https://aapharmacy.com.my/cdn/shop/files/Slide28_7e3c87f3-138a-4a34-a017-da94864eb7fe.jpg?v=1776842193', 'CeraVe moisturising cream jar', false),
  ('CeraVe Hydrating Cleanser', 'cerave-hydrating-cleanser', 'Hydrating facial cleanser · 236 ml', 'Cosmetics', 'CeraVe', 1650000, 'https://www.medoget.com/cdn/shop/products/download_2_31112809-f021-497a-82f8-b6530a822ae4.png?v=1669364634&width=1030', 'CeraVe hydrating cleanser bottle', false),
  ('Sebamed Clear Face Care Gel', 'sebamed-clear-face-gel', 'Lightweight face care gel · 50 ml', 'Cosmetics', 'Sebamed', 1200000, 'https://cdn.chanhtuoi.com/uploads/24/11/sebamed-clear-face-moisturising-care-gel_front_photo_original.jpeg', 'Sebamed Clear Face care gel tube', false),
  ('Nivea Sun Protect SPF 50+', 'nivea-sun-protect-spf50', 'Sun protection lotion · 50 ml', 'Cosmetics', 'Nivea', 1350000, 'https://htmpharmacy.my/site_media/img/9548-00003315_L_1.jpg', 'Nivea Sun SPF 50 product pack', false),
  ('Neutrogena Hydro Boost Water Gel', 'neutrogena-hydro-boost-gel', 'Hydrating face gel · 50 ml', 'Cosmetics', 'Neutrogena', 2200000, 'https://aapharmacy.com.my/cdn/shop/files/Slide28_7e3c87f3-138a-4a34-a017-da94864eb7fe.jpg?v=1776842193', 'Representative moisturiser product image', false),

  ('Pampers Baby-Dry Diapers Size 3', 'pampers-baby-dry-size-3', 'Baby diapers · size 3 pack', 'Mother & Child', 'Pampers', 950000, 'https://www.hoodmarket.com/cdn/shop/collections/baby-wellness-521454.jpg?v=1595790676', 'Pampers diapers in a baby care product assortment', false),
  ('Johnson’s Baby Lotion', 'johnsons-baby-lotion', 'Baby lotion · 200 ml', 'Mother & Child', 'Johnson’s', 450000, 'https://fatiat.com.ng/wp-content/uploads/2025/03/IMG_9175-scaled.jpg', 'Johnson’s baby lotion in a baby skincare set', false),
  ('Pampers Baby Wipes', 'pampers-baby-wipes', 'Gentle baby wipes · pack', 'Mother & Child', 'Pampers', 380000, 'https://www.hoodmarket.com/cdn/shop/collections/baby-wellness-521454.jpg?v=1595790676', 'Pampers baby care product assortment', false),
  ('Sudocrem Antiseptic Healing Cream', 'sudocrem-healing-cream', 'Antiseptic skin cream · 125 g', 'Mother & Child', 'Sudocrem', 850000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Sudocrem in a baby care product assortment', false),
  ('Dove Baby Sensitive Wash', 'dove-baby-sensitive-wash', 'Gentle baby wash · 400 ml', 'Mother & Child', 'Dove Baby', 650000, 'https://www.hoodmarket.com/cdn/shop/collections/baby-wellness-521454.jpg?v=1595790676', 'Dove Baby wash in a baby care product assortment', false),

  ('Omron M2 Blood Pressure Monitor', 'omron-m2-bp-monitor', 'Upper-arm blood pressure monitor · home device', 'Medical Devices', 'Omron', 6800000, 'https://media.zid.store/85a7959f-9f20-4846-b287-b2dbdee93204/dffeed1d-b98c-4cbe-8614-0290b96fa7fe.png', 'Omron M2 blood pressure monitor', false),
  ('Accu-Chek Guide Meter', 'accu-chek-guide-meter', 'Blood glucose meter · meter only', 'Medical Devices', 'Accu-Chek', 9500000, 'https://www.accu-chek.com/sites/g/files/papvje226/files/2023-06/Accu-Chek-Guide-meter-front-400x400_0.png', 'Accu-Chek Guide blood glucose meter', false),
  ('FineTest Auto-coding Premium Meter', 'finetest-premium-meter', 'Blood glucose meter · meter only', 'Medical Devices', 'FineTest', 6500000, 'https://api.torosgroup.com.ua/file-manager-thumb/8478/3a-600x600.webp', 'FineTest Auto-coding Premium meter', false),
  ('On Call Sure Glucose Meter', 'on-call-sure-glucose-meter', 'Blood glucose meter · meter only', 'Medical Devices', 'On Call', 5500000, 'https://api.torosgroup.com.ua/file-manager-thumb/8478/3a-600x600.webp', 'Representative blood glucose meter product image', false),
  ('Digital Thermometer', 'digital-thermometer', 'Digital thermometer · home health device', 'Medical Devices', 'Generic', 350000, 'https://media.zid.store/85a7959f-9f20-4846-b287-b2dbdee93204/dffeed1d-b98c-4cbe-8614-0290b96fa7fe.png', 'Representative home medical device product image', false),

  ('Wellman Vitamin Drink', 'wellman-vitamin-drink', 'Vitamin drink · can', 'Health Drinks', 'Wellman', 250000, 'https://www.vitabioticsnigeria.com/wp-content/uploads/2025/05/Pack-Images-48.png', 'Wellman vitamin drink can', false),
  ('Daravit Health Drink', 'daravit-health-drink', 'Health drink · can', 'Health Drinks', 'Daravit', 180000, 'https://www.daravit.com/wp-content/uploads/2021/12/Daravit_Health_Drink_Can-removebg-preview.png', 'Daravit health drink can', false),
  ('Ensure Original Vanilla', 'ensure-original-vanilla', 'Nutritional shake · 237 ml', 'Health Drinks', 'Ensure', 120000, 'https://healthplusnigeria.com/cdn/shop/files/Ensure_20Original_20Vanilla_20Shake_20237ml.webp?v=1764102687', 'Ensure Original Vanilla nutrition shake', false),
  ('Ensure Plus Vanilla', 'ensure-plus-vanilla', 'Nutritional shake · 237 ml', 'Health Drinks', 'Ensure Plus', 150000, 'https://healthplusnigeria.com/cdn/shop/files/Ensure_20Original_20Vanilla_20Shake_20237ml.webp?v=1764102687', 'Representative nutrition drink product image', false),
  ('Complan Original', 'complan-original', 'Nutritional drink mix · tin', 'Health Drinks', 'Complan', 850000, 'https://healthplusnigeria.com/cdn/shop/files/Ensure_20Original_20Vanilla_20Shake_20237ml.webp?v=1764102687', 'Representative nutrition drink product image', false),

  ('Dove Deeply Nourishing Body Wash', 'dove-nourishing-body-wash', 'Body wash · 500 ml', 'Personal Care', 'Dove', 750000, 'https://cdn.mafrservices.com/pim-content/KEN/media/product/118346/1773910804/118346_main.jpg', 'Dove body wash bottle', false),
  ('Vaseline Original Petroleum Jelly', 'vaseline-original-jelly', 'Skin protectant · 250 ml', 'Personal Care', 'Vaseline', 350000, 'https://cdn.shopify.com/s/files/1/0067/1576/8885/files/131_600x600.jpg?v=1684514814', 'Vaseline petroleum jelly in a personal care assortment', false),
  ('Nivea Fresh Active Deodorant', 'nivea-fresh-active-deodorant', 'Deodorant spray · 150 ml', 'Personal Care', 'Nivea', 450000, 'https://cdn.shopify.com/s/files/1/0067/1576/8885/files/131_600x600.jpg?v=1684514814', 'Nivea deodorant in a personal care assortment', false),
  ('Dove Beauty Cream Bar', 'dove-beauty-cream-bar', 'Beauty cream bar · 100 g', 'Personal Care', 'Dove', 250000, 'https://cdn.shopify.com/s/files/1/0067/1576/8885/files/131_600x600.jpg?v=1684514814', 'Dove soap in a personal care assortment', false),
  ('Neutrogena Hydro Boost Spray', 'neutrogena-hydro-boost-spray', 'Hydrating facial mist · 100 ml', 'Personal Care', 'Neutrogena', 1350000, 'https://htmpharmacy.my/site_media/img/9548-00003315_L_1.jpg', 'Representative personal care product image', false),

  ('Colgate Total Toothpaste', 'colgate-total-toothpaste', 'Toothpaste · 120 g', 'Oral Care', 'Colgate', 350000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Colgate toothpaste in an oral care product assortment', false),
  ('Sensodyne Repair & Protect', 'sensodyne-repair-protect', 'Toothpaste for sensitive teeth · 75 ml', 'Oral Care', 'Sensodyne', 650000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Sensodyne toothpaste in an oral care product assortment', false),
  ('Oral-B Pro-Health Toothbrush', 'oral-b-pro-health-toothbrush', 'Manual toothbrush · single', 'Oral Care', 'Oral-B', 450000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Oral-B toothbrush in an oral care product assortment', false),
  ('Closeup Deep Action Toothpaste', 'closeup-deep-action-toothpaste', 'Toothpaste · 120 g', 'Oral Care', 'Closeup', 300000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Closeup toothpaste in an oral care product assortment', false),
  ('Colgate Plax Mouthwash', 'colgate-plax-mouthwash', 'Mouthwash · 500 ml', 'Oral Care', 'Colgate', 750000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Colgate oral care product assortment', false),

  ('Dettol Antiseptic Liquid', 'dettol-antiseptic-liquid', 'Antiseptic liquid · 165 ml', 'First Aid', 'Dettol', 550000, 'https://precious-pharmacy.com/cdn/shop/products/Dettol-Liquid-Antiseptic-Disinfectant-tattoo_ucsq-25_165ml.jpg?v=1597150524', 'Dettol antiseptic liquid bottle', false),
  ('Hansaplast Washproof Plasters', 'hansaplast-washproof-plasters', 'Adhesive dressings · assorted pack', 'First Aid', 'Hansaplast', 500000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Crepe Bandage 10 cm', 'crepe-bandage-10cm', 'Elastic support bandage · 10 cm', 'First Aid', 'Generic', 450000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Sterile Gauze Swabs', 'sterile-gauze-swabs', 'Sterile gauze swabs · pack', 'First Aid', 'Generic', 350000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Saline Wound Wash', 'saline-wound-wash', 'Sterile saline wound wash · 100 ml', 'First Aid', 'Generic', 600000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false)
)
insert into public.products(
  name, slug, detail, category, brand, price_kobo, image, image_alt,
  directions, storage, prescription, deal, active, in_stock
)
select
  seed.name,
  seed.slug,
  seed.detail,
  seed.category,
  seed.brand,
  seed.price_kobo,
  seed.image,
  seed.image_alt,
  case when seed.prescription then 'Use only as prescribed by a registered healthcare professional.'
       else 'Follow the product packaging. Ask a pharmacist if you need guidance.' end,
  'Store as directed on the product packaging.',
  seed.prescription,
  false,
  true,
  true
from seed
on conflict (slug) do nothing;

commit;
