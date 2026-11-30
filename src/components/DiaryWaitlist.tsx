import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { longDate, money, time } from '../lib/format'
import type { Staff } from '../lib/types'
import { Button, ErrorState, Field, Loading, Modal } from './ui'

const path = '/api/salon/waitlist'
type Opening = { start: string; end: string }
type Openings = { enabled: boolean; openings: Opening[] }
type Match = Opening & { id: string; name: string; serviceName: string; price: number }

function timeRange({ start, end }: Opening) {
  return `${time(start)} – ${time(end)}`
}

export function DiaryWaitlist({ date, showDateInTrigger = false }: { date: string; showDateInTrigger?: boolean }) {
  const cache = useQueryClient()
  const [open, setOpen] = useState(false)
  const send = useMutation({
    mutationFn: ({ staffId, match }: { staffId: string; match: Match }) =>
      api(`${path}/diary/${match.id}/offers`, {
        method: 'POST',
        body: json({ staffId, start: match.start, end: match.end, price: match.price }),
      }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ['waitlist'] })
      void cache.invalidateQueries({ queryKey: ['diary-waitlist-matches'] })
    },
  })

  return <Modal
    open={open}
    onOpenChange={next => {
      if (send.isPending) return
      send.reset()
      setOpen(next)
    }}
    title="Fill from waitlist"
    description={`${longDate(date)} · SAST`}
    className="diary-waitlist-dialog"
    trigger={<Button className="diary-waitlist-trigger" variant="secondary" size="sm"
      aria-label={showDateInTrigger ? `Fill from waitlist for ${longDate(date)}` : undefined}>
      <CalendarPlus size={15} aria-hidden="true"/>Fill from waitlist
    </Button>}
  >
    {open && (send.isSuccess ? <OfferQueued onDone={() => { send.reset(); setOpen(false) }}/>
      : <FindWaitlistMatch date={date} pending={send.isPending} sendError={send.error}
          onClear={send.reset} onSend={(staffId, match) => send.mutate({ staffId, match })}/>)}
  </Modal>
}

