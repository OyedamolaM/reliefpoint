begin;

-- Keep the three seeded review records editable in admin, but do not present
-- unverified feedback as real customer testimony on the public storefront.
update public.store_reviews
set customer_name = 'Customer review pending',
    review_text = 'Customer feedback is awaiting approval before it can be published.',
    status = 'hidden',
    updated_at = now()
where id in (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000102',
  '00000000-0000-4000-8000-000000000103'
)
and review_text like 'Placeholder review:%';

commit;
