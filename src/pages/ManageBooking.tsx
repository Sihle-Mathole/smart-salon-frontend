import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, MapPin, Phone, UserRound } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { dateKey, longDate, money, shiftDate, time, today } from '../lib/format'
import type { Slot } from '../lib/types'
import { Badge, Button, Empty, ErrorState, Field, Loading } from '../components/ui'
import { PublicHeader } from './Booking'

interface Booking {
  reference: string; salonName: string; salonSlug: string; address: string; phone: string; serviceName: string; staffName: string
  start: string; end: string; price: number; status: string; version: number; canChange: boolean; canReschedule: boolean
  changeUntil: string; changeHours: number; policy: string
}
type Mode = 'view' | 'reschedule' | 'cancel'
const endpoint = '/api/public/booking-management/'
export default function ManageBooking() {
  const [entry, setEntry] = useState(() => ({ fragment: window.location.hash, revision: 0 }))
  useEffect(() => {
    const receive = () => { if (window.location.hash) setEntry(previous => ({ fragment: window.location.hash, revision: previous.revision + 1 })) }
    window.addEventListener('hashchange', receive)
    return () => window.removeEventListener('hashchange', receive)
  }, [])
  return <PrivateBooking key={entry.revision} fragment={entry.fragment}/>
}
function PrivateBooking({ fragment }: { fragment: string }) {
  const [token] = useState(() => new URLSearchParams(fragment.slice(1)).get('token') ?? '')
  const valid = /^[a-fA-F0-9]{64}$/.test(token)
  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(valid)
  const [error, setError] = useState<Error | null>(null)
  const [pending, setPending] = useState(false)
  const [mode, setMode] = useState<Mode>('view')
  const [message, setMessage] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const load = useCallback(() => api<Booking>(endpoint + 'view', { method: 'POST', body: json({ token }) }, false), [token])
  const refresh = useCallback(async () => {
    if (!valid) return
    setLoading(true); setError(null)
    try { setBooking(await load()) }
    catch (value) { setError(value instanceof Error ? value : new Error('Unable to load your booking. Try again.')); setBooking(null) }
    finally { setLoading(false) }
  }, [load, valid])
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    if (!valid) return
    let active = true
    load().then(value => { if (active) setBooking(value) })
      .catch(value => { if (active) setError(value instanceof Error ? value : new Error('Unable to load your booking. Try again.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [load, valid])
  useEffect(() => { if (!loading) heading.current?.focus() }, [mode, loading])
  // Re-evaluate the deadline locally; the server also checks it on every attempted change.
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const canChange = !!booking?.canChange && now <= Date.parse(booking.changeUntil) && now < Date.parse(booking.start)
  async function cancel() {
    if (!booking) return
    setPending(true); setError(null)
    try {
      setBooking(await api<Booking>(endpoint + 'cancel', { method: 'POST', body: json({ token, version: booking.version }) }, false))
      setMode('view'); setMessage('Your appointment has been cancelled. The salon diary has been updated.')
    } catch (value) {
      setError(value instanceof Error ? value : new Error('Unable to cancel. Try again.'))
      if (value instanceof ApiError && value.status === 409) setMode('view')
    } finally { setPending(false) }
  }
  async function calendar() {
    setPending(true); setError(null)
    try {
      const file = await api<{ fileName: string; content: string }>(endpoint + 'calendar', { method: 'POST', body: json({ token }) }, false)
      const url = URL.createObjectURL(new Blob([file.content], { type: 'text/calendar;charset=utf-8' }))
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.fileName; document.body.append(anchor); anchor.click(); anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Calendar file downloaded. Open it in your calendar app. Download a new copy after any changes.')
    } catch (value) { setError(value instanceof Error ? value : new Error('Unable to download the calendar file. Try again.')) }
    finally { setPending(false) }
  }
  function changeMode(value: Mode) { setMode(value); setError(null); setMessage('') }
  const title = !booking ? 'Manage your booking.' : mode === 'cancel' && canChange ? 'Cancel this appointment?' : mode === 'reschedule' && canChange ? 'Find a new time.' : 'Your appointment.'
  return <div className="public-page"><PublicHeader/><main className="manage-booking">
    {booking && <Link className="back-link" to={`/s/${encodeURIComponent(booking.salonSlug)}`}><ArrowLeft size={16}/>Back to {booking.salonName}</Link>}
    <h1 ref={heading} tabIndex={-1}>{title}</h1>
    {loading ? <Loading label="Opening your private booking…"/> : !valid ? <Empty title="Open your private email link" description="Use the Manage booking button in your latest booking email. If you did not provide an email, contact the salon with your booking reference."/> : !booking ? <><ErrorState error={error} retry={error instanceof ApiError && error.status === 404 ? undefined : () => void refresh()}/><p className="form-hint">Reopen the original email link after refreshing or closing this page. Contact the salon if you need help.</p></> : <>
      <div className="manage-intro"><p>{booking.salonName}</p><Badge status={booking.status}/></div>
      {message && <p className="success-message" role="status"><Check size={18}/>{message}</p>}
      <div className="manage-layout"><section className="manage-details" aria-label="Appointment details"><div className="manage-reference"><span>Booking reference</span><strong>{booking.reference}</strong></div><h2>{booking.serviceName}</h2><p><CalendarDays size={18}/>{longDate(booking.start)}</p><p><Clock3 size={18}/>{time(booking.start)}–{time(booking.end)} SAST</p><p><UserRound size={18}/>{booking.staffName}</p>{booking.address && <p><MapPin size={18}/>{booking.address}</p>}<div className="manage-price"><span>Service total · Pay at the salon</span><strong>{money(booking.price)}</strong></div><a className="text-link" href={`tel:${booking.phone}`}><Phone size={16}/>Call {booking.phone}</a></section>
      <section className="manage-controls" aria-label="Manage appointment">
        <p>{booking.policy}</p>
        {canChange && <p className="form-hint">Online changes close {longDate(booking.changeUntil)} at {time(booking.changeUntil)} SAST.</p>}
        {!canChange && <p className="manage-closed">{booking.status === 'Cancelled' ? 'This appointment is cancelled.' : ['Completed', 'NoShow'].includes(booking.status) ? 'This appointment is closed.' : 'Online changes are closed for this appointment.'} Contact the salon for help.</p>}
        {error && <ErrorState error={error}/>}
        {mode === 'reschedule' && canChange ? <Reschedule key={booking.version} token={token} booking={booking} onSaved={value => { setBooking(value); setMode('view'); setMessage('Your appointment has been rescheduled. The salon diary and reminders have been updated.') }} onBack={() => changeMode('view')}/> : mode === 'cancel' && canChange ? <div className="manage-cancel"><p>This will release your appointment with {booking.staffName} on {longDate(booking.start)} at {time(booking.start)}. You’ll need to book again if you change your mind.</p><div className="manage-actions"><Button variant="secondary" disabled={pending} onClick={() => changeMode('view')}>Keep appointment</Button><Button variant="destructive" disabled={pending} onClick={() => void cancel()}>{pending ? 'Cancelling…' : 'Yes, cancel appointment'}</Button></div></div> : <div className="manage-actions">
          {canChange && booking.canReschedule && <Button disabled={pending} onClick={() => changeMode('reschedule')}>Reschedule appointment<ArrowRight size={16}/></Button>}
          {canChange && !booking.canReschedule && <p className="form-hint">This service is no longer available for online rescheduling. Contact the salon to arrange a different service.</p>}
          {canChange && <Button variant="ghost" disabled={pending} onClick={() => changeMode('cancel')}>Cancel appointment</Button>}
          {['Pending', 'Confirmed'].includes(booking.status) && Date.parse(booking.end) > now && <Button variant="secondary" disabled={pending} onClick={() => void calendar()}><CalendarDays size={16}/>{pending ? 'Preparing…' : 'Add to calendar'}</Button>}
          <Button variant="ghost" disabled={pending} onClick={() => { changeMode('view'); void refresh() }}>Refresh booking</Button>
        </div>}
        <p className="form-hint">{booking.status === 'Pending' ? 'This appointment is awaiting confirmation from the salon. ' : ''}Calendar files are a snapshot and do not update automatically.</p>
      </section></div><p className="manage-private">Keep your email link private. Anyone with it can access this appointment. It expires 24 hours after the scheduled end. Reopen the email link to return to this page.</p>
    </>}
  </main></div>
}

function Reschedule({ token, booking, onSaved, onBack }: { token: string; booking: Booking; onSaved: (value: Booking) => void; onBack: () => void }) {
  const [date, setDate] = useState(() => dateKey(booking.start))
  const [anyStaff, setAnyStaff] = useState(false)
  const [slots, setSlots] = useState<Slot[]>([])
  const [selected, setSelected] = useState<Slot | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true; const controller = new AbortController()
    api<Slot[]>(endpoint + 'availability', { method: 'POST', body: json({ token, date, anyStaff }), signal: controller.signal }, false)
      .then(value => { if (active) setSlots(value) })
      .catch(value => { if (active) setError(value instanceof Error ? value : new Error('Unable to find times. Try again.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; controller.abort() }
  }, [token, date, anyStaff, retry])
  function reload() { setLoading(true); setSelected(null); setError(null); setRetry(value => value + 1) }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!selected) return
    setPending(true); setError(null)
    try { onSaved(await api<Booking>(endpoint + 'reschedule', { method: 'POST', body: json({ token, version: booking.version, staffId: selected.staffId, start: selected.start }) }, false)) }
    catch (value) { setError(value instanceof Error ? value : new Error('Unable to reschedule. Try again.')); setSelected(null) }
    finally { setPending(false) }
  }
  return <form className="form-stack manage-reschedule" onSubmit={event => void submit(event)}><h2>Choose your new time</h2><p>Your service, duration and price stay the same.</p><div className="form-grid"><Field label="New appointment date"><input type="date" required value={date} min={today()} max={shiftDate(today(), 90)} disabled={pending} onChange={event => { if (event.target.value) { setDate(event.target.value); setLoading(true); setSelected(null); setError(null) } }}/></Field><Field label="Specialist"><select value={anyStaff ? 'any' : 'same'} disabled={pending} onChange={event => { setAnyStaff(event.target.value === 'any'); setLoading(true); setSelected(null); setError(null) }}><option value="same">Keep {booking.staffName}</option><option value="any">Any available specialist</option></select></Field></div>
    {loading ? <Loading label="Finding available times…"/> : error ? null : slots.length === 0 ? <Empty title="No available times" description="Choose another date or any available specialist. Times inside the notice period are excluded."/> : <div className="manage-slots" role="group" aria-label="Available new appointment times">{slots.map(slot => <button type="button" key={slot.start + slot.staffId} className={selected === slot ? 'time-slot selected-slot' : 'time-slot'} disabled={pending} aria-pressed={selected === slot} onClick={() => setSelected(slot)}><strong>{time(slot.start)} SAST</strong><span>{slot.staffName}</span></button>)}</div>}
    {selected && <p role="status" className="manage-selection">New appointment: {longDate(selected.start)} at {time(selected.start)} SAST with {selected.staffName}.</p>}
    {error && <ErrorState error={error}/>}
    <div className="manage-actions"><Button variant="secondary" type="button" disabled={pending} onClick={onBack}>Back to booking</Button>{error && <Button variant="ghost" type="button" disabled={pending} onClick={reload}>Reload available times</Button>}<Button type="submit" disabled={!selected || loading || pending}>{pending ? 'Rescheduling…' : 'Confirm new time'}<ArrowRight size={16}/></Button></div><p className="form-hint">Times shown in SAST. Availability is checked again when you confirm.</p>
  </form>
}
