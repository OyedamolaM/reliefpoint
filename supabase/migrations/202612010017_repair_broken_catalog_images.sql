begin;

-- Replace catalog image URLs confirmed broken on the live storefront with
-- product-specific packshots from the corresponding product pages.
update public.products
set image = 'https://healthplusnigeria.com/cdn/shop/files/Amoxil_20Beecham_20_28Amoxicillin_29_20500mg_20Blister_20Caps_20x10_b2897d6f-0bf1-4388-be5e-c64bb88cd801.webp?v=1781453993&width=1000',
    image_alt = 'Amoxil Beecham 500 mg capsules, pack of 10',
    updated_at = now()
where slug = 'amoxicillin-500-capsules';

update public.products
set image = 'https://skinpopessentiel.com/cdn/shop/files/dove-deeply-nourishing-_1.jpg?v=1728762658',
    image_alt = 'Dove Deeply Nourishing body wash 500 ml bottle',
    updated_at = now()
where slug = 'dove-nourishing-body-wash';

update public.products
set image = 'https://storage.googleapis.com/mkhasa-c0b3a.appspot.com/products/dove-original-antiperspirant-roll-on-50ml1.jpg?GoogleAccessId=firebase-adminsdk-h7ys1%40mkhasa-c0b3a.iam.gserviceaccount.com&Expires=16447014000&Signature=KQ6OtnWQLZP7kkhOpcged6IHGt4xPKFASrBHrYrsCUz2HI2H%2F8coWFutkamXZO6HdSz76cda4nImrFaqUXaBjaWniMXZ6vv3IlMSiNQV1xc4kr1WnNpJbdRCQ4LMYL0BoxvCaM0DzB9lHfW5hp16DAeEvXsQT%2B%2FmpEtRgakDmMEXGleETpgEaAE8c9cEVaRKgwhkPGVnInJMbozPcAHf%2FvU3xS7XT5p0XMDJRJyadf9X%2FV4g1a%2F76vraD3F1EiGmWA4mmC5g1gWr%2BZBW0hewr%2BuIlTJliAJBZOM2A6oSUjb%2BBlURcvofDEy0yOS7BwBuT1cD5Mo7Dtl4YlylH6Gsrg%3D%3D',
    image_alt = 'Dove Original antiperspirant roll-on 50 ml',
    updated_at = now()
where slug = 'dove-original-roll-on';

update public.products
set image = 'https://www.emzorpharma.com/wp-content/uploads/2019/11/08-Paracetamol-96-WorldCup-Pack-View-01.png',
    image_alt = 'Emzor Paracetamol 500 mg 96-tablet pack',
    updated_at = now()
where slug = 'emzor-paracetamol-500';

update public.products
set image = 'https://d3ckuu7lxvlwp2.cloudfront.net/products/20901187606128f25128dc2product.webp',
    image_alt = 'Ciprotab 500 mg tablets, pack of 10',
    updated_at = now()
where slug = 'ciprofloxacin-500-tablets';

update public.products
set image = 'https://images.apollo247.in/pub/media/catalog/product/l/i/lis0012_1.jpg',
    image_alt = 'Listerine Cool Mint mouthwash 250 ml',
    updated_at = now()
where slug = 'listerine-cool-mint-mouthwash';

update public.products
set image = 'https://www.huntoffice.co.uk/images/P/auto_20230117094532_44450175_00_63c66f5a50f90003235075_CM0453-jpg-q64-mw500.avif',
    image_alt = 'Click Medical sterile gauze swabs 7.5 cm by 7.5 cm, pack of 5',
    updated_at = now()
where slug = 'sterile-gauze-swabs';

update public.products
set image = 'https://www.vitabiotics.com/cdn/shop/files/Pregnacare_Original_1028x1028_b9a8a51a-2cc1-4ee6-beb7-836f4379e2d0.png?v=1772442461',
    image_alt = 'Vitabiotics Pregnacare Original tablets',
    updated_at = now()
where slug = 'pregnacare-original';

update public.products
set image = 'https://gomed.ng/_next/image?url=https%3A%2F%2Fdirectus.gomed.ng%2Fassets%2Fdd64cb53-56d8-4604-8d07-65527a46f487%3Fwidth%3D400%26quality%3D65%26format%3Dwebp&w=640&q=75',
    image_alt = 'Portable mesh nebulizer device',
    updated_at = now()
where slug = 'portable-mesh-nebulizer';

update public.products
set image = 'https://cdn.shopperswarehouse.com/live/images/f0a2b5-1752709781861-086df5.jpg',
    image_alt = 'Nestle NAN Optipro 2 infant formula 400 g tin',
    updated_at = now()
where slug = 'nan-optipro-2';

update public.products
set image = 'https://www.mykiakia.com/assets/images/backend/product/featured/67758c7a21eab1735756922.jpg',
    image_alt = 'Nestle Milo ready-to-drink malt beverage 180 ml carton',
    updated_at = now()
where slug = 'milo-ready-to-drink';

update public.products
set image = 'https://images.apollo247.in/pub/media/catalog/product/C/L/CLO1253_1-JULY23_1.jpg',
    image_alt = 'Closeup Deep Action toothpaste tube',
    updated_at = now()
where slug = 'closeup-deep-action-toothpaste';

