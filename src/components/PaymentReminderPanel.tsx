import { useEffect, useRef } from 'react'
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { api, ApiError, json } from '../lib/api'
import { longDate, money, time } from '../lib/format'
import { reminderStatus, type ReminderState } from '../lib/payment-reminders'
import { Button, ErrorState, Loading } from './ui'

interface Reminder {
  id: string
  requestedBy: string
  requestedAt: string
  state: ReminderState
  sentBalance: number | null
  skipReason: string | null
}

interface ReminderView {
  draft: { recipient: string; subject: string; body: string; balance: number } | null
  history: Reminder[]
  unavailableReason: string | null
}

interface ReminderRequest { requestId: string; recipient: string }

const requestRejected = (error: unknown) => error instanceof ApiError && [400, 403, 404, 409].includes(error.status)

export function PaymentReminderPanel({ source, saleId, panelId }: {
  source: 'Appointment' | 'WalkIn'; saleId: string; panelId: string
}) {
  const salon = useAuth()!.salonSlug
  const cache = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const pendingRequest = useRef<ReminderRequest | null>(null)
  const path = `/api/salon/outstanding-balances/${source}/${saleId}/reminders`
  const key = ['payment-reminders', salon, source, saleId]
  const preview = useQuery<ReminderView>({
    queryKey: key,
    staleTime: 0,
    queryFn: ({ signal }) => api<ReminderView>(path, { signal }),
    refetchInterval: query => query.state.data?.history.some(item => item.state === 'Queued') ? 4000 : false,
  })
  const send = useMutation({
    mutationKey: key,
    gcTime: 24 * 60 * 60 * 1000,
    mutationFn: (input: ReminderRequest) => api<Reminder>(path, { method: 'POST', body: json(input) }),
    onSuccess: async () => {
      pendingRequest.current = null
      await cache.invalidateQueries({ queryKey: key })
      void cache.invalidateQueries({ queryKey: ['outstanding-balances', salon] })
    },
    onError: error => {
      if (requestRejected(error)) {
        pendingRequest.current = null
        void preview.refetch()
      }
    },
  })
  // A collapsed row can remount while its request is pending or awaiting a safe retry.
  const latestAttempt = useMutationState({
    filters: { mutationKey: key, exact: true },
    select: mutation => mutation.state,
  }).at(-1)

  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => {
    if (send.isSuccess) heading.current?.focus()
  }, [send.isSuccess])

  const data = preview.data
  const queued = data?.history.some(item => item.state === 'Queued')
  const submitting = send.isPending || latestAttempt?.status === 'pending'
  const sendError = latestAttempt?.status === 'error' ? latestAttempt.error : null
  const canSend = data?.draft && !queued && !send.isSuccess && !preview.isError
  const retry = sendError && !requestRejected(sendError) ? latestAttempt?.variables as ReminderRequest : null

  function confirm() {
    if (submitting) return
    if (retry) { send.mutate(retry); return }
    if (pendingRequest.current === null && canSend && data?.draft && !preview.isFetching)
      pendingRequest.current = { requestId: crypto.randomUUID(), recipient: data.draft.recipient }
    if (pendingRequest.current) send.mutate(pendingRequest.current)
  }

  return <section className="payment-reminder-panel" id={panelId} aria-labelledby={`${panelId}-heading`}>
    <h4 id={`${panelId}-heading`} ref={heading} tabIndex={-1}>Payment reminder</h4>
    {preview.isPending && <Loading label="Loading reminder preview…"/>}
    {preview.isError && <ErrorState error={preview.error} retry={() => void preview.refetch()}/>}
    {data?.draft && !send.isSuccess && !queued && <div className="payment-reminder-preview">
      <dl>
        <div><dt>To</dt><dd>{data.draft.recipient}</dd></div>
        <div><dt>Subject</dt><dd>{data.draft.subject}</dd></div>
      </dl>
      <p className="payment-reminder-body">{data.draft.body}</p>
    </div>}
    {data?.unavailableReason && <p>{data.unavailableReason}</p>}
    {canSend && !retry && <p className="form-hint">The email will use the balance due at the time it is sent.</p>}
    {sendError && <ErrorState error={sendError}/>}
    {retry && <p className="form-hint">Retrying uses the original request so it can only queue one email.</p>}
    {send.isSuccess && <p role="status">Reminder request recorded. See its delivery status below.</p>}
    {(canSend || retry || submitting) && <div>
      <Button type="button" disabled={submitting || (!retry && preview.isFetching)} onClick={confirm}>
        {submitting ? 'Submitting…' : retry ? 'Retry reminder request' : 'Send email'}
      </Button>
    </div>}
    {data && <div className="payment-reminder-history">
      <h5>Reminder history</h5>
      {data.history.length === 0 ? <p>{retry ? 'Delivery status is unconfirmed.' : 'No reminders requested yet.'}</p> : <ul>
        {data.history.map(item => <li key={item.id}>
          <div><strong>{reminderStatus[item.state]}</strong>{item.sentBalance !== null && <> · {money(item.sentBalance)} in the email</>}</div>
          <p>{item.requestedBy} · {longDate(item.requestedAt)} at {time(item.requestedAt)} SAST</p>
          {item.skipReason && <p>{item.skipReason}</p>}
        </li>)}
      </ul>}
    </div>}
  </section>
}
