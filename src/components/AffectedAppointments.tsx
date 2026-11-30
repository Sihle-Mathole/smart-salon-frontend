import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { dateKey, longDate, time } from '../lib/format'

export type AffectedAppointment = {
  id: string
  reference: string
  customerName: string
  serviceName: string
  start: string
  end: string
}

export function AffectedAppointments({ appointments, date, hint = 'Appointment links open in a new tab so you can keep this draft.',
  renderAction, renderDetails }: {
  appointments: AffectedAppointment[]
  date?: string
  hint?: string
  renderAction?: (visit: AffectedAppointment) => ReactNode
  renderDetails?: (visit: AffectedAppointment) => ReactNode
}) {
  if (!appointments.length) return null
  return <section className="shift-adjustment-conflicts" aria-label="Affected appointments">
    <p className="form-hint">{hint}</p>
    <ul>{appointments.map(visit => <li key={visit.id}>
      <div className="affected-appointment-row">
        <Link to={`/app/appointments?date=${date ?? dateKey(visit.start)}&appointment=${visit.id}`} target="_blank" rel="noopener">
          <strong>{visit.customerName} · {visit.serviceName}</strong>
          <small>{!date && `${longDate(visit.start)} · `}{time(visit.start)}–{time(visit.end)} · {visit.reference}</small>
        </Link>
        {renderAction?.(visit)}
      </div>
      {renderDetails?.(visit)}
    </li>)}</ul>
  </section>
}
