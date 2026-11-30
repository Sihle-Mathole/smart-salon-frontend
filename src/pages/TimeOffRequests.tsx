import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { AffectedAppointments, type AffectedAppointment } from '../components/AffectedAppointments'
import { Button, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import { api, ApiError, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dateKey, localInputToUtc, longDate, time, today } from '../lib/format'
import '../components/StaffShiftAdjustments.css'
import './TimeOffRequests.css'

type RequestStatus = 'Pending' | 'Approved' | 'Declined' | 'Withdrawn'
type TimeOffRequest = {
  id: string
  staffName: string
  start: string
  end: string
  note: string | null
  status: RequestStatus
  resolvedAt: string | null
}
type Impact = {
  date: string
  serviceId: string | null
  serviceName: string | null
  gaps: { start: string; end: string }[]
}
type Review = { appointments: AffectedAppointment[]; coverage: Impact[]; approvalUnavailable: string | null }
type CoverStylist = { staffId: string; staffName: string }

const myPath = '/api/salon/me/time-off-requests'
const ownerPath = '/api/salon/staff/time-off-requests'

export default function MyTimeOff() {
  const session = useAuth()!
  const cache = useQueryClient()
  const queryKey = ['time-off-requests', session.salonSlug, 'stylist', session.staffId, session.name]
  const requests = useQuery({ queryKey, queryFn: ({ signal }) => api<TimeOffRequest[]>(myPath, { signal }) })
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const submit = useMutation({
    mutationFn: () => api(myPath, { method: 'POST', body: json({ start: localInputToUtc(start), end: localInputToUtc(end), note }) }),
    onSuccess: () => {
      setStart('')
      setEnd('')
      setNote('')
      setNotice('Request sent for review.')
      void cache.invalidateQueries({ queryKey: ['time-off-requests'] })
    },
  })
  const withdraw = useMutation({
    mutationFn: (id: string) => api(`${myPath}/${id}/withdraw`, { method: 'POST' }),
    onSuccess: (_, id) => {
      cache.setQueryData<TimeOffRequest[]>(queryKey, current => current?.map(request =>
        request.id === id ? { ...request, status: 'Withdrawn' } : request))
      setNotice('Request withdrawn.')
      void cache.invalidateQueries({ queryKey: ['time-off-requests'] })
    },
    onError: error => {
      if (error instanceof ApiError && error.status === 409) void requests.refetch()
    },
  })

  function requestTimeOff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (start >= end || Date.parse(localInputToUtc(start)) < Date.now()) {
      setFormError('Choose a future start and a later end time.')
      return
    }
    setFormError('')
    submit.mutate()
  }

  return <div className="time-off-workspace">
    <PageHeading title="My time off" description="Request time away and see the owner’s decision here."/>
    <DecisionNotice notice={notice}/>
    <div className="time-off-layout">
      <section className="panel time-off-panel" aria-labelledby="request-time-off-title">
        <h2 id="request-time-off-title">Request time off</h2>
        {session.staffId ? <form className="form-stack" onSubmit={requestTimeOff}>
          <p className="form-hint">All times SAST. Your time remains bookable while the request is pending.</p>
          <div className="time-off-fields">
            <Field label="Starts"><input type="datetime-local" min={today() + 'T00:00'} required value={start}
              disabled={submit.isPending} onChange={event => setStart(event.target.value)}/></Field>
            <Field label="Ends"><input type="datetime-local" min={start || today() + 'T00:00'} required value={end}
              disabled={submit.isPending} onChange={event => setEnd(event.target.value)}/></Field>
          </div>
          <Field label="Private note (optional)" hint="Visible to you and the salon owner.">
            <textarea rows={3} maxLength={200} value={note} disabled={submit.isPending} onChange={event => setNote(event.target.value)}/>
          </Field>
          {(formError || submit.error) && <ErrorState error={formError ? new Error(formError) : submit.error}/>}
          <div className="time-off-actions">
            <Button type="submit" disabled={submit.isPending}>{submit.isPending ? 'Sending…' : 'Send request'}</Button>
          </div>
        </form> : <p className="muted">An active stylist profile is required to request time off.</p>}
      </section>
      <section className="panel time-off-panel" aria-labelledby="my-requests-title">
        <h2 id="my-requests-title">My requests</h2>
        {withdraw.error && <ErrorState error={withdraw.error}/>}
        {requests.isPending ? <Loading label="Loading your requests…"/>
          : requests.error ? <ErrorState error={requests.error} retry={() => void requests.refetch()}/>
          : requests.data.length === 0 ? <p className="muted">Your requests will appear here.</p>
          : <ul className="time-off-request-list">{requests.data.map(request => <RequestRow key={request.id} request={request}>
            {request.status === 'Pending' && <Button type="button" variant="secondary" size="sm"
              disabled={withdraw.isPending} onClick={() => { setNotice(''); withdraw.mutate(request.id) }}>
              {withdraw.isPending && withdraw.variables === request.id ? 'Withdrawing…' : 'Withdraw request'}
            </Button>}
          </RequestRow>)}</ul>}
      </section>
    </div>
  </div>
}

