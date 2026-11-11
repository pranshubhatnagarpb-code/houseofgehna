-- ─────────────────────────────────────────────────────────────────────────────
-- Draft policy pages (markdown, editable in admin → Settings). Facts not yet
-- confirmed by the client are marked [TO CONFIRM] and highlighted on the site.
-- Only fills empty fields, so it never overwrites the owner's edits.
-- Supported markdown: ## / ### headings, paragraphs, "- " lists, **bold**, [links](url).
-- ─────────────────────────────────────────────────────────────────────────────

update public.store_settings set policy_shipping = $md$
We deliver **only within Rajasthan**. Enter your pincode on any product page or in your bag to check delivery to your address.

## Delivery charges
Delivery is **free** on every order. All prices already include GST.

## Delivery time
Most orders are packed within 1–2 working days and delivered within **3–5 working days** of payment. Udaipur city orders usually arrive sooner. The estimate for your pincode is shown before you pay.

## Tracking
As soon as your order is shipped, we email you the courier name and tracking number. You can also see it any time under **My orders** or from the link in your order confirmation.

## Packaging and safety
Every piece is packed in a sealed, tamper-evident parcel. Please record a short video while opening your parcel. It helps us resolve any issue quickly. [TO CONFIRM: courier insurance / open-box delivery]

## Failed delivery
If the courier cannot reach you after repeated attempts, the parcel comes back to us and we will call you to arrange re-delivery.

## Questions
Call us on +91 99509 16244 or visit our showroom in Ashok Nagar, Udaipur.
$md$
where id = 1 and policy_shipping = '';

update public.store_settings set policy_returns = $md$
## Buy-back and exchange
Buy-back and exchange terms are **different for each piece**. You will find the exact terms on every product page under **Buy-back & Exchange**, and they are saved with your order, so the terms you bought under never change. Please keep your invoice. You will need it for any buy-back or exchange.

If a product page does not show buy-back terms, call us on +91 99509 16244 before you buy and we will explain them.

## Damaged, wrong or missing items
If your parcel arrives damaged, or a piece is wrong or missing, tell us within **[TO CONFIRM: 48 hours]** of delivery by calling +91 99509 16244. Please share photos and your unboxing video. Once we confirm the issue, we will send a replacement or give a full refund. [TO CONFIRM]

## Change of mind
Apart from the buy-back and exchange terms shown on the product page, we are not able to accept returns for change of mind. [TO CONFIRM]

## Cancellations
You can cancel an order any time before it is shipped. Call us on +91 99509 16244 with your order number. Orders that are not paid are cancelled automatically after 24 hours.

## Refunds
Approved refunds go back to the original payment method (UPI, card or net banking) through Razorpay. Banks usually take **5–7 working days** to credit the amount.
$md$
where id = 1 and policy_returns = '';

update public.store_settings set policy_privacy = $md$
This policy explains what information House of Gehna collects when you shop with us, and how we use it.

## What we collect
- Your name, phone number, email address and delivery address, so we can deliver your order and contact you about it.
- Your order history, so you can see your orders and download invoices.
- Your GSTIN, only if you choose to enter one for a business invoice.

## Payments
Payments are processed securely by **Razorpay**. We never see or store your card, UPI or bank details.

## How we use it
We use your details only to process and deliver orders, send order updates, issue GST invoices and answer your questions. We do **not** sell or rent your information to anyone. We share only what is needed with our courier partner, Razorpay, and our email and hosting providers, to run the store.

## Your bag and wishlist
Your bag and wishlist are saved in your own browser so they are still there when you come back. If you sign in, your wishlist is saved to your account.

## How long we keep it
We keep order and invoice records for as long as Indian tax law requires. You can ask us to delete your account at any time.

## Contact
For any privacy question or request, contact our Grievance Officer (details in the website footer) or call +91 99509 16244.
$md$
where id = 1 and policy_privacy = '';

update public.store_settings set policy_terms = $md$
These terms apply when you use this website or buy from House of Gehna.

## Who we are
This website is run by **[TO CONFIRM: legal name as on GST certificate]**, trading as House of Gehna, 431 B, Bhopalpura Main Rd, Near Lotus Showroom, Ashok Nagar, Udaipur, Rajasthan 313001. GSTIN: 08AVLPJ7937R1ZH.

## Products and prices
- All prices are in Indian Rupees and **inclusive of all taxes**.
- Every piece is handmade or hand-finished, so small differences in weight, colour and finish from the photos are normal.
- Weights shown are approximate. Prices are fixed per piece and do not change with the weight.
- Product details, including the country of origin, are shown on each product page.

## Orders
Your order is confirmed once payment succeeds. We may cancel an order and give a full refund if a piece turns out to be unavailable or a price was shown incorrectly.

## Delivery area
We currently deliver only to addresses in Rajasthan. See our Shipping policy for details.

## Buy-back, exchange and returns
See our Returns & exchanges policy and the Buy-back & Exchange section on each product page.

## Reviews
Only customers who have received a product can review it. Reviews appear after we check them.

## Disputes
These terms are governed by the laws of India. Courts in Udaipur, Rajasthan have jurisdiction. For any complaint, please contact our Grievance Officer (details in the website footer) first. We will acknowledge it within 48 hours and resolve it within one month.
$md$
where id = 1 and policy_terms = '';
