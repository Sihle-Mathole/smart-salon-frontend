import type { MouseEvent, Ref } from 'react'
import { initials, longDate, time } from '../lib/format'
import type { Appointment } from '../lib/types'
import { Badge, Button, ErrorState, Loading } from './ui'

export interface OutcomeCursor { end: string; id: string }
export interface OutcomePage { items: Appointment[]; next: OutcomeCursor | null }

export function AppointmentOutcomeList({ items, headingRef, loading, error, loadingMore, more, onReview, onRetry, onLoadMore }: {
  items: Appointment[]
  headingRef: Ref<HTMLHeadingElement>
  loading: boolean
  error: Error | null
  loadingMore: boolean
  more: boolean
  onReview: (appointment: Appointment, event: MouseEvent<HTMLButtonElement>) => void
  onRetry: () => void
  onLoadMore: () => void
}) {
  return <section className="panel appointment-outcomes" aria-labelledby="appointment-outcomes-title">
    <div className="panel-heading">
      <div>
        <h2 id="appointment-outcomes-title" tabIndex={-1} ref={headingRef}>Appointments that need an outcome</h2>
        <p>Ended appointments still marked Pending or Confirmed, oldest first.</p>
      </div>
    </div>
    {loading ? <Loading label="Finding appointments that need an outcome…"/> : <>
      {items.length > 0 && <div className="table-scroll"><table className="responsive-table" role="table">
        <thead role="rowgroup"><tr role="row">
          <th scope="col" role="columnheader">Client</th>
          <th scope="col" role="columnheader">Service</th>
          <th scope="col" role="columnheader">Scheduled end (SAST)</th>
          <th scope="col" role="columnheader">Team member</th>
          <th scope="col" role="columnheader">Status</th>
          <th scope="col" role="columnheader"><span className="sr-only">Review</span></th>
        </tr></thead>
        <tbody role="rowgroup">{items.map(appointment => <tr role="row" key={appointment.id}>
          <td role="cell" data-label="Client">
            <span className="client-cell"><span className="avatar avatar-sand" aria-hidden="true">{initials(appointment.customerName)}</span>
              <strong>{appointment.customerName}</strong>
            </span>
          </td>
          <td role="cell" data-label="Service">{appointment.serviceName}</td>
          <td role="cell" data-label="Scheduled end (SAST)">
            <time dateTime={appointment.end}>{longDate(appointment.end)} <strong>{time(appointment.end)}</strong></time>
          </td>
          <td role="cell" data-label="Team member">{appointment.staffName}</td>
          <td role="cell" data-label="Status"><Badge status={appointment.status}/></td>
          <td role="cell" data-label="Actions">
            <Button variant="secondary" aria-label={`Review ${appointment.customerName}'s appointment`}
              onClick={event => onReview(appointment, event)}>Review</Button>
          </td>
        </tr>)}</tbody>
      </table></div>}
      {error && <ErrorState error={error} retry={onRetry}/>}
      {!error && !items.length && !more && <p className="appointment-outcomes-empty">No ended appointments need an outcome.</p>}
      {more && !error && <div className="appointment-outcomes-more">
        <Button variant="secondary" disabled={loadingMore} onClick={onLoadMore}>
          {loadingMore ? 'Loading appointments…' : 'Show more appointments'}
        </Button>
      </div>}
    </>}
  </section>
}
