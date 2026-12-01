begin;

-- Make previously seeded copies visible on the public health-tips page too.
update public.blog_posts
set status = 'published',
    published_at = coalesce(published_at, now()),
    updated_at = now()
where slug in (
  'high-blood-pressure-can-be-silent',
  'antibiotics-are-not-for-every-infection',
  'keep-medicines-away-from-heat-and-moisture'
)
and status = 'draft';

commit;
