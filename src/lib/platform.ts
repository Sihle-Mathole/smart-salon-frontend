import { ApiError } from './api'
import { createContext } from 'react'

export interface PlatformSession { accessToken: string; expiresAt: string; name: string }
export const PlatformContext = createContext<{ session: PlatformSession | null; expired: boolean; setSession: (value: PlatformSession | null) => void }>({ session: null, expired: false, setSession: () => {} })
export interface Totals { salons: number; users: number; verifiedUsers: number; activeMemberships: number; bookingsLast24Hours: number }
export interface SalonRow { id: string; name: string; slug: string; createdAt: string; activeMembers: number; verifiedOwners: number; bookingsLast30Days: number; lastBookingAt: string | null }
export interface SalonPage { page: number; pageSize: number; total: number; items: SalonRow[] }
export interface QueueSummary { kind: string; pending: number; retrying: number; overdue: number; failed: number; processed: number; skipped: number; expired: number }
export interface QueueIssue { id: string; salonId: string | null; kind: string; state: string; attempts: number; dueAt: string; nextAttemptAt: string | null }
export interface Automations { asOf: string; deliveryMode: string; queues: QueueSummary[]; issues: QueueIssue[] }
export interface Worker { name: string; status: string; lastPollAt: string | null; lastErrorAt: string | null }
export interface Health { asOf: string; database: string; databaseCheckMs: number; runtime: { startedAt: string; requestsLastMinute: number; serverErrorsLastMinute: number; averageResponseMs: number | null; workers: Worker[] } }
export interface AuditEntry { id: string; actorId: string | null; event: string; at: string }

// Intentionally independent of salon refresh cookies and salon query caches.
// No tokens in local/session storage, URLs or persisted state.
const base = import.meta.env.VITE_API_URL ?? ''
export async function platformApi<T>(path: string, session?: PlatformSession, options: RequestInit = {}): Promise<T> {
  const response = await fetch(base + path, { ...options, credentials: 'omit', headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}), ...options.headers } })
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}))
    throw new ApiError(response.status, problem.title ?? 'Unable to load platform data. Try again.')
  }
  return response.json() as Promise<T>
}
