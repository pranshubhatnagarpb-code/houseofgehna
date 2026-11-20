import type { OrderStatus, PaymentStatus } from '@shared/order-status'
import { getSupabase } from '@/lib/supabase'

export interface OrderRow {
  id: string
  order_number: string
  customer_name: string
  phone: string
  email: string
  total_paise: number
  status: OrderStatus
  payment_status: PaymentStatus
  stock_issue: boolean
  is_test: boolean
  created_at: string
}

export interface OrderDetail extends OrderRow {
  shipping_address: { line1?: string; line2?: string; landmark?: string; city?: string; pincode?: string; state?: string }
  buyer_gstin: string | null
  buyer_legal_name: string | null
  subtotal_paise: number
  shipping_paise: number
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  paid_at: string | null
  courier_name: string | null
  tracking_number: string | null
  tracking_url: string | null
  refunded_at: string | null
  refund_note: string | null
  admin_note: string | null
  emails_sent_at: string | null
  cancel_reason: string | null
  items: {
    id: string
    product_name: string
    variant_label: string | null
    sku: string
    qty: number
    unit_price_paise: number
    line_total_paise: number
    product: { slug: string } | null
  }[]
  events: { id: string; from_status: string | null; to_status: string; note: string | null; created_at: string }[]
  invoice: { document_number: string; pdf_path: string | null }[]
}

export const ORDER_LIST_COLUMNS = 'id, order_number, customer_name, phone, email, total_paise, status, payment_status, stock_issue, is_test, created_at'

export async function fetchOrders(tab: string, search: string, limit: number): Promise<OrderRow[]> {
  let q = getSupabase().from('orders').select(ORDER_LIST_COLUMNS).order('created_at', { ascending: false }).limit(limit)
  if (tab !== 'all') q = q.eq('status', tab)
  const s = search.trim().replace(/[%,()*]/g, '')
  if (s) {
    const digits = s.replace(/\D/g, '')
    q = q.or(
      [`order_number.ilike.%${s}%`, `customer_name.ilike.%${s}%`, `email.ilike.%${s}%`, ...(digits.length >= 4 ? [`phone.ilike.%${digits}%`] : [])].join(','),
    )
  }
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as OrderRow[]
}

export async function fetchOrder(id: string): Promise<OrderDetail | null> {
  const { data, error } = await getSupabase()
    .from('orders')
    .select(
      `*, items:order_items(id, product_name, variant_label, sku, qty, unit_price_paise, line_total_paise, product:products(slug)),
       events:order_status_events(id, from_status, to_status, note, created_at),
       invoice:tax_documents(document_number, pdf_path)`,
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const o = data as unknown as OrderDetail
  return { ...o, events: [...o.events].sort((a, b) => a.created_at.localeCompare(b.created_at)) }
}

export async function rpc(name: string, args: Record<string, unknown>) {
  const { error } = await getSupabase().rpc(name, args)
  if (error) throw error
}
