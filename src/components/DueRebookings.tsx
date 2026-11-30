import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dateKey, longDate, shiftDate, time } from '../lib/format'
import { NextVisitForm, type NextAppointment, type RebookDetails } from './NextVisitBooking'
import type { RebookingContactSummary } from '../lib/rebooking-contacts'
import { RebookingContactPanel } from './RebookingContactPanel'
import { Button, Empty, ErrorState, Loading } from './ui'

interface DueVisit {
  appointmentId: string
  clientName: string
  serviceName: string
  staffName: string
  lastVisit: string
  returnIntervalDays: number
  daysOverdue: number
  lastContact?: RebookingContactSummary | null
}

const pageSize = 25

export function DueRebookings() {
  const session = useAuth()!
  const cache = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const bookingHeading = useRef<HTMLHeadingElement>(null)
  const savedHeading = useRef<HTMLHeadingElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<'list' | 'trigger' | null>(null)
  const [offset, setOffset] = useState(0)
  const [scheduled, setScheduled] = useState(false)
  const [selected, setSelected] = useState<DueVisit | null>(null)
  const [contact, setContact] = useState<DueVisit | null>(null)
  const [saved, setSaved] = useState<NextAppointment | null>(null)
  const query = useQuery({
    queryKey: ['due-rebookings', scheduled, offset],
    queryFn: ({ signal }) => api<{ items: DueVisit[]; hasMore: boolean }>(
      `/api/salon/customers/due-for-rebooking?offset=${offset}&scheduled=${scheduled}`, { signal }),
    refetchInterval: 60_000,
  })
  const details = useQuery({
    queryKey: ['checkout', selected?.appointmentId],
    queryFn: ({ signal }) => api<{ rebooking: RebookDetails | null }>(
      `/api/salon/appointments/${selected!.appointmentId}/checkout`, { signal }),
    enabled: !!selected && !saved,
  })
  const rebooking = details.data?.rebooking
  useEffect(() => {
    if (saved) savedHeading.current?.focus()
    else if (selected) bookingHeading.current?.focus()
    else if (!contact && returnFocus.current) {
      if (returnFocus.current === 'trigger' && trigger.current?.isConnected) trigger.current.focus()
      else heading.current?.focus()
      returnFocus.current = null
    }
  }, [selected, saved, contact])

  function closeBooking() {
    returnFocus.current = saved ? 'list' : 'trigger'
    setSelected(null)
    setSaved(null)
  }

  function booked(visit: NextAppointment) {
    setSaved(visit)
    for (const key of ['due-rebookings', 'checkout', 'appointments', 'dashboard', 'slots', 'rebooking-performance'])
      void cache.invalidateQueries({ queryKey: [key] })
  }

  function changePage(nextOffset: number) {
    setOffset(nextOffset)
    heading.current?.focus()
  }

  function changeView(nextScheduled: boolean) {
    setScheduled(nextScheduled)
    setOffset(0)
  }

  const dateColumn = scheduled ? 'Callback date' : 'Return due'

  return <>
    {contact && <RebookingContactPanel appointmentId={contact.appointmentId} clientName={contact.clientName}
      serviceName={contact.serviceName} onClose={() => {
        returnFocus.current = 'trigger'
        setContact(null)
      }}/>}
    {selected && <section className="panel due-booking-panel" aria-label="Book next visit">
      {saved ? <>
        <h2 ref={savedHeading} tabIndex={-1}>Next visit confirmed</h2>
        <p>{selected.clientName} · {saved.serviceName}</p>
        <p>{longDate(saved.start)} at {time(saved.start)} SAST · {saved.staffName}</p>
        <div className="next-visit-actions">
          <Button asChild><Link to={`/app/appointments?date=${dateKey(saved.start)}&appointment=${saved.id}`}>View next visit</Link></Button>
          <Button variant="secondary" onClick={closeBooking}>Back to due list</Button>
        </div>
      </> : <>
        <h2 ref={bookingHeading} tabIndex={-1}>Book next visit for {selected.clientName}</h2>
        {rebooking ? <NextVisitForm key={selected.appointmentId} appointmentId={selected.appointmentId}
          salonSlug={session.salonSlug} details={rebooking} dueServiceName={selected.serviceName}
          open onCancel={closeBooking} onBooked={booked}/> : <>
          {details.isPending ? <Loading label="Loading booking details…"/> : details.error
            ? <ErrorState error={details.error} retry={() => void details.refetch()}/>
            : <p role="status">This completed visit is no longer available for rebooking.</p>}
          <Button variant="secondary" onClick={closeBooking}>Back to due list</Button>
        </>}
      </>}
    </section>}
    <section className="panel due-rebookings" hidden={!!selected || !!contact} aria-labelledby="due-visits-heading">
      <div className="panel-heading">
        <h2 ref={heading} id="due-visits-heading" tabIndex={-1}>{scheduled ? 'Scheduled callbacks' : 'Clients due'}</h2>
        <span>{scheduled ? 'Earliest callback first' : 'Most overdue first'}</span>
      </div>
      <div className="due-rebookings-views" role="group" aria-label="Rebooking worklist">
        <Button variant="secondary" aria-pressed={!scheduled} onClick={() => changeView(false)}>Due now</Button>
        <Button variant="secondary" aria-pressed={scheduled} onClick={() => changeView(true)}>Scheduled callbacks</Button>
      </div>
      {query.isPending ? <Loading label="Checking return dates…"/> : query.error
        ? <ErrorState error={query.error} retry={() => void query.refetch()}/>
        : query.data.items.length === 0 ? <Empty title={offset ? 'No more clients on this page' : scheduled ? 'No scheduled callbacks' : 'No clients due for rebooking'}
          description={offset ? 'Return to the previous page to see the latest list.' : scheduled
            ? 'Future callbacks appear here until their scheduled date.'
            : 'Clients appear here when their service or callback is due and they have no upcoming booking for the service.'}
          action={!offset && !scheduled && (session.role === 'Owner'
            ? <Button asChild variant="secondary"><Link to="/app/services">Manage service intervals</Link></Button>
            : <p className="form-hint">The salon owner can set return intervals in Services.</p>)}/>
        : <div className="table-scroll"><table className="responsive-table due-rebookings-table" role="table">
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">Client and service</th>
            <th scope="col" role="columnheader">Last visit</th>
            <th scope="col" role="columnheader">{dateColumn}</th>
            <th scope="col" role="columnheader"><span className="sr-only">Rebooking actions</span></th>
          </tr></thead>
          <tbody role="rowgroup">{query.data.items.map(visit => <tr key={visit.appointmentId} role="row">
            <td role="cell" data-label="Client and service"><strong>{visit.clientName}</strong><small>{visit.serviceName}</small></td>
            <td role="cell" data-label="Last visit">{longDate(visit.lastVisit)}<small>{visit.staffName}</small></td>
            <td role="cell" data-label={dateColumn}>
              {!scheduled && <>
                <strong>{visit.daysOverdue === 0 ? 'Due today' : `${visit.daysOverdue} ${visit.daysOverdue === 1 ? 'day' : 'days'} overdue`}</strong>
                <small>{longDate(shiftDate(dateKey(visit.lastVisit), visit.returnIntervalDays))}</small>
              </>}
              {visit.lastContact && <div className={scheduled ? undefined : 'due-last-contact'}>
                <strong>{visit.lastContact.callbackDate
                  ? `${scheduled ? '' : 'Callback due '}${longDate(visit.lastContact.callbackDate)}`
                  : 'Contacted'}</strong>
                <small>{visit.lastContact.recordedBy} · {longDate(visit.lastContact.recordedAt)}</small>
              </div>}
            </td>
            <td role="cell" data-label="Actions"><div className="due-row-actions">
              <Button variant="secondary" aria-label={`Book next visit for ${visit.clientName}, ${visit.serviceName}`}
                onClick={event => { trigger.current = event.currentTarget; setSelected(visit) }}>Book next visit</Button>
              <Button variant="ghost" aria-label={`Contact history for ${visit.clientName}, ${visit.serviceName}`}
                onClick={event => { trigger.current = event.currentTarget; setContact(visit) }}>Contact history</Button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
      {(offset > 0 || query.data?.hasMore) && <div className="due-rebookings-pages">
        <Button variant="secondary" disabled={offset === 0} onClick={() => changePage(offset - pageSize)}>Previous</Button>
        <span>Page {offset / pageSize + 1}</span>
        <Button variant="secondary" disabled={!query.data?.hasMore} onClick={() => changePage(offset + pageSize)}>Next</Button>
      </div>}
    </section>
  </>
}
