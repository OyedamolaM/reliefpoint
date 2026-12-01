begin;

-- HealthPlus changed the original product image URL; use the current Amoxil
-- Beecham 500 mg packshot so the seeded product no longer loads a 404.
update public.products
set image = 'https://healthplusnigeria.com/cdn/shop/files/Amoxil_20Beecham_20_28Amoxicillin_29_20500mg_20Blister_20Caps_20x10_b2897d6f-0bf1-4388-be5e-c64bb88cd801.webp?v=1781453993&width=1000',
    image_alt = 'Amoxil Beecham (amoxicillin) 500 mg blister capsules, pack of 10',
    updated_at = now()
where slug = 'amoxicillin-500-capsules';

commit;
