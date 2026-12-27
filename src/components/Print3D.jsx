import { Link } from 'react-router-dom'
import { api } from '../api'
import { useStorefront } from '../store/storefront'
import { useApi } from '../utils/helpers'
import { sized } from '../utils/image'
import { WhatsAppIcon } from './Icons'
import { whatsappLink } from './Sections'

// Everything that only appears on the 3D Printing tab.

// Full-width photo + one clear acrylic panel. The photo is the 3D banner from Admin → Banners
// (the one that links to this section); without one, the newest piece is used.
export function Hero3D({ section }) {
  const banners = useStorefront((s) => s.banners.home_hero) || []
  const banner = banners.find((b) => /section=3d/.test(`${b.primary_btn_link} ${b.secondary_btn_link}`))
  const { data } = useApi(() => api.catalog.products({ section: '3d-printing', page_size: 5 }), [])
  const items = (data?.results || []).filter((p) => p.images?.length)
  const photo = banner?.image_desktop || items[0]?.images[0]

  return (
    <section className="under-nav relative overflow-hidden">
      {photo && (
        <picture>
          {banner?.image_mobile && <source media="(max-width: 640px)" srcSet={sized(banner.image_mobile, 900)} />}
          <img src={sized(photo, 1800)} alt="Custom 3D printed couple in a clear display case" fetchpriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[70%_50%]" />
        </picture>
      )}
      <div className="hero-3d-shade absolute inset-0" />
      <div className="container-x relative flex min-h-[640px] flex-col justify-end gap-5 pb-6 pt-72 sm:justify-between sm:pb-8 sm:pt-32">
        <div className="glass-panel max-w-[30rem] p-6 sm:p-9">
          <h1 className="font-serif text-4xl font-bold leading-[1.06] sm:text-5xl">Your people,<br />in miniature.</h1>
          <p className="mt-4 text-base text-cocoa/90 sm:text-lg">
            {section?.description || 'Figurines, name plates, keychains and decor, printed to order.'}
          </p>
          <a href={whatsappLink('Hi GenzinIT! I want something 3D printed. Sending my photo / idea here.')} target="_blank" rel="noreferrer"
            className="btn-primary mt-6 gap-2"><WhatsAppIcon className="h-5 w-5" /> Send a photo for a quote</a>
        </div>
        {items.length > 1 && (
          <div className="flex gap-2.5 overflow-x-auto [scrollbar-width:none] sm:gap-3">
            {items.map((p) => (
              <Link key={p.id} to={`/product/${p.slug}`} state={{ section: p.section || '3d-printing' }} aria-label={p.name}
                className="glass h-24 w-20 shrink-0 overflow-hidden rounded-xl p-1 transition hover:-translate-y-1 sm:h-28 sm:w-24">
                <img src={sized(p.images[0], 240)} alt="" className="h-full w-full rounded-lg object-cover" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

const ASKS = [
  ['Couple and wedding figurines', 'Made from your photo, with a base or a glass case.', 'a couple / wedding figurine'],
  ['Keychains for events and teams', 'Your logo or event name, in the quantity you need.', 'keychains for an event or team'],
  ['Name plates', 'For a desk, a door or a gift.', 'a name plate'],
  ['Decor and spare parts', 'Send a photo, a sketch or a file with the size.', 'a decor item / spare part'],
]

export function Asks3D() {
  return (
    <section className="mb-16">
      <h2 className="section-title">What should we print?</h2>
      <p className="mt-2 text-cocoa-soft">Pick one. WhatsApp opens with the message already written.</p>
      <div className="glass mt-6 grid overflow-hidden rounded-3xl sm:grid-cols-2">
        {ASKS.map(([title, text, ask]) => (
          <a key={title} href={whatsappLink(`Hi GenzinIT! I want ${ask}. Please share the price.`)} target="_blank" rel="noreferrer"
            className="group flex items-center gap-4 border-b border-sand/60 p-5 transition hover:bg-white/10 sm:p-6 sm:odd:border-r">
            <span className="flex-1">
              <span className="block text-lg font-semibold text-cocoa">{title}</span>
              <span className="mt-0.5 block text-sm text-cocoa-soft">{text}</span>
            </span>
            <WhatsAppIcon className="h-6 w-6 shrink-0 text-ember" />
          </a>
        ))}
      </div>
    </section>
  )
}

const STEPS = [
  ['You send a photo', 'Front and side views give the best likeness.'],
  ['We design it', 'You get the price and a preview.'],
  ['You approve', 'Nothing is printed before you say yes.'],
  ['We print it', 'Built up layer by layer.'],
  ['We finish and ship', 'Painted, checked and packed in Bhopal.'],
]

/** The steps climb like printed layers: each stack is one layer taller than the last. */
export function Steps3D() {
  return (
    <section className="mb-16">
      <h2 className="section-title">From photo to figurine</h2>
      <ol className="mt-8 grid gap-6 sm:grid-cols-5 sm:gap-3">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="flex gap-4 sm:flex-col sm:justify-end sm:gap-3">
            <span className="flex w-10 shrink-0 flex-col justify-end gap-1 sm:w-full" aria-hidden="true">
              {Array.from({ length: i + 1 }, (_, k) => (
                <i key={k} className={`block h-1.5 rounded-full sm:h-2.5 ${k === 0 ? 'bg-ember' : 'bg-cocoa/25'}`} />
              ))}
            </span>
            <span className="sm:min-h-24">
              <b className="block font-semibold text-cocoa">{i + 1}. {title}</b>
              <span className="mt-1 block text-sm text-cocoa-soft">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
