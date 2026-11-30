import { useId, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, time } from '../lib/format'
import { Button, ErrorState, Field, Loading } from './ui'
import './VisitNotes.css'

type VisitNote = { note: string | null; version: number }
type Draft = { note: string; version: number }
type PreviousNote = { appointmentId: string; serviceName: string; start: string; note: string }
type VisitNotesView = { current: VisitNote; previous: PreviousNote[] }

const noteLimit = 2000

export function VisitNotes({ appointmentId, includePrevious = false, describedBy }: {
  appointmentId: string; includePrevious?: boolean; describedBy?: string
}) {
  const session = useAuth()
  const panel = useId()
  const [open, setOpen] = useState<boolean | null>(null)
  if (session?.role !== 'Owner' && session?.role !== 'Stylist') return null
  const scope = [session.salonSlug, session.role, session.staffId] as const

  return <div className="visit-notes">
    <Button type="button" variant="ghost" size="sm" className="visit-notes-toggle" aria-expanded={open === true}
      aria-controls={panel} aria-describedby={describedBy} onClick={() => setOpen(!open)}>
      {open ? 'Hide visit notes' : 'Visit notes'}<ChevronDown size={16} aria-hidden="true"/>
    </Button>
    <div id={panel} hidden={!open}>
      {open !== null && <VisitNoteEditor key={scope.join('/')} appointmentId={appointmentId}
        active={open} includePrevious={includePrevious} scope={scope}/>}
    </div>
  </div>
}

function VisitNoteEditor({ appointmentId, active, includePrevious, scope }: {
  appointmentId: string; active: boolean; includePrevious: boolean; scope: readonly [string, string, string | null]
}) {
  const cache = useQueryClient()
  const key = ['visit-note', ...scope, appointmentId, includePrevious]
  const path = `/api/salon/appointments/${appointmentId}/visit-note`
  const savedNoteHeading = useId()
  const [draft, setDraft] = useState<Draft | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<VisitNotesView>(path + (includePrevious ? '?includePrevious=true' : ''), { signal }),
    enabled: active,
    gcTime: 0, retry: false, refetchOnMount: 'always', refetchOnWindowFocus: false,
  })
  const save = useMutation({
    mutationFn: (input: Draft) => api<VisitNote>(path, { method: 'PUT', body: json(input) }),
    gcTime: 0,
    onSuccess: current => {
      cache.setQueryData<VisitNotesView>(key, existing => existing ? { ...existing, current } : undefined)
      setDraft(null)
      void cache.invalidateQueries({ queryKey: ['visit-note', ...scope] })
    },
    onError: error => {
      if (error instanceof ApiError && [403, 404, 409].includes(error.status))
        void query.refetch()
    },
  })

  if (query.isPending) return <Loading label="Loading visit note…"/>
  if (query.error || !query.data) return <ErrorState error={query.error} retry={() => void query.refetch()}/>
  const { current, previous } = query.data
  const note = draft?.note ?? current.note ?? ''
  const stale = !!draft && draft.version !== current.version
  const conflict = save.error instanceof ApiError && save.error.status === 409
  const canSave = !!draft && note.trim() !== (current.note ?? '') && !save.isPending && !stale && !conflict

  function reviewDraft(keep: boolean) {
    setDraft(keep && draft ? { ...draft, version: current.version } : null)
    save.reset()
    field.current?.focus()
  }

  return <div className="visit-note-editor">
    {stale && <div className="visit-note-conflict">
      <p role="status">This note changed while you were editing.</p>
      <h3 id={savedNoteHeading}>Latest saved note</h3>
      <div className="visit-note-latest" role="region" aria-labelledby={savedNoteHeading} tabIndex={0}>
        <p className="visit-note-text">{current.note ?? 'The note was cleared.'}</p>
      </div>
    </div>}
    {!stale && save.error && <ErrorState error={save.error} retry={conflict ? () => void query.refetch() : undefined}
      retryLabel="Load saved note"/>}
    <form className="form-stack" onSubmit={event => {
      event.preventDefault()
      if (canSave && draft) save.mutate(draft)
    }}>
      <Field label={stale ? 'Your draft' : 'Private visit note'}
        hint={stale ? undefined : 'Visible to the salon owner and the stylist assigned to this visit. Clear the text and save to remove the note.'}>
        <textarea ref={field} rows={4} maxLength={noteLimit} value={note} disabled={save.isPending}
          onChange={event => {
            setDraft({ note: event.target.value, version: draft?.version ?? current.version })
            if (!conflict) save.reset()
          }}/>
      </Field>
      <div className="visit-note-actions">
        {stale ? <>
          <Button type="button" variant="secondary" size="sm"
            onClick={event => { event.preventDefault(); reviewDraft(true) }}>Keep my draft</Button>
          <Button type="button" variant="ghost" size="sm"
            onClick={event => { event.preventDefault(); reviewDraft(false) }}>Use saved note</Button>
        </> : <>
          <Button size="sm" type="submit" disabled={!canSave}>{save.isPending ? 'Saving…' : 'Save visit note'}</Button>
          {save.isSuccess && <span className="success-message" role="status">{save.data.note ? 'Visit note saved.' : 'Visit note cleared.'}</span>}
        </>}
      </div>
    </form>
    {previous.length > 0 && <details className="visit-note-previous">
      <summary>Previous visit notes</summary>
      <ul>{previous.map(visit => <li key={visit.appointmentId}>
        <strong>{visit.serviceName}</strong>
        <small>{longDate(visit.start)} · {time(visit.start)} SAST</small>
        <p className="visit-note-text">{visit.note}</p>
      </li>)}</ul>
    </details>}
  </div>
}
