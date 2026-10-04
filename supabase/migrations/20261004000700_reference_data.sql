-- ─────────────────────────────────────────────────────────────────────────────
-- Reference data needed in every environment (NOT demo data): categories and
-- filter options. Editable later in the admin panel.
-- ─────────────────────────────────────────────────────────────────────────────

insert into public.categories (slug, name, description, sort_order) values
  ('rings',     'Rings',     'Everyday bands, statement rings and sterling silver solitaires.', 10),
  ('earrings',  'Earrings',  'Studs, hoops, jhumkas and chandbalis for every mood.',            20),
  ('pendants',  'Pendants',  'Meaningful pendants to wear close to the heart.',                 30),
  ('chains',    'Chains',    'Fine and bold silver chains in lengths that layer well.',          40),
  ('bracelets', 'Bracelets', 'Charm bracelets, links and kadas.',                               50),
  ('anklets',   'Anklets',   'Payals and anklets, from traditional ghungroo to minimal.',       60),
  ('sets',      'Sets',      'Necklace sets made for weddings, festivals and gifting.',         70)
on conflict (slug) do nothing;

insert into public.filter_options (option_group, value, label, sort_order) values
  ('metal',    'silver',       'Silver',               10),

  ('purity',   '925',          '92.5 Sterling Silver', 10),
  ('purity',   '999',          '99.9 Fine Silver',     20),

  ('occasion', 'daily-wear',   'Daily Wear',           10),
  ('occasion', 'office',       'Office',               20),
  ('occasion', 'party',        'Party',                30),
  ('occasion', 'festive',      'Festive',              40),
  ('occasion', 'wedding',      'Wedding',              50),
  ('occasion', 'gifting',      'Gifting',              60),

  ('gender',   'women',        'Women',                10),
  ('gender',   'men',          'Men',                  20),
  ('gender',   'kids',         'Kids',                 30),
  ('gender',   'unisex',       'Unisex',               40),

  ('finish',   'silver',       'Silver',               10),
  ('finish',   'oxidised',     'Oxidised',             20),
  ('finish',   'rose-gold',    'Rose Gold Plated',     30),
  ('finish',   'gold-plated',  'Gold Plated',          40)
on conflict (option_group, value) do nothing;
