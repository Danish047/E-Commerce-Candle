import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { WHATSAPP_NUMBER } from '../api/config'
import { useApi } from '../utils/helpers'
import { is3D } from '../store/theme'
import { sized } from '../utils/image'
import ProductCard from './ProductCard'
import { ErrorBox, Spinner } from './ui'

// Building blocks for the multi-section home page (Candles, 3D Printing, ...).
// Sections come from the backend, so a new one added in Admin → Sections shows up here on its own.

export const whatsappLink = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`

export function ComingSoonBadge({ className = '' }) {
  return (
    <span className={`rounded-full bg-cocoa px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-cream ${className}`}>
      Coming soon
    </span>
  )
}

/** One photo tile per line of work, with its name on a glass label. */
function WorkTile({ section: s, onPick }) {
  const { data } = useApi(() => api.catalog.products({ section: s.slug, page_size: 1 }), [s.slug])
  const photo = s.image || data?.results?.[0]?.images?.[0]
  return (
    <button onClick={() => onPick(s.slug)} data-shop={is3D(s.slug) ? '3d' : undefined}
      className="group relative flex min-h-[340px] items-end overflow-hidden rounded-[28px] p-3 text-left sm:min-h-[400px]"
      style={{ background: is3D(s.slug) ? 'rgb(var(--c-wax))' : s.accent_color || '#F3E9DC' }}>
      {photo && <img src={sized(photo, 900)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" />}
      <span className="glass-panel relative block w-full p-5">
        <span className="flex items-center gap-3">
          <span className="flex-1 font-serif text-2xl font-semibold text-cocoa sm:text-3xl">{s.name}</span>
          {s.status === 'coming_soon' && <ComingSoonBadge />}
          <span className="rounded-full bg-cocoa px-4 py-2 text-sm font-semibold text-cream">{s.status === 'coming_soon' ? 'Know more' : 'Explore'}</span>
        </span>
        {s.tagline && <span className="mt-1 block text-sm text-cocoa">{s.tagline}</span>}
      </span>
    </button>
  )
}

export function WhatWeDo({ sections, onPick }) {
  if (!sections.length) return null
  return (
    <section className="container-x mt-12 sm:mt-16">
      <h2 className="section-title mb-6">Handmade by us, for you</h2>
      <div className={`grid gap-4 sm:grid-cols-2 ${sections.length >= 3 ? 'lg:grid-cols-3' : ''}`}>
        {sections.map((s) => <WorkTile key={s.slug} section={s} onPick={onPick} />)}
      </div>
    </section>
  )
}

/** Tabs: All | Candles | 3D Printing | ... — sticky under the navbar, swipeable on mobile. */
export function SectionTabs({ sections, active, onPick }) {
  const tabs = [{ slug: '', name: 'All', icon: '✨' }, ...sections]
  return (
    <div className="container-x sticky top-[6.75rem] z-30">
      <div className="glass-bar flex w-fit max-w-full gap-1.5 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist">
        {tabs.map((t) => {
          const on = active === t.slug
          return (
            <button
              key={t.slug || 'all'}
              role="tab"
              aria-selected={on}
              onClick={() => onPick(t.slug)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                on ? 'border-cocoa bg-cocoa text-cream' : 'border-transparent text-cocoa hover:bg-white/30'
              }`}
            >
              <span aria-hidden>{t.icon}</span> {t.name}
              {t.status === 'coming_soon' && <span className={`text-[10px] uppercase ${on ? 'text-sand' : 'text-ember'}`}>Soon</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** A side-scrolling row of products (used on the "All" tab, one row per section). */
export function ProductRail({ params }) {
  const { data, loading, error, reload } = useApi(() => api.catalog.products({ page_size: 8, ...params }), [JSON.stringify(params)])
  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data.results.length) return <p className="text-sm text-cocoa-soft">New products coming soon.</p>
  return (
    <div className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
      {data.results.map((p) => (
        <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23%]">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  )
}

/** Product grid for one section, with a link to the full list in the shop. */
export function SectionGrid({ section, pageSize = 8 }) {
  const { data, loading, error, reload } = useApi(
    () => api.catalog.products({ section: section.slug, page_size: pageSize }), [section.slug],
  )
  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data.results.length) return null
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {data.results.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      {data.count > pageSize && (
        <div className="mt-10 text-center">
          <Link to={`/shop?section=${section.slug}`} className="btn-outline">See all {data.count} in {section.name}</Link>
        </div>
      )}
    </>
  )
}

/** "Get a quote" form + WhatsApp button for made-to-order work (e.g. 3D printing). */
export function CustomOrderCTA({ section }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [state, setState] = useState({ sending: false, done: '', error: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setState({ sending: true, done: '', error: '' })
    try {
      const r = await api.misc.contact({ ...form, topic: `Custom order: ${section.name}`.slice(0, 60) })
      setState({ sending: false, done: r?.detail || 'Thanks! We will get back to you soon.', error: '' })
      setForm({ name: '', email: '', phone: '', message: '' })
    } catch (err) {
      setState({ sending: false, done: '', error: err?.message || 'Could not send. Please try WhatsApp.' })
    }
  }

  const wa = whatsappLink(`Hi GenzinIT! I want a custom ${section.name} order. My idea: `)

  return (
    <div className="grid gap-8 overflow-hidden deep rounded-3xl border border-white/15 bg-cocoa p-6 text-cream sm:p-10 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember-light">Made to order</p>
        <h3 className="mt-3 font-serif text-3xl font-semibold sm:text-4xl">Have an idea? Get a quote.</h3>
        <ol className="mt-5 space-y-2 text-sm text-sand">
          <li><b className="text-cream">1.</b> Tell us what you need: a photo, a sketch, a file link or just an idea.</li>
          <li><b className="text-cream">2.</b> We reply with price and delivery time, usually within 24 hours.</li>
          <li><b className="text-cream">3.</b> Pay online and we make it for you.</li>
        </ol>
        <a href={wa} target="_blank" rel="noreferrer"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-semibold text-white hover:brightness-95">
          Chat on WhatsApp
        </a>
        <p className="mt-2 text-xs text-sand">Photos and files are easiest to share on WhatsApp.</p>
      </div>

      {state.done ? (
        <div className="flex items-center justify-center rounded-2xl bg-cream/10 p-8 text-center text-lg">{state.done}</div>
      ) : (
        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-cream p-5 text-cocoa">
          <div className="grid gap-3 sm:grid-cols-2">
            <input required className="input" placeholder="Your name" value={form.name} onChange={set('name')} />
            <input className="input" placeholder="Phone / WhatsApp" value={form.phone} onChange={set('phone')} />
          </div>
          <input required type="email" className="input" placeholder="Email" value={form.email} onChange={set('email')} />
          <textarea required rows={4} className="input" value={form.message} onChange={set('message')}
            placeholder="What would you like made? Size, colour, quantity, and a link to your file or photo if you have one." />
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <button disabled={state.sending} className="btn-primary w-full">{state.sending ? 'Sending…' : 'Request a quote'}</button>
        </form>
      )}
    </div>
  )
}

/** Header shown at the top of a single section's tab. */
export function SectionIntro({ section }) {
  return (
    <div className="mb-10 flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-center sm:p-10" style={{ background: section.accent_color || '#F3E9DC' }}>
      <div className="flex-1">
        <div className="flex items-center gap-3">
          <span className="text-5xl leading-none" aria-hidden>{section.icon}</span>
          {section.status === 'coming_soon' && <ComingSoonBadge />}
        </div>
        <h2 className="mt-4 font-serif text-4xl font-semibold text-cocoa">{section.name}</h2>
        {section.tagline && <p className="mt-1 font-medium text-cocoa">{section.tagline}</p>}
        {section.description && <p className="mt-3 max-w-2xl text-cocoa-soft">{section.description}</p>}
      </div>
      {section.image && <img src={section.image} alt="" className="h-48 w-full rounded-2xl object-cover sm:w-72" />}
    </div>
  )
}

/** Product page box for made-to-order items (price on request): WhatsApp + quick quote form. */
export function QuoteBox({ product }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [state, setState] = useState({ sending: false, done: '', error: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const url = typeof window !== 'undefined' ? window.location.href : ''
  const wa = whatsappLink(`Hi GenzinIT! I want this custom piece: ${product.name}\n${url}\n\nI'll share my photo here.`)

  const submit = async (e) => {
    e.preventDefault()
    setState({ sending: true, done: '', error: '' })
    try {
      const r = await api.misc.contact({
        ...form,
        topic: `Quote: ${product.name}`.slice(0, 60),
        message: `Product: ${product.name}\n${url}\n\n${form.message}`,
      })
      setState({ sending: false, done: r?.detail || 'Thanks! We will send you a quote soon.', error: '' })
    } catch (err) {
      setState({ sending: false, done: '', error: err?.message || 'Could not send. Please try WhatsApp.' })
    }
  }

  return (
    <div className="mt-6 rounded-2xl border border-sand bg-white/70 p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-ember">Made to order</p>
      <ol className="mt-3 space-y-1.5 text-sm text-cocoa-soft">
        <li><b className="text-cocoa">1.</b> Send us your photo (front + side views give the best likeness).</li>
        <li><b className="text-cocoa">2.</b> We share the price for your size, people and case, with a preview.</li>
        <li><b className="text-cocoa">3.</b> Approve, pay, and we make and ship it to you.</li>
      </ol>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <a href={wa} target="_blank" rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-semibold text-white hover:brightness-95">
          Get a quote on WhatsApp
        </a>
        <button onClick={() => setOpen((o) => !o)} className="btn-outline">{open ? 'Close form' : 'Request a quote'}</button>
      </div>
      {open && (state.done ? (
        <p className="mt-4 rounded-xl bg-wax p-4 text-center">{state.done}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input required className="input" placeholder="Your name" value={form.name} onChange={set('name')} />
            <input className="input" placeholder="Phone / WhatsApp" value={form.phone} onChange={set('phone')} />
          </div>
          <input required type="email" className="input" placeholder="Email" value={form.email} onChange={set('email')} />
          <textarea required rows={3} className="input" value={form.message} onChange={set('message')}
            placeholder="Occasion, how many people, size you want, names for the plate, and a link to your photo if you have one." />
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <button disabled={state.sending} className="btn-primary w-full">{state.sending ? 'Sending…' : 'Send request'}</button>
        </form>
      ))}
    </div>
  )
}
