import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { admin } from '../api'
import { CalendarIcon, PhoneIcon, PlusIcon, TargetIcon, TrashIcon } from '../components/Icons'
import {
  Button, Drawer, Empty, ErrorState, Field, Input, LEAD_STATUS, PageHead, Pagination, SOURCES, SearchInput, Segmented, Select,
  Skeleton, StatusBadge, TableSkeleton, Textarea, confirmAction, cx,
} from '../components/kit'
import { fmtDate, inr, timeAgo, useDebounced, useFilters, useQuery } from '../hooks'
import { toast } from '../store'

// Enquiries that are not orders yet: "how much for a couple figurine?" → follow up → quote → order.
const TABS = [['open', 'Open'], ['new', 'New'], ['contacted', 'Contacted'], ['quoted', 'Quote sent'], ['won', 'Won'], ['lost', 'Lost']]
const BLANK = {
  name: '', phone: '', email: '', source: 'instagram', section: '', requirement: '', reference_url: '', budget: '',
  quote_amount: '', due_date: '', next_follow_up: '', status: 'new', lost_reason: '',
}
const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
const isOpen = (s) => ['new', 'contacted', 'quoted'].includes(s)
const waLink = (phone, text) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 10) return null
  return `https://wa.me/${digits.length === 10 ? '91' + digits : digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

function toForm(l) {
  const f = { ...BLANK }
  Object.keys(BLANK).forEach((k) => { if (l[k] !== null && l[k] !== undefined) f[k] = l[k] })
  return f
}
function toPayload(f) {
  const n = (v) => (v === '' || v === null ? null : Math.max(0, Math.floor(Number(v) || 0)))
  return {
    ...f, name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), reference_url: f.reference_url.trim(),
    section: f.section || null, budget: n(f.budget), quote_amount: n(f.quote_amount),
    due_date: f.due_date || null, next_follow_up: f.next_follow_up || null, lost_reason: f.status === 'lost' ? f.lost_reason : '',
  }
}

function LeadDrawer({ id, prefill, sections, onClose, onChanged, onOpen }) {
  const nav = useNavigate()
  const isNew = id === 'new'
  const [lead, setLead] = useState(null)
  const [form, setForm] = useState(() => ({ ...BLANK, ...(prefill || {}) }))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(null)
  const [note, setNote] = useState('')
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    if (isNew) return
    setLead(null)
    admin.leads.get(id).then((l) => { setLead(l); setForm(toForm(l)) }).catch(setLoadError)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const dirty = isNew || (lead && JSON.stringify(toPayload(form)) !== JSON.stringify(toPayload(toForm(lead))))
  const won = lead?.status === 'won'

  const save = async () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Required'
    if (!form.requirement.trim()) e.requirement = 'Write what the customer wants'
    if (form.reference_url && !/^https?:\/\/\S+$/i.test(form.reference_url.trim())) e.reference_url = 'Paste a full link starting with https://'
    if (form.status === 'lost' && !form.lost_reason.trim()) e.lost_reason = 'Why was it lost? (helps you learn)'
    setErrors(e)
    if (Object.keys(e).length) return false
    setBusy('save')
    try {
      const saved = isNew ? await admin.leads.create(toPayload(form)) : await admin.leads.update(id, toPayload(form))
      toast.ok(isNew ? 'Lead added' : 'Lead saved')
      onChanged()
      if (isNew) onOpen(saved.id)
      else { setLead(saved); setForm(toForm(saved)) }
      return true
    } catch (err) {
      setErrors(err.fields || {})
      toast.bad(err)
      return false
    } finally {
      setBusy(null)
    }
  }
  const remove = async () => {
    if (!(await confirmAction({ title: `Delete lead ${lead.name}?`, text: 'Its notes are deleted too. Mark it Lost instead if you want to keep a record.', danger: true, confirmLabel: 'Delete' }))) return
    try {
      await admin.leads.remove(id)
      toast.ok('Lead deleted')
      onChanged()
      onClose()
    } catch (e) { toast.bad(e) }
  }
  const addNote = async (e) => {
    e.preventDefault()
    if (!note.trim()) return
    try {
      const events = await admin.leads.note(id, note)
      setLead({ ...lead, events })
      setNote('')
    } catch (err) { toast.bad(err) }
  }

  const quoteText = form.quote_amount
    ? `Hi ${form.name.split(' ')[0]}, thanks for your enquiry with Genzinit. For ${form.requirement.split('\n')[0]}, the price is ₹${Number(form.quote_amount).toLocaleString('en-IN')}. Shall I go ahead?`
    : `Hi ${form.name.split(' ')[0]}, thanks for your enquiry with Genzinit.`
  const wa = waLink(form.phone, quoteText)

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div>{!isNew && lead && !won && <Button variant="quiet" icon={TrashIcon} onClick={remove} className="text-bad">Delete</Button>}</div>
      <div className="flex flex-wrap gap-2">
        {won && lead.order_number && <Link to={`/admin/orders/${lead.order_number}`} className="a-btn-primary">Open order {lead.order_number}</Link>}
        {!won && <Button variant={dirty ? 'primary' : 'ghost'} loading={busy === 'save'} onClick={save} disabled={!dirty}>{isNew ? 'Add lead' : 'Save'}</Button>}
        {!isNew && lead && isOpen(lead.status) && (
          <Button variant="accent" onClick={async () => { if (!dirty || (await save())) nav(`/admin/orders/new?lead=${id}`) }}>Convert to order</Button>
        )}
      </div>
    </div>
  )

  return (
    <Drawer open onClose={onClose} title={isNew ? 'New lead' : lead ? lead.name : 'Lead'}
      subtitle={isNew ? 'Someone asked about something but has not ordered yet.' : lead && `Added ${timeAgo(lead.created_at)}${lead.created_by ? ` by ${lead.created_by}` : ''}`}
      footer={footer}>
      {loadError ? <ErrorState error={loadError} /> : !isNew && !lead ? <div className="space-y-3"><Skeleton className="h-10" /><Skeleton className="h-40" /></div> : (
        <div className="space-y-6">
          {won && <p className="rounded-xl bg-ok-soft px-4 py-3 text-sm text-ok">Won. This lead became order <b>{lead.order_number}</b>. Manage payments and progress on the order.</p>}
          {!isNew && (wa || form.phone) && (
            <div className="flex flex-wrap gap-2">
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="a-btn-ghost">{form.quote_amount ? 'Send quote on WhatsApp' : 'WhatsApp'}</a>}
              {form.phone && <a href={`tel:${form.phone}`} className="a-btn-ghost"><PhoneIcon className="h-4 w-4" />Call</a>}
            </div>
          )}

          <fieldset disabled={won} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" required error={errors.name}><Input value={form.name} onChange={set('name')} error={errors.name} autoFocus={isNew} /></Field>
            <Field label="Phone" error={errors.phone}><Input type="tel" value={form.phone} onChange={set('phone')} placeholder="10-digit mobile" /></Field>
            <Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={set('email')} error={errors.email} /></Field>
            <Field label="Came from">
              <Select value={form.source} onChange={set('source')}>
                {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="What do they want?" required error={errors.requirement} className="sm:col-span-2">
              <Textarea rows={3} value={form.requirement} onChange={set('requirement')} error={errors.requirement}
                placeholder="Couple figurine for anniversary, 6 inch, in a display case" />
            </Field>
            <Field label="Section">
              <Select value={form.section || ''} onChange={set('section')}>
                <option value="">Not sure yet</option>
                {(sections || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Reference photo link" error={errors.reference_url}>
              <Input type="url" value={form.reference_url} onChange={set('reference_url')} error={errors.reference_url} placeholder="https://" />
            </Field>
            <Field label="Their budget"><Input prefix="₹" type="number" min={0} value={form.budget ?? ''} onChange={set('budget')} /></Field>
            <Field label="Your quote" error={errors.quote_amount}><Input prefix="₹" type="number" min={0} value={form.quote_amount ?? ''} onChange={set('quote_amount')} /></Field>
            <Field label="Needed by"><Input type="date" value={form.due_date || ''} onChange={set('due_date')} /></Field>
            <Field label="Status" error={errors.status}>
              <Select value={form.status} onChange={set('status')}>
                {Object.entries(LEAD_STATUS).filter(([k]) => k !== 'won' || won).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
            </Field>
            {form.status === 'lost' && (
              <Field label="Why lost?" required error={errors.lost_reason} className="sm:col-span-2">
                <Input value={form.lost_reason} onChange={set('lost_reason')} error={errors.lost_reason} placeholder="Price too high, no reply, bought elsewhere…" />
              </Field>
            )}
            {isOpen(form.status) && (
              <Field label="Next follow-up" className="sm:col-span-2" hint="Leads with a follow-up today or earlier show on top and in the sidebar badge.">
                <div className="flex flex-wrap items-center gap-2">
                  <Input type="date" value={form.next_follow_up || ''} onChange={set('next_follow_up')} className="w-[160px]" />
                  {[['Today', 0], ['Tomorrow', 1], ['+3 days', 3], ['+1 week', 7]].map(([label, n]) => (
                    <button key={label} type="button" onClick={() => setForm({ ...form, next_follow_up: plusDays(n) })}
                      className="rounded-lg border border-adm-line px-2.5 py-1 text-xs font-medium hover:bg-adm-soft">{label}</button>
                  ))}
                  {form.next_follow_up && <button type="button" onClick={() => setForm({ ...form, next_follow_up: '' })} className="text-xs text-adm-muted hover:text-bad">Clear</button>}
                </div>
              </Field>
            )}
          </fieldset>

          {!isNew && lead && (
            <section>
              <h3 className="mb-3 text-sm font-semibold">Activity</h3>
              <form className="mb-4 flex gap-2" onSubmit={addNote}>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Sent 2 design samples on WhatsApp" />
                <Button type="submit" variant="ghost" disabled={!note.trim()}>Add note</Button>
              </form>
              <ol className="relative space-y-3 border-l border-adm-line pl-5">
                {lead.events.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-adm-muted ring-4 ring-white" />
                    <p className="text-sm">{e.message}</p>
                    <p className="text-xs text-adm-muted">{e.actor} · {timeAgo(e.created_at)}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </Drawer>
  )
}

export default function Leads() {
  const loc = useLocation()
  const [f, setF] = useFilters({ page: 1, status: 'open', search: '', source: '', section: '', follow_up: '', open: '' })
  const [search, setSearch] = useState(f.search)
  const ds = useDebounced(search)
  useEffect(() => { if (ds !== f.search) setF({ search: ds }) }, [ds]) // eslint-disable-line react-hooks/exhaustive-deps

  const { open, ...listFilters } = f
  const params = { ...listFilters, page_size: 20 }
  const { data, loading, error, reload } = useQuery(() => admin.leads.list(params), [JSON.stringify(params)])
  const sections = useQuery(() => admin.sections.list(), [])
  const counts = data?.status_counts || {}
  const filtered = f.search || f.source || f.section || f.follow_up
  const t = today()
  const setOpen = (v) => setF({ open: v ? String(v) : '', page: f.page })

  return (
    <>
      <PageHead title="Leads" subtitle="Enquiries that are not orders yet. Follow up, send a quote, then convert to an order."
        actions={<Button variant="accent" icon={PlusIcon} onClick={() => setOpen('new')}>New lead</Button>} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented value={f.status} onChange={(status) => setF({ status, follow_up: '' })}
          options={TABS.map(([value, label]) => ({ value, label, count: counts[value] || 0 }))} />
        <Button variant={f.follow_up ? 'primary' : 'ghost'} icon={CalendarIcon} onClick={() => setF({ follow_up: f.follow_up ? '' : 'due', status: 'open' })}>
          Follow up today{counts.due ? ` (${counts.due})` : ''}
        </Button>
      </div>

      <section className="a-panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-adm-line p-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Name, phone or what they want" className="min-w-[220px] flex-1" />
          <Select value={f.source} onChange={(e) => setF({ source: e.target.value })} className="w-auto" aria-label="Source">
            <option value="">Any source</option>
            {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          {sections.data?.length > 1 && (
            <Select value={f.section} onChange={(e) => setF({ section: e.target.value })} className="w-auto" aria-label="Section">
              <option value="">All sections</option>
              {sections.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          )}
          {filtered && <Button variant="quiet" onClick={() => { setSearch(''); setF({ search: '', source: '', section: '', follow_up: '' }) }}>Clear filters</Button>}
        </div>

        {error && <div className="p-4"><ErrorState error={error} onRetry={reload} /></div>}
        {!data && loading ? <TableSkeleton cols={6} /> : data && (
          data.results.length ? (
            <div className={cx('overflow-x-auto transition-opacity', loading && 'opacity-60')}>
              <table className="w-full min-w-[820px]">
                <thead className="bg-adm-soft/70">
                  <tr>
                    <th className="a-th">Customer</th><th className="a-th">Wants</th><th className="a-th">Source</th>
                    <th className="a-th text-right">Quote</th><th className="a-th">Follow-up</th><th className="a-th">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((l) => {
                    const late = isOpen(l.status) && l.next_follow_up && l.next_follow_up <= t
                    return (
                      <tr key={l.id} className="a-row cursor-pointer" onClick={() => setOpen(l.id)}>
                        <td className="a-td">
                          <span className="block font-medium">{l.name}</span>
                          <span className="block text-xs text-adm-muted">{l.phone || l.email || '—'}</span>
                        </td>
                        <td className="a-td max-w-[300px]">
                          <span className="line-clamp-2 text-sm">{l.requirement}</span>
                          {l.section_name && <span className="block text-xs text-adm-muted">{l.section_name}</span>}
                        </td>
                        <td className="a-td text-sm text-adm-muted">{SOURCES[l.source] || l.source}</td>
                        <td className="a-td tabular text-right">
                          {l.quote_amount != null ? <span className="font-semibold">{inr(l.quote_amount)}</span>
                            : l.budget != null ? <span className="text-xs text-adm-muted">Budget {inr(l.budget)}</span> : <span className="text-adm-muted">—</span>}
                        </td>
                        <td className="a-td whitespace-nowrap text-sm">
                          {isOpen(l.status) && l.next_follow_up
                            ? <span className={cx(late ? 'font-semibold text-bad' : 'text-adm-muted')}>{l.next_follow_up === t ? 'Today' : fmtDate(l.next_follow_up)}</span>
                            : <span className="text-adm-muted">—</span>}
                        </td>
                        <td className="a-td">
                          <StatusBadge kind="lead" status={l.status} />
                          {l.order_number && <span className="mt-0.5 block text-xs text-adm-muted">{l.order_number}</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={TargetIcon} title={filtered ? 'No leads match these filters' : f.status === 'open' ? 'No open leads' : `No ${LEAD_STATUS[f.status]?.label.toLowerCase() || ''} leads`}
              text={filtered ? 'Try clearing the filters.' : 'When someone asks about a custom piece on Instagram or WhatsApp, add them here so you never forget to follow up.'}
              action={!filtered && <Button icon={PlusIcon} onClick={() => setOpen('new')}>New lead</Button>} />
          )
        )}
        {data && <Pagination page={f.page} count={data.count} pageSize={20} onPage={(page) => setF({ page })} />}
      </section>

      {open && (
        <LeadDrawer key={open} id={open} prefill={open === 'new' ? loc.state?.prefill : null} sections={sections.data}
          onClose={() => setOpen('')} onChanged={reload} onOpen={(id) => setOpen(id)} />
      )}
    </>
  )
}
