import { useSyncExternalStore } from 'react'

// Light / dark theme. The choice is saved per browser; with no saved choice the device setting is used.
// index.html applies the same rule before the app loads, so the page never flashes the wrong theme.
const KEY = 'ss_theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set()

const saved = () => localStorage.getItem(KEY)
const current = () => (saved() || (media.matches ? 'dark' : 'light'))

function apply() {
  const dark = current() === 'dark'
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0a0a0a' : '#4338ca')
  listeners.forEach((l) => l())
}

media.addEventListener('change', () => { if (!saved()) apply() })
window.addEventListener('storage', (e) => { if (e.key === KEY) apply() }) // other tabs

export function setTheme(theme) {
  localStorage.setItem(KEY, theme)
  apply()
}

export function useTheme() {
  const theme = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, current)
  return { theme, dark: theme === 'dark', toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}

// Mid-tone colours used in charts and meters, and a brighter version of each for dark backgrounds.
const BRIGHT = {
  '#4338ca': '#818cf8', '#0d9488': '#2dd4bf', '#d97706': '#fbbf24', '#db2777': '#f472b6', '#0284c7': '#38bdf8',
  '#64748b': '#94a3b8', '#475569': '#94a3b8', '#dc2626': '#f87171', '#16a34a': '#4ade80', '#059669': '#34d399',
}
export const chartColor = (hex, dark) => (dark && hex ? BRIGHT[hex.toLowerCase()] || hex : hex)

// Colours for SVG charts, which cannot use the CSS remapping.
export function chartColors(dark) {
  return dark
    ? { grid: '#2c2c2c', tick: '#a3a3a3', axis: '#6e6e6e', cursor: 'rgba(163,163,163,0.12)', text: '#d4d4d4', track: '#2c2c2c', dotRing: '#161616' }
    : { grid: '#eef2f7', tick: '#64748b', axis: '#94a3b8', cursor: '#f1f5f9', text: '#475569', track: '#e2e8f0', dotRing: '#ffffff' }
}

apply()
