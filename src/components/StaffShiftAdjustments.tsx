import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, today } from '../lib/format'
import type { BusinessHours, DatedSalonHours, Hours, Staff } from '../lib/types'
import { AffectedAppointments, type AffectedAppointment } from './AffectedAppointments'
import { Button, ErrorState, Field, Loading, Modal } from './ui'
import './StaffShiftAdjustments.css'

type ShiftHours = Omit<Hours, 'day'>
type ShiftAdjustment = ShiftHours & { date: string }
type ShiftCalendar = {
  adjustments: ShiftAdjustment[]
  salonHours: BusinessHours[]
  salonHoursAdjustments?: DatedSalonHours[]
}

const shortTime = (value?: string | null) => value?.slice(0, 5) ?? ''
const timeRange = (start: string, end: string) => `${shortTime(start)}–${shortTime(end)}`

export function StaffShiftAdjustments({ person }: { person: Staff }) {
  const [open, setOpen] = useState(false)
  return <StaffShiftAdjustmentDialog person={person} open={open} onOpenChange={setOpen}
    trigger={<Button type="button" variant="secondary" size="sm" className="one-off-shift-trigger">
      <CalendarClock size={16}/>Adjust hours for a date
    </Button>}/>
}

export function StaffShiftAdjustmentDialog({ person, open, onOpenChange, initialDate, trigger, onCloseAutoFocus }: {
  person: Staff
  open: boolean
  onOpenChange: (open: boolean) => void
  initialDate?: string
  trigger?: ReactElement
  onCloseAutoFocus?: (event: Event) => void
}) {
  return <Modal open={open} onOpenChange={onOpenChange} title="Adjust hours for a date"
    description={`${person.name} · All times in SAST`} className="shift-adjustment-dialog"
    trigger={trigger} onCloseAutoFocus={onCloseAutoFocus}>
    {open && <ShiftAdjustmentEditor person={person} initialDate={initialDate}/>}
  </Modal>
}

