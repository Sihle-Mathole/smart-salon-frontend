import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, json } from '../lib/api'
import { longDate, today } from '../lib/format'
import { rebookingContactHistoryOptions, rebookingContactsPath, type RebookingContactEntry } from '../lib/rebooking-contacts'
import { RebookingContactHistory } from './RebookingContactHistory'
import { Button, ErrorState, Field } from './ui'

interface ContactInput {
  requestId: string
  expectedVersion: number
  outcome: 'Contacted' | 'Callback'
  callbackDate: string | null
  note: string
}

export function RebookingContactPanel({ appointmentId, clientName, serviceName, onClose }:
  { appointmentId: string; clientName: string; serviceName: string; onClose: () => void }) {
  const cache = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const [outcome, setOutcome] = useState<ContactInput['outcome']>('Contacted')
  const [callbackDate, setCallbackDate] = useState('')
  const [note, setNote] = useState('')
  const [before, setBefore] = useState<number | null>(null)
  const [saved, setSaved] = useState<RebookingContactEntry | null>(null)
  const latestOptions = rebookingContactHistoryOptions(appointmentId)
  const latest = useQuery(latestOptions)
  const historyKey = latestOptions.queryKey
  const mutation = useMutation({
    mutationFn: (input: ContactInput) =>
      api<RebookingContactEntry>(rebookingContactsPath(appointmentId), { method: 'POST', body: json(input) }),
    onSuccess: async entry => {
      setOutcome('Contacted')
      setCallbackDate('')
      setNote('')
      setBefore(null)
      setSaved(entry)
      await Promise.all([
        cache.invalidateQueries({ queryKey: historyKey }),
        cache.invalidateQueries({ queryKey: ['due-rebookings'] }),
        cache.invalidateQueries({ queryKey: ['rebooking-performance'] }),
      ])
    },
    onError: error => {
      if (error instanceof ApiError && error.status === 409) {
        void cache.invalidateQueries({ queryKey: historyKey })
        void cache.invalidateQueries({ queryKey: ['due-rebookings'] })
      }
    },
  })
  const retry = mutation.error && (!(mutation.error instanceof ApiError) || mutation.error.status >= 500)
    ? mutation.variables : undefined
  const todayKey = today()
  useEffect(() => { heading.current?.focus() }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!latest.data || latest.isFetching || mutation.isPending || retry) return
    setSaved(null)
    mutation.mutate({
      requestId: crypto.randomUUID(),
      expectedVersion: latest.data.items[0]?.version ?? 0,
      outcome,
      callbackDate: outcome === 'Callback' ? callbackDate : null,
      note: note.trim(),
    })
  }

  return <section className="panel due-booking-panel rebooking-contact-panel" aria-labelledby="rebooking-contact-heading">
    <div>
      <h2 id="rebooking-contact-heading" tabIndex={-1} ref={heading}>Contact history for {clientName}</h2>
      <p className="form-hint">{serviceName}</p>
    </div>
    {saved && <p className="form-hint" role="status">
      {saved.callbackDate ? `Callback scheduled for ${longDate(saved.callbackDate)}.` : 'Contact recorded.'}
    </p>}
    <form onSubmit={submit} className="form-stack">
      <fieldset className="form-stack" disabled={mutation.isPending || !!retry}>
        <Field label="Contact outcome">
          <select value={outcome} onChange={event => setOutcome(event.target.value as ContactInput['outcome'])}>
            <option value="Contacted">Mark as contacted</option>
            <option value="Callback">Call back on a date</option>
          </select>
        </Field>
        {outcome === 'Callback' && <Field label="Callback date">
          <input type="date" min={todayKey} required value={callbackDate} onChange={event => setCallbackDate(event.target.value)}/>
        </Field>}
        <Field label="Note (optional)" hint="Keep it to the contact outcome or callback request.">
          <textarea rows={2} maxLength={300} value={note} onChange={event => setNote(event.target.value)}/>
        </Field>
      </fieldset>
      {mutation.error && <ErrorState error={mutation.error}/>}
      <div className="next-visit-actions">
        {retry
          ? <Button type="button" onClick={() => mutation.mutate(retry)}>Retry saving contact</Button>
          : <Button type="submit" disabled={!latest.data || latest.isFetching || latest.isError || mutation.isPending}>
            {mutation.isPending ? 'Saving…' : outcome === 'Callback' ? 'Schedule callback' : 'Save contact'}
          </Button>}
        <Button variant="secondary" type="button" disabled={mutation.isPending} onClick={onClose}>Back to worklist</Button>
      </div>
    </form>
    <RebookingContactHistory appointmentId={appointmentId} before={before} onPageChange={setBefore}/>
  </section>
}
