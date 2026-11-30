import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorState, Field, Loading } from './ui'
import './WalkInQueueOutcomes.css'

const arrivalTimes = {
  BeforeNoon: 'Before 12:00',
  NoonToThree: '12:00–14:59',
  ThreeOrLater: '15:00 onward',
} as const
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const groups = { weekday: 'Weekday', service: 'Service', arrivalTime: 'Time of day' } as const
type Group = keyof typeof groups
type ArrivalTime = keyof typeof arrivalTimes

interface Counts {
  joined: number
  booked: number
  leftWithoutService: number
  noRecordedOutcome: number
}

interface QueueWait {
  samples: number
  medianMinutes: number | null
}

interface Breakdown {
  serviceId: string
  serviceName: string
  weekday: string
  arrivalTimeBand: ArrivalTime
  counts: Counts
}

interface QueueOutcomes {
  overall: Counts
  untilServiceStart: QueueWait
  untilDeparture: QueueWait
  breakdown: Breakdown[]
}

const number = new Intl.NumberFormat('en-ZA', { maximumFractionDigits: 1 })

export function WalkInQueueOutcomes({ from, to }: { from: string; to: string }) {
  const salon = useAuth()!.salonSlug
  const query = useQuery({
    queryKey: ['walk-in-queue-outcomes', salon, from, to],
    queryFn: ({ signal }) => api<QueueOutcomes>(`/api/salon/walk-in-queue-outcomes?from=${from}&to=${to}`, { signal }),
  })

  return <section className="panel queue-outcomes" aria-labelledby="queue-outcomes-title">
    <div className="panel-heading"><div>
      <h2 id="queue-outcomes-title">Walk-in queue outcomes</h2>
      <p>Walk-ins who joined the queue during this period, by arrival date and time in SAST.</p>
    </div></div>
    {query.isPending ? <Loading label="Loading walk-in queue outcomes…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      query.data.overall.joined === 0 ? <div className="queue-outcomes-empty" role="status">
        <h3>No walk-ins joined the queue in this period</h3>
        <p className="form-hint">Queue entries from Appointments → Waiting now appear here.</p>
      </div> :
      <QueueOutcomesResults key={`${salon}/${from}/${to}`} report={query.data}/>}
  </section>
}

function QueueOutcomesResults({ report }: { report: QueueOutcomes }) {
  const { overall, untilServiceStart, untilDeparture } = report
  return <>
    <dl className="queue-outcome-counts" aria-label="Queue outcomes for the period">
      <div><dt>Joined queue</dt><dd>{number.format(overall.joined)}</dd></div>
      <div><dt>Booked</dt><dd>{number.format(overall.booked)}</dd></div>
      <div><dt>Left without service</dt><dd>{number.format(overall.leftWithoutService)}</dd></div>
      <div><dt>No recorded outcome</dt><dd>{number.format(overall.noRecordedOutcome)}</dd></div>
    </dl>
    <dl className="queue-outcome-waits" aria-label="Measured wait times for the period">
      <div>
        <dt>Median wait to start</dt>
        <dd><strong>{formatWait(untilServiceStart)}</strong>
          <span>{number.format(untilServiceStart.samples)} measured {untilServiceStart.samples === 1 ? 'start' : 'starts'}</span>
          <span>From arrival to same-day service start.</span>
        </dd>
      </div>
      <div>
        <dt>Median wait before leaving</dt>
        <dd><strong>{formatWait(untilDeparture)}</strong>
          <span>{number.format(untilDeparture.samples)} measured {untilDeparture.samples === 1 ? 'departure' : 'departures'}</span>
          <span>From arrival to recorded departure.</span>
        </dd>
      </div>
    </dl>
    <QueueOutcomesBreakdown breakdown={report.breakdown}/>
  </>
}

function formatWait(wait: QueueWait) {
  return wait.medianMinutes === null ? '—' : `${number.format(wait.medianMinutes)} min`
}

function QueueOutcomesBreakdown({ breakdown }: { breakdown: Breakdown[] }) {
  const [group, setGroup] = useState<Group>('weekday')
  const [serviceId, setServiceId] = useState('')
  const [arrivalTime, setArrivalTime] = useState<ArrivalTime | ''>('')
  const services = [...new Map(breakdown.map(row => [row.serviceId, row.serviceName]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'en-ZA'))
  const rows = new Map<string, { label: string; joined: number; left: number }>()
  for (const row of breakdown) {
    if ((serviceId && row.serviceId !== serviceId) || (arrivalTime && row.arrivalTimeBand !== arrivalTime)) continue
    const key = group === 'service' ? row.serviceId : group === 'weekday' ? row.weekday : row.arrivalTimeBand
    const label = group === 'service' ? row.serviceName : group === 'weekday' ? row.weekday : arrivalTimes[row.arrivalTimeBand]
    const total = rows.get(key) ?? { label, joined: 0, left: 0 }
    total.joined += row.counts.joined
    total.left += row.counts.leftWithoutService
    rows.set(key, total)
  }

  const order = group === 'weekday' ? weekdays : Object.keys(arrivalTimes)
  const sortedRows = [...rows].sort((a, b) => group === 'service'
    ? b[1].joined - a[1].joined || a[1].label.localeCompare(b[1].label, 'en-ZA')
    : order.indexOf(a[0]) - order.indexOf(b[0]))

  return <>
    <div className="queue-outcomes-breakdown">
      <h3 id="queue-outcomes-breakdown-title">Arrivals and departures</h3>
      <div className="queue-outcomes-filters">
        <Field label="Group by">
          <select value={group} onChange={event => setGroup(event.target.value as Group)}>
            {Object.entries(groups).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Service filter">
          <select value={serviceId} onChange={event => setServiceId(event.target.value)}>
            <option value="">All services</option>
            {services.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </Field>
        <Field label="Arrival time">
          <select value={arrivalTime} onChange={event => setArrivalTime(event.target.value as ArrivalTime | '')}>
            <option value="">All times</option>
            {Object.entries(arrivalTimes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
      </div>
    </div>
    {sortedRows.length === 0 ? <p className="queue-outcomes-empty form-hint" role="status">
      No arrivals match these filters.
    </p> :
      <table aria-labelledby="queue-outcomes-breakdown-title">
        <thead><tr><th scope="col">{groups[group]}</th><th scope="col">Joined</th><th scope="col">Left without service</th></tr></thead>
        <tbody>{sortedRows.map(([key, row]) => <tr key={key}>
          <th scope="row">{row.label}</th>
          <td>{number.format(row.joined)}</td>
          <td>{number.format(row.left)}</td>
        </tr>)}</tbody>
      </table>}
  </>
}
