import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'

type Preferences = { enabled: boolean; delayMinutes: number; deliveryMode: string }
type Delivery = { id: string; recipientName: string; batchAt: string; state: string; attempts: number; deliveryMode: string | null }
const path = '/api/salon/outcome-reminders'
const status = (item: Delivery) => item.state === 'Sent' ? item.deliveryMode === 'Preview' ? 'Saved to preview' : 'Accepted by email server'
  : item.state === 'Skipped' ? 'Not needed' : item.state === 'Scheduled' && item.attempts > 0 ? 'Retry scheduled' : item.state
const when = (value: string) => new Date(value).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })

export function OutcomeReminders() {
  const [historyLimit, setHistoryLimit] = useState(5)
  const settings = useQuery({ queryKey: ['outcome-reminder-settings'], queryFn: () => api<Preferences>(`${path}/settings`) })
  const history = useQuery({ queryKey: ['outcome-reminder-history'], queryFn: () => api<Delivery[]>(`${path}/history`), refetchInterval: 15_000 })
  return <section className="panel accounts-panel" aria-labelledby="outcome-reminder-title">
    <div className="panel-heading"><div><h2 id="outcome-reminder-title">Outcome reminders</h2><p>Email owners and receptionists when ended visits still need to be marked Completed or No-show.</p></div></div>
    {settings.isPending ? <Loading/> : settings.error ? <ErrorState error={settings.error} retry={() => void settings.refetch()}/> : <PreferencesForm initial={settings.data}/>}
    <div className="panel-heading"><div><h3>Recent outcome reminders</h3><p>The latest 50 records. “Not needed” means every visit was resolved before the email was sent.</p></div><Button variant="ghost" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>Refresh reminders</Button></div>
    {history.isPending ? <Loading/> : history.error ? <ErrorState error={history.error} retry={() => void history.refetch()}/> : history.data.length === 0
      ? <p className="privacy-caption">No outcome reminders yet.</p>
      : <><div className="table-scroll" tabIndex={0} role="region" aria-label="Outcome reminder delivery activity"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Recipient</th><th scope="col" role="columnheader">Prepared</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Attempts</th></tr></thead><tbody role="rowgroup">{history.data.slice(0, historyLimit).map(item => <tr role="row" key={item.id}><td role="cell" data-label="Recipient">{item.recipientName}</td><td role="cell" data-label="Prepared">{when(item.batchAt)}</td><td role="cell" data-label="Status">{status(item)}</td><td role="cell" data-label="Attempts">{item.attempts}</td></tr>)}</tbody></table></div>
        <div className="history-controls"><span>Showing {Math.min(historyLimit, history.data.length)} of {history.data.length}</span>{historyLimit < history.data.length && <Button type="button" variant="secondary" size="sm" onClick={() => setHistoryLimit(n => n + 5)}>Show more</Button>}{historyLimit > 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryLimit(5)}>Show fewer</Button>}</div></>}
  </section>
}

function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient(), [enabled, setEnabled] = useState(initial.enabled), [delay, setDelay] = useState(String(initial.delayMinutes))
  const mutation = useMutation({
    mutationFn: () => api(`${path}/settings`, { method: 'PUT', body: json({ enabled, delayMinutes: Number(delay) }) }),
    onSuccess: () => { void cache.invalidateQueries({ queryKey: ['outcome-reminder-settings'] }); void cache.invalidateQueries({ queryKey: ['outcome-reminder-history'] }) },
  })
  return <form className="notification-form form-stack" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {initial.deliveryMode === 'Preview' && <p className="form-hint">Local preview is active. Reminders are saved for testing until email delivery is configured.</p>}
    <label className="checkbox-label"><input type="checkbox" checked={enabled} disabled={mutation.isPending} onChange={event => { setEnabled(event.target.checked); mutation.reset() }}/><span>Email active, verified owners and receptionists about visits that need an outcome.</span></label>
    <Field label="Remind after the visit ends (minutes)" hint="Choose 15–240 minutes. Reminders are grouped and sent at most once an hour."><input type="number" required min={15} max={240} step={1} value={delay} disabled={mutation.isPending || !enabled} onChange={event => { setDelay(event.target.value); mutation.reset() }}/></Field>
    <p className="form-hint">A reminder starts when a visit that ended within the last 24 hours is still Pending or Confirmed after the delay, and that visit stays on later reminders until it is resolved. Visits are listed by reference, service, stylist and time, without client contact details. The list is checked again just before sending. Smart Salon never records an outcome for you.</p>
    <p><Link className="text-link" to="/app/appointments?view=needs-outcome">Open Needs outcome</Link></p>
    {mutation.error && <ErrorState error={mutation.error}/>}{mutation.isSuccess && <p className="success-message" role="status">Outcome reminder settings saved.</p>}
    <FormActions pending={mutation.isPending} label="Save outcome reminders"/>
  </form>
}
