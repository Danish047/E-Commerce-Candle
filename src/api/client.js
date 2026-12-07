import { API_BASE, USE_MOCK } from './config'
import { mockRequest } from './mock/server'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

const readAuth = () => {
  try {
    return JSON.parse(localStorage.getItem('auth') || '{}') || {}
  } catch {
    return {}
  }
}

const getToken = () => readAuth()?.state?.access || null

// Update the persisted zustand 'auth' store in place (keeps the user object)
// and tell the live store, so the UI reflects the change.
const writeAuth = (patch) => {
  const saved = readAuth()
  const state = { ...(saved.state || {}), ...patch }
  localStorage.setItem('auth', JSON.stringify({ ...saved, state }))
  window.dispatchEvent(new CustomEvent('auth:changed', { detail: patch }))
}

// One refresh at a time, shared by all requests that hit a 401 together.
let refreshing = null
function refreshAccess() {
  const refresh = readAuth()?.state?.refresh
  if (!refresh) return Promise.resolve(false)
  refreshing ??= fetch(`${API_BASE}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false
      const d = await r.json()
      writeAuth({ access: d.access, refresh: d.refresh || refresh })
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

const buildQuery = (params = {}) => {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.append(k, v)
  })
  const s = q.toString()
  return s ? `?${s}` : ''
}

// Pull a readable message out of a DRF error response
const errorMessage = (data, fallback) => {
  if (!data) return fallback
  if (typeof data === 'string') return data
  if (data.detail) return data.detail
  const first = Object.values(data)[0]
  return Array.isArray(first) ? first[0] : fallback
}

async function request(method, path, { body, params, retry = true } = {}) {
  if (USE_MOCK) return mockRequest(method, path, { body, params, token: getToken() })

  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(`Can't reach the server at ${API_BASE}. Is the Django backend running?`, 0)
  }
  // Expired login: refresh and retry once; if refresh fails, sign out and
  // retry as a guest so public pages still load.
  if (res.status === 401 && token && retry && !path.startsWith('/auth/')) {
    if (!(await refreshAccess())) writeAuth({ user: null, access: null, refresh: null })
    return request(method, path, { body, params, retry: false })
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(errorMessage(data, 'Something went wrong'), res.status, data)
  return data
}

export const http = {
  get: (path, params) => request('GET', path, { params }),
  post: (path, body) => request('POST', path, { body }),
  patch: (path, body) => request('PATCH', path, { body }),
  del: (path) => request('DELETE', path),
}