export function OwnerTimeOffRequests() {
  const { salonSlug } = useAuth()!
  const cache = useQueryClient()
  const queryKey = ['time-off-requests', salonSlug, 'owner']
  const query = useQuery({ queryKey, queryFn: ({ signal }) => api<TimeOffRequest[]>(ownerPath, { signal }) })
  const [params] = useSearchParams()
  const [selected, setSelected] = useState<string | null>(() => params.get('request'))
  const [notice, setNotice] = useState('')
  const items = query.data ?? []
  const pending = items.filter(request => request.status === 'Pending')
  const history = items.filter(request => request.status !== 'Pending')
  return <section className="panel time-off-panel time-off-workspace" aria-labelledby="time-off-review-title">
    <h2 id="time-off-review-title">Pending requests</h2>
    <DecisionNotice notice={notice}/>
    {query.isPending ? <Loading label="Loading requests…"/>
      : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/>
      : <>
        {pending.length === 0 ? <p className="muted">No requests awaiting review.</p>
          : <ul className="time-off-request-list">{pending.map(request => <RequestRow key={request.id} request={request} owner>
            <Button type="button" variant="secondary" size="sm" aria-expanded={selected === request.id}
              onClick={() => setSelected(selected === request.id ? null : request.id)}>
              {selected === request.id ? 'Close review' : 'Review request'}
            </Button>
            {selected === request.id && <RequestReview requestId={request.id} onDecision={status => {
              cache.setQueryData<TimeOffRequest[]>(queryKey, current => current?.map(row =>
                row.id === request.id ? { ...row, status } : row))
              setSelected(current => current === request.id ? null : current)
              setNotice(`${request.staffName}’s request was ${status.toLowerCase()}.`)
            }}/>}
          </RequestRow>)}</ul>}
        {history.length > 0 && <details className="time-off-history">
          <summary>Resolved requests ({history.length})</summary>
          <ul className="time-off-request-list">{history.map(request => <RequestRow key={request.id} request={request} owner/>)}</ul>
        </details>}
      </>}
  </section>
}

function DecisionNotice({ notice }: { notice: string }) {
  const message = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (notice) message.current?.focus() }, [notice])
  return notice ? <p ref={message} className="time-off-notice success-message" role="status" tabIndex={-1}>{notice}</p> : null
}

function RequestRow({ request, owner, children }: {
  request: TimeOffRequest
  owner?: boolean
  children?: React.ReactNode
}) {
  const sameDay = dateKey(request.start) === dateKey(request.end)
  return <li className="time-off-request">
    <div className="time-off-request-heading">
      <strong>{owner ? request.staffName : longDate(request.start)}</strong>
      <span className="time-off-status" data-status={request.status}>{request.status}</span>
    </div>
    <p className="time-off-range">
      {owner && `${longDate(request.start)} · `}{time(request.start)}{sameDay ? '–' : ` to ${longDate(request.end)} · `}{time(request.end)} SAST
    </p>
    {request.note && <p className="time-off-note">{request.note}</p>}
    {request.resolvedAt && <small>Updated {longDate(request.resolvedAt)}</small>}
    {children}
  </li>
}

