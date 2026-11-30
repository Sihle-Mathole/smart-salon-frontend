import type { MouseEvent, Ref } from 'react'
import { dateKey, longDate, time } from '../lib/format'
import { isOpenVisit } from '../lib/appointment-attendance'
import type { Appointment } from '../lib/types'
import { Badge, Button, ErrorState, Loading } from './ui'
import './VisitAttendance.css'

export function AppointmentDiaryBadge({ visit, now }: { visit: Appointment; now: Date }) {
  if (isOpenVisit(visit) && visit.checkedInAt) {
    const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(visit.checkedInAt)) / 60_000))
    return visit.serviceStartedAt
      ? <span className="badge status-confirmed"><span aria-hidden="true"/>In service</span>
      : <span className="badge status-pending"><span aria-hidden="true"/>Waiting · {minutes || '<1'} min</span>
  }
  return <Badge status={visit.status}/>
}

export function WaitingAppointments({ items, now, headingRef, loading, error, frontDesk, onReview, onRetry }: {
  items: Appointment[]
  now: Date
  headingRef: Ref<HTMLHeadingElement>
  loading: boolean
  error: Error | null
  frontDesk: boolean
  onReview: (visit: Appointment, event: MouseEvent<HTMLButtonElement>) => void
  onRetry: () => void
}) {
  return <section className="panel waiting-appointments" aria-labelledby="waiting-appointments-title">
    <div className="panel-heading">
      <div>
        <h2 id="waiting-appointments-title" ref={headingRef} tabIndex={-1}>Clients waiting now</h2>
        <p>{longDate(now.toISOString())} · SAST</p>
      </div>
      {!loading && !error && <span role="status">{items.length} waiting</span>}
    </div>
    {loading ? <Loading label="Checking arrivals…"/> : error ? <ErrorState error={error} retry={onRetry}/>
      : items.length === 0 ? <p className="waiting-empty">
        {frontDesk ? 'No checked-in appointments are waiting. Check in a client from their appointment when they arrive.' : 'None of your clients are waiting.'}
      </p> : <ol className="waiting-visit-list" role="list">
        {items.map(visit => <li key={visit.id}>
          <div>
            <strong>{visit.customerName}</strong>
            <p>{visit.serviceName} · {visit.staffName}</p>
            <p>Arrived <time dateTime={visit.checkedInAt!}>{time(visit.checkedInAt!)}</time> · Scheduled {time(visit.start)}</p>
          </div>
          <div className="waiting-visit-actions">
            <AppointmentDiaryBadge visit={visit} now={now}/>
            <Button variant="secondary" aria-label={`Review ${visit.customerName}'s appointment, ${visit.reference}`}
              onClick={event => onReview(visit, event)}>Review</Button>
          </div>
        </li>)}
      </ol>}
  </section>
}

export function VisitProgress({ visit, now, headingRef, canCheckIn, busy, error, onAction }: {
  visit: Appointment
  now: Date
  headingRef: Ref<HTMLHeadingElement>
  canCheckIn: boolean
  busy: boolean
  error: Error | null
  onAction: (action: 'check-in' | 'start-service') => void
}) {
  const open = isOpenVisit(visit)
  const showCheckIn = canCheckIn && open && !visit.checkedInAt && dateKey(visit.start) === dateKey(now.toISOString())
  const showStart = open && !!visit.checkedInAt && !visit.serviceStartedAt
  if (!showCheckIn && !visit.checkedInAt && !error) return null

  return <section className="visit-progress" aria-labelledby="visit-progress-title">
    <h3 id="visit-progress-title" ref={headingRef} tabIndex={-1}>Visit progress</h3>
    {visit.checkedInAt ? <dl className="visit-progress-times">
      <div><dt>Arrived</dt><dd><time dateTime={visit.checkedInAt}>{time(visit.checkedInAt)} SAST</time></dd></div>
      {visit.serviceStartedAt && <div><dt>Service started</dt><dd><time dateTime={visit.serviceStartedAt}>{time(visit.serviceStartedAt)} SAST</time></dd></div>}
    </dl> : null}
    {showCheckIn && <Button disabled={busy} onClick={() => onAction('check-in')}>{busy ? 'Saving…' : 'Check in'}</Button>}
    {showStart && <Button disabled={busy} onClick={() => onAction('start-service')}>{busy ? 'Saving…' : 'Start service'}</Button>}
    {error && <ErrorState error={error}/>}
  </section>
}
