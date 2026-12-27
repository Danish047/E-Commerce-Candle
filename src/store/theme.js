import { create } from 'zustand'

// The storefront has two looks: 'candle' (cream + serif) and '3d' (cobalt + wide sans).
// The colours live in index.css under :root and [data-shop="3d"]; everything else follows from them.
export const is3D = (slug) => /(^|-)3d(-|$)/.test(slug || '')
export const themeFor = (sectionSlug) => (is3D(sectionSlug) ? '3d' : 'candle')

export const useTheme = create((set) => ({
  theme: 'candle',
  setTheme: (theme) => set({ theme }),
}))
