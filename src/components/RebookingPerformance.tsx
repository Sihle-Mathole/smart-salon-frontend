import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dateKey, longDate, time } from '../lib/format'
import type { Status } from '../lib/types'
import { Badge, Button, Empty, ErrorState, Loading } from './ui'

interface ReportPeriod {
  from: string
  to: string
}

interface ServiceResult {
  serviceId: string
  serviceName: string
  windowOpen: boolean
  contacted: number
  rebooked: number
  returned: number
}

interface BookedReturn {
  appointmentId: string
  reference: string
  clientName: string
  contactedAt: string
  bookedAt: string
  start: string
  status: Status
}

const endpoint = '/api/salon/rebooking-performance'
const pageSize = 20

function RebookedAppointments({ row, from, to }: ReportPeriod & { row: ServiceResult }) {
  const salon = useAuth()!.salonSlug
  const [offset, setOffset] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const query = useQuery({
    queryKey: ['rebooking-performance', salon, from, to, row.serviceId, row.windowOpen, offset],
    queryFn: ({ signal }) => api<{ items: BookedReturn[]; hasMore: boolean }>(
      `${endpoint}/${row.serviceId}/bookings?from=${from}&to=${to}&windowOpen=${row.windowOpen}&offset=${offset}`, { signal }),
  })

  function changePage(nextOffset: number) {
    setOffset(nextOffset)
    heading.current?.focus()
  }

  return <div className="rebooking-report-details">
    <h4 ref={heading} tabIndex={-1}>Return appointments</h4>
    {query.isPending ? <Loading label="Loading return appointments…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      <>
        {!query.data.items.length && <p className="form-hint">No return appointments on this page.</p>}
        <ul className="rebooking-report-bookings">
          {query.data.items.map(booking => <li key={booking.appointmentId}>
            <div>
              <div className="rebooking-report-client">
                <strong>{booking.clientName}</strong> <Badge status={booking.status}/>
              </div>
              <p>Contacted {longDate(booking.contactedAt)} · Booked {longDate(booking.bookedAt)}</p>
              <p>{longDate(booking.start)} at {time(booking.start)} SAST · {booking.reference}</p>
            </div>
            <Button asChild variant="secondary">
              <Link to={`/app/appointments?date=${dateKey(booking.start)}&appointment=${booking.appointmentId}`}
                aria-label={`View appointment ${booking.reference} for ${booking.clientName}`}>View appointment</Link>
            </Button>
          </li>)}
        </ul>
        {(offset > 0 || query.data.hasMore) && <div className="rebooking-report-pages">
          <Button variant="secondary" disabled={offset === 0} onClick={() => changePage(offset - pageSize)}>Previous</Button>
          <span>Page {offset / pageSize + 1}</span>
          <Button variant="secondary" disabled={!query.data.hasMore} onClick={() => changePage(offset + pageSize)}>Next</Button>
        </div>}
      </>}
  </div>
}

export function RebookingPerformance({ from, to }: ReportPeriod) {
  const salon = useAuth()!.salonSlug
  const [selectedWindow, setSelectedWindow] = useState<boolean | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const query = useQuery({
    queryKey: ['rebooking-performance', salon, from, to],
    queryFn: ({ signal }) => api<ServiceResult[]>(`${endpoint}?from=${from}&to=${to}`, { signal }),
    refetchOnMount: 'always',
  })
  const openWindow = selectedWindow ?? !query.data?.some(row => !row.windowOpen)
  const rows = query.data?.filter(row => row.windowOpen === openWindow) ?? []

  function showWindow(windowOpen: boolean) {
    setSelectedWindow(windowOpen)
    setExpanded(null)
  }

  return <section className="panel rebooking-report" aria-labelledby="rebooking-report-title">
    <div className="panel-heading">
      <div>
        <h2 id="rebooking-report-title">Rebooking performance</h2>
        <p>Each completed visit counts once, on the date of its first recorded contact.</p>
      </div>
    </div>
    <p className="form-hint rebooking-report-note">
      Rebooked counts new appointments for the same client and service within 14 days of contact.
      Returned counts the ones that have been completed.
    </p>
    {query.isPending ? <Loading label="Loading rebooking performance…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      !query.data.length ? <Empty title="No rebooking contacts in this period"
        description="Record a contact from Due for rebooking or choose a wider report period."/> :
      <>
        <div className="rebooking-report-controls">
          <div className="rebooking-report-windows" role="group" aria-label="14-day booking window">
            <Button variant="secondary" aria-pressed={!openWindow} onClick={() => showWindow(false)}>Window closed</Button>
            <Button variant="secondary" aria-pressed={openWindow} onClick={() => showWindow(true)}>Window open</Button>
          </div>
          <p className="form-hint">{openWindow
            ? 'These contacts are still within their 14-day booking window.'
            : 'These contacts had the full 14 days to rebook. Return statuses can still update.'}</p>
        </div>
        {!rows.length && <Empty title={openWindow ? 'No contacts with an open window' : 'No contacts with a closed window'}
          description={openWindow ? 'Recent contacts appear here during their first 14 days.' : 'Choose a wider report period to include older contacts.'}/>}
        {rows.map(row => {
          const isExpanded = expanded === row.serviceId
          const target = `rebooking-appointments-${row.serviceId}`
          return <article className="rebooking-report-row" key={`${row.serviceId}/${openWindow}`}>
            <div className="rebooking-report-row-heading">
              <h3>{row.serviceName}</h3>
              {row.rebooked > 0 && <Button variant="secondary" aria-expanded={isExpanded} aria-controls={target}
                aria-label={`${isExpanded ? 'Hide' : 'View'} bookings for ${row.serviceName}`}
                onClick={() => setExpanded(isExpanded ? null : row.serviceId)}>
                {isExpanded ? 'Hide bookings' : 'View bookings'} <ChevronDown className="service-margin-chevron" size={16}/>
              </Button>}
            </div>
            <dl className="rebooking-report-counts">
              <div><dt>Contacted</dt><dd>{row.contacted}</dd></div>
              <div><dt>Rebooked</dt><dd>{row.rebooked}</dd></div>
              <div><dt>Returned</dt><dd>{row.returned}</dd></div>
            </dl>
            <div id={target} hidden={!isExpanded}>
              {isExpanded && <RebookedAppointments row={row} from={from} to={to}/>}
            </div>
          </article>
        })}
      </>}
  </section>
}
