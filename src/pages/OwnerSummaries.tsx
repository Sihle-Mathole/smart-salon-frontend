import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'

type Preferences = { enabled: boolean; sendAt: string; timeZone: string; deliveryMode: string }
type Delivery = { id: string; ownerName: string; date: string; state: string; attempts: number; deliveryMode: string | null }
const status = (item: Delivery) => item.state === 'Sent' ? item.deliveryMode === 'Preview' ? 'Saved to preview' : 'Accepted by email server' : item.state === 'Scheduled' && item.attempts > 0 ? 'Retry scheduled' : item.state
export function OwnerSummaries() {
  const [historyLimit, setHistoryLimit] = useState(5)
  const settings = useQuery({ queryKey: ['owner-summary-settings'], queryFn: () => api<Preferences>('/api/salon/owner-summaries/settings') })
  const history = useQuery({ queryKey: ['owner-summary-history'], queryFn: () => api<Delivery[]>('/api/salon/owner-summaries/history'), refetchInterval: 15_000 })
  return <section className="panel accounts-panel" aria-labelledby="owner-summary-title">
    <div className="panel-heading"><div><h2 id="owner-summary-title">Owner daily summary</h2><p>A daily email covering completed appointment revenue, diary statuses and booking activity.</p></div></div>
    {settings.isPending ? <Loading/> : settings.error ? <ErrorState error={settings.error} retry={() => void settings.refetch()}/> : <PreferencesForm initial={settings.data}/>}
    <div className="panel-heading"><div><h3>Recent owner summaries</h3><p>The latest 50 records. One summary is planned per owner per day.</p></div><Button variant="ghost" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>Refresh summaries</Button></div>
    {history.isPending ? <Loading/> : history.error ? <ErrorState error={history.error} retry={() => void history.refetch()}/> : history.data.length === 0 ? <p className="privacy-caption">No owner summaries yet. Your first summary will appear after the configured send time.</p> : <><div className="table-scroll" tabIndex={0} role="region" aria-label="Owner summary delivery activity"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Owner</th><th scope="col" role="columnheader">Summary date</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Attempts</th></tr></thead><tbody role="rowgroup">{history.data.slice(0, historyLimit).map(item => <tr role="row" key={item.id}><td role="cell" data-label="Owner">{item.ownerName}</td><td role="cell" data-label="Summary date">{item.date}</td><td role="cell" data-label="Status">{status(item)}</td><td role="cell" data-label="Attempts">{item.attempts}</td></tr>)}</tbody></table></div><div className="history-controls"><span>Showing {Math.min(historyLimit, history.data.length)} of {history.data.length}</span>{historyLimit < history.data.length && <Button type="button" variant="secondary" size="sm" onClick={() => setHistoryLimit(n => n + 5)}>Show more</Button>}{historyLimit > 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryLimit(5)}>Show fewer</Button>}</div></>}
  </section>
}
function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient(), [enabled, setEnabled] = useState(initial.enabled), [sendAt, setSendAt] = useState(initial.sendAt.slice(0, 5))
  const mutation = useMutation({ mutationFn: () => api('/api/salon/owner-summaries/settings', { method: 'PUT', body: json({ enabled, sendAt: `${sendAt || initial.sendAt.slice(0, 5)}:00` }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['owner-summary-settings'] }); void cache.invalidateQueries({ queryKey: ['owner-summary-history'] }) } })
  return <form className="notification-form form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}>
    {initial.deliveryMode === 'Preview' && <p className="form-hint">Local preview is active. Owner summaries are saved for testing until email delivery is configured.</p>}
    <label className="checkbox-label"><input type="checkbox" checked={enabled} disabled={mutation.isPending} onChange={e => { setEnabled(e.target.checked); mutation.reset() }}/><span>Email active, verified owners a daily salon summary.</span></label>
    <Field label="Summary send time" hint={`Choose a time after closing in ${initial.timeZone}. Delivery is retried for up to four hours, ending by midnight.`}><input type="time" required step={60} disabled={mutation.isPending || !enabled} value={sendAt} onChange={e => { setSendAt(e.target.value); mutation.reset() }}/></Field>
    <p className="form-hint">Revenue counts completed appointments, not payments collected. Diary statuses use appointment dates; booking requests received use creation dates. Each email is a snapshot, including tomorrow’s active bookings. Later changes appear in Reports.</p>
    <p><Link className="text-link" to="/app/reports">View business reports</Link></p>
    {mutation.error && <ErrorState error={mutation.error}/>}{mutation.isSuccess && <p className="success-message" role="status">Owner summary settings saved.</p>}
    <FormActions pending={mutation.isPending} label="Save owner summaries"/>
  </form>
}
