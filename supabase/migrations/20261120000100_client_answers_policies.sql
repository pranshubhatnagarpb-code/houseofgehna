-- ─────────────────────────────────────────────────────────────────────────────
-- Client answers (20 Nov 2026):
--  • Legal name (proprietor, as on GST certificate): Pawan Jain
--  • Grievance officer: Pawan Jain, +91 99291 22529
--  • Showroom hours: 12 pm – 8 pm, Sunday closed
--  • Damaged items: report within 6 hours with an uninterrupted unboxing video
--  • Only buy-back (per product) — no change-of-mind returns, no exchange
-- Each update only touches values still at their earlier default/draft, so it
-- never overwrites edits the owner has made in admin.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.store_settings
  add column showroom_hours text not null default 'Monday to Saturday, 12 pm – 8 pm · Sunday closed'
    check (length(showroom_hours) <= 120);

update public.store_settings set legal_name = 'Pawan Jain'
  where id = 1 and legal_name = 'House of Gehna';

update public.store_settings set
  grievance_officer_name  = coalesce(grievance_officer_name, 'Pawan Jain'),
  grievance_officer_phone = coalesce(grievance_officer_phone, '+91 99291 22529')
where id = 1;

update public.store_settings set policy_returns = $md$
## Buy-back
We offer **buy-back only**. Buy-back terms are **different for each piece**. You will find the exact terms on every product page under **Buy-back**, and they are saved with your order, so the terms you bought under never change. Please keep your invoice. You will need it for buy-back.

If a product page does not show buy-back terms, call us on +91 99509 16244 before you buy and we will explain them.

## No returns or exchanges
Apart from buy-back, we do not accept returns or exchanges, including for change of mind. Please check the size, length and finish before you order, or call us if you are unsure.

## Damaged product correction
If a piece arrives damaged, tell us **within 6 hours of delivery** by calling +91 99509 16244. To request a correction or replacement, you must share a clear, **continuous unboxing video**:

- Start recording before opening the package.
- Show the package and shipping label clearly.
- Open the package on camera without interruption.
- Show the product and the damage clearly in the same video.
- Send the video with your claim as soon as possible.

Claims made after 6 hours, or without a valid, uninterrupted unboxing video, may not be accepted.

## Cancellations
You can cancel an order any time before it is shipped. Call us on +91 99509 16244 with your order number. Orders that are not paid are cancelled automatically after 24 hours.

## Refunds
Refunds for cancelled orders go back to the original payment method (UPI, card or net banking) through Razorpay. Banks usually take **5–7 working days** to credit the amount.
$md$
where id = 1 and policy_returns like '%[TO CONFIRM: 48 hours]%';

update public.store_settings set policy_shipping = replace(
  policy_shipping,
  'Every piece is packed in a sealed, tamper-evident parcel. Please record a short video while opening your parcel. It helps us resolve any issue quickly. [TO CONFIRM: courier insurance / open-box delivery]',
  'Every piece is packed in a sealed, tamper-evident parcel. **Record a continuous video while opening your parcel.** Damage must be reported within 6 hours of delivery with this video. See our Returns policy for details.'
) where id = 1;

update public.store_settings set policy_terms = replace(replace(replace(
  policy_terms,
  '**[TO CONFIRM: legal name as on GST certificate]**', '**Pawan Jain**'),
  '## Buy-back, exchange and returns', '## Buy-back and returns'),
  'See our Returns & exchanges policy and the Buy-back & Exchange section on each product page.',
  'We offer buy-back only, on the terms shown on each product page. We do not accept returns or exchanges. See our Returns policy.')
where id = 1;
