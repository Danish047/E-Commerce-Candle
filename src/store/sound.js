import { create } from 'zustand'

// Short section sounds, generated in the browser (no audio files). Off until the shopper turns them on.
const KEY = 'shop-sound'
const saved = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
let ctx

function play(theme) {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  ctx ??= new AC()
  ctx.resume?.()
  const t0 = ctx.currentTime + 0.02
  const out = ctx.createGain()
  out.gain.value = 0.05
  out.connect(ctx.destination)

  if (theme === '3d') {
    // Stepper motors: quick changes of pitch, like a print head moving across the bed
    ;[330, 440, 392, 523, 440, 659].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const t = t0 + i * 0.1
      o.type = 'triangle'
      o.frequency.setValueAtTime(f, t)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(1, t + 0.01)
      g.gain.linearRampToValueAtTime(0, t + 0.09)
      o.connect(g).connect(out)
      o.start(t)
      o.stop(t + 0.1)
    })
  } else {
    // A match being struck: filtered noise that flares and fades
    const len = Math.floor(ctx.sampleRate * 0.7)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-5 * i) / len)
    const n = ctx.createBufferSource()
    const f = ctx.createBiquadFilter()
    n.buffer = buf
    f.type = 'bandpass'
    f.frequency.setValueAtTime(3800, t0)
    f.frequency.exponentialRampToValueAtTime(700, t0 + 0.6)
    n.connect(f).connect(out)
    n.start(t0)
  }
}

export const useSound = create((set, get) => ({
  on: saved(),
  toggle: (theme) => {
    const on = !get().on
    set({ on })
    try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* private mode */ }
    if (on) play(theme)
  },
  play: (theme) => { if (get().on) play(theme) },
}))