function RequestReview({ requestId, onDecision }: { requestId: string; onDecision: (status: 'Approved' | 'Declined') => void }) {
  const { salonSlug } = useAuth()!
  const cache = useQueryClient()
  const path = `${ownerPath}/${requestId}`
  const [activeCover, setActiveCover] = useState<string | null>(null)
  const [coverNotice, setCoverNotice] = useState('')
  const reviewKey = ['time-off-review', salonSlug, requestId]
  const review = useQuery({
    queryKey: reviewKey,
    queryFn: ({ signal }) => api<Review>(path + '/review', { signal }),
  })
  const decision = useMutation({
    mutationFn: (approve: boolean) => api(path + (approve ? '/approve' : '/decline'), { method: 'POST' }),
    onSuccess: (_, approve) => {
      onDecision(approve ? 'Approved' : 'Declined')
      void cache.invalidateQueries({ queryKey: ['time-off-requests'] })
      if (approve) {
        for (const key of ['time-off-review', 'time-off', 'staff-coverage', 'slots', 'walk-in-availability', 'walk-in-queue',
          'waitlist-slots', 'diary-waitlist-openings', 'diary-waitlist-matches'])
          void cache.invalidateQueries({ queryKey: [key] })
      }
    },
  })
  const assign = useMutation({
    mutationFn: ({ visit, stylist }: { visit: AffectedAppointment; stylist: CoverStylist }) =>
      api(`${path}/appointments/${visit.id}/cover`, {
        method: 'PUT', body: json({ staffId: stylist.staffId, start: visit.start, end: visit.end }),
      }),
    onSuccess: async (_, { visit, stylist }) => {
      await cache.cancelQueries({ queryKey: reviewKey })
      cache.setQueryData<Review>(reviewKey, current => current && {
        ...current, appointments: current.appointments.filter(appointment => appointment.id !== visit.id),
      })
      decision.reset()
      setActiveCover(null)
      setCoverNotice(`${stylist.staffName} will cover ${visit.customerName}’s appointment at ${time(visit.start)}.`)
      await Promise.all(['time-off-review', 'appointments', 'dashboard', 'slots', 'customers', 'checkout',
        'walk-in-availability', 'walk-in-queue', 'waitlist-slots', 'diary-waitlist-openings',
        'diary-waitlist-matches', 'notification-history'].map(key => cache.invalidateQueries({ queryKey: [key] })))
    },
  })
  function refreshReview() {
    decision.reset()
    assign.reset()
    setActiveCover(null)
    void review.refetch()
  }

  const latest = decision.error instanceof ApiError ? decision.error.details?.appointments : undefined
  const appointments = Array.isArray(latest) ? latest as AffectedAppointment[] : review.data?.appointments ?? []
  const busy = decision.isPending || assign.isPending

  return <div className="time-off-review">
    {review.isPending ? <Loading label="Checking the schedule…"/>
      : review.error ? <ErrorState error={review.error} retry={() => void review.refetch()}/>
      : <>
        {review.data.approvalUnavailable ? <p>{review.data.approvalUnavailable}</p> : <>
          <div className="time-off-review-heading">
            <h3>Appointment conflicts</h3>
            <Button type="button" variant="ghost" size="sm" disabled={review.isFetching || busy}
              onClick={refreshReview}>Refresh review</Button>
          </div>
          <DecisionNotice notice={coverNotice}/>
          {appointments.length > 0 ? <>
            <p>Find cover, reschedule, or cancel these appointments before approving.</p>
            <AffectedAppointments appointments={appointments} hint="Appointment links open in a new tab."
              renderAction={visit => <Button type="button" variant="secondary" size="sm"
                aria-label={`${activeCover === visit.id ? 'Close cover options' : 'Find cover'} for ${visit.customerName}, ${visit.reference}`}
                aria-controls={activeCover === visit.id ? `cover-${visit.id}` : undefined}
                aria-expanded={activeCover === visit.id} disabled={busy}
                onClick={() => { assign.reset(); setCoverNotice(''); setActiveCover(activeCover === visit.id ? null : visit.id) }}>
                {activeCover === visit.id ? 'Close cover options' : 'Find cover'}
              </Button>}
              renderDetails={visit => activeCover === visit.id && <CoverOptions key={`${visit.id}-${visit.start}-${visit.end}`}
                path={`${path}/appointments/${visit.id}/cover`} visit={visit} busy={busy} assigning={assign.isPending}
                error={assign.error} onAssign={stylist => assign.mutate({ visit, stylist })} onRecheck={assign.reset}/>}/>
          </> : <p>No conflicting appointments.</p>}
          <CoverageImpact items={review.data.coverage}/>
        </>}
      </>}
    {decision.error && <ErrorState error={decision.error}/>}
    <div className="time-off-actions">
      <Button type="button" variant="secondary" disabled={busy} onClick={() => decision.mutate(false)}>
        {decision.isPending && decision.variables === false ? 'Declining…' : 'Decline'}
      </Button>
      <Button type="button" disabled={!review.data || !!review.error || review.isFetching || !!review.data.approvalUnavailable
        || appointments.length > 0 || busy} onClick={() => decision.mutate(true)}>
        {decision.isPending && decision.variables ? 'Approving…' : 'Approve time off'}
      </Button>
    </div>
  </div>
}

