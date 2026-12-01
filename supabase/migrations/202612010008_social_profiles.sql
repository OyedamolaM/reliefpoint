begin;

-- Keep public social links current across the storefront and contact pages.
update public.settings
set public_data = coalesce(public_data, '{}'::jsonb)
  || jsonb_build_object(
    'facebook_url', 'https://www.facebook.com/share/1C1u8MWnF6/',
    'instagram_url', 'https://www.instagram.com/reliefpointpharmacyng',
    'tiktok_url', 'https://www.tiktok.com/@reliefpointpharmacyng'
  )
where id = true;

commit;
