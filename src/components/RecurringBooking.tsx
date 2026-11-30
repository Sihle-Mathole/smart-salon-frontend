import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, CalendarDays } from 'lucide-react'
import { api } from '../lib/api'
import { dateKey, longDate, shiftDate, time, today } from '../lib/format'
import { previewRecurring, type RecurringPattern, type RecurringSlot, type RecurringVisit } from '../lib/recurring-booking'
import type { Slot } from '../lib/types'
import { Button, ErrorState, Field, Loading } from './ui'

export function RepeatOptions({ enabled, onToggle, interval, onInterval, count, onCount, max, hasStaff }: {
  enabled: boolean; onToggle: (enabled: boolean) => void; interval: number; onInterval: (interval: number) => void
  count: number; onCount: (count: number) => void; max: number; hasStaff: boolean
}) {
  return <div className="repeat-options">
    <label className="checkbox-label"><input type="checkbox" checked={enabled}
      onChange={event => onToggle(event.target.checked)}/><span>Repeat this appointment</span></label>
    {enabled && <>
      <div className="form-grid">
        <Field label="Repeat every"><select value={interval} onChange={event => onInterval(Number(event.target.value))}>
          <option value={1}>Week</option><option value={2}>2 weeks</option><option value={4}>4 weeks</option>
        </select></Field>
        <Field label="Number of visits"><select value={count} disabled={max < 2}
          onChange={event => onCount(Number(event.target.value))}>
          {max < 2 && <option value={2}>2</option>}
          {Array.from({ length: Math.max(0, max - 1) }, (_, index) => index + 2).map(value =>
            <option key={value} value={value}>{value}</option>)}
        </select></Field>
      </div>
      <p className="form-hint">{!hasStaff ? 'Choose a specialist so all visits are with the same person.'
        : max < 2 ? 'Choose an earlier first date or a shorter interval to fit within the next 90 days.'
        : 'Includes the first visit. All visits must fit within the next 90 days.'}</p>
    </>}
  </div>
}

export function RecurringPreview({ pattern, salonSlug, serviceName, durationMinutes, staffName, error, onReplace, onBack, onContinue }: {
  pattern: RecurringPattern; salonSlug: string; serviceName: string; durationMinutes: number; staffName: string; error: Error | null
  onReplace: (index: number, start: string) => void; onBack: () => void; onContinue: (visits: RecurringSlot[]) => void
}) {
  const [editing, setEditing] = useState<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const editTrigger = useRef<HTMLButtonElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const preview = useQuery({
    queryKey: ['slots', 'recurring', salonSlug, pattern],
    queryFn: ({ signal }) => previewRecurring(pattern, signal),
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: previous => previous,
  })
  const visits = preview.data ?? []
  const unavailable = visits.filter(visit => !visit.available).length
  return <section className="repeat-preview">
    <h2 tabIndex={-1} ref={heading}>Review repeat visits</h2>
    <p>{serviceName} with {staffName}. All times are SAST.</p>
    {error && <ErrorState error={error}/>}
    {preview.error ? <ErrorState error={preview.error} retry={() => void preview.refetch()}/>
      : preview.isPending ? <Loading label="Checking the diary…"/>
      : <>
        <p className="repeat-preview-status" role="status">{preview.isFetching ? 'Checking availability…'
          : unavailable ? `${unavailable} ${unavailable === 1 ? 'visit needs' : 'visits need'} a different time.`
          : `All ${visits.length} visits are available.`}</p>
        <ol className="repeat-visits" aria-label="Repeat visits" aria-busy={preview.isFetching}>
          {visits.map((visit, index) => <li key={index}>
            <div className="repeat-visit">
              <div className="repeat-visit-date">
                <strong>{longDate(visit.start)}</strong>
                <span>{time(visit.start)}{!visit.available && <span className="repeat-conflict"> · Unavailable</span>}</span>
              </div>
              <Button type="button" size="sm" variant="secondary"
                aria-label={`${editing === index ? 'Close editor' : 'Change time'} for visit ${index + 1}`} aria-expanded={editing === index}
                onClick={event => {
                  editTrigger.current = event.currentTarget
                  setEditing(editing === index ? null : index)
                }}>
                {editing === index ? 'Close' : 'Change time'}
              </Button>
            </div>
            {editing === index && <ReplacementSlot visits={visits} index={index} pattern={pattern} salonSlug={salonSlug}
              durationMinutes={durationMinutes} onPick={start => {
                editTrigger.current?.focus()
                onReplace(index, start)
                setEditing(null)
              }}/>}
          </li>)}
        </ol>
      </>}
    <div className="booking-actions">
      <Button variant="ghost" onClick={onBack}><ArrowLeft size={16}/>Back</Button>
      <Button disabled={preview.isFetching || !!preview.error || !visits.length || unavailable > 0 || editing !== null}
        onClick={() => onContinue(visits)}>Client details<ArrowRight size={16}/></Button>
    </div>
  </section>
}

function ReplacementSlot({ visits, index, pattern, salonSlug, durationMinutes, onPick }: {
  visits: RecurringSlot[]; index: number; pattern: RecurringPattern; salonSlug: string
  durationMinutes: number; onPick: (start: string) => void
}) {
  const [date, setDate] = useState(dateKey(visits[index].start))
  const slots = useQuery({
    queryKey: ['slots', salonSlug, pattern.serviceId, pattern.staffId, date],
    queryFn: ({ signal }) => api<Slot[]>(`/api/public/salons/${encodeURIComponent(salonSlug)}/availability?` +
      new URLSearchParams({ serviceId: pattern.serviceId, staffId: pattern.staffId, date }), { signal }, false),
    staleTime: 0,
  })
  const duration = durationMinutes * 60_000
  const choices = (slots.data ?? []).filter(slot => {
    const start = Date.parse(slot.start)
    return visits.every((visit, position) =>
      position === index || Math.abs(Date.parse(visit.start) - start) >= duration)
  })
  return <div className="repeat-slot-editor">
    <Field label={`New date for visit ${index + 1}`}><input type="date" value={date} min={today()}
      max={shiftDate(today(), 90)} onChange={event => { if (event.target.value) setDate(event.target.value) }}/></Field>
    {slots.isFetching ? <Loading label="Finding available times…"/> : slots.error
      ? <ErrorState error={slots.error} retry={() => void slots.refetch()}/>
      : !choices.length ? <p className="form-hint">No times on this date. Choose another date.</p>
      : <div className="time-slots" role="group" aria-label={`Available times for visit ${index + 1}`}>
        {choices.map(slot => <button type="button" key={slot.start} className="time-slot"
          onClick={() => onPick(slot.start)}>{time(slot.start)}</button>)}
      </div>}
  </div>
}

export function RecurringSaved({ visits }: { visits: RecurringVisit[] }) {
  return <div className="notice repeat-saved" role="status"><CalendarDays size={18}/>
    <span><strong>{visits.length} appointments confirmed.</strong> First visit {longDate(visits[0].start)} at {time(visits[0].start)} SAST.</span>
  </div>
}