function CoverOptions({ path, visit, busy, assigning, error, onAssign, onRecheck }: {
  path: string
  visit: AffectedAppointment
  busy: boolean
  assigning: boolean
  error: Error | null
  onAssign: (stylist: CoverStylist) => void
  onRecheck: () => void
}) {
  const { salonSlug } = useAuth()!
  const [staffId, setStaffId] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const options = useQuery({
    queryKey: ['time-off-cover', salonSlug, path, visit.start, visit.end],
    queryFn: ({ signal }) => api<CoverStylist[]>(`${path}?${new URLSearchParams({ start: visit.start, end: visit.end })}`, { signal }),
    staleTime: 0,
    retry: false,
  })
  const stylist = options.data?.find(person => person.staffId === staffId)
  const unavailable = error instanceof ApiError && error.status === 409
  function checkAgain() {
    panel.current?.focus()
    setStaffId('')
    onRecheck()
    void options.refetch()
  }
  return <div ref={panel} id={`cover-${visit.id}`} className="time-off-cover-options" role="region"
    aria-label={`Cover options for ${visit.customerName}`} tabIndex={-1}>
    {options.isPending ? <Loading label="Checking for cover…"/>
      : options.error ? <ErrorState error={options.error} retry={checkAgain}/>
      : options.data.length === 0 ? <p>No stylist can cover this time. Open the appointment above to reschedule.</p>
      : <form className="time-off-cover-options-form" onSubmit={event => {
        event.preventDefault()
        if (stylist && !busy && !unavailable && !options.isFetching) onAssign(stylist)
      }}>
        <p>Keep the client’s time and price. Booking emails follow your salon’s notification settings.</p>
        <div className="time-off-cover-controls">
          <Field label="Available stylist">
            <select required value={staffId} disabled={busy || unavailable || options.isFetching}
              onChange={event => setStaffId(event.target.value)}>
              <option value="">Choose a stylist</option>
              {options.data.map(person => <option key={person.staffId} value={person.staffId}>{person.staffName}</option>)}
            </select>
          </Field>
          <Button type="submit" disabled={!stylist || busy || unavailable || options.isFetching}>
            {assigning ? 'Assigning…' : 'Assign cover'}
          </Button>
        </div>
      </form>}
    {error && <ErrorState error={error} retry={unavailable ? checkAgain : undefined} retryLabel="Check cover again"/>}
  </div>
}

function CoverageImpact({ items }: { items: Impact[] }) {
  const byDate = new Map<string, Impact[]>()
  for (const item of items) {
    const day = byDate.get(item.date) ?? []
    day.push(item)
    byDate.set(item.date, day)
  }
  return <div className="time-off-impact">
    <h3>New coverage gaps</h3>
    {items.length === 0 ? <p>No new gaps expected.</p> : <>
      <p>Use these times to arrange cover.</p>
      <div className="time-off-impact-days">{[...byDate].map(([date, entries]) => <div key={date}>
        <strong>{longDate(date)}</strong>
        <ul>{entries.map(entry => <li key={entry.serviceId ?? 'salon'}>
          <span>{entry.serviceName ?? 'Salon staffing'}</span>
          <span>{entry.gaps.map(gap => `${time(gap.start)}–${time(gap.end)}`).join(', ')}</span>
        </li>)}</ul>
      </div>)}</div>
    </>}
  </div>
}
