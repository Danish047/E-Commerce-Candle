import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { INDIAN_STATES } from '../../utils/helpers'
import { admin } from '../api'
import { PlusIcon, SparkIcon, TrashIcon } from '../components/Icons'
import {
  Button, Checkbox, Field, IconButton, Input, Jar, PAY_METHODS, PRODUCTION_STATUS, PageHead, Panel, SOURCES, SearchInput, Select,
  Spin, Textarea, cx,
} from '../components/kit'
import { inr, useDebounced, useQuery } from '../hooks'
import { toast } from '../store'

// Staff-only: add an order by hand (phone, WhatsApp, Instagram DM, walk-in, a won lead).
// Lines are catalogue products (stock goes down) or custom made-to-order items (no stock).
const BLANK_ADDR = { name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' }
const BLANK_CUSTOM = { name: '', details: '', price: '', quantity: 1, section_id: '', reference_url: '' }
const num = (v) => (v === '' || v === null || v === undefined ? null : Math.max(0, Math.floor(Number(v) || 0)))
let uid = 0
const key = () => `l${++uid}`

function ProductPicker({ onPick, pickedIds }) {
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const { data, loading } = useQuery(() => admin.products.list({ search: dq, page_size: 8, ordering: 'name' }), [dq])
  const results = data?.results || []
  return (
    <div>
      <SearchInput value={q} onChange={setQ} placeholder="Search products by name or SKU" />
      <ul className="mt-2 max-h-64 divide-y divide-adm-line/70 overflow-y-auto rounded-xl border border-adm-line">
        {loading && !results.length && <li className="flex justify-center p-4"><Spin /></li>}
        {!loading && !results.length && <li className="p-4 text-sm text-adm-muted">No products match “{dq}”. Use “Custom item” for made-to-order work.</li>}
        {results.map((p) => {
          const out = p.stock <= 0
          const added = pickedIds.includes(p.id)
          return (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <Jar color={p.color} image={p.images?.[0]?.src} size={36} className={cx(out && 'opacity-50')} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{p.name}{!p.is_active && <span className="ml-1.5 text-xs text-adm-muted">(hidden)</span>}</p>
                <p className="text-xs text-adm-muted">{p.section_name ? `${p.section_name} · ` : ''}{p.size} · {p.quote_only ? 'Price on request' : inr(p.price)} · {out ? 'Out of stock' : `${p.stock} in stock`}</p>
              </div>
              <Button type="button" variant="ghost" icon={PlusIcon} disabled={out || added} onClick={() => onPick(p)} className="shrink-0">
                {added ? 'Added' : 'Add'}
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function CustomItemForm({ sections, onAdd, onCancel }) {
  const [c, setC] = useState(BLANK_CUSTOM)
  const [err, setErr] = useState({})
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value })
  const add = () => {
    const e = {}
    if (!c.name.trim()) e.name = 'Required'
    if (num(c.price) === null) e.price = 'Required'
    if (!(num(c.quantity) > 0)) e.quantity = 'At least 1'
    if (c.reference_url && !/^https?:\/\/\S+$/i.test(c.reference_url.trim())) e.reference_url = 'Paste a full link starting with https://'
    setErr(e)
    if (!Object.keys(e).length) onAdd({ ...c, name: c.name.trim(), reference_url: c.reference_url.trim() })
  }
  return (
    <div className="mt-4 rounded-xl border border-dashed border-ember/60 bg-ember-light/30 p-4">
      <p className="mb-3 text-sm font-semibold text-ember-dark">Custom item (made to order, no stock)</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Item name" required error={err.name} className="sm:col-span-2">
          <Input value={c.name} onChange={set('name')} error={err.name} placeholder="Couple figurine in display case" autoFocus />
        </Field>
        <Field label="Details" className="sm:col-span-2" hint="Size, colours, names to write, anything the customer asked for.">
          <Textarea rows={2} value={c.details} onChange={set('details')} placeholder="6 inch, wedding outfits, name plate “Ravi ❤ Priya”" />
        </Field>
        <Field label="Section">
          <Select value={c.section_id} onChange={set('section_id')}>
            <option value="">No section</option>
            {(sections || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price each" required error={err.price}><Input prefix="₹" type="number" min={0} value={c.price} onChange={set('price')} error={err.price} /></Field>
          <Field label="Qty" error={err.quantity}><Input type="number" min={1} value={c.quantity} onChange={set('quantity')} error={err.quantity} /></Field>
        </div>
        <Field label="Reference photo link" className="sm:col-span-2" error={err.reference_url} hint="Optional. A Google Drive / Instagram / WhatsApp web link to the customer's photo.">
          <Input type="url" value={c.reference_url} onChange={set('reference_url')} error={err.reference_url} placeholder="https://" />
        </Field>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button>
        <Button type="button" icon={PlusIcon} onClick={add}>Add to order</Button>
      </div>
    </div>
  )
}

export default function NewOrder() {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const leadId = sp.get('lead')
  const { data: settings } = useQuery(() => admin.settings.get(), [])
  const { data: sections } = useQuery(() => admin.sections.list(), [])
  const [lead, setLead] = useState(null)
  const [addr, setAddr] = useState(BLANK_ADDR)
  const [email, setEmail] = useState('')
  const [lines, setLines] = useState([]) // { key, product?, custom?, name, details, section_id, reference_url, quantity, price }
  const [customOpen, setCustomOpen] = useState(false)
  const [discount, setDiscount] = useState('')
  const [shipping, setShipping] = useState('') // '' = store rule
  const [method, setMethod] = useState('offline')
  const [advance, setAdvance] = useState('')
  const [advanceMethod, setAdvanceMethod] = useState('upi')
  const [advanceNote, setAdvanceNote] = useState('')
  const [status, setStatus] = useState('processing')
  const [production, setProduction] = useState('designing')
  const [source, setSource] = useState('whatsapp')
  const [dueDate, setDueDate] = useState('')
  const [giftNote, setGiftNote] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [notify, setNotify] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  // Converting a lead: fill everything we already know
  useEffect(() => {
    if (!leadId) return
    admin.leads.get(leadId).then((l) => {
      if (l.order_number) {
        toast.bad(`This lead is already order ${l.order_number}.`)
        nav(`/admin/orders/${l.order_number}`, { replace: true })
        return
      }
      setLead(l)
      setAddr((a) => ({ ...a, name: l.name, phone: l.phone || '' }))
      setEmail(l.email || '')
      setSource(l.source && l.source !== 'website' ? l.source : 'other')
      setDueDate(l.due_date || '')
      setLines([{
        key: key(), custom: true, name: l.requirement.split('\n')[0].slice(0, 120), details: l.requirement.split('\n').slice(1).join('\n').trim(),
        section_id: l.section || '', reference_url: l.reference_url || '', quantity: 1, price: l.quote_amount ?? l.budget ?? '',
      }])
      setShipping('0')
    }).catch((e) => toast.bad(e))
  }, [leadId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!email) setNotify(false) }, [email])

  const hasCustom = lines.some((l) => l.custom)
  const subtotal = useMemo(() => lines.reduce((s, l) => s + (num(l.price) ?? 0) * (num(l.quantity) ?? 0), 0), [lines])
  const freeAbove = settings?.free_shipping_above ?? 999
  const fee = settings?.shipping_fee ?? 79
  const autoShipping = subtotal >= freeAbove ? 0 : fee
  const shipAmt = num(shipping) ?? autoShipping
  const disc = Math.min(num(discount) ?? 0, subtotal)
  const total = subtotal - disc + shipAmt
  const adv = num(advance) ?? 0
  const due = Math.max(total - adv, 0)

  const setA = (k) => (e) => setAddr({ ...addr, [k]: e.target.value })
  const setLine = (k, patch) => setLines(lines.map((l) => (l.key === k ? { ...l, ...patch } : l)))
  const pick = (p) => setLines([...lines, { key: key(), product: p, name: p.name, quantity: 1, price: p.quote_only ? '' : p.price }])

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!addr.name.trim()) errs.name = 'Required'
    if (!addr.phone.trim()) errs.phone = 'Required'
    if (!lines.length) errs.items = 'Add a product or a custom item.'
    lines.forEach((l) => {
      if (l.custom && !l.name.trim()) errs.items = 'Give every custom item a name.'
      else if (num(l.price) === null) errs.items = `Enter a price for ${l.name}.`
      else if (!(num(l.quantity) > 0)) errs.items = `Enter a quantity for ${l.name}.`
      else if (l.product && num(l.quantity) > l.product.stock) errs.items = `Only ${l.product.stock} left of ${l.name}.`
    })
    if (adv > total) errs.advance = `Can't be more than the total (${inr(total)}).`
    setErrors(errs)
    if (Object.keys(errs).length) return toast.bad(errs.items || errs.advance || 'Please check the highlighted fields.')

    setSaving(true)
    try {
      const order = await admin.orders.create({
        lead_id: lead?.id,
        items: lines.map((l) => (l.custom
          ? { custom: true, name: l.name.trim(), details: l.details, section_id: l.section_id || null, reference_url: (l.reference_url || '').trim(), quantity: num(l.quantity), price: num(l.price) }
          : { product_id: l.product.id, quantity: num(l.quantity), price: num(l.price) })),
        shipping_address: addr,
        email: email.trim(),
        discount: disc,
        shipping: shipAmt,
        payment_method: method,
        advance: adv ? { amount: adv, method: advanceMethod, note: advanceNote } : null,
        status,
        production_status: hasCustom ? production : '',
        source,
        due_date: dueDate || null,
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
      <PageHead back={lead ? { to: '/admin/leads', label: 'Leads' } : { to: '/admin/orders', label: 'Orders' }}
        title={lead ? `Convert lead: ${lead.name}` : 'New order'}
        subtitle={lead ? 'Check the price and details, add the advance, then create the order. The lead is marked Won.'
          : 'Add an order you took by phone, WhatsApp, Instagram or in person.'}
        actions={<>
          <Button type="button" variant="ghost" onClick={() => nav(-1)}>Cancel</Button>
          <Button type="submit" variant="accent" loading={saving}>Create order</Button>
        </>} />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Panel title="Items" action={!customOpen && (
            <Button type="button" variant="ghost" icon={SparkIcon} onClick={() => setCustomOpen(true)}>Custom item</Button>
          )}>
            <ProductPicker onPick={pick} pickedIds={lines.filter((l) => l.product).map((l) => l.product.id)} />
            {customOpen && (
              <CustomItemForm sections={sections} onCancel={() => setCustomOpen(false)}
                onAdd={(c) => { setLines([...lines, { ...c, key: key(), custom: true }]); setCustomOpen(false) }} />
            )}
            {errors.items && <p className="mt-2 text-sm text-bad">{errors.items}</p>}
            {lines.length > 0 && (
              <ul className="mt-4 divide-y divide-adm-line/70 rounded-xl border border-adm-line">
                {lines.map((l) => (
                  <li key={l.key} className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {l.product
                        ? <Jar color={l.product.color} image={l.product.images?.[0]?.src} size={40} />
                        : <span className="grid h-10 w-10 place-items-center rounded-lg bg-ember-light text-ember-dark"><SparkIcon className="h-5 w-5" /></span>}
                      <div className="min-w-[140px] flex-1">
                        {l.custom
                          ? <Input value={l.name} onChange={(e) => setLine(l.key, { name: e.target.value })} aria-label="Item name" className="font-medium" />
                          : <p className="text-sm font-medium">{l.name}</p>}
                        <p className="mt-0.5 text-xs text-adm-muted">
                          {l.custom ? `Custom${l.section_id ? ` · ${(sections || []).find((s) => String(s.id) === String(l.section_id))?.name || ''}` : ''}`
                            : `${l.product.size} · ${l.product.stock} in stock`}
                        </p>
                      </div>
                      <label className="w-20"><span className="sr-only">Quantity</span>
                        <Input type="number" min={1} value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} className="tabular text-right" />
                      </label>
                      <label className="w-28"><span className="sr-only">Price each</span>
                        <Input prefix="₹" type="number" min={0} value={l.price} placeholder="Price" onChange={(e) => setLine(l.key, { price: e.target.value })} className="text-right" />
                      </label>
                      <span className="tabular w-20 text-right text-sm font-semibold">{inr((num(l.price) ?? 0) * (num(l.quantity) ?? 0))}</span>
                      <IconButton icon={TrashIcon} label={`Remove ${l.name}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))} />
                    </div>
                    {l.custom && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 sm:pl-[52px]">
                        <Textarea rows={2} value={l.details} onChange={(e) => setLine(l.key, { details: e.target.value })} placeholder="Details for the maker" aria-label="Details" className="sm:col-span-2" />
                        <Select value={l.section_id} onChange={(e) => setLine(l.key, { section_id: e.target.value })} aria-label="Section">
                          <option value="">No section</option>
                          {(sections || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </Select>
                        <Input type="url" value={l.reference_url} onChange={(e) => setLine(l.key, { reference_url: e.target.value })} placeholder="Reference photo link" aria-label="Reference photo link" />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Customer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required error={errors.name}><Input value={addr.name} onChange={setA('name')} error={errors.name} /></Field>
              <Field label="Phone" required error={errors.phone}><Input type="tel" value={addr.phone} onChange={setA('phone')} error={errors.phone} placeholder="10-digit mobile" /></Field>
              <Field label="Email" hint="Optional. Linked to their account if they have one." error={errors.email}>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
              </Field>
              <Field label="Came from">
                <Select value={source} onChange={(e) => setSource(e.target.value)}>
                  {Object.entries(SOURCES).filter(([k]) => k !== 'website').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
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
              <Field label="Private note" hint="Only staff can see this."><Textarea rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} /></Field>
            </div>
          </Panel>
        </div>

        <aside className="space-y-5">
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
          </Panel>

          <Panel title="Payment">
            <div className="space-y-4">
              <Field label="Customer pays">
                <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="offline">Directly to me (cash / UPI / bank)</option>
                  <option value="cod">Cash on delivery (courier collects)</option>
                </Select>
              </Field>
              <Field label="Received now (advance)" error={errors.advance}
                hint={total > 0 ? (adv >= total ? 'Fully paid.' : adv > 0 ? `${inr(due)} will be due.` : `Nothing received yet. ${inr(total)} due.`) : undefined}>
                <Input prefix="₹" type="number" min={0} value={advance} onChange={(e) => setAdvance(e.target.value)} placeholder="0" error={errors.advance} />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                {[['None', 0], ['50%', Math.round(total / 2)], ['Full', total]].map(([label, v]) => (
                  <button key={label} type="button" onClick={() => setAdvance(v ? String(v) : '')}
                    className={cx('rounded-lg border px-2.5 py-1 text-xs font-medium transition', adv === v && (v || !advance) ? 'border-adm-ink bg-adm-ink text-white' : 'border-adm-line hover:bg-adm-soft')}>
                    {label}
                  </button>
                ))}
              </div>
              {adv > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Paid by">
                    <Select value={advanceMethod} onChange={(e) => setAdvanceMethod(e.target.value)}>
                      {Object.entries(PAY_METHODS).filter(([k]) => k !== 'razorpay').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </Select>
                  </Field>
                  <Field label="Ref / note"><Input value={advanceNote} onChange={(e) => setAdvanceNote(e.target.value)} placeholder="UPI ref" /></Field>
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Status">
            <div className="space-y-4">
              {hasCustom && (
                <Field label="Production" hint="For made-to-order items. Update it from the order page as work moves.">
                  <Select value={production} onChange={(e) => setProduction(e.target.value)}>
                    {Object.entries(PRODUCTION_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </Select>
                </Field>
              )}
              <Field label="Order status">
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="processing">{hasCustom ? 'In progress / to ship' : 'To ship'}</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered / handed over</option>
                </Select>
              </Field>
              <Field label="Needed by" hint="Optional. Shows on the order list so nothing is late.">
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </Field>
              <label className={cx('flex items-center gap-2.5 text-sm', !email && 'opacity-50')}>
                <Checkbox checked={notify} onChange={(v) => email && setNotify(v)} label="Email the order confirmation" />
                {email ? 'Email the order confirmation to the customer' : 'Add an email to send a confirmation'}
              </label>
            </div>
          </Panel>
        </aside>
      </div>
    </form>
  )
}