function ShiftAdjustmentEditor({ person, initialDate }: { person: Staff; initialDate?: string }) {
  const salon = useAuth()!.salonSlug
  const cache = useQueryClient()
  const firstDate = today()
  const endpoint = `/api/salon/staff/${person.id}/shift-adjustments`
  const queryKey = ['staff-shift-adjustments', salon, person.id]
  const [date, setDate] = useState(initialDate ?? firstDate)
  const [draft, setDraft] = useState<ShiftHours | null>(null)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const dateInput = useRef<HTMLInputElement>(null)
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => api<ShiftCalendar>(endpoint, { signal }),
  })

  const day = new Date(date + 'T12:00:00Z').getUTCDay()
  const usual = person.workingHours.find(row => row.day === day)
  const dated = query.data?.salonHoursAdjustments?.find(row => row.date === date)
  const salonHours = dated
    ? dated.open && dated.close ? { open: dated.open, close: dated.close } : undefined
    : query.data?.salonHours.find(row => row.day === day)
  const saved = query.data?.adjustments.find(row => row.date === date)
  const shift = draft ?? {
    start: shortTime(saved?.start ?? usual?.start ?? salonHours?.open),
    end: shortTime(saved?.end ?? usual?.end ?? salonHours?.close),
    breakStart: shortTime(saved ? saved.breakStart : usual?.breakStart) || null,
    breakEnd: shortTime(saved ? saved.breakEnd : usual?.breakEnd) || null,
  }
  const adjustment = useMutation({
    mutationFn: ({ date, hours }: { date: string; hours: ShiftHours | null }) => {
      const body = hours && {
        start: hours.start + ':00', end: hours.end + ':00',
        breakStart: hours.breakStart ? hours.breakStart + ':00' : null,
        breakEnd: hours.breakEnd ? hours.breakEnd + ':00' : null,
      }
      return api<void>(`${endpoint}/${date}`, { method: hours ? 'PUT' : 'DELETE', body: body ? json(body) : undefined })
    },
    onSuccess: (_, { date: savedDate, hours }) => {
      cache.setQueryData<ShiftCalendar>(queryKey, previous => {
        if (!previous) return previous
        const adjustments = previous.adjustments.filter(row => row.date !== savedDate)
        if (hours) adjustments.push({ ...hours, date: savedDate })
        return { ...previous, adjustments: adjustments.sort((a, b) => a.date.localeCompare(b.date)) }
      })
      setDraft(null)
      setNotice(hours ? `Shift saved for ${longDate(savedDate)}.` : `Usual hours restored for ${longDate(savedDate)}.`)
      for (const key of ['staff-shift-adjustments', 'staff', 'staff-coverage', 'slots', 'walk-in-queue', 'walk-in-availability',
        'waitlist-slots', 'diary-waitlist-openings', 'diary-waitlist-matches'])
        void cache.invalidateQueries({ queryKey: [key] })
    },
  })
  const details = adjustment.error instanceof ApiError && adjustment.error.status === 409
    ? adjustment.error.details?.appointments
    : undefined
  const conflicts = Array.isArray(details) ? details as AffectedAppointment[] : []
  const restoring = adjustment.variables?.hours === null
  useEffect(() => {
    if (adjustment.isSuccess && restoring) dateInput.current?.focus()
  }, [adjustment.isSuccess, restoring])

  function clearMessages() {
    setNotice('')
    setFormError('')
    adjustment.reset()
  }

  function selectDate(value: string) {
    setDate(value)
    setDraft(null)
    clearMessages()
  }

  function changeHour(key: keyof ShiftHours, value: string) {
    setDraft({ ...shift, [key]: value })
    clearMessages()
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (adjustment.isPending || !salonHours || date < firstDate) return
    const { start, end, breakStart, breakEnd } = shift
    if (!start || !end || start >= end) {
      setFormError('Enter a start time and a later end time.')
      return
    }
    if (start < shortTime(salonHours.open) || end > shortTime(salonHours.close)) {
      setFormError("Keep the shift within the salon's opening hours.")
      return
    }
    if (!!breakStart !== !!breakEnd || (breakStart && breakEnd && (breakStart < start || breakEnd > end || breakStart >= breakEnd))) {
      setFormError('Enter both break times and keep the break inside the shift.')
      return
    }
    adjustment.mutate({ date, hours: shift })
  }

  if (query.isPending) return <Loading label="Loading shift adjustments…"/>
  if (query.error && !query.data) return <ErrorState error={query.error} retry={() => void query.refetch()}/>

  const error = formError ? new Error(formError) : adjustment.error
  return <form className="shift-adjustment-editor" onSubmit={save}>
    <fieldset className="shift-adjustment-fields" disabled={adjustment.isPending}>
      <Field label="Date"><input ref={dateInput} type="date" min={firstDate} max="9999-12-30" value={date} required
        onChange={event => selectDate(event.target.value)}/></Field>
      {date && <dl className="shift-adjustment-context">
        <div><dt>Usual hours</dt><dd>{usual ? timeRange(usual.start, usual.end) : 'Day off'}
          {usual?.breakStart && usual.breakEnd && <small>Break {timeRange(usual.breakStart, usual.breakEnd)}</small>}
        </dd></div>
        <div><dt>Salon hours</dt><dd>{salonHours ? timeRange(salonHours.open, salonHours.close) : 'Closed'}</dd></div>
        {saved && <div><dt>Saved hours for this date</dt><dd>{timeRange(saved.start, saved.end)}
          {saved.breakStart && saved.breakEnd && <small>Break {timeRange(saved.breakStart, saved.breakEnd)}</small>}
        </dd></div>}
      </dl>}
      {date && salonHours && <>
        <div className="shift-adjustment-times">
          <Field label="Shift starts"><input type="time" required value={shift.start} onChange={event => changeHour('start', event.target.value)}/></Field>
          <Field label="Shift ends"><input type="time" required value={shift.end} onChange={event => changeHour('end', event.target.value)}/></Field>
        </div>
        <fieldset className="shift-adjustment-break">
          <legend>Optional break</legend>
          <div className="shift-adjustment-times">
            <Field label="Break starts"><input type="time" value={shift.breakStart ?? ''} onChange={event => changeHour('breakStart', event.target.value)}/></Field>
            <Field label="Break ends"><input type="time" value={shift.breakEnd ?? ''} onChange={event => changeHour('breakEnd', event.target.value)}/></Field>
          </div>
        </fieldset>
      </>}
    </fieldset>
    {error && <ErrorState error={error}/>}
    <AffectedAppointments appointments={conflicts} date={date}/>
    {notice && <p className="success-message" role="status">{notice}</p>}
    {!!query.data?.adjustments.length && <section className="shift-adjustment-upcoming" aria-label="Upcoming adjustments">
      <h3>Upcoming adjustments</h3>
      <ul>{query.data.adjustments.map(row => <li key={row.date}>
        <Button type="button" variant="ghost" aria-pressed={row.date === date} disabled={adjustment.isPending}
          onClick={() => selectDate(row.date)}>
          <span>{longDate(row.date)}</span><span>{timeRange(row.start, row.end)}</span>
        </Button>
      </li>)}</ul>
    </section>}
    {(saved || salonHours) && <div className="form-actions shift-adjustment-actions">
      {saved && <Button type="button" variant="secondary" disabled={adjustment.isPending}
        onClick={() => { clearMessages(); adjustment.mutate({ date, hours: null }) }}>
        {adjustment.isPending && restoring ? 'Restoring…' : 'Restore usual hours'}
      </Button>}
      {salonHours && <Button type="submit" disabled={adjustment.isPending || date < firstDate}>
        {adjustment.isPending && !restoring ? 'Saving…' : 'Save shift'}
      </Button>}
    </div>}
  </form>
}
