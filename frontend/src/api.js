const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const TOKEN_KEY = 'coldstart_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

function errorMessage(data) {
  if (!data || !data.detail) return null
  if (typeof data.detail === 'string') return data.detail
  if (Array.isArray(data.detail)) {
    return data.detail.map((d) => d.msg).join('. ')
  }
  return null
}

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let payload
  if (form) {
    payload = form
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: payload })
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0)
  }

  if (res.status === 401 && token) {
    tokenStore.clear()
    window.dispatchEvent(new Event('auth:expired'))
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    // empty or non-JSON body
  }

  if (!res.ok) {
    throw new ApiError(errorMessage(data) || `Request failed (${res.status})`, res.status)
  }
  return data
}

const enc = encodeURIComponent

export const api = {
  // auth
  signup: (email, password) => request('/auth/signup', { method: 'POST', body: { email, password } }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  guest: () => request('/auth/guest', { method: 'POST' }),
  me: () => request('/me'),

  // profile
  getProfile: () => request('/profile'),
  uploadCv: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('/profile/upload', { method: 'POST', form })
  },
  saveProfile: (profile) => request('/profile', { method: 'PUT', body: profile }),

  // matching
  matches: (limit = 20) => request(`/matches?limit=${limit}`),
  person: (id) => request(`/people/${enc(id)}`),

  // emails
  draftEmail: (personId, regenerate = false) =>
    request('/emails/draft', { method: 'POST', body: { person_id: personId, regenerate } }),
  getEmail: (personId) => request(`/emails/${enc(personId)}`),
  saveEmail: (personId, subject, body) =>
    request(`/emails/${enc(personId)}`, { method: 'PUT', body: { subject, body } }),
  sendTest: (personId, testTo) =>
    request(`/emails/${enc(personId)}/send`, { method: 'POST', body: { test_to: testTo } }),

  // tracker
  outreach: () => request('/outreach'),
  setStatus: (personId, status, note = '') =>
    request(`/outreach/${enc(personId)}`, { method: 'PATCH', body: { status, note } }),
}