update public.products
set image = 'https://cdn.shopify.com/s/files/1/0027/7263/1621/products/wellwoman-originalusethisfront.png?v=1587029033',
    image_alt = 'Vitabiotics Wellwoman Original pack',
    updated_at = now()
where slug = 'wellwoman-original-30';

update public.products
set image = 'https://www.omron-healthcare.com/images/fit=crop-50-50,fm=webp,h=1080,q=60,w=1080/products/m3_02-1.jpg?signature=98ab8892285e5e137da093ff55fcb83cc4d3dd1e009a1a4bd970bc12285f14db',
    image_alt = 'Omron M3 blood pressure monitor with cuff',
    updated_at = now()
where slug = 'omron-m3-bp-monitor';

update public.products
set image = 'https://gomed.ng/_next/image?url=https%3A%2F%2Fdirectus.gomed.ng%2Fassets%2F5a5478c9-91f1-4587-8cd2-7b762039bd63%3Fwidth%3D400%26quality%3D65%26format%3Dwebp&w=640&q=75',
    image_alt = 'Gaviscon Advance oral suspension 150 ml bottle',
    updated_at = now()
where slug = 'gaviscon-advance-liquid';

update public.products
set name = 'Beurer FT 09 Digital Thermometer',
    brand = 'Beurer',
    image = 'https://www.shop-beurer.com/cdn/shop/products/FT09-India-C_1200x1200.jpg?v=1745869130',
    image_alt = 'Beurer FT 09/1 white digital thermometer',
    updated_at = now()
where slug = 'digital-thermometer';

update public.products
set image = 'https://images.apollo247.in/pub/media/catalog/product/J/O/JOH0030_1-AUG23_1.jpg',
    image_alt = 'Johnson’s Baby Lotion 200 ml bottle',
    updated_at = now()
where slug = 'johnsons-baby-lotion';

update public.products
set image = 'https://www.dettol.com.ng/static/4b9e3b315aba7242ac565d5abf45769d/f2e3a/dettol-asl-med-0_165.webp',
    image_alt = 'Dettol Antiseptic Liquid Original 165 ml bottle',
    updated_at = now()
where slug = 'dettol-antiseptic-liquid';

update public.products
set image = 'https://images.apollo247.in/pub/media/catalog/product/A/C/ACC0012_1-JULY23_1.jpg',
    image_alt = 'Accu-Chek Softclix Lancets 25-count pack',
    updated_at = now()
where slug = 'accu-chek-softclix-lancets';

update public.products
set image = 'https://images.apollo247.in/pub/media/catalog/product/c/e/cer0617_1_.jpg',
    image_alt = 'CeraVe SA Smoothing Cleanser 236 ml bottle',
    updated_at = now()
where slug = 'cerave-sa-smoothing-cleanser';

update public.products
set image = 'https://www.shopmamatega.com/cdn/shop/products/5410076926046_87bbb113-4335-4332-a4ea-cfd6b1c9c546_1000x.png?v=1702122006',
    image_alt = 'Oral-B Complete toothpaste 100 ml tube',
    updated_at = now()
where slug = 'oral-b-complete-toothpaste';

update public.products
set name = 'Panadol Advance 500 mg Tablets (pack of 30)',
    detail = 'Panadol Advance paracetamol tablets - pack of 30',
    image = 'https://healthplusnigeria.com/cdn/shop/files/Panadol_20Advance_20500mg_20Tablets_20x30_1039cfd8-4715-44f3-8c53-f6861fac3d98.webp?v=1789561497&width=1000',
    image_alt = 'Panadol Advance 500 mg tablets, pack of 30',
    updated_at = now()
where slug = 'panadol-advance-500';

update public.products
set image = 'https://healthplusnigeria.com/cdn/shop/files/Calpol_202_20months_20Sugar_20Free_20Infant_20Suspension_20_28Strawberry_29_20100ml_7fcb2aac-0306-45c2-af63-5e44e2154b6b.webp?v=1789561376&width=1000',
    image_alt = 'Calpol Infant Suspension strawberry 100 ml',
    updated_at = now()
where slug = 'calpol-infant-suspension-100ml';

update public.products
set name = 'Imodium 2 mg Capsules',
    brand = 'Imodium',
    detail = 'Imodium loperamide capsules · pack of 6',
    image = 'https://healthplusnigeria.com/cdn/shop/files/Imodium_20by_20Janssen_202mg_20Capsule_20x6_d6c32db5-8688-49ea-863f-267e5b99ee60.webp?v=1789561699&width=1000',
    image_alt = 'Imodium by Janssen 2 mg capsules, pack of 6',
    updated_at = now()
where slug = 'loperamide-2-capsules';

update public.products
set name = 'Betadine Standardized Microbicidal Solution 10% w/v',
    brand = 'Betadine',
    detail = 'Povidone-iodine topical solution · 100 ml',
    image = 'https://gepharmacy.com/cdn/shop/files/betadine_100ml.webp?v=1741909585',
    image_alt = 'Betadine 10% povidone-iodine topical solution 100 ml bottle',
    updated_at = now()
where slug = 'povidone-iodine-solution';

update public.products
set name = 'Closeup Deep Action Toothpaste 150 g',
    detail = 'Closeup Deep Action menthol toothpaste · 150 g',
    image_alt = 'Closeup Deep Action toothpaste 150 g tube',
    updated_at = now()
where slug = 'closeup-deep-action-toothpaste';

commit;
