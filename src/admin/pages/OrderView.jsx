import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BRAND } from '../../api/config'
import { admin } from '../api'
import { CalendarIcon, CheckIcon, DotsIcon, LinkIcon, PhoneIcon, PlusIcon, PrintIcon, SparkIcon, TruckIcon } from '../components/Icons'
import {
  Avatar, Button, ErrorState, Field, IconButton, Input, Jar, Menu, Modal, PAY_METHODS, PRODUCTION_STATUS, PageHead, Panel,
  SOURCES, Select, Skeleton, StatusBadge, Textarea, confirmAction, cx, payMethodLabel,
} from '../components/kit'
import { fmtDate, fmtDateTime, inr, timeAgo, useQuery } from '../hooks'
import { toast } from '../store'

const STEPS = [
  { key: 'placed', label: 'Placed' },
  { key: 'processing', label: 'Confirmed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
]
const RANK = { pending: 0, processing: 1, shipped: 2, delivered: 3 }

function Progress({ o }) {
  if (o.status === 'cancelled') {
    return <div className="rounded-xl bg-adm-soft px-4 py-3 text-sm text-adm-muted">This order was cancelled. Its stock went back on the shelf.</div>
  }
  const at = RANK[o.status]
  return (
    <ol className="flex items-center">
      {STEPS.map((s, i) => {
        const done = i <= at
        return (
          <li key={s.key} className={cx('flex items-center', i < STEPS.length - 1 && 'flex-1')}>
            <span className="flex flex-col items-center gap-1.5">
              <span className={cx('grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ring-4 ring-white',
                done ? 'bg-ok text-white' : 'bg-adm-soft text-adm-muted')}>
                {done ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={cx('text-xs', done ? 'font-medium text-adm-ink' : 'text-adm-muted')}>{s.label}</span>
            </span>
            {i < STEPS.length - 1 && <span className={cx('mx-2 mb-5 h-0.5 flex-1 rounded', i < at ? 'bg-ok' : 'bg-adm-line')} />}
          </li>
        )
      })}
    </ol>
  )
}

const PROD_STEPS = Object.keys(PRODUCTION_STATUS)

function ProductionSteps({ o, busy, onSet }) {
  const at = PROD_STEPS.indexOf(o.production_status)
  const locked = o.status === 'cancelled'
  return (
    <ol className="grid grid-cols-5 gap-1">
      {PROD_STEPS.map((k, i) => {
        const done = i <= at
        return (
          <li key={k}>
            <button type="button" disabled={locked || busy || k === o.production_status} onClick={() => onSet(k)}
              title={locked ? '' : `Set to ${PRODUCTION_STATUS[k].label}`}
              className={cx('flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center transition enabled:hover:bg-adm-soft disabled:cursor-default')}>
              <span className={cx('h-1.5 w-full rounded-full', done ? 'bg-ember' : 'bg-adm-line')} />
              <span className={cx('text-[11px] leading-tight', i === at ? 'font-semibold text-adm-ink' : done ? 'text-adm-ink' : 'text-adm-muted')}>
                {PRODUCTION_STATUS[k].label}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function printSlip(o) {
  const a = o.shipping_address
  const esc = (t) => String(t || '').replace(/</g, '&lt;')
  const rows = o.items.map((i) => `<tr><td>${esc(i.name)} <small>${esc(i.size)}</small>${i.details ? `<br><small class="muted">${esc(i.details).replace(/\n/g, '<br>')}</small>` : ''}</td><td>${i.quantity}</td><td>₹${i.price.toLocaleString('en-IN')}</td><td>₹${i.line_total.toLocaleString('en-IN')}</td></tr>`).join('')
  const w = window.open('', '_blank', 'width=720,height=900')
  w.document.write(`<!doctype html><html><head><title>${o.order_number}</title><style>
    body{font:14px/1.5 system-ui,sans-serif;color:#231B16;padding:40px;max-width:680px;margin:auto}
    h1{font:600 28px Georgia,serif;margin:0} .muted{color:#6F665E} table{width:100%;border-collapse:collapse;margin:24px 0}
    th,td{text-align:left;padding:8px 0;border-bottom:1px solid #E1E3DB} th:nth-child(n+2),td:nth-child(n+2){text-align:right}
    .grid{display:flex;justify-content:space-between;gap:24px;margin-top:24px} .tot td{border:0;padding:3px 0} .big td{font-weight:700;font-size:16px}
    .note{margin-top:24px;padding:14px;border:1px dashed #C8763B;border-radius:8px}
  </style></head><body>
    <h1>${BRAND.name}</h1><p class="muted">${BRAND.email}</p>
    <div class="grid"><div><b>Ship to</b><br>${a.name}<br>${a.line1 || a.city ? `${a.line1}${a.line2 ? '<br>' + a.line2 : ''}<br>${[a.city, a.state].filter(Boolean).join(', ')} ${a.pincode}<br>` : ''}${a.phone}</div>
    <div style="text-align:right"><b>Order ${o.order_number}</b><br>${new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}<br>
    ${o.balance > 0 ? `<b>Collect ₹${o.balance.toLocaleString('en-IN')} on delivery</b>${o.amount_paid ? `<br>₹${o.amount_paid.toLocaleString('en-IN')} already paid` : ''}` : 'Paid'}</div></div>
    <table><thead><tr><th>Candle</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
    <table class="tot"><tr><td>Subtotal</td><td>₹${o.subtotal.toLocaleString('en-IN')}</td></tr>
    ${o.discount ? `<tr><td>Discount ${o.coupon_code || ''}</td><td>−₹${o.discount.toLocaleString('en-IN')}</td></tr>` : ''}
    <tr><td>Shipping</td><td>${o.shipping ? '₹' + o.shipping : 'Free'}</td></tr><tr class="big"><td>Total</td><td>₹${o.total.toLocaleString('en-IN')}</td></tr>
    ${o.amount_paid ? `<tr><td>Paid</td><td>₹${o.amount_paid.toLocaleString('en-IN')}</td></tr><tr class="big"><td>Balance due</td><td>₹${o.balance.toLocaleString('en-IN')}</td></tr>` : ''}</table>
    ${o.gift_note ? `<div class="note"><b>Gift note</b><br>${o.gift_note.replace(/</g, '&lt;')}</div>` : ''}
    <p class="muted" style="margin-top:40px">Thank you for choosing hand-poured. Trim the wick to 5 mm before every burn.</p>
    <script>window.onload=()=>window.print()</script></body></html>`)
  w.document.close()
}

export default function OrderView() {
  const { orderNumber } = useParams()
  const { data: o, error, reload, setData } = useQuery(() => admin.orders.get(orderNumber), [orderNumber])
  const [busy, setBusy] = useState(null)
  const [shipOpen, setShipOpen] = useState(false)
  const [ship, setShip] = useState({ courier: '', tracking_url: '' })
  const [note, setNote] = useState('')
  const [adminNote, setAdminNote] = useState(null)
  const [payOpen, setPayOpen] = useState(false)
  const [pay, setPay] = useState({ amount: '', method: 'upi', note: '' })
  const [dueEdit, setDueEdit] = useState(null)

  const update = async (patch, doneMsg, key = 'update') => {
    setBusy(key)
    try {
      const next = await admin.orders.update(orderNumber, patch)
      setData(next)
      toast.ok(doneMsg)
      return true
    } catch (e) {
      toast.bad(e)
      return false
    } finally {
      setBusy(null)
    }
  }

  const savePayment = async () => {
    setBusy('pay')
    try {
      setData(await admin.orders.payment(orderNumber, { ...pay, amount: Number(pay.amount) || 0 }))
      toast.ok('Payment recorded')
      setPayOpen(false)
    } catch (e) {
      toast.bad(e)
    } finally {
      setBusy(null)
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!o) return <div className="space-y-4"><Skeleton className="h-12 w-72" /><Skeleton className="h-96 rounded-2xl" /></div>

  const a = o.shipping_address || {}
  const openPay = () => {
    setPay({ amount: String(o.balance), method: o.payment_method === 'cod' ? 'cash' : 'upi', note: '' })
    setPayOpen(true)
  }
  const canPay = o.balance > 0 && o.status !== 'cancelled' && o.payment_status !== 'refunded' 
  const openShip = () => {
    setShip({ courier: o.courier || '', tracking_url: o.tracking_url || '' })
    setShipOpen(true)
  }
  const cancel = async () => {
    const ok = await confirmAction({
      title: `Cancel ${o.order_number}?`, danger: true, confirmLabel: 'Cancel order', cancelLabel: 'Keep order',
      text: `The customer gets an email, and ${o.items.reduce((n, i) => n + i.quantity, 0)} stock item(s) go back on the shelf.${o.amount_paid ? ` ${inr(o.amount_paid)} was received. Return it to the customer${o.payment_method === 'razorpay' ? ' from your Razorpay dashboard' : ''}, then mark it refunded here.` : ''}`,
    })
    if (ok) update({ status: 'cancelled' }, 'Order cancelled', 'cancel')
  }
  const deliver = () => {
    const patch = { status: 'delivered' }
    const collect = o.payment_method === 'cod' && o.balance > 0
    if (collect) patch.payment_status = 'paid'
    update(patch, collect ? 'Marked delivered and cash collected' : 'Marked delivered', 'deliver')
  }

  const primary = {
    pending: <Button variant="accent" icon={CheckIcon} loading={busy === 'paid'} onClick={() => update({ payment_status: 'paid', status: 'processing' }, 'Payment recorded', 'paid')}>Mark as paid</Button>,
    processing: <Button variant="accent" icon={TruckIcon} onClick={openShip}>Mark as shipped</Button>,
    shipped: <Button variant="accent" icon={CheckIcon} loading={busy === 'deliver'} onClick={deliver}>Mark as delivered</Button>,
  }[o.status]

  const menu = [
    o.status !== 'cancelled' && o.status !== 'delivered' && { label: 'Cancel order', danger: true, onClick: cancel },
    o.status === 'shipped' && { label: 'Edit tracking', icon: LinkIcon, onClick: openShip },
    canPay && { label: 'Record payment', icon: PlusIcon, onClick: openPay },
    o.amount_paid > 0 && o.status === 'cancelled' && o.payment_status !== 'refunded' && { label: 'Mark as refunded', onClick: () => update({ payment_status: 'refunded' }, 'Marked refunded') },
    { label: 'Print packing slip', icon: PrintIcon, onClick: () => printSlip(o) },
  ].filter(Boolean)

  return (
    <>
      <PageHead
        back={{ to: '/admin/orders', label: 'Orders' }}
        title={<span className="flex flex-wrap items-center gap-3">{o.order_number} <StatusBadge status={o.status} /></span>}
        subtitle={`Placed ${fmtDateTime(o.created_at)} · ${payMethodLabel(o.payment_method)} · ${SOURCES[o.source] || o.source}`}
        actions={<>
          <Button variant="ghost" icon={PrintIcon} onClick={() => printSlip(o)} className="hidden sm:inline-flex">Packing slip</Button>
          {primary}
          {menu.length > 0 && <Menu trigger={<IconButton icon={DotsIcon} label="More actions" className="border border-adm-line bg-white" />} items={menu} />}
        </>}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="a-panel p-5"><Progress o={o} /></section>

          {o.production_status && (
            <Panel title="Production" action={<StatusBadge kind="production" status={o.production_status} />}>
              <ProductionSteps o={o} busy={busy === 'prod'} onSet={(k) => update({ production_status: k }, `Production: ${PRODUCTION_STATUS[k].label}`, 'prod')} />
              {o.due_date && <p className="mt-3 text-sm text-adm-muted">Customer needs it by <b className="text-adm-ink">{fmtDate(o.due_date)}</b></p>}
            </Panel>
          )}

          <Panel title={`${o.items.reduce((n, i) => n + i.quantity, 0)} items`} bodyClass="">
            <ul className="divide-y divide-adm-line/70">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-start gap-4 px-5 py-3.5">
                  {i.is_custom
                    ? <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-ember-light text-ember-dark"><SparkIcon className="h-5 w-5" /></span>
                    : <Jar color={i.color} size={44} />}
                  <div className="min-w-0 flex-1">
                    {i.product_id ? <Link to={`/admin/products/${i.product_id}`} className="font-medium hover:text-ember-dark">{i.name}</Link> : <span className="font-medium">{i.name}</span>}
                    <p className="text-xs text-adm-muted">{i.is_custom ? 'Custom' : i.size}{i.section_name ? ` · ${i.section_name}` : ''} · {inr(i.price)} each</p>
                    {i.details && <p className="mt-1 whitespace-pre-line text-sm text-adm-ink/80">{i.details}</p>}
                    {i.reference_url && <a href={i.reference_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-ember-dark hover:underline"><LinkIcon className="h-3.5 w-3.5" />Reference photo</a>}
                  </div>
                  <span className="tabular text-sm text-adm-muted">× {i.quantity}</span>
                  <span className="tabular w-24 text-right font-semibold">{inr(i.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-adm-line bg-adm-soft/50 px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-adm-muted">Subtotal</dt><dd className="tabular">{inr(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between"><dt className="text-adm-muted">Coupon {o.coupon_code}</dt><dd className="tabular text-ok">−{inr(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-adm-muted">Shipping</dt><dd className="tabular">{o.shipping ? inr(o.shipping) : 'Free'}</dd></div>
              <div className="flex justify-between border-t border-adm-line pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular">{inr(o.total)}</dd></div>
              {o.amount_paid > 0 && o.balance > 0 && <>
                <div className="flex justify-between"><dt className="text-adm-muted">Paid</dt><dd className="tabular text-ok">{inr(o.amount_paid)}</dd></div>
                <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd className="tabular text-warn">{inr(o.balance)}</dd></div>
              </>}
            </dl>
          </Panel>

          <Panel title="Activity">
            <form className="mb-5 flex gap-2" onSubmit={async (e) => {
              e.preventDefault()
              if (!note.trim()) return
              try {
                const events = await admin.orders.note(orderNumber, note)
                setData({ ...o, events })
                setNote('')
              } catch (err) { toast.bad(err) }
            }}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the team, e.g. called customer about address" />
              <Button type="submit" variant="ghost" disabled={!note.trim()}>Add note</Button>
            </form>
            <ol className="relative space-y-4 border-l border-adm-line pl-5">
              {o.events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-adm-muted ring-4 ring-white" />
                  <p className="text-sm">{e.message}</p>
                  <p className="text-xs text-adm-muted">{e.actor} · {timeAgo(e.created_at)}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-5">
          <Panel title="Customer">
            <div className="flex items-center gap-3">
              <Avatar name={a.name} size={40} />
              <div className="min-w-0">
                <p className="font-medium">{a.name}</p>
                <a href={`mailto:${o.email}`} className="block truncate text-sm text-adm-muted hover:text-ember-dark">{o.email}</a>
              </div>
            </div>
            {o.customer ? (
              <Link to={`/admin/customers?open=${o.customer.id}`} className="mt-3 block text-sm font-medium text-ember-dark hover:underline">
                {o.customer.orders_count} {o.customer.orders_count === 1 ? 'order' : 'orders'} from this customer
              </Link>
            ) : <p className="mt-3 text-sm text-adm-muted">Guest checkout</p>}
            <div className="mt-4 flex gap-2">
              <a href={`tel:${a.phone}`} className="a-btn-ghost flex-1"><PhoneIcon className="h-4 w-4" />Call</a>
              <a href={`https://wa.me/91${String(a.phone).slice(-10)}?text=${encodeURIComponent(`Hi ${a.name}, about your ${BRAND.name} order ${o.order_number}`)}`}
                target="_blank" rel="noreferrer" className="a-btn-ghost flex-1">WhatsApp</a>
            </div>
          </Panel>

          <Panel title="Ship to">
            <address className="text-sm not-italic leading-relaxed">
              {a.name}<br />
              {a.line1 || a.city ? <>{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{[a.city, a.state].filter(Boolean).join(', ')} {a.pincode}<br /></>
                : <span className="text-adm-muted">No address (handed over in person)<br /></span>}
              <span className="text-adm-muted">{a.phone}</span>
            </address>
            {(o.tracking_url || o.courier) && (
              <div className="mt-4 rounded-xl bg-info-soft px-3.5 py-3 text-sm">
                <p className="font-medium text-info">{o.courier || 'Tracking'}</p>
                {o.tracking_url && <a href={o.tracking_url} target="_blank" rel="noreferrer" className="break-all text-xs text-info underline">{o.tracking_url}</a>}
              </div>
            )}
          </Panel>

          <Panel title="Payment" action={<StatusBadge kind="payment" status={o.payment_status} />}>
            <p className="text-sm">{payMethodLabel(o.payment_method)}</p>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-adm-muted">Total</dt><dd className="tabular">{inr(o.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-adm-muted">Received</dt><dd className="tabular text-ok">{inr(o.amount_paid)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Due</dt><dd className={cx('tabular', o.balance > 0 && 'text-warn')}>{inr(o.balance)}</dd></div>
            </dl>
            {o.payments?.length > 0 && (
              <ul className="mt-3 space-y-2 border-t border-adm-line pt-3">
                {o.payments.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 text-xs">
                    <span><b className="font-semibold text-adm-ink">{p.method_label}</b>{p.note && <span className="text-adm-muted"> · {p.note}</span>}<br />
                      <span className="text-adm-muted">{fmtDateTime(p.created_at)}{p.actor ? ` · ${p.actor}` : ''}</span></span>
                    <span className="tabular font-semibold">{inr(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {canPay && <Button variant="ghost" icon={PlusIcon} onClick={openPay} className="mt-4 w-full">Record payment</Button>}
            {o.razorpay_payment_id && <p className="tabular mt-2 break-all text-xs text-adm-muted">Payment ID {o.razorpay_payment_id}</p>}
          </Panel>

          <Panel title="Details">
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-adm-muted">Came from</dt><dd>{SOURCES[o.source] || o.source}</dd></div>
              {o.lead_id && <div className="flex justify-between gap-3"><dt className="text-adm-muted">Lead</dt><dd><Link to={`/admin/leads?open=${o.lead_id}`} className="font-medium text-ember-dark hover:underline">View lead</Link></dd></div>}
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-adm-muted"><CalendarIcon className="h-4 w-4" />Needed by</dt>
                {dueEdit === null
                  ? <dd><button type="button" onClick={() => setDueEdit(o.due_date || '')} className="font-medium hover:text-ember-dark">{o.due_date ? fmtDate(o.due_date) : 'Set date'}</button></dd>
                  : <dd className="flex items-center gap-1.5">
                      <Input type="date" value={dueEdit} onChange={(e) => setDueEdit(e.target.value)} className="h-8 w-[140px] py-1 text-xs" />
                      <Button variant="ghost" className="h-8 px-2.5" loading={busy === 'due'}
                        onClick={async () => (await update({ due_date: dueEdit || null }, 'Due date saved', 'due')) && setDueEdit(null)}>Save</Button>
                    </dd>}
              </div>
            </dl>
          </Panel>

          {o.gift_note && (
            <section className="rounded-2xl border border-dashed border-ember/50 bg-ember-light/40 p-5">
              <p className="text-sm font-semibold text-ember-dark">Gift note to include</p>
              <p className="mt-1.5 whitespace-pre-line font-serif text-lg leading-snug">{o.gift_note}</p>
            </section>
          )}

          <Panel title="Private note">
            <Textarea rows={3} value={adminNote ?? o.admin_note} onChange={(e) => setAdminNote(e.target.value)} placeholder="Only staff can see this" />
            {adminNote !== null && adminNote !== o.admin_note && (
              <div className="mt-2 flex justify-end gap-2">
                <Button variant="quiet" onClick={() => setAdminNote(null)}>Discard</Button>
                <Button loading={busy === 'note'} onClick={async () => (await update({ admin_note: adminNote }, 'Note saved', 'note')) && setAdminNote(null)}>Save note</Button>
              </div>
            )}
          </Panel>
        </aside>
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={`Record payment for ${o.order_number}`}
        subtitle={`${inr(o.balance)} is due. Add the advance, a part payment or the full balance.`}
        footer={<>
          <Button variant="ghost" onClick={() => setPayOpen(false)}>Cancel</Button>
          <Button loading={busy === 'pay'} onClick={savePayment} disabled={!(Number(pay.amount) > 0)}>Save payment</Button>
        </>}>
        <div className="space-y-4">
          <Field label="Amount received">
            <Input prefix="₹" type="number" min={1} max={o.balance} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Paid by">
              <Select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                {Object.entries(PAY_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Ref / note"><Input value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder="UPI ref, who collected…" /></Field>
          </div>
        </div>
      </Modal>

      <Modal open={shipOpen} onClose={() => setShipOpen(false)} title={o.status === 'shipped' ? 'Edit tracking' : `Ship ${o.order_number}`}
        subtitle="The customer gets an email with the tracking link."
        footer={<>
          <Button variant="ghost" onClick={() => setShipOpen(false)}>Cancel</Button>
          <Button loading={busy === 'ship'} onClick={async () => {
            const ok = await update({ status: 'shipped', ...ship }, o.status === 'shipped' ? 'Tracking updated' : 'Marked shipped', 'ship')
            if (ok) setShipOpen(false)
          }}>{o.status === 'shipped' ? 'Save tracking' : 'Mark as shipped'}</Button>
        </>}>
        <div className="space-y-4">
          <Field label="Courier">
            <Input list="couriers" value={ship.courier} onChange={(e) => setShip({ ...ship, courier: e.target.value })} placeholder="Delhivery" />
            <datalist id="couriers">{['Delhivery', 'Blue Dart', 'DTDC', 'India Post', 'Xpressbees', 'Ekart', 'Shiprocket'].map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Tracking link" hint="Optional, but customers love it.">
            <Input type="url" value={ship.tracking_url} onChange={(e) => setShip({ ...ship, tracking_url: e.target.value })} placeholder="https://www.delhivery.com/track/package/…" />
          </Field>
        </div>
      </Modal>
    </>
  )
}
