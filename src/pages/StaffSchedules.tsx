import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'

type Preferences = { enabled: boolean; sendAt: string; timeZone: string; deliveryMode: string }
type Delivery = { id: string; staffName: string; date: string; state: string; dueAt: string; attempts: number; deliveryMode: string | null }
const status = (item: Delivery) => item.state === 'Sent' ? item.deliveryMode === 'Preview' ? 'Saved to preview' : 'Accepted by email server' : item.state === 'Scheduled' && item.attempts > 0 ? 'Retry scheduled' : item.state
export function StaffSchedules() {
  const [historyLimit, setHistoryLimit] = useState(5)
  const settings = useQuery({ queryKey: ['staff-schedule-settings'], queryFn: () => api<Preferences>('/api/salon/staff-schedules/settings') })
  const history = useQuery({ queryKey: ['staff-schedule-history'], queryFn: () => api<Delivery[]>('/api/salon/staff-schedules/history'), refetchInterval: 15_000 })
  return <section className="panel accounts-panel" aria-labelledby="staff-schedules-title">
    <div className="panel-heading"><div><h2 id="staff-schedules-title">Staff daily schedules</h2><p>A personal email with each stylist’s working day and assigned appointments.</p></div></div>
    {settings.isPending ? <Loading/> : settings.error ? <ErrorState error={settings.error} retry={() => void settings.refetch()}/> : <PreferencesForm initial={settings.data}/>}
    <div className="panel-heading"><div><h3>Recent daily schedules</h3><p>The latest 50 records. One daily schedule is planned per stylist.</p></div><Button variant="ghost" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>Refresh schedules</Button></div>
    {history.isPending ? <Loading/> : history.error ? <ErrorState error={history.error} retry={() => void history.refetch()}/> : history.data.length === 0 ? <p className="privacy-caption">No daily schedules yet. Eligible stylists will appear here when the daily send time arrives.</p> : <><div className="table-scroll" tabIndex={0} role="region" aria-label="Staff schedule delivery activity"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Stylist</th><th scope="col" role="columnheader">Schedule date</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Attempts</th></tr></thead><tbody role="rowgroup">{history.data.slice(0, historyLimit).map(item => <tr role="row" key={item.id}><td role="cell" data-label="Stylist">{item.staffName}</td><td role="cell" data-label="Schedule date">{item.date}</td><td role="cell" data-label="Status">{status(item)}</td><td role="cell" data-label="Attempts">{item.attempts}</td></tr>)}</tbody></table></div><div className="history-controls"><span>Showing {Math.min(historyLimit, history.data.length)} of {history.data.length}</span>{historyLimit < history.data.length && <Button type="button" variant="secondary" size="sm" onClick={() => setHistoryLimit(n => n + 5)}>Show more</Button>}{historyLimit > 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryLimit(5)}>Show fewer</Button>}</div></>}
  </section>
}
function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient(), [enabled, setEnabled] = useState(initial.enabled), [sendAt, setSendAt] = useState(initial.sendAt.slice(0, 5))
  const mutation = useMutation({ mutationFn: () => api('/api/salon/staff-schedules/settings', { method: 'PUT', body: json({ enabled, sendAt: `${sendAt || initial.sendAt.slice(0, 5)}:00` }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['staff-schedule-settings'] }); void cache.invalidateQueries({ queryKey: ['staff-schedule-history'] }) } })
  return <form className="notification-form form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}>
    {initial.deliveryMode === 'Preview' && <p className="form-hint">Local preview is active. Daily schedules are saved for testing until email delivery is configured.</p>}
    <label className="checkbox-label"><input type="checkbox" checked={enabled} disabled={mutation.isPending} onChange={e => { setEnabled(e.target.checked); mutation.reset() }}/><span>Email stylists their daily schedule on their working days.</span></label>
    <Field label="Daily send time" hint={`Times use ${initial.timeZone}. Missed sends are retried for up to four hours, ending by midnight.`}><input type="time" required step={60} disabled={mutation.isPending || !enabled} value={sendAt} onChange={e => { setSendAt(e.target.value); mutation.reset() }}/></Field>
    <p className="form-hint">Recipients need an active, verified stylist account linked to their team profile. Emails contain only their assigned appointments, without client contact details, care notes or prices. Changes apply to unsent schedules; delivered schedules are not repeated.</p>
    <p><Link className="text-link" to="/app/staff">Manage stylist accounts</Link></p>
    {mutation.error && <ErrorState error={mutation.error}/>}{mutation.isSuccess && <p className="success-message" role="status">Daily schedule settings saved.</p>}
    <FormActions pending={mutation.isPending} label="Save daily schedules"/>
  </form>
}
