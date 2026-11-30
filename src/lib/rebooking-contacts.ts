import { queryOptions } from '@tanstack/react-query'
import { api } from './api'

export interface RebookingContactSummary {
  version: number
  recordedBy: string
  recordedAt: string
  callbackDate: string | null
}

export interface RebookingContactEntry extends RebookingContactSummary {
  note: string
}

interface ContactPage {
  items: RebookingContactEntry[]
  hasMore: boolean
}

export const rebookingContactsPath = (appointmentId: string) =>
  `/api/salon/customers/due-for-rebooking/${appointmentId}/contacts`

export function rebookingContactHistoryOptions(appointmentId: string, before: number | null = null) {
  const path = rebookingContactsPath(appointmentId)
  return queryOptions({
    queryKey: before === null ? ['rebooking-contacts', appointmentId] : ['rebooking-contacts', appointmentId, before],
    queryFn: ({ signal }) => api<ContactPage>(before === null ? path : `${path}?before=${before}`, { signal }),
  })
}
