import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { api, ApiError, json } from '../lib/api'
import { describeSalonHours, longDate, today } from '../lib/format'
import type { BusinessHours, DatedSalonHours } from '../lib/types'
import { AffectedAppointments, type AffectedAppointment } from './AffectedAppointments'
import { Button, ErrorState, Field, Loading, Modal } from './ui'
import './StaffShiftAdjustments.css'

const endpoint = '/api/salon/settings/hours-adjustments'
type Calendar = { weeklyHours: BusinessHours[]; adjustments: DatedSalonHours[] }
type Draft = { closed: boolean; open: string; close: string }

export function SalonHoursAdjustments() {
  const [open, setOpen] = useState(false)
  return <Modal open={open} onOpenChange={setOpen} title="Adjust hours for a date"
    description="Set special salon hours or close for the day. All times in SAST."
    className="shift-adjustment-dialog"
    trigger={<Button type="button" variant="secondary" size="sm" className="one-off-shift-trigger">
      <CalendarClock size={16}/>Adjust hours for a date
    </Button>}>
    {open && <SalonHoursEditor/>}
  </Modal>
}

function SalonHoursEditor() {
  const { salonSlug } = useAuth()!
  const cache = useQueryClient()
  const firstDate = today()
  const [date, setDate] = useState(firstDate)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const dateInput = useRef<HTMLInputElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const queryKey = ['salon-hours-adjustments', salonSlug]
  const calendar = useQuery({ queryKey, queryFn: ({ signal }) => api<Calendar>(endpoint, { signal }) })
  const day = new Date(date + 'T12:00:00Z').getUTCDay()
  const usual = calendar.data?.weeklyHours.find(row => row.day === day)
  const saved = calendar.data?.adjustments.find(row => row.date === date)
  const hours = draft ?? {
    closed: !!saved && saved.open === null,
    open: (saved?.open ?? usual?.open ?? '').slice(0, 5),
    close: (saved?.close ?? usual?.close ?? '').slice(0, 5),
  }
  const mutation = useMutation({
    mutationFn: ({ date, draft }: { date: string; draft: Draft | null }) => {
      const body = draft && {
        closed: draft.closed,
        open: draft.closed ? null : draft.open + ':00',
        close: draft.closed ? null : draft.close + ':00',
      }
      return api<void>(`${endpoint}/${date}`, { method: body ? 'PUT' : 'DELETE', body: body ? json(body) : undefined })
    },
    onSuccess: (_, { date: changedDate, draft }) => {
      cache.setQueryData<Calendar>(queryKey, previous => {
        if (!previous) return previous
        const adjustments = previous.adjustments.filter(row => row.date !== changedDate)
        if (draft) adjustments.push({ date: changedDate, open: draft.closed ? null : draft.open, close: draft.closed ? null : draft.close })
        return { ...previous, adjustments: adjustments.sort((a, b) => a.date.localeCompare(b.date)) }
      })
      setDraft(null)
      setNotice(draft ? `Hours saved for ${longDate(changedDate)}.` : `Usual hours restored for ${longDate(changedDate)}.`)
      for (const key of ['salon-hours-adjustments', 'staff-shift-adjustments', 'staff-coverage', 'public-salon', 'slots',
        'walk-in-queue', 'walk-in-availability', 'waitlist-slots', 'diary-waitlist-openings', 'diary-waitlist-matches'])
        void cache.invalidateQueries({ queryKey: [key] })
    },
  })
  const details = mutation.error instanceof ApiError && mutation.error.status === 409
    ? mutation.error.details?.appointments : undefined
  const conflicts = Array.isArray(details) ? details as AffectedAppointment[] : []
  const restoring = mutation.variables?.draft === null
  useEffect(() => {
    if (mutation.isSuccess && restoring) dateInput.current?.focus({ preventScroll: true })
    if (notice || formError || mutation.error) feedback.current?.scrollIntoView({ block: 'start' })
  }, [mutation.isSuccess, mutation.error, restoring, notice, formError])

  function clearMessages() {
    setNotice('')
    setFormError('')
    mutation.reset()
  }

  function selectDate(value: string) {
    setDate(value)
    setDraft(null)
    clearMessages()
  }

  function edit(change: Partial<Draft>) {
    setDraft({ ...hours, ...change })
    clearMessages()
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (mutation.isPending || !date || date < firstDate) return
    if (!hours.closed && (!hours.open || !hours.close || hours.open >= hours.close)) {
      setFormError('Enter an opening time and a later closing time.')
      return
    }
    mutation.mutate({ date, draft: hours })
  }

  if (calendar.isPending) return <Loading label="Loading salon hours…"/>
  if (calendar.error && !calendar.data) return <ErrorState error={calendar.error} retry={() => void calendar.refetch()}/>
  const error = formError ? new Error(formError) : mutation.error
  return <form id="salon-hours-editor" className="shift-adjustment-editor" onSubmit={save}>
    <fieldset className="shift-adjustment-fields" disabled={mutation.isPending}>
      <Field label="Date"><input ref={dateInput} type="date" required min={firstDate} max="9999-12-30"
        value={date} onChange={event => selectDate(event.target.value)}/></Field>
      {date && <>
        <dl className="shift-adjustment-context">
          <div><dt>Usual hours</dt><dd>{describeSalonHours(usual)}</dd></div>
          {saved && <div><dt>Saved for this date</dt><dd>{describeSalonHours(saved)}</dd></div>}
        </dl>
        <Field label="Opening for this date">
          <select value={hours.closed ? 'closed' : 'open'} onChange={event => edit({ closed: event.target.value === 'closed' })}>
            <option value="open">Open with these hours</option>
            <option value="closed">Closed all day</option>
          </select>
        </Field>
        {!hours.closed && <>
          <div className="shift-adjustment-times">
            <Field label="Opens"><input type="time" required value={hours.open} onChange={event => edit({ open: event.target.value })}/></Field>
            <Field label="Closes"><input type="time" required value={hours.close} onChange={event => edit({ close: event.target.value })}/></Field>
          </div>
          {!usual && <p className="form-hint">Use Team to add shifts for anyone working that day.</p>}
        </>}
      </>}
    </fieldset>
    {(error || notice) && <div className="shift-adjustment-feedback" ref={feedback}>
      {error && <ErrorState error={error}/>}
      <AffectedAppointments appointments={conflicts} date={date}/>
      {notice && <p className="success-message" role="status">{notice}</p>}
    </div>}
    {!!calendar.data?.adjustments.length && <section className="shift-adjustment-upcoming" aria-label="Upcoming changes">
      <h3>Upcoming changes</h3>
      <ul>{calendar.data.adjustments.map(row => <li key={row.date}>
        <Button type="button" variant="ghost" aria-pressed={row.date === date} disabled={mutation.isPending}
          onClick={() => selectDate(row.date)}>
          <span>{longDate(row.date)}</span><span>{describeSalonHours(row)}</span>
        </Button>
      </li>)}</ul>
    </section>}
    <div className="form-actions shift-adjustment-actions">
      {saved && <Button type="button" variant="secondary" disabled={mutation.isPending}
        onClick={() => { clearMessages(); mutation.mutate({ date, draft: null }) }}>
        {mutation.isPending && restoring ? 'Restoring…' : 'Restore usual hours'}
      </Button>}
      <Button type="submit" disabled={mutation.isPending || !date || date < firstDate}>
        {mutation.isPending && !restoring ? 'Saving…' : 'Save hours'}
      </Button>
    </div>
  </form>
}

