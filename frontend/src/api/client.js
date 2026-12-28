export const BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '/api')
const TOKEN_KEY = 'ss_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please check your connection and try again.')
  }

  const data = await res.json().catch(() => null)
  if (res.status === 401 && !path.startsWith('/auth/login') && tokenStore.get()) {
    // Session expired or token rejected: sign out cleanly instead of showing confusing errors.
    tokenStore.clear()
    window.location.assign('/login')
  }
  if (!res.ok) {
    throw new ApiError(res.status, errorText(data?.detail))
  }
  return data
}

// FastAPI sends a string for our own errors and a list of field errors for validation failures.
export function errorText(detail) {
  if (typeof detail === 'string' && detail) return detail
  if (Array.isArray(detail) && detail.length) {
    return detail.map((e) => {
      const field = Array.isArray(e?.loc) ? e.loc.filter((p) => p !== 'body').join(' ') : ''
      const msg = String(e?.msg || 'is not valid').replace(/^Value error, /, '')
      return field ? `${field.replace(/_/g, ' ')}: ${msg}` : msg
    }).join('; ')
  }
  return 'Something went wrong'
}
