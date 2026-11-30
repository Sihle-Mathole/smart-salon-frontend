import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, json } from '../lib/api'
import { dateKey, longDate, shiftDate, time, today } from '../lib/format'
import type { Status } from '../lib/types'
import { Badge, Button, ErrorState, Field, Loading } from './ui'

export type SeriesVisit = {
  id: string
  reference: string
  serviceName: string
  staffName: string
  start: string
  end: string
  status: Status
  version: number
  canChange: boolean
}
type SeriesProposal = { id: string; start: string; end: string; conflict: string | null }
type Selection = { id: string; version: number; start?: string }
type Mode = 'view' | 'reschedule' | 'cancel' | 'confirm-cancel'
type VisitTime = { date: string; time: string }
const quarterHour = /^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/

export function AppointmentSeries({ id, onBack, onSaved }: {
  id: string
  onBack: () => void
  onSaved: (visits: SeriesVisit[]) => Promise<void>
}) {
  const path = `/api/salon/appointments/${id}/series`
  const cache = useQueryClient()
  const queryKey = ['appointments', 'series', id]
  const series = useQuery({ queryKey, queryFn: ({ signal }) => api<SeriesVisit[]>(path, { signal }) })
  const [mode, setMode] = useState<Mode>('view')
  const [draft, setDraft] = useState<SeriesVisit[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [commonTime, setCommonTime] = useState('')
  const [overrides, setOverrides] = useState<Record<string, VisitTime>>({})
  const [editing, setEditing] = useState<string | null>(null)
  const [success, setSuccess] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [mode])

  const preview = useMutation({
    mutationFn: (visits: Selection[]) => api<SeriesProposal[]>(path + '/preview', { method: 'POST', body: json({ visits }) }),
    onError: refreshOnConflict,
  })
  const save = useMutation({
    mutationFn: ({ action, visits }: { action: 'reschedule' | 'cancel'; visits: Selection[] }) =>
      api<SeriesVisit[]>(path + '/' + action, { method: 'PUT', body: json({ visits }) }),
    onSuccess: async (updated, { action, visits }) => {
      cache.setQueryData(queryKey, updated)
      await onSaved(updated)
      setSuccess(action === 'cancel' ? `Cancelled ${visits.length} ${visits.length === 1 ? 'visit' : 'visits'}.` : 'Series updated.')
      setMode('view')
    },
    onError: error => {
      preview.reset()
      refreshOnConflict(error)
    },
  })
  function refreshOnConflict(error: Error) {
    if (error instanceof ApiError && error.status === 409) void series.refetch()
  }

  const busy = preview.isPending || save.isPending
  const selected = draft.filter(visit => selectedIds.includes(visit.id))
  const currentVisits = series.data
  const stale = mode !== 'view' && !!currentVisits && selected.some(visit => !currentVisits.some(current =>
    current.id === visit.id && current.canChange && current.version === visit.version))
  const rangeStart = today()
  const rangeEnd = shiftDate(rangeStart, 90)
  const entries = selected.map(visit => {
    const target = proposalFor(visit)
    const valid = target.date >= rangeStart && target.date <= rangeEnd && quarterHour.test(target.time)
    return { id: visit.id, version: visit.version, start: valid ? `${target.date}T${target.time}:00+02:00` : undefined }
  })
  const canCheck = !stale && entries.length > 0 && entries.every(entry => !!entry.start)
  const anyChange = entries.some((entry, index) => Date.parse(entry.start ?? '') !== Date.parse(selected[index].start))
  const ready = canCheck && anyChange && preview.data?.length === entries.length && preview.data.every(row => !row.conflict)
  const count = selected.length
  const visitLabel = `${count} ${count === 1 ? 'visit' : 'visits'}`

  function begin(next: 'reschedule' | 'cancel') {
    const upcoming = (series.data ?? []).filter(visit => visit.canChange)
    setDraft(upcoming)
    setSelectedIds(upcoming.map(visit => visit.id))
    setCommonTime(next === 'reschedule' && upcoming.length > 0 ? time(upcoming[0].start) : '')
    setOverrides({})
    setEditing(null)
    setSuccess('')
    preview.reset()
    save.reset()
    setMode(next)
  }

  function proposalFor(visit: SeriesVisit): VisitTime {
    return overrides[visit.id] ?? { date: dateKey(visit.start), time: commonTime }
  }

  function toggle(visitId: string) {
    setSelectedIds(current => current.includes(visitId) ? current.filter(value => value !== visitId) : [...current, visitId])
    if (editing === visitId) setEditing(null)
    preview.reset()
    save.reset()
  }

  function replaceTime(visit: SeriesVisit, values: Partial<VisitTime>) {
    setOverrides(current => ({ ...current, [visit.id]: { ...proposalFor(visit), ...values } }))
    preview.reset()
    save.reset()
  }

  function reviewCurrentVisits() {
    heading.current?.focus()
    const upcoming = (series.data ?? []).filter(visit => visit.canChange)
    const remaining = selected.filter(visit => upcoming.some(current => current.id === visit.id))
    if (mode === 'reschedule') {
      setOverrides(current => {
        const next = { ...current }
        for (const visit of remaining) {
          if (upcoming.some(updated => updated.id === visit.id && dateKey(updated.start) !== dateKey(visit.start)))
            next[visit.id] = proposalFor(visit)
        }
        return next
      })
    }
    setDraft(upcoming)
    setSelectedIds(remaining.map(visit => visit.id))
    setEditing(null)
    preview.reset()
    save.reset()
    if (remaining.length === 0) setMode('view')
    else if (mode === 'confirm-cancel') setMode('cancel')
  }

  const title = mode === 'view' ? 'Visits in this series' : mode === 'reschedule' ? 'Reschedule upcoming visits'
    : mode === 'cancel' ? 'Select visits to cancel' : 'Confirm cancellations'
  const rows = mode === 'view' ? series.data ?? [] : mode === 'confirm-cancel' ? selected : draft
  const canEdit = series.data?.some(visit => visit.canChange)

  return <section className="appointment-series" aria-labelledby="appointment-series-heading">
    <div className="series-content">
    <Button variant="ghost" className="series-back" disabled={busy} onClick={() => {
      if (mode === 'view') onBack()
      else {
        save.reset()
        setMode(mode === 'confirm-cancel' ? 'cancel' : 'view')
      }
    }}><ArrowLeft size={16}/>{mode === 'view' ? 'Appointment details' : mode === 'confirm-cancel' ? 'Change selection' : 'Back to series'}</Button>
    <h2 id="appointment-series-heading" tabIndex={-1} ref={heading}>{title}</h2>
    {mode === 'view' && <p className="series-hint">All times are SAST.</p>}
    {success && <p role="status" className="success-message">{success}</p>}
    {series.isPending && <Loading label="Loading series visits…"/>}
    {series.error && mode === 'view' && <ErrorState error={series.error} retry={() => void series.refetch()}/>}
    {mode === 'view' && series.data && <div className="series-actions">
      {canEdit ? <>
        <Button onClick={() => begin('reschedule')}>Reschedule upcoming visits</Button>
        <Button variant="secondary" onClick={() => begin('cancel')}>Cancel upcoming visits</Button>
      </> : <p className="series-hint">There are no upcoming visits to change.</p>}
    </div>}
    {mode === 'reschedule' && <div className="series-time">
      <Field label="New time for selected visits" hint="Applies to each selected visit. Use 15-minute increments in SAST.">
        <input type="time" step={900} value={commonTime} disabled={busy} onChange={event => {
          setCommonTime(event.target.value)
          preview.reset()
          save.reset()
        }}/>
      </Field>
    </div>}
    {mode === 'confirm-cancel' && <p className="series-hint">Cancel these {visitLabel}? Clients receive the salon’s configured booking updates.</p>}
    {!!rows.length && <ul className="series-rows" aria-label={mode === 'confirm-cancel' ? 'Visits to cancel' : 'Series visits'}>
      {rows.map(visit => {
        const checked = selectedIds.includes(visit.id)
        const selectable = mode === 'reschedule' || mode === 'cancel'
        const proposed = preview.data?.find(row => row.id === visit.id)
        const target = proposalFor(visit)
        const edit = mode === 'reschedule' && checked
        return <li key={visit.id}>
          <div className="series-row">
            {selectable && <label className="series-select">
              <input type="checkbox" checked={checked} disabled={busy} onChange={() => toggle(visit.id)}/>
              <span className="sr-only">Select {longDate(visit.start)} at {time(visit.start)} ({visit.reference})</span>
            </label>}
            <div className="series-current">
              <strong>{longDate(visit.start)}</strong>
              <span>{time(visit.start)} – {time(visit.end)} · {visit.staffName}</span>
              <small>{visit.serviceName} · {visit.reference}</small>
            </div>
            {mode === 'view' && <Badge status={visit.status}/>}
            {edit && <div className="series-proposed">
              <span>Proposed</span>
              <strong>{target.date && target.time ? `${longDate(target.date)} · ${target.time}` : 'Choose a date and time'}</strong>
              <Button size="sm" variant="secondary" disabled={busy} aria-expanded={editing === visit.id}
                aria-label={`${editing === visit.id ? 'Close time editor' : 'Adjust visit'} for ${visit.reference}`}
                onClick={() => setEditing(editing === visit.id ? null : visit.id)}>
                {editing === visit.id ? 'Close' : 'Adjust visit'}
              </Button>
              {proposed?.conflict && <p className="repeat-conflict">{proposed.conflict}</p>}
            </div>}
          </div>
          {edit && editing === visit.id && <div className="form-grid series-override">
            <Field label={`Date for ${visit.reference}`}>
              <input type="date" min={rangeStart} max={rangeEnd} value={target.date} disabled={busy}
                onChange={event => replaceTime(visit, { date: event.target.value })}/>
            </Field>
            <Field label={`Time for ${visit.reference}`}>
              <input type="time" step={900} value={target.time} disabled={busy}
                onChange={event => replaceTime(visit, { time: event.target.value })}/>
            </Field>
            {overrides[visit.id] && <Button variant="ghost" size="sm" disabled={busy} onClick={() => {
              setOverrides(current => {
                const next = { ...current }
                delete next[visit.id]
                return next
              })
              preview.reset()
              save.reset()
            }}>Use series time</Button>}
          </div>}
        </li>
      })}
    </ul>}
    {preview.error && <ErrorState error={preview.error}/>}
    {save.error && <ErrorState error={save.error}/>}
    </div>
    {stale && <div className="series-footer">
      <p className="series-hint" role="status">A selected visit changed. Review the current dates before continuing.</p>
      <Button variant="secondary" disabled={busy} onClick={reviewCurrentVisits}>Review current visits</Button>
    </div>}
    {mode === 'reschedule' && !stale && <div className="series-footer">
      {preview.data && <p role="status" className="series-hint">
        {preview.data.some(row => row.conflict) ? 'Adjust the flagged visits and check availability again.'
          : 'All selected visits are available.'}
      </p>}
      <div className="series-actions">
        <Button variant={ready ? 'secondary' : 'default'} disabled={!canCheck || !anyChange || busy}
          onClick={() => { save.reset(); preview.mutate(entries) }}>{preview.isPending ? 'Checking…' : 'Check availability'}</Button>
        {ready && <Button disabled={busy} onClick={() => save.mutate({ action: 'reschedule', visits: entries })}>
          {save.isPending ? 'Saving…' : 'Save new times'}
        </Button>}
      </div>
    </div>}
    {mode === 'cancel' && !stale && <div className="series-actions series-footer">
      <Button disabled={!count} onClick={() => setMode('confirm-cancel')}>Review cancellations ({count})</Button>
    </div>}
    {mode === 'confirm-cancel' && !stale && <div className="series-actions series-footer">
      <Button variant="destructive" disabled={busy} onClick={() => save.mutate({
        action: 'cancel', visits: selected.map(({ id, version }) => ({ id, version })),
      })}>{save.isPending ? 'Cancelling…' : `Cancel ${visitLabel}`}</Button>
    </div>}
  </section>
}
