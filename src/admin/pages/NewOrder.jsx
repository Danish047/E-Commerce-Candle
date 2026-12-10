import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { INDIAN_STATES } from '../../utils/helpers'
import { admin } from '../api'
import { PlusIcon, TrashIcon } from '../components/Icons'
import { Button, Checkbox, Field, IconButton, Input, Jar, PageHead, Panel, SearchInput, Select, Spin, Textarea, cx } from '../components/kit'
import { inr, useDebounced, useQuery } from '../hooks'
import { toast } from '../store'

// Staff-only: add an order by hand (phone, WhatsApp, Instagram DM, walk-in, exhibition stall…)
const BLANK_ADDR = { name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' }
const num = (v) => (v === '' || v === null || v === undefined ? null : Math.max(0, Math.floor(Number(v) || 0)))

function ProductPicker({ onPick, pickedIds }) {
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const { data, loading } = useQuery(() => admin.products.list({ search: dq, page_size: 8, ordering: 'name' }), [dq])
  const results = data?.results || []
  return (
    <div>
      <SearchInput value={q} onChange={setQ} placeholder="Search candles by name or SKU" />
      <ul className="mt-2 max-h-72 divide-y divide-adm-line/70 overflow-y-auto rounded-xl border border-adm-line">
        {loading && !results.length && <li className="flex justify-center p-4"><Spin /></li>}
        {!loading && !results.length && <li className="p-4 text-sm text-adm-muted">No products match “{dq}”.</li>}
        {results.map((p) => {
          const out = p.stock <= 0
          const added = pickedIds.includes(p.id)
          return (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <Jar color={p.color} image={p.images?.[0]?.src} size={36} className={cx(out && 'opacity-50')} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{p.name}{!p.is_active && <span className="ml-1.5 text-xs text-adm-muted">(hidden)</span>}</p>
                <p className="text-xs text-adm-muted">{p.size} · {p.quote_only ? 'Price on request' : inr(p.price)} · {out ? 'Out of stock' : `${p.stock} in stock`}</p>
              </div>
              <Button variant="ghost" icon={PlusIcon} disabled={out || added} onClick={() => onPick(p)} className="shrink-0">
                {added ? 'Added' : 'Add'}
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function NewOrder() {
  const nav = useNavigate()
  const { data: settings } = useQuery(() => admin.settings.get(), [])
  const [addr, setAddr] = useState(BLANK_ADDR)
  const [email, setEmail] = useState('')
  const [lines, setLines] = useState([]) // { product, quantity, price }
  const [discount, setDiscount] = useState('')
  const [shipping, setShipping] = useState('') // '' = store rule
  const [method, setMethod] = useState('cod')
  const [payStatus, setPayStatus] = useState('pending')
  const [status, setStatus] = useState('processing')
  const [giftNote, setGiftNote] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [notify, setNotify] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  useEffect(() => { if (!email) setNotify(false) }, [email])

  const subtotal = useMemo(() => lines.reduce((s, l) => s + (num(l.price) ?? 0) * (num(l.quantity) ?? 0), 0), [lines])
  const freeAbove = settings?.free_shipping_above ?? 999
  const fee = settings?.shipping_fee ?? 79
  const autoShipping = subtotal >= freeAbove ? 0 : fee
  const shipAmt = num(shipping) ?? autoShipping
  const disc = Math.min(num(discount) ?? 0, subtotal)
  const total = subtotal - disc + shipAmt

  const setA = (k) => (e) => setAddr({ ...addr, [k]: e.target.value })
  const setLine = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const pick = (p) => setLines([...lines, { product: p, quantity: 1, price: p.quote_only ? '' : p.price }])

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!addr.name.trim()) errs.name = 'Required'
    if (!addr.phone.trim()) errs.phone = 'Required'
    if (!lines.length) errs.items = 'Add at least one product.'
    lines.forEach((l) => {
      if (num(l.price) === null) errs.items = `Enter a price for ${l.product.name}.`
      if ((num(l.quantity) ?? 0) > l.product.stock) errs.items = `Only ${l.product.stock} left of ${l.product.name}.`
    })
    setErrors(errs)
    if (Object.keys(errs).length) return toast.bad('Please check the highlighted fields.')

    setSaving(true)
    try {
      const order = await admin.orders.create({
        items: lines.map((l) => ({ product_id: l.product.id, quantity: num(l.quantity), price: num(l.price) })),
        shipping_address: addr,
        email: email.trim(),
        discount: disc,
        shipping: shipAmt,
        payment_method: method,
        payment_status: payStatus,
        status,
        gift_note: giftNote,
        admin_note: adminNote,
        notify_customer: notify,
      })
      toast.ok(`Order ${order.order_number} added`)
      nav(`/admin/orders/${order.order_number}`, { replace: true })
    } catch (err) {
      setErrors(err.fields || {})
      toast.bad(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <PageHead back={{ to: '/admin/orders', label: 'Orders' }} title="New order"
        subtitle="Add an order you took by phone, WhatsApp, Instagram or in person. Stock is reduced right away."
        actions={<>
          <Button type="button" variant="ghost" onClick={() => nav('/admin/orders')}>Cancel</Button>
          <Button type="submit" variant="accent" loading={saving}>Create order</Button>
        </>} />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Panel title="Products">
            <ProductPicker onPick={pick} pickedIds={lines.map((l) => l.product.id)} />
            {errors.items && <p className="mt-2 text-sm text-bad">{errors.items}</p>}
            {lines.length > 0 && (
              <ul className="mt-4 divide-y divide-adm-line/70 rounded-xl border border-adm-line">
                {lines.map((l, i) => (
                  <li key={l.product.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
                    <Jar color={l.product.color} image={l.product.images?.[0]?.src} size={40} />
                    <div className="min-w-[140px] flex-1">
                      <p className="text-sm font-medium">{l.product.name}</p>
                      <p className="text-xs text-adm-muted">{l.product.size} · {l.product.stock} in stock</p>
                    </div>
                    <label className="w-20">
                      <span className="sr-only">Quantity</span>
                      <Input type="number" min={1} max={l.product.stock} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} className="tabular text-right" />
                    </label>
                    <label className="w-28">
                      <span className="sr-only">Price each</span>
                      <Input prefix="₹" type="number" min={0} value={l.price} placeholder="Price" onChange={(e) => setLine(i, { price: e.target.value })} className="text-right" />
                    </label>
                    <span className="tabular w-20 text-right text-sm font-semibold">{inr((num(l.price) ?? 0) * (num(l.quantity) ?? 0))}</span>
                    <IconButton icon={TrashIcon} label={`Remove ${l.product.name}`} onClick={() => setLines(lines.filter((_, j) => j !== i))} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Customer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required error={errors.name}><Input value={addr.name} onChange={setA('name')} error={errors.name} /></Field>
              <Field label="Phone" required error={errors.phone}><Input type="tel" value={addr.phone} onChange={setA('phone')} error={errors.phone} placeholder="10-digit mobile" /></Field>
              <Field label="Email" hint="Optional. Linked to their account if they have one." error={errors.email} className="sm:col-span-2">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
              </Field>
              <Field label="Address line 1" className="sm:col-span-2" hint="Leave the address empty for a hand-delivered or walk-in sale.">
                <Input value={addr.line1} onChange={setA('line1')} />
              </Field>
              <Field label="Address line 2" className="sm:col-span-2"><Input value={addr.line2} onChange={setA('line2')} /></Field>
              <Field label="City"><Input value={addr.city} onChange={setA('city')} /></Field>
              <Field label="State">
                <Select value={addr.state} onChange={setA('state')}>
                  <option value="">Choose state</option>
                  {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="PIN code"><Input inputMode="numeric" maxLength={6} value={addr.pincode} onChange={setA('pincode')} /></Field>
            </div>
          </Panel>

          <Panel title="Notes">
            <div className="space-y-4">
              <Field label="Gift note" hint="Printed on the packing slip."><Textarea rows={2} value={giftNote} onChange={(e) => setGiftNote(e.target.value)} /></Field>
              <Field label="Private note" hint="Only staff can see this, e.g. “Ordered on Instagram DM”."><Textarea rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} /></Field>
            </div>
          </Panel>
        </div>

        <aside className="space-y-5">
          <Panel title="Payment">
            <div className="space-y-4">
              <Field label="Method">
                <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="cod">Cash</option>
                  <option value="razorpay">Online / UPI</option>
                </Select>
              </Field>
              <Field label="Payment" hint={method === 'razorpay' && payStatus === 'pending' ? 'Unpaid online orders stay “Awaiting payment”.' : undefined}>
                <Select value={payStatus} onChange={(e) => setPayStatus(e.target.value)}>
                  <option value="pending">Not paid yet</option>
                  <option value="paid">Already paid</option>
                </Select>
              </Field>
              <Field label="Order status">
                <Select value={status} onChange={(e) => setStatus(e.target.value)} disabled={method === 'razorpay' && payStatus === 'pending'}>
                  <option value="processing">To ship</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered / handed over</option>
                </Select>
              </Field>
            </div>
          </Panel>

          <Panel title="Summary">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-adm-muted">Subtotal</dt><dd className="tabular">{inr(subtotal)}</dd></div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-adm-muted">Discount</dt>
                <dd className="w-28"><Input prefix="₹" type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className="text-right" /></dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-adm-muted">Shipping</dt>
                <dd className="w-28"><Input prefix="₹" type="number" min={0} value={shipping} onChange={(e) => setShipping(e.target.value)} placeholder={String(autoShipping)} className="text-right" /></dd>
              </div>
              <div className="flex justify-between border-t border-adm-line pt-3 text-base font-semibold"><dt>Total</dt><dd className="tabular">{inr(total)}</dd></div>
            </dl>
            <label className={cx('mt-4 flex items-center gap-2.5 text-sm', !email && 'opacity-50')}>
              <Checkbox checked={notify} onChange={(v) => email && setNotify(v)} label="Email the order confirmation" />
              {email ? 'Email the order confirmation to the customer' : 'Add an email to send a confirmation'}
            </label>
          </Panel>
        </aside>
      </div>
    </form>
  )
}