function OfferQueued({ onDone }: { onDone: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return <div className="diary-waitlist-flow">
    <div role="status">
      <h3 ref={heading} tabIndex={-1}>Email offer queued</h3>
      <p>The client can accept through their email. Track delivery in Waitlist.</p>
    </div>
    <div className="diary-waitlist-actions"><Button onClick={onDone}>Done</Button></div>
  </div>
}

function FindWaitlistMatch({ date, pending, sendError, onClear, onSend }: {
  date: string; pending: boolean; sendError: Error | null; onClear: () => void; onSend: (staffId: string, match: Match) => void
}) {
  const [staffId, setStaffId] = useState('')
  const [start, setStart] = useState('')
  const [review, setReview] = useState<Opening | null>(null)
  const [clientId, setClientId] = useState('')
  const matchesHeading = useRef<HTMLHeadingElement>(null)
  const staffField = useRef<HTMLSelectElement>(null)
  const settings = useQuery({ queryKey: ['waitlist-settings'], queryFn: () => api<{ enabled: boolean }>(path + '/settings') })
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api<Staff[]>('/api/salon/staff'), enabled: settings.data?.enabled === true })
  const openings = useQuery({
    queryKey: ['diary-waitlist-openings', date, staffId],
    queryFn: () => api<Openings>(`${path}/diary/openings?${new URLSearchParams({ date, staffId })}`),
    enabled: settings.data?.enabled === true && !!staffId,
    staleTime: 0,
    refetchOnWindowFocus: false,
  })
  const matches = useQuery({
    queryKey: ['diary-waitlist-matches', staffId, review?.start, review?.end],
    queryFn: () => api<Match[]>(`${path}/diary/matches?${new URLSearchParams({ staffId, start: review!.start, end: review!.end })}`),
    enabled: !!review,
    staleTime: 0,
    refetchOnWindowFocus: false,
  })
  const people = (staff.data ?? []).filter(person => person.active && person.serviceIds.length)
  const opening = openings.data?.openings.find(item => item.start === start)
  const selected = matches.data?.find(item => item.id === clientId)
  const changed = sendError instanceof ApiError && [400, 404, 409].includes(sendError.status)

  useEffect(() => {
    if (review) matchesHeading.current?.focus()
  }, [review])

  function back() {
    setReview(null)
    setClientId('')
    onClear()
    void openings.refetch()
    requestAnimationFrame(() => staffField.current?.focus())
  }

  if (settings.isPending) return <Loading label="Checking waitlist settings…"/>
  if (settings.error) return <ErrorState error={settings.error} retry={() => void settings.refetch()}/>
  if (!settings.data.enabled || openings.data?.enabled === false) return <p>The owner has paused the waitlist.</p>
  if (staff.isPending) return <Loading label="Loading team members…"/>
  if (staff.error) return <ErrorState error={staff.error} retry={() => void staff.refetch()}/>
  if (!people.length) return <p>No active team members have assigned services.</p>

  return <div className="diary-waitlist-flow">
    {review ? <>
      <div>
        <h3 ref={matchesHeading} tabIndex={-1}>Matching clients</h3>
        <p>{people.find(person => person.id === staffId)?.name} · {timeRange(review)}</p>
      </div>
      {matches.isPending || matches.isFetching ? <Loading label="Finding matching clients…"/>
        : matches.error ? <ErrorState error={matches.error} retry={() => void matches.refetch()}/>
        : matches.data.length ? <fieldset className="diary-waitlist-matches" disabled={pending || changed}>
            <legend>Choose a client · Oldest request first</legend>
            {matches.data.map(match => <label key={match.id} className="diary-waitlist-match">
              <input type="radio" name="diary-waitlist-client" checked={clientId === match.id}
                onChange={() => { onClear(); setClientId(match.id) }}/>
              <span><strong>{match.name}</strong><span>{match.serviceName} · {money(match.price)}</span></span>
              <span className="diary-waitlist-time">{timeRange(match)}</span>
            </label>)}
          </fieldset>
        : <p>No waiting clients fit this opening. Try another time or team member.</p>}
      {sendError && <ErrorState error={sendError} retryLabel="Refresh matches" retry={changed ? () => {
        onClear()
        setClientId('')
        void matches.refetch()
        matchesHeading.current?.focus()
      } : undefined}/>}
      <div className="diary-waitlist-actions">
        <Button variant="secondary" onClick={back} disabled={pending}>Change opening</Button>
        <Button disabled={!selected || matches.isFetching || !!matches.error || pending || changed}
          onClick={() => { if (selected) onSend(staffId, selected) }}>
          {pending ? 'Queueing offer…' : 'Send email offer'}
        </Button>
      </div>
    </> : <>
      <div className="form-grid">
        <Field label="Team member">
          <select ref={staffField} value={staffId} onChange={e => { setStaffId(e.target.value); setStart('') }}>
            <option value="">Select a team member</option>
            {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </Field>
        <Field label="Free interval">
          <select value={opening?.start ?? ''}
            disabled={!staffId || openings.isFetching || !!openings.error || !openings.data?.openings.length}
            onChange={e => setStart(e.target.value)}>
            <option value="">{staffId && openings.isFetching ? 'Checking availability…' : 'Select an opening'}</option>
            {openings.data?.openings.map(item => <option key={item.start} value={item.start}>{timeRange(item)}</option>)}
          </select>
        </Field>
      </div>
      {openings.error && <ErrorState error={openings.error} retry={() => void openings.refetch()}/>}
      {staffId && !openings.isFetching && openings.data?.openings.length === 0 &&
        <p role="status">This team member has no openings on this date.</p>}
      <div className="diary-waitlist-actions">
        <Button disabled={!opening || openings.isFetching || !!openings.error}
          onClick={() => { if (opening) setReview(opening) }}>Find matching clients</Button>
      </div>
    </>}
  </div>
}
