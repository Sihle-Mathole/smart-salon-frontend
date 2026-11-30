import type { Appointment } from './types'

export type VisitTiming = { checkedInAt: string | null; serviceStartedAt: string | null }

export const isOpenVisit = (visit: Appointment) => visit.status === 'Pending' || visit.status === 'Confirmed'
