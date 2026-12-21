// Shared form styles and helpers for the school admin screens.
export const fieldCls = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-500'
export const labelCls = 'block text-sm font-medium text-slate-700'

export const ROLE_LABEL = { student: 'Student', teacher: 'Teacher', admin: 'Admin' }
export const MIN_PASSWORD = 8

// No look-alike characters (0/O, 1/l/I), so a password read out or written down is typed correctly.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function newPassword(length = 10) {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

// "Riya Sharma" -> "riya.sharma"
export function suggestUsername(name) {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s.]/g, '').trim().split(/\s+/).filter(Boolean).join('.').slice(0, 40)
}

export const classLabel = (c) => `Class ${c.name}`

// Secondary-looking button for actions that remove access (switch off, remove class).
export const dangerBtn = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-danger shadow-sm transition duration-150 hover:bg-red-50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60'
