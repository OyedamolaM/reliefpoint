begin;

-- Publish the starter health articles on the public health-tips page.
do $$
declare
  v_author uuid;
  v_author_name text;
begin
  select r.user_id, coalesce(nullif(trim(p.name), ''), 'ReliefPoint Pharmacy team')
    into v_author, v_author_name
  from public.staff_roles r
  left join public.profiles p on p.id = r.user_id
  where r.role in ('owner', 'admin', 'editor')
  order by case r.role when 'owner' then 1 when 'admin' then 2 else 3 end, r.user_id
  limit 1;

  if v_author is null then
    raise notice 'No content author is set up yet; health tips were not seeded because no staff content author is configured.';
    return;
  end if;

  insert into public.blog_posts
    (title, slug, summary, category, cover, cover_alt, blocks, status, author_id, author_name, published_at)
  values
    (
      'High blood pressure can be silent',
      'high-blood-pressure-can-be-silent',
      'High blood pressure may not cause noticeable symptoms. Learn why regular checks and professional advice matter.',
      'Heart health',
      'https://images.pexels.com/photos/8088852/pexels-photo-8088852.jpeg?auto=compress&cs=tinysrgb&w=1400',
      'A person checking their blood pressure at home',
      '[
        {"type":"paragraph","text":"You can feel well and still have high blood pressure. The World Health Organization says the only way to detect hypertension is to have a health professional measure your blood pressure."},
        {"type":"heading","text":"Make checks part of your care"},
        {"type":"paragraph","text":"Ask a health professional how often you should have your blood pressure checked, especially if you have been advised to monitor it. If a reading concerns you, ask a qualified professional what it means for you rather than changing your medicines on your own."},
        {"type":"heading","text":"Small habits can support heart health"},
        {"type":"paragraph","text":"A healthy diet with less salt, regular physical activity and avoiding tobacco can help support blood pressure management. Your care plan should be tailored with a health professional."},
        {"type":"paragraph","text":"Source: World Health Organization, Hypertension fact sheet — https://www.who.int/news-room/fact-sheets/detail/hypertension"}
      ]'::jsonb,
      'published', v_author, v_author_name, now()
    ),
    (
      'Antibiotics are not for every infection',
      'antibiotics-are-not-for-every-infection',
      'Antibiotics treat some bacterial infections, not viral illnesses such as colds. Use them only as prescribed for you.',
      'Medicine safety',
      'https://images.pexels.com/photos/8657301/pexels-photo-8657301.jpeg?auto=compress&cs=tinysrgb&w=1400',
      'A pharmacist selecting medicine from pharmacy shelves',
      '[
        {"type":"paragraph","text":"Antibiotics work against certain bacterial infections. They do not treat viral illnesses such as colds. Taking them when they are not needed can contribute to antimicrobial resistance."},
        {"type":"heading","text":"Use antibiotics safely"},
        {"type":"paragraph","text":"Use an antibiotic only when it has been prescribed for you by a qualified health professional. Follow the directions you were given, and do not share antibiotics or use leftover medicine for a new illness."},
        {"type":"paragraph","text":"If you have questions about a prescribed antibiotic, side effects or missed doses, contact the prescriber or pharmacist who knows your treatment."},
        {"type":"paragraph","text":"Source: World Health Organization, Antibiotic resistance — https://www.who.int/news-room/fact-sheets/detail/antimicrobial-resistance"}
      ]'::jsonb,
      'published', v_author, v_author_name, now()
    ),
    (
      'Keep medicines away from heat and moisture',
      'keep-medicines-away-from-heat-and-moisture',
      'Hot, humid places can damage some medicines. A few simple storage habits can help protect your medicines and your family.',
      'Medicine safety',
      'https://images.pexels.com/photos/8657294/pexels-photo-8657294.jpeg?auto=compress&cs=tinysrgb&w=1400',
      'A pharmacist checking medicine bottles on a pharmacy shelf',
      '[
        {"type":"paragraph","text":"Heat, light and moisture can affect some medicines. A bathroom cabinet may expose them to steam and humidity, while a sunny windowsill or a spot beside a cooker can get too hot."},
        {"type":"heading","text":"Choose a safer storage place"},
        {"type":"paragraph","text":"Keep medicines in their original, labelled containers in a cool, dry place, away from children. Follow the storage instructions on each product; some medicines need refrigeration, while others should not be chilled."},
        {"type":"paragraph","text":"If a medicine has been exposed to heat or looks, smells or feels different, ask a pharmacist before using it. Keep all medicines out of sight and reach of children."},
        {"type":"paragraph","text":"Source: MedlinePlus, Storing your medicines — https://medlineplus.gov/ency/patientinstructions/000534.htm"}
      ]'::jsonb,
      'published', v_author, v_author_name, now()
    )
  on conflict (slug) do nothing;
end $$;

commit;
