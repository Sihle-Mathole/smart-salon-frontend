import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { longDate, time } from '../lib/format'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'

type Preferences = { enabled: boolean; delayHours: number; message: string; feedbackUrl: string | null; deliveryMode: string }
type Delivery = { id: string; reference: string; state: string; dueAt: string; attempts: number; deliveryMode: string | null }
const status = (item: Delivery) => item.state === 'Sent' ? item.deliveryMode === 'Preview' ? 'Saved to preview' : 'Accepted by email server' : item.state === 'Scheduled' && item.attempts > 0 ? 'Retry scheduled' : item.state
export function FollowUps() {
  const [historyLimit, setHistoryLimit] = useState(5)
  const settings = useQuery({ queryKey: ['follow-up-settings'], queryFn: () => api<Preferences>('/api/salon/follow-ups/settings') })
  const history = useQuery({ queryKey: ['follow-up-history'], queryFn: () => api<Delivery[]>('/api/salon/follow-ups/history'), refetchInterval: 15_000 })
  return <section className="panel accounts-panel" aria-labelledby="follow-up-title">
    <div className="panel-heading"><div><h2 id="follow-up-title">Follow-up messages</h2><p>One thank-you and feedback email after a completed visit, for clients who opted in when booking.</p></div></div>
    {settings.isPending ? <Loading/> : settings.error ? <ErrorState error={settings.error} retry={() => void settings.refetch()}/> : <PreferencesForm initial={settings.data}/>}
    <div className="panel-heading"><div><h3>Recent follow-ups</h3><p>The latest 50 records. Closed records are kept for 30 days.</p></div><Button variant="ghost" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>Refresh follow-ups</Button></div>
    {history.isPending ? <Loading/> : history.error ? <ErrorState error={history.error} retry={() => void history.refetch()}/> : history.data.length === 0 ? <p className="privacy-caption">No follow-ups yet. A new record appears when an eligible appointment is marked completed.</p> : <><div className="table-scroll" tabIndex={0} role="region" aria-label="Follow-up delivery activity"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Booking</th><th scope="col" role="columnheader">Send after (SAST)</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Attempts</th></tr></thead><tbody role="rowgroup">{history.data.slice(0, historyLimit).map(item => <tr role="row" key={item.id}><td role="cell" data-label="Booking">{item.reference}</td><td role="cell" data-label="Send after (SAST)">{longDate(item.dueAt)} · {time(item.dueAt)}</td><td role="cell" data-label="Status">{status(item)}</td><td role="cell" data-label="Attempts">{item.attempts}</td></tr>)}</tbody></table></div><div className="history-controls"><span>Showing {Math.min(historyLimit, history.data.length)} of {history.data.length}</span>{historyLimit < history.data.length && <Button type="button" variant="secondary" size="sm" onClick={() => setHistoryLimit(n => n + 5)}>Show more</Button>}{historyLimit > 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryLimit(5)}>Show fewer</Button>}</div></>}
  </section>
}
function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient(), [enabled, setEnabled] = useState(initial.enabled), [delayHours, setDelayHours] = useState(String(initial.delayHours)), [message, setMessage] = useState(initial.message), [feedbackUrl, setFeedbackUrl] = useState(initial.feedbackUrl ?? '')
  const mutation = useMutation({ mutationFn: () => api('/api/salon/follow-ups/settings', { method: 'PUT', body: json({ enabled, delayHours: Number(delayHours), message, feedbackUrl: feedbackUrl.trim() || null }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['follow-up-settings'] }); void cache.invalidateQueries({ queryKey: ['follow-up-history'] }) } })
  return <form className="notification-form form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}>
    {initial.deliveryMode === 'Preview' && <p className="form-hint">Local preview is active. Follow-ups are saved for testing until email delivery is configured.</p>}
    <label className="checkbox-label"><input type="checkbox" checked={enabled} disabled={mutation.isPending} onChange={e => { setEnabled(e.target.checked); mutation.reset() }}/><span>Send one feedback email after an opted-in visit is marked completed.</span></label>
    <Field label="Hours after completion" hint="Choose 1–168 hours, measured from when staff mark the visit completed. Changing the delay updates pending follow-ups."><input type="number" required min={1} max={168} step={1} disabled={mutation.isPending || !enabled} value={delayHours} onChange={e => { setDelayHours(e.target.value); mutation.reset() }}/></Field>
    <Field label="Thank-you message" hint="Plain text, up to 1,000 characters. The email also includes the visit reference and salon contact details."><textarea required maxLength={1000} rows={4} disabled={mutation.isPending || !enabled} value={message} onChange={e => { setMessage(e.target.value); mutation.reset() }}/></Field>
    <Field label="Feedback link (optional)" hint="An HTTPS feedback page. Leave blank to invite clients to contact your salon directly."><input type="url" maxLength={1000} placeholder="https://" disabled={mutation.isPending || !enabled} value={feedbackUrl} onChange={e => { setFeedbackUrl(e.target.value); mutation.reset() }}/></Field>
    <p className="form-hint">Disabling stops pending follow-ups. Enabling applies to future completions; old visits are not enrolled. Delivery is retried for up to 48 hours after the send time.</p>
    <p className="form-hint">Clients can ask the salon to stop follow-ups. Record that request in their <Link className="text-link" to="/app/customers">client profile</Link>. Message and link changes apply to unsent emails.</p>
    {mutation.error && <ErrorState error={mutation.error}/>}{mutation.isSuccess && <p className="success-message" role="status">Follow-up settings saved.</p>}
    <FormActions pending={mutation.isPending} label="Save follow-ups"/>
  </form>
}
