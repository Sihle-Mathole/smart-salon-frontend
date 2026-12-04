import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { ErrorState, FormActions, Loading } from '../components/ui'

type Preferences = { autoConfirmOnline: boolean }
const path = '/api/salon/booking-confirmation/settings'

export function AutoConfirmSettings() {
  const query = useQuery({ queryKey: ['booking-confirmation-settings'], queryFn: () => api<Preferences>(path) })
  return <section className="panel accounts-panel" aria-labelledby="auto-confirm-title">
    <div className="panel-heading"><div><h2 id="auto-confirm-title">Online booking confirmation</h2><p>Choose whether online bookings wait for you to confirm them.</p></div></div>
    {query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <PreferencesForm initial={query.data}/>}
  </section>
}

function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient(), [enabled, setEnabled] = useState(initial.autoConfirmOnline)
  const mutation = useMutation({
    mutationFn: () => api(path, { method: 'PUT', body: json({ autoConfirmOnline: enabled }) }),
    onSuccess: () => { void cache.invalidateQueries({ queryKey: ['booking-confirmation-settings'] }); void cache.invalidateQueries({ queryKey: ['public-salon'] }) },
  })
  return <form className="notification-form form-stack" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    <label className="checkbox-label"><input type="checkbox" checked={enabled} disabled={mutation.isPending} onChange={event => { setEnabled(event.target.checked); mutation.reset() }}/><span>Confirm online bookings automatically.</span></label>
    <p className="form-hint">Applies to bookings clients make on your booking page and waitlist offers they accept. The time is still checked against your diary, hours and time off when they book. Clients receive the “Appointment confirmed” email instead of “Request received”. Bookings made by your team are unchanged.</p>
    {mutation.error && <ErrorState error={mutation.error}/>}{mutation.isSuccess && <p role="status" className="success-message">Booking confirmation setting saved.</p>}
    <FormActions pending={mutation.isPending} label="Save confirmation setting"/>
  </form>
}
