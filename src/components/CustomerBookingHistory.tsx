import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { api } from '../lib/api'
import { longDate, money, time } from '../lib/format'
import type { Status } from '../lib/types'
import { RebookingContactHistory } from './RebookingContactHistory'
import { VisitNotes } from './VisitNotes'
import { Badge, Button, Empty, ErrorState, Loading } from './ui'

interface Visit {
  id: string
  serviceName: string
  staffName: string
  start: string
  status: Status
  price: number
}

export function CustomerBookingHistory({ customerId }: { customerId: string }) {
  const id = useId()
  const [expandedVisit, setExpandedVisit] = useState<string | null>(null)
  const [before, setBefore] = useState<number | null>(null)
  const history = useQuery({
    queryKey: ['history', customerId],
    queryFn: ({ signal }) => api<Visit[]>(`/api/salon/customers/${customerId}/history`, { signal }),
  })

  if (history.isPending) return <Loading/>
  if (history.error) return <ErrorState error={history.error} retry={() => void history.refetch()}/>
  if (history.data.length === 0) {
    return <Empty title="Their story starts here" description="No appointments have been recorded yet."/>
  }

  return <ul className="client-visit-list">
    {history.data.map(visit => {
      const expanded = expandedVisit === visit.id
      const visitLabel = `${id}-visit-${visit.id}`
      const contactId = `${id}-contacts-${visit.id}`
      return <li key={visit.id} className="client-visit">
        <div className="client-visit-summary">
          <div>
            <div id={visitLabel}>
              <strong>{visit.serviceName}</strong>
              <small>{longDate(visit.start)} · {time(visit.start)} SAST</small>
            </div>
            <small>{visit.staffName} · {money(visit.price)}</small>
          </div>
          <Badge status={visit.status}/>
        </div>
        <VisitNotes appointmentId={visit.id} describedBy={visitLabel}/>
        {visit.status === 'Completed' && <>
          <Button type="button" variant="ghost" className="client-visit-follow-ups" aria-expanded={expanded}
            aria-controls={contactId} aria-describedby={visitLabel}
            onClick={() => {
              setExpandedVisit(expanded ? null : visit.id)
              setBefore(null)
            }}>
            {expanded ? 'Hide follow-ups' : 'View follow-ups'}
            <ChevronDown size={16} aria-hidden="true"/>
          </Button>
          <div id={contactId} hidden={!expanded}>
            {expanded && <RebookingContactHistory appointmentId={visit.id} before={before} onPageChange={setBefore}/>}
          </div>
        </>}
      </li>
    })}
  </ul>
}
