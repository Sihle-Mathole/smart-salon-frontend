import { api, json } from './api'

const endpoint = '/api/salon/appointments/recurring'

export type RecurringPattern = {
  serviceId: string
  staffId: string
  start: string
  intervalWeeks: number
  visitCount: number
  replacements: Record<number, string>
}
export type RecurringVisit = { start: string; reference: string }
export type RecurringSlot = { start: string; available: boolean }

export function previewRecurring(pattern: RecurringPattern, signal: AbortSignal) {
  return api<RecurringSlot[]>(endpoint + '/preview', { method: 'POST', body: json(pattern), signal })
}

export function bookRecurring(pattern: RecurringPattern, details: {
  requestId: string; name?: string; mobile?: string; customerId?: string
  email: string | null; consent: boolean; followUpConsent: boolean
}) {
  return api<RecurringVisit[]>(endpoint, { method: 'POST', body: json({ ...details, pattern }) })
}
