-- ─────────────────────────────────────────────────────────────────────────────
-- Client answers (Nov 2026):
--  • GSTIN 08AVLPJ7937R1ZH (proprietorship — legal name = proprietor's name as on
--    the GST certificate; still pending, so legal_name stays editable in settings).
--  • Buy-back / exchange terms differ per product → stored on each product and
--    snapshotted onto order items so the terms a customer bought under never change.
--  • The shop sells silver and gold-polished silver only → finish label wording.
-- ─────────────────────────────────────────────────────────────────────────────

update public.store_settings set gstin = '08AVLPJ7937R1ZH' where id = 1 and gstin is null;

alter table public.products
  add column buyback_policy text not null default '' check (length(buyback_policy) <= 2000);

comment on column public.products.buyback_policy is
  'Buy-back / exchange terms for this piece, shown on the product page. Empty = "ask us" fallback.';

alter table public.order_items
  add column buyback_policy text;

comment on column public.order_items.buyback_policy is
  'Snapshot of products.buyback_policy at the time of the order.';

update public.filter_options set label = 'Gold Polish'
  where option_group = 'finish' and value = 'gold-plated' and label = 'Gold Plated';
update public.filter_options set label = 'Rose Gold Polish'
  where option_group = 'finish' and value = 'rose-gold' and label = 'Rose Gold Plated';
