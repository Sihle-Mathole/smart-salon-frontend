import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorState, Loading } from './ui'
import './VisitTimingReport.css'

const bands = {
  All: 'All times',
  BeforeNoon: 'Before 12:00',
  NoonToThree: '12:00 to before 15:00',
  ThreeOrLater: '15:00 onward',
} as const
type BookedTime = keyof typeof bands

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

interface Timing {
  measuredVisits: number
  medianWaitMinutes: number | null
  medianDelayMinutes: number | null
}

interface TimingReport {
  overall: Timing
  weekdays: { weekday: typeof weekdays[number]; bookedTimeBand: Exclude<BookedTime, 'All'> | null; timing: Timing }[]
}

const minuteFormat = new Intl.NumberFormat('en-ZA', { maximumFractionDigits: 1 })

function minutes(value: number | null) {
  return value === null ? '—' : `${minuteFormat.format(value)} min`
}

export function VisitTimingReport({ from, to }: { from: string; to: string }) {
  const salon = useAuth()!.salonSlug
  const query = useQuery({
    queryKey: ['visit-timing', salon, from, to],
    queryFn: ({ signal }) => api<TimingReport>(`/api/salon/visit-timing?from=${from}&to=${to}`, { signal }),
  })

  return <section className="panel visit-timing-report" aria-labelledby="visit-timing-title">
    <div className="panel-heading">
      <div>
        <h2 id="visit-timing-title">Wait times &amp; punctuality</h2>
        <p>Typical times are medians for visits with both check-in and service start recorded.</p>
      </div>
    </div>
    {query.isPending ? <Loading label="Loading wait times…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      query.data.overall.measuredVisits === 0 ? <div className="visit-timing-empty" role="status">
        <h3>No measured visits in this period</h3>
        <p className="form-hint">Check clients in and start their service in Appointments to capture wait times.</p>
      </div> :
      <TimingResults report={query.data}/>}
  </section>
}

function TimingResults({ report }: { report: TimingReport }) {
  const [band, setBand] = useState<BookedTime>('All')
  const { overall } = report
  const rows = new Map(report.weekdays
    .filter(row => row.bookedTimeBand === (band === 'All' ? null : band))
    .map(row => [row.weekday, row.timing]))

  return <>
    <dl className="visit-timing-summary">
      <div>
        <dt>Typical client wait</dt>
        <dd><strong>{minutes(overall.medianWaitMinutes)}</strong><span>From check-in to service start.</span></dd>
      </div>
      <div>
        <dt>Typical start delay</dt>
        <dd><strong>{minutes(overall.medianDelayMinutes)}</strong><span>Time after both the booked time and check-in.</span></dd>
      </div>
    </dl>
    <p className="visit-timing-sample">{overall.measuredVisits.toLocaleString('en-ZA')} measured {overall.measuredVisits === 1 ? 'visit' : 'visits'} across the selected period</p>
    <div className="visit-timing-breakdown">
      <div>
        <h3 id="visit-timing-breakdown">By weekday</h3>
        <p className="form-hint">Grouped by booked date and time in SAST.</p>
      </div>
      <label className="field">
        Booked time
        <select value={band} onChange={event => setBand(event.target.value as BookedTime)}>
          {Object.entries(bands).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
    {rows.size === 0 ? <p className="visit-timing-no-band form-hint" role="status">No measured visits at this booked time.</p> :
      <table aria-labelledby="visit-timing-breakdown">
        <thead><tr><th scope="col">Day</th><th scope="col">Client wait</th><th scope="col">Start delay</th><th scope="col">Visits</th></tr></thead>
        <tbody>{weekdays.map(day => {
          const row = rows.get(day)
          return <tr key={day}>
            <th scope="row">{day}</th>
            <td>{minutes(row?.medianWaitMinutes ?? null)}</td>
            <td>{minutes(row?.medianDelayMinutes ?? null)}</td>
            <td>{(row?.measuredVisits ?? 0).toLocaleString('en-ZA')}</td>
          </tr>
        })}</tbody>
      </table>}
  </>
}
