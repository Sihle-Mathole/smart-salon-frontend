import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'
type Preferences = { enabled: boolean; hours: number }
const path = '/api/salon/booking-management/settings'
export function ClientChangeSettings() {
  const query = useQuery({ queryKey: ['client-change-settings'], queryFn: () => api<Preferences>(path) })
  return <section className="panel accounts-panel" aria-labelledby="client-changes-title"><div className="panel-heading"><div><h2 id="client-changes-title">Client booking changes</h2><p>Let clients manage their appointment through their private email link.</p></div></div>{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <PreferencesForm initial={query.data}/>}</section>
}
function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient()
  const [enabled, setEnabled] = useState(initial.enabled)
  const [hours, setHours] = useState(String(initial.hours))
  const mutation = useMutation({ mutationFn: () => api(path, { method: 'PUT', body: json({ enabled, hours: Number(hours) }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['client-change-settings'] }) } })
  return <form className="notification-form form-stack" onSubmit={event => { event.preventDefault(); mutation.mutate() }}><label className="checkbox-label"><input type="checkbox" checked={enabled} disabled={mutation.isPending} onChange={event => { setEnabled(event.target.checked); mutation.reset() }}/><span>Allow clients to cancel and reschedule online.</span></label><Field label="Notice required (hours)" hint="Choose 0–168 hours. Zero allows changes until the appointment starts. The same notice applies to the new time."><input type="number" required min={0} max={168} step={1} value={hours} disabled={mutation.isPending} onChange={event => { setHours(event.target.value); mutation.reset() }}/></Field><p className="form-hint">Applies immediately to existing links. Clients can still view their booking when online changes are disabled. Manage booking links appear in new appointment emails; clients without an email address should call the salon.</p>{mutation.error && <ErrorState error={mutation.error}/ >}{mutation.isSuccess && <p role="status" className="success-message">Client booking settings saved.</p>}<FormActions pending={mutation.isPending} label="Save booking change settings"/><Button type="button" variant="ghost" disabled={mutation.isPending} onClick={() => { setEnabled(initial.enabled); setHours(String(initial.hours)); mutation.reset() }}>Reset unsaved changes</Button></form>
}
