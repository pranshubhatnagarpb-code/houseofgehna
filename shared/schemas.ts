/**
 * Checkout input, validated in the browser AND again in the create-order Edge Function.
 */
import { z } from 'zod'

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email'),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Please enter a 10-digit mobile number')),
  address: z.object({
    line1: z.string().trim().min(3, 'Please enter house / flat and street').max(160),
    line2: z.string().trim().max(160).default(''),
    landmark: z.string().trim().max(120).default(''),
    city: z.string().trim().min(2, 'Please enter your city or town').max(80),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Please enter a valid 6-digit pincode'),
  }),
  buyerGstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || GSTIN.test(v), 'GSTIN does not look right')
    .default(''),
  buyerLegalName: z.string().trim().max(160).default(''),
  items: z
    .array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(10) }))
    .min(1, 'Your bag is empty')
    .max(30),
})

export type CheckoutInput = z.input<typeof checkoutSchema>
export type CheckoutData = z.output<typeof checkoutSchema>

export const verifyPaymentSchema = z.object({
  orderNumber: z.string().regex(/^HOG-\d{7}$/),
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/),
})
