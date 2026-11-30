import type { Session } from './types'

const base = import.meta.env.VITE_API_URL ?? ''
let current: Session | null | undefined
const listeners = new Set<() => void>()
export const authStore = {
  get: () => current,
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } },
  set: (session: Session | null) => { current = session; listeners.forEach(fn => fn()) },
}
export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, unknown>) { super(message) }
}
async function decode<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new ApiError(response.status, error?.title ?? 'Unable to connect. Please try again.', error)
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}
let refreshing: Promise<Session | null> | null = null
export function refresh() {
  if (!refreshing) refreshing = fetch(`${base}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(decode<Session>).then(session => { authStore.set(session); return session })
    .catch(() => { authStore.set(null); return null }).finally(() => { refreshing = null })
  return refreshing
}
let bootstrapped = false
export function bootstrap() { if (!bootstrapped) { bootstrapped = true; void refresh() } }
export async function api<T>(path: string, options: RequestInit = {}, protectedRoute = true): Promise<T> {
  const send = () => fetch(base + path, { ...options, credentials: 'include', headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(protectedRoute && current ? { Authorization: `Bearer ${current.accessToken}` } : {}), ...options.headers } })
  let response = await send()
  if (protectedRoute && response.status === 401 && await refresh()) response = await send()
  if (protectedRoute && response.status === 401) authStore.set(null)
  return decode<T>(response)
}
export const json = (value: unknown) => JSON.stringify(value)
