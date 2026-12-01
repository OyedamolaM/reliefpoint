begin;

insert into public.store_reviews (id, customer_name, rating, review_text, status)
values
  (
    '00000000-0000-4000-8000-000000000101',
    'Customer review pending',
    5,
    'Customer feedback is awaiting approval before it can be published.',
    'hidden'
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'Customer review pending',
    5,
    'Customer feedback is awaiting approval before it can be published.',
    'hidden'
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'Customer review pending',
    5,
    'Customer feedback is awaiting approval before it can be published.',
    'hidden'
  )
on conflict (id) do update
set customer_name = excluded.customer_name,
    rating = excluded.rating,
    review_text = excluded.review_text,
    status = excluded.status,
    updated_at = now();

commit;
