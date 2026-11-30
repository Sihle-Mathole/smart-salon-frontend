import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, json } from '../lib/api'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'

type Preferences = { bookingEmailsEnabled: boolean; remindersEnabled: boolean; reminderHours: number; deliveryMode: string }
type Delivery = { id: string; reference: string; kind: string; state: string; dueAt: string; closedAt: string | null; attempts: number; deliveryMode: string | null }
const kinds: Record<string, string> = { BookingRequested: 'Booking request', BookingConfirmed: 'Confirmation', BookingRescheduled: 'Rescheduled', BookingCancelled: 'Cancellation', AppointmentReminder: 'Reminder', BookingStylistChanged: 'Stylist changed' }
const date = (value: string) => new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Johannesburg' }).format(new Date(value))
function state(item: Delivery) {
  if (item.state === 'Sent') return item.deliveryMode === 'Preview' ? 'Saved to preview' : 'Accepted by email server'
  if (item.state === 'Scheduled' && item.attempts > 0) return 'Retry scheduled'
  return item.state === 'Skipped' ? 'Skipped or superseded' : item.state
}

export function Notifications() {
  const [historyLimit, setHistoryLimit] = useState(5)
  const settings = useQuery({ queryKey: ['notification-settings'], queryFn: () => api<Preferences>('/api/salon/notifications/settings') })
  const history = useQuery({ queryKey: ['notification-history'], queryFn: () => api<Delivery[]>('/api/salon/notifications/history'), refetchInterval: 15_000 })
  return <section className="panel accounts-panel" aria-labelledby="notification-title">
    <div className="panel-heading"><div><h2 id="notification-title">Appointment emails</h2><p>Keep clients informed about their bookings and upcoming appointments.</p></div></div>
    {settings.isPending ? <Loading/> : settings.error ? <ErrorState error={settings.error} retry={() => void settings.refetch()}/> : <PreferencesForm initial={settings.data}/>}
    <div className="panel-heading"><div><h3>Recent email activity</h3><p>The latest 50 messages, including scheduled reminders. Times shown in SAST.</p></div><Button variant="ghost" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>Refresh activity</Button></div>
    {history.isPending ? <Loading/> : history.error ? <ErrorState error={history.error} retry={() => void history.refetch()}/> : history.data.length === 0 ? <p className="privacy-caption">No appointment emails yet. New bookings with an email address will appear here.</p> : <><div className="table-scroll" tabIndex={0} role="region" aria-label="Appointment email activity"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Reference</th><th scope="col" role="columnheader">Email</th><th scope="col" role="columnheader">Scheduled for</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Attempts</th></tr></thead><tbody role="rowgroup">{history.data.slice(0, historyLimit).map(item => <tr role="row" key={item.id}><td role="cell" data-label="Reference">{item.reference}</td><td role="cell" data-label="Email">{kinds[item.kind] ?? item.kind}</td><td role="cell" data-label="Scheduled for">{date(item.dueAt)}</td><td role="cell" data-label="Status">{state(item)}</td><td role="cell" data-label="Attempts">{item.attempts}</td></tr>)}</tbody></table></div><div className="history-controls"><span>Showing {Math.min(historyLimit, history.data.length)} of {history.data.length}</span>{historyLimit < history.data.length && <Button type="button" variant="secondary" size="sm" onClick={() => setHistoryLimit(n => n + 5)}>Show more</Button>}{historyLimit > 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryLimit(5)}>Show fewer</Button>}</div></>}
  </section>
}
function PreferencesForm({ initial }: { initial: Preferences }) {
  const cache = useQueryClient(), [booking, setBooking] = useState(initial.bookingEmailsEnabled), [reminders, setReminders] = useState(initial.remindersEnabled), [hours, setHours] = useState(String(initial.reminderHours))
  const mutation = useMutation({ mutationFn: () => api('/api/salon/notifications/settings', { method: 'PUT', body: json({ bookingEmailsEnabled: booking, remindersEnabled: reminders, reminderHours: Number(hours) }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['notification-settings'] }); void cache.invalidateQueries({ queryKey: ['notification-history'] }) } })
  function edited() { mutation.reset() }
  return <form className="notification-form form-stack" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {initial.deliveryMode === 'Preview' && <p className="form-hint">Local preview is active. Emails are saved for testing; clients will receive them when email delivery is configured.</p>}
    <label className="checkbox-label"><input type="checkbox" checked={booking} disabled={mutation.isPending} onChange={e => { setBooking(e.target.checked); edited() }}/><span>Email clients when a booking is requested, confirmed, rescheduled or cancelled.</span></label>
    <label className="checkbox-label"><input type="checkbox" checked={reminders} disabled={mutation.isPending} onChange={e => { setReminders(e.target.checked); edited() }}/><span>Send an appointment reminder.</span></label>
    <Field label="Hours before the appointment" hint="Choose 1–168 hours. Bookings made inside this window receive no separate reminder."><input type="number" min={1} max={168} step={1} required disabled={mutation.isPending || !reminders} value={hours} onChange={e => { setHours(e.target.value); edited() }}/></Field>
    <p className="form-hint">Changes update unsent reminders for upcoming appointments. Only bookings with an email address receive messages.</p>
    {mutation.error && <ErrorState error={mutation.error}/>}{mutation.isSuccess && <p className="success-message" role="status">Appointment email settings saved.</p>}
    <FormActions pending={mutation.isPending} label="Save email settings"/>
  </form>
}
