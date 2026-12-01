begin;

-- Second half of the 100-item starter catalog. Availability is explicitly
-- staff-controlled and was confirmed by the pharmacy for this starter list.
with seed(name, slug, detail, category, brand, price_kobo, image, image_alt, prescription) as (
  values
  ('Azithromycin 500 mg Tablets', 'azithromycin-500-tablets', 'Azithromycin tablets · pack of 3', 'Prescriptions', 'Generic', 650000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative medicine pack image', true),
  ('Losartan 50 mg Tablets', 'losartan-50-tablets', 'Losartan tablets · pack of 30', 'Prescriptions', 'Generic', 600000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative medicine pack image', true),
  ('Omeprazole 20 mg Capsules', 'omeprazole-20-capsules', 'Omeprazole capsules · pack of 14', 'Prescriptions', 'Generic', 350000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative medicine pack image', true),
  ('Metronidazole 400 mg Tablets', 'metronidazole-400-tablets', 'Metronidazole tablets · pack of 21', 'Prescriptions', 'Generic', 300000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative medicine pack image', true),
  ('Atorvastatin 20 mg Tablets', 'atorvastatin-20-tablets', 'Atorvastatin tablets · pack of 30', 'Prescriptions', 'Generic', 800000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative medicine pack image', true),

  ('Ibuprofen 400 mg Tablets', 'ibuprofen-400-tablets', 'Ibuprofen tablets · pack of 10', 'OTC', 'Generic', 250000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative OTC medicine pack image', false),
  ('Strepsils Original Lozenges', 'strepsils-original-lozenges', 'Throat lozenges · pack', 'OTC', 'Strepsils', 550000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative throat lozenge pack image', false),
  ('Loperamide 2 mg Capsules', 'loperamide-2-capsules', 'Loperamide capsules · pack of 6', 'OTC', 'Generic', 200000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative OTC medicine pack image', false),
  ('Aluminium Hydroxide Antacid', 'aluminium-hydroxide-antacid', 'Antacid suspension · 200 ml', 'OTC', 'Generic', 450000, 'https://media.naheed.pk/catalog/product/cache/ff36c7bc52e2e5dbc63cd67fba513679/a/b/ab1058302-1.jpg', 'Representative antacid product image', false),
  ('Benylin Dry Cough Syrup', 'benylin-dry-cough-syrup', 'Cough syrup · 100 ml', 'OTC', 'Benylin', 850000, 'https://medecify.com/storage/2025/07/IMG-213.jpeg', 'Representative OTC medicine pack image', false),

  ('Feroglobin B12 Capsules', 'feroglobin-b12-capsules', 'Iron and B vitamin supplement · 30 capsules', 'Vitamins', 'Feroglobin', 1350000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack image', false),
  ('Pregnacare Original', 'pregnacare-original', 'Pregnancy multivitamin · 30 tablets', 'Vitamins', 'Pregnacare', 1600000, 'https://commercefiles.lon1.cdn.digitaloceanspaces.com/product/2024-08-14-66bd095a977e7.webp', 'Representative vitamin supplement pack image', false),
  ('Zinc 20 mg Tablets', 'zinc-20-tablets', 'Zinc supplement · 30 tablets', 'Vitamins', 'Generic', 550000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack image', false),
  ('Vitamin B Complex', 'vitamin-b-complex-30', 'B-complex supplement · 30 tablets', 'Vitamins', 'Generic', 650000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack image', false),
  ('Seven Seas Cod Liver Oil', 'seven-seas-cod-liver-oil', 'Cod liver oil capsules · 30 capsules', 'Vitamins', 'Seven Seas', 1150000, 'https://f.nooncdn.com/p/v1685540394/N11820724A_1.jpg?width=800', 'Representative vitamin supplement pack image', false),

  ('CeraVe SA Smoothing Cleanser', 'cerave-sa-smoothing-cleanser', 'Smoothing cleanser · 236 ml', 'Cosmetics', 'CeraVe', 1950000, 'https://www.medoget.com/cdn/shop/products/download_2_31112809-f021-497a-82f8-b6530a822ae4.png?v=1669364634&width=1030', 'CeraVe cleanser product image', false),
  ('Sebamed Baby Lotion', 'sebamed-baby-lotion', 'Baby lotion · 200 ml', 'Cosmetics', 'Sebamed', 1100000, 'https://cdn.chanhtuoi.com/uploads/24/11/sebamed-clear-face-moisturising-care-gel_front_photo_original.jpeg', 'Representative Sebamed skincare product image', false),
  ('La Roche-Posay Anthelios SPF 50+', 'la-roche-posay-anthelios-spf50', 'Sun protection fluid · 50 ml', 'Cosmetics', 'La Roche-Posay', 3500000, 'https://htmpharmacy.my/site_media/img/9548-00003315_L_1.jpg', 'Representative sun protection product image', false),
  ('Nivea Soft Moisturising Cream', 'nivea-soft-moisturising-cream', 'Moisturising cream · 200 ml', 'Cosmetics', 'Nivea', 750000, 'https://aapharmacy.com.my/cdn/shop/files/Slide28_7e3c87f3-138a-4a34-a017-da94864eb7fe.jpg?v=1776842193', 'Representative moisturiser product image', false),
  ('Neutrogena Hydro Boost Cleanser', 'neutrogena-hydro-boost-cleanser', 'Hydrating cleanser · 200 ml', 'Cosmetics', 'Neutrogena', 1800000, 'https://aapharmacy.com.my/cdn/shop/files/Slide28_7e3c87f3-138a-4a34-a017-da94864eb7fe.jpg?v=1776842193', 'Representative skincare product image', false),

  ('Huggies DryNites Diapers', 'huggies-drynites-diapers', 'Disposable diapers · pack', 'Mother & Child', 'Huggies', 1200000, 'https://www.hoodmarket.com/cdn/shop/collections/baby-wellness-521454.jpg?v=1595790676', 'Representative baby care product assortment', false),
  ('Johnson’s Baby Shampoo', 'johnsons-baby-shampoo', 'Baby shampoo · 200 ml', 'Mother & Child', 'Johnson’s', 400000, 'https://fatiat.com.ng/wp-content/uploads/2025/03/IMG_9175-scaled.jpg', 'Johnson’s baby skincare product assortment', false),
  ('Nestlé NAN Optipro 2', 'nan-optipro-2', 'Follow-on infant formula · 400 g', 'Mother & Child', 'NAN', 1950000, 'https://www.hoodmarket.com/cdn/shop/collections/baby-wellness-521454.jpg?v=1595790676', 'Representative baby care product assortment', false),
  ('Chicco Baby Bottle 250 ml', 'chicco-baby-bottle-250', 'Baby feeding bottle · 250 ml', 'Mother & Child', 'Chicco', 850000, 'https://kikuuboonline.ams3.cdn.digitaloceanspaces.com/Category/Baby%20Products.jpg', 'Representative baby products assortment', false),
  ('Pampers Premium Care Wipes', 'pampers-premium-care-wipes', 'Baby wipes · pack', 'Mother & Child', 'Pampers', 500000, 'https://www.hoodmarket.com/cdn/shop/collections/baby-wellness-521454.jpg?v=1595790676', 'Pampers in a baby care product assortment', false),

  ('Omron M3 Blood Pressure Monitor', 'omron-m3-bp-monitor', 'Upper-arm blood pressure monitor · home device', 'Medical Devices', 'Omron', 9500000, 'https://media.zid.store/85a7959f-9f20-4846-b287-b2dbdee93204/dffeed1d-b98c-4cbe-8614-0290b96fa7fe.png', 'Representative Omron blood pressure monitor image', false),
  ('Finger Pulse Oximeter', 'finger-pulse-oximeter', 'Finger pulse oximeter · home health device', 'Medical Devices', 'Generic', 6500000, 'https://media.zid.store/85a7959f-9f20-4846-b287-b2dbdee93204/dffeed1d-b98c-4cbe-8614-0290b96fa7fe.png', 'Representative home medical device image', false),
  ('Portable Mesh Nebulizer', 'portable-mesh-nebulizer', 'Portable nebuliser · home health device', 'Medical Devices', 'Generic', 18000000, 'https://media.zid.store/85a7959f-9f20-4846-b287-b2dbdee93204/dffeed1d-b98c-4cbe-8614-0290b96fa7fe.png', 'Representative home medical device image', false),
  ('On Call Plus Test Strips', 'on-call-plus-test-strips', 'Blood glucose test strips · pack', 'Medical Devices', 'On Call', 950000, 'https://api.torosgroup.com.ua/file-manager-thumb/8478/3a-600x600.webp', 'Representative glucose monitoring product image', false),
  ('Accu-Chek Softclix Lancets', 'accu-chek-softclix-lancets', 'Lancets for blood glucose testing · pack', 'Medical Devices', 'Accu-Chek', 650000, 'https://www.accu-chek.com/sites/g/files/papvje226/files/2023-06/Accu-Chek-Guide-meter-front-400x400_0.png', 'Representative glucose monitoring product image', false),

  ('Ensure Original Strawberry', 'ensure-original-strawberry', 'Nutritional shake · 237 ml', 'Health Drinks', 'Ensure', 120000, 'https://healthplusnigeria.com/cdn/shop/files/Ensure_20Original_20Vanilla_20Shake_20237ml.webp?v=1764102687', 'Ensure Original nutrition shake', false),
  ('Nestlé Milo Ready-to-Drink Malt Beverage', 'milo-ready-to-drink', 'Ready-to-drink malt beverage · 180 ml', 'Health Drinks', 'Nestlé Milo', 180000, 'https://www.milo.com.ng/sites/default/files/2025-07/MILO_RTD_180ml_Box_A1N1_enNGOPT.png', 'Nestlé Milo ready-to-drink malt beverage 180 ml', false),

  ('Nivea Cocoa Butter Body Lotion', 'nivea-cocoa-butter-body-lotion', 'Body lotion · 400 ml', 'Personal Care', 'Nivea', 750000, 'https://cdn.shopify.com/s/files/1/0067/1576/8885/files/131_600x600.jpg?v=1684514814', 'Representative personal care product assortment', false),
  ('Dettol Original Handwash', 'dettol-original-handwash', 'Antibacterial hand wash · 200 ml', 'Personal Care', 'Dettol', 550000, 'https://precious-pharmacy.com/cdn/shop/products/Dettol-Liquid-Antiseptic-Disinfectant-tattoo_ucsq-25_165ml.jpg?v=1597150524', 'Dettol personal hygiene product image', false),
  ('Dove Original Roll-On', 'dove-original-roll-on', 'Antiperspirant roll-on · 50 ml', 'Personal Care', 'Dove', 500000, 'https://cdn.mafrservices.com/pim-content/KEN/media/product/118346/1773910804/118346_main.jpg', 'Representative Dove personal care product image', false),
  ('Vaseline Intensive Care Lotion', 'vaseline-intensive-care-lotion', 'Body lotion · 400 ml', 'Personal Care', 'Vaseline', 750000, 'https://cdn.shopify.com/s/files/1/0067/1576/8885/files/131_600x600.jpg?v=1684514814', 'Vaseline in a personal care product assortment', false),
  ('Johnson’s Adult Cotton Buds', 'johnsons-cotton-buds', 'Cotton buds · pack', 'Personal Care', 'Johnson’s', 250000, 'https://fatiat.com.ng/wp-content/uploads/2025/03/IMG_9175-scaled.jpg', 'Representative personal care product image', false),

  ('Oral-B Complete Toothpaste', 'oral-b-complete-toothpaste', 'Toothpaste · 100 ml', 'Oral Care', 'Oral-B', 400000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Oral-B in an oral care product assortment', false),
  ('Colgate Kids Toothpaste', 'colgate-kids-toothpaste', 'Children’s toothpaste · 50 ml', 'Oral Care', 'Colgate', 300000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Colgate in an oral care product assortment', false),
  ('Listerine Cool Mint Mouthwash', 'listerine-cool-mint-mouthwash', 'Mouthwash · 250 ml', 'Oral Care', 'Listerine', 750000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Representative oral care product image', false),
  ('Oral-B Essential Floss', 'oral-b-essential-floss', 'Dental floss · pack', 'Oral Care', 'Oral-B', 450000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Oral-B in an oral care product assortment', false),
  ('Dabur Herbal Toothpaste', 'dabur-herbal-toothpaste', 'Herbal toothpaste · 100 g', 'Oral Care', 'Dabur', 350000, 'https://themarketingworldmag.com/wp-content/uploads/2023/11/image_2023_11_17T12_32_36_020Z.png', 'Dabur in an oral care product assortment', false),

  ('Hansaplast Elastic Bandage', 'hansaplast-elastic-bandage', 'Elastic support bandage · 8 cm', 'First Aid', 'Hansaplast', 650000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Sterile Dressing Pads', 'sterile-dressing-pads', 'Sterile wound dressing pads · pack', 'First Aid', 'Generic', 450000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Microporous Surgical Tape', 'microporous-surgical-tape', 'Medical tape · roll', 'First Aid', 'Generic', 300000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Cotton Wool Roll', 'cotton-wool-roll', 'Absorbent cotton wool · roll', 'First Aid', 'Generic', 350000, 'https://intamarquewholesale.com/cdn/shop/collections/Childs_farm_-_baby_collection.jpg?v=1752572333&width=750', 'Representative first aid product assortment', false),
  ('Povidone-Iodine Solution', 'povidone-iodine-solution', 'Antiseptic solution · 100 ml', 'First Aid', 'Generic', 700000, 'https://precious-pharmacy.com/cdn/shop/products/Dettol-Liquid-Antiseptic-Disinfectant-tattoo_ucsq-25_165ml.jpg?v=1597150524', 'Representative antiseptic product image', false),
  ('Cetaphil Moisturizing Lotion', 'cetaphil-moisturizing-lotion-236ml', 'Moisturizing lotion · 236 ml', 'Cosmetics', 'Cetaphil', 2200000, 'https://media.centrepointstores.com/i/centrepoint/162643376_01-2100.jpg', 'Cetaphil moisturizing lotion with pump 236 ml', false),
  ('Vitabiotics Wellbaby Multivitamin Drops', 'wellbaby-multivitamin-drops', 'Multivitamin drops · 30 ml', 'Mother & Child', 'Wellbaby', 1950000, 'https://media.myaster.com/images/products/1048179/vitabiotics-wellbabyr-multi-vitamin-drops-30-ml/1048179_2_1.jpg', 'Vitabiotics Wellbaby multivitamin drops 30 ml', false),
  ('Calpol Infant Suspension', 'calpol-infant-suspension-100ml', 'Strawberry paracetamol suspension · 100 ml', 'OTC', 'Calpol', 1500000, 'https://mcgrocer.com/cdn/shop/files/10069288.jpg?v=1774104821&width=800', 'Calpol Infant Oral Suspension 100 ml', false)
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

-- Also make the first starter batch available when its migration ran earlier.
update public.products
set active = true, in_stock = true, updated_at = now()
where slug in (
  'coartem-20-120-tablets', 'amoxicillin-500-capsules', 'ciprofloxacin-500-tablets',
  'amlodipine-5-tablets', 'metformin-500-tablets', 'emzor-paracetamol-500',
  'panadol-advance-500', 'ors-rehydration-sachets', 'cetirizine-10-tablets',
  'gaviscon-advance-liquid', 'wellman-original-30', 'wellwoman-original-30',
  'vitamin-c-1000-30', 'vitamin-d3-1000-30', 'omega-3-fish-oil-30',
  'cerave-moisturising-cream', 'cerave-hydrating-cleanser', 'sebamed-clear-face-gel',
  'nivea-sun-protect-spf50', 'neutrogena-hydro-boost-gel', 'pampers-baby-dry-size-3',
  'johnsons-baby-lotion', 'pampers-baby-wipes', 'sudocrem-healing-cream',
  'dove-baby-sensitive-wash', 'omron-m2-bp-monitor', 'accu-chek-guide-meter',
  'finetest-premium-meter', 'on-call-sure-glucose-meter', 'digital-thermometer',
  'wellman-vitamin-drink', 'daravit-health-drink', 'ensure-original-vanilla',
  'ensure-plus-vanilla', 'complan-original', 'dove-nourishing-body-wash',
  'vaseline-original-jelly', 'nivea-fresh-active-deodorant', 'dove-beauty-cream-bar',
  'neutrogena-hydro-boost-spray', 'colgate-total-toothpaste', 'sensodyne-repair-protect',
  'oral-b-pro-health-toothbrush', 'closeup-deep-action-toothpaste', 'colgate-plax-mouthwash',
  'dettol-antiseptic-liquid', 'hansaplast-washproof-plasters', 'crepe-bandage-10cm',
  'sterile-gauze-swabs', 'saline-wound-wash'
);

commit;
