import { useRef, useState, type RefObject } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, json } from '../lib/api'
import { dateKey, time } from '../lib/format'
import type { Slot } from '../lib/types'
import { Button, ErrorState, Loading, Modal } from './ui'
import { WalkInService } from './WalkInService'
import './WalkInQueue.css'

const endpoint = '/api/salon/appointments/walk-ins/queue'
const queueKey = 'walk-in-queue'

interface QueueEntry {
  id: string
  clientName: string
  serviceName: string
  preferredStaffName: string | null
  arrivedAt: string
  opening: Slot | null
}

type QueueAction = { entry: QueueEntry } & ({ kind: 'leave' } | { kind: 'book'; opening: Slot })

export function WalkInQueue({ salonSlug, now, heading, onBooked, onJoined }: {
  salonSlug: string
  now: Date
  heading: RefObject<HTMLHeadingElement | null>
  onBooked: (reference: string) => void
  onJoined: () => void
}) {
  const cache = useQueryClient()
  const trigger = useRef<HTMLButtonElement>(null)
  const completed = useRef<{ reference?: string } | null>(null)
  const [action, setAction] = useState<QueueAction | null>(null)
  const [departure, setDeparture] = useState('')
  const queryKey = [queueKey, salonSlug, dateKey(now.toISOString())]
  const queue = useQuery({
    queryKey,
    queryFn: ({ signal }) => api<QueueEntry[]>(endpoint, { signal }),
    refetchInterval: 15_000,
  })
  const update = useMutation({
    mutationFn: async (action: QueueAction) => {
      const path = `${endpoint}/${action.entry.id}`
      if (action.kind === 'leave') {
        await api(`${path}/leave`, { method: 'PUT' })
        return {}
      }
      const { staffId, start } = action.opening
      return api<{ reference: string }>(`${path}/book`, { method: 'POST', body: json({ staffId, start }) })
    },
    onSuccess: (result, action) => {
      completed.current = result
      setDeparture(action.kind === 'leave' ? `${action.entry.clientName} left without service.` : '')
      cache.setQueryData<QueueEntry[]>(queryKey, previous => previous?.filter(entry => entry.id !== action.entry.id))
      if (action.kind === 'leave') void cache.invalidateQueries({ queryKey: ['walk-in-queue-outcomes', salonSlug] })
      setAction(null)
      void queue.refetch()
    },
    onError: () => { void queue.refetch() },
  })

  function openAction(next: QueueAction, button: HTMLButtonElement) {
    trigger.current = button
    update.reset()
    setDeparture('')
    setAction(next)
  }

  const firstMatch = queue.data?.find(entry => entry.opening)
  const stale = update.error instanceof ApiError && [404, 409].includes(update.error.status)
  const booking = action?.kind === 'book'
  return <section className="panel waiting-appointments walk-in-queue" aria-labelledby="walk-in-queue-heading">
    <div className="panel-heading">
      <h2 id="walk-in-queue-heading" ref={heading} tabIndex={-1}>Walk-ins waiting for a slot</h2>
      <WalkInService salonSlug={salonSlug} onBooked={onBooked} onJoined={onJoined} queueOnly/>
    </div>
    {departure && <p className="walk-in-queue-notice" role="status">{departure}</p>}
    {queue.isPending ? <Loading label="Checking walk-ins…"/> :
      queue.error ? <ErrorState error={queue.error} retry={() => void queue.refetch()}/> :
      !queue.data.length ? <p className="waiting-empty">No walk-ins are waiting for a slot today.</p> :
      <ol className="waiting-visit-list" aria-label="Walk-ins in arrival order" role="list">
        {queue.data.map(entry => {
          const opening = entry.opening
          const first = entry.id === firstMatch?.id
          const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(entry.arrivedAt)) / 60_000))
          return <li key={entry.id}>
            <div className="walk-in-queue-details">
              <strong>{entry.clientName}</strong>
              <p>{entry.serviceName} · {entry.preferredStaffName ?? 'Any qualified stylist'}</p>
              <p>Arrived <time dateTime={entry.arrivedAt}>{time(entry.arrivedAt)}</time> · Waiting {minutes || '<1'} min</p>
              {opening
                ? <p className={first ? 'walk-in-queue-match' : undefined}>
                  {first ? 'First match' : 'Opening'} · {time(opening.start)} with {opening.staffName}
                </p>
                : <p>No opening yet</p>}
            </div>
            <div className="waiting-visit-actions">
              {opening && <Button variant={first ? 'default' : 'secondary'}
                aria-label={`Book opening for ${entry.clientName}`}
                onClick={event => openAction({ kind: 'book', entry, opening }, event.currentTarget)}>Book opening</Button>}
              <Button variant="ghost" aria-label={`Mark ${entry.clientName} as left without service`}
                onClick={event => openAction({ kind: 'leave', entry }, event.currentTarget)}>Left without service</Button>
            </div>
          </li>
        })}
      </ol>}
    <Modal open={!!action} className="walk-in-service-dialog" onOpenChange={open => { if (!open && !update.isPending) setAction(null) }}
      onCloseAutoFocus={event => {
        event.preventDefault()
        const result = completed.current
        completed.current = null
        if (result?.reference) onBooked(result.reference)
        else (trigger.current?.isConnected ? trigger.current : heading.current)?.focus()
      }}
      title={booking ? 'Book this opening' : 'Left without service'}
      description={booking ? 'Confirm the time and check the client in with their original arrival.' : 'Remove this client from today’s queue.'}>
      {action && <div className="walk-in-queue-confirmation">
        <div>
          <strong>{action.entry.clientName}</strong>
          <p>{action.entry.serviceName}{action.kind === 'book' && ` · ${time(action.opening.start)} SAST with ${action.opening.staffName}`}</p>
        </div>
        {update.error && <ErrorState error={update.error}/>}
        <div className="form-actions">
          {stale
            ? <Button onClick={() => setAction(null)}>Back to queue</Button>
            : <>
              <Button variant="secondary" disabled={update.isPending} onClick={() => setAction(null)}>Cancel</Button>
              <Button disabled={update.isPending} onClick={() => update.mutate(action)}>
                {update.isPending ? 'Saving…' : booking ? 'Book and check in' : 'Confirm departure'}
              </Button>
            </>}
        </div>
      </div>}
    </Modal>
  </section>
}
