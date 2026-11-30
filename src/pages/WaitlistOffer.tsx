import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Check, Clock3, MapPin, Phone, UserRound } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { longDate, money, time } from '../lib/format'
import type { Confirmation } from '../lib/types'
import { Badge, Button, Empty, ErrorState, Loading } from '../components/ui'
import { PublicHeader } from './Booking'

interface Offer { salonName: string; salonSlug: string; address: string; phone: string; serviceName: string; staffName: string; start: string; end: string; price: number; expiresAt: string; state: string; canAccept: boolean; booking: Confirmation | null }
type ResponseAction = 'accept' | 'decline'
const path = '/api/public/waitlist-offers/'
const failure = (value: unknown) => value instanceof ApiError ? value : new Error('Unable to connect. Check your connection and try again.')
export default function WaitlistOffer() {
  const [entry, setEntry] = useState(() => ({ fragment: window.location.hash, revision: 0 }))
  useEffect(() => {
    const receive = () => { if (window.location.hash) setEntry(v => ({ fragment: window.location.hash, revision: v.revision + 1 })) }
    window.addEventListener('hashchange', receive); return () => window.removeEventListener('hashchange', receive)
  }, [])
  return <PrivateOffer key={entry.revision} fragment={entry.fragment}/>
}
function PrivateOffer({ fragment }: { fragment: string }) {
  const [token] = useState(() => new URLSearchParams(fragment.slice(1)).get('token') ?? '')
  const valid = /^[a-fA-F0-9]{64}$/.test(token)
  const [offer, setOffer] = useState<Offer | null>(null)
  const [loading, setLoading] = useState(valid)
  const [pending, setPending] = useState<ResponseAction | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [now, setNow] = useState(Date.now)
  const heading = useRef<HTMLHeadingElement>(null)
  const load = useCallback(() => api<Offer>(path + 'view', { method: 'POST', body: json({ token }) }, false), [token])
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    if (!valid) return
    let active = true
    load().then(v => { if (active) setOffer(v) }).catch(v => { if (active) setError(failure(v)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [load, valid])
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const declined = offer?.state === 'Declined'
  useEffect(() => { if (!loading) heading.current?.focus() }, [loading, offer?.booking, declined])
  async function refresh() {
    setLoading(true); setError(null)
    try { setOffer(await load()) } catch (v) { setError(failure(v)) } finally { setLoading(false) }
  }
  async function respond(action: ResponseAction) {
    setPending(action); setError(null)
    try { setOffer(await api<Offer>(path + action, { method: 'POST', body: json({ token }) }, false)) }
    catch (v) {
      setError(failure(v))
      if (v instanceof ApiError && (v.status === 409 || v.status === 404)) {
        // Suppress both responses until the refreshed state is known.
        setOffer(previous => previous ? { ...previous, canAccept: false, state: 'Unavailable' } : previous)
        try {
          const current = await load(); setOffer(current)
          if (current.canAccept) setError(new Error('That attempt could not complete. Availability has been refreshed; review the appointment before trying again.'))
        } catch { /* Keep the closed local state and the actionable original error. */ }
      }
    }
    finally { setPending(null) }
  }
  const canAccept = !!offer?.canAccept && now < Date.parse(offer.expiresAt) && now < Date.parse(offer.start)
  const booking = offer?.booking
  const activeBooking = !!booking && ['Pending', 'Confirmed'].includes(booking.status)
  const title = loading ? 'Opening your appointment offer.' : declined ? 'Offer declined.' : booking ? activeBooking ? 'Your appointment is booked.' : 'Your appointment details.' : !offer && error ? 'Unable to open your offer.' : canAccept ? 'An appointment is available.' : 'Your appointment offer.'
  return <div className="public-page"><PublicHeader/><main className={canAccept ? 'manage-booking waitlist-public waitlist-open-offer' : 'manage-booking waitlist-public'}>
    {offer && <Link className="text-link" to={`/s/${offer.salonSlug}`}>Salon booking page<ArrowRight size={15}/></Link>}
    <h1 ref={heading} tabIndex={-1} aria-describedby={declined && !loading ? 'decline-result' : undefined}>{title}</h1>
    {loading ? <Loading label="Opening your private offer…"/> : !valid ? <Empty title="Open your appointment offer email" description="Use the private Review appointment offer button in the email from your salon. Reopen that email after refreshing this page."/> : !offer ? <><ErrorState error={error} retry={error instanceof ApiError && error.status === 404 ? undefined : () => void refresh()}/><p className="form-hint">Use the latest offer email, or contact the salon for help.</p></> : <>
      <div className="manage-intro"><p>{offer.salonName}</p><Badge status={booking?.status ?? (declined ? 'Declined' : canAccept ? 'Offered' : 'Closed')}/></div>
      {declined && <p id="decline-result" className="waitlist-decline-confirmation">Declining this time keeps your waitlist request in place for other offers.</p>}
      {booking && <p className="success-message" role="status"><Check size={18}/>{activeBooking ? <>Your appointment request is in the salon diary. {booking.status === 'Pending' ? 'The salon still needs to confirm it.' : ''}</> : <>Current appointment status: {booking.status === 'NoShow' ? 'No-show' : booking.status}.</>}</p>}
      <div className={declined ? 'manage-layout waitlist-declined-layout' : 'manage-layout'}><section className="manage-details" aria-label="Offered appointment"><h2>{booking?.serviceName ?? offer.serviceName}</h2>{booking && <div className="manage-reference"><span>Booking reference</span><strong>{booking.reference}</strong></div>}<p><CalendarDays size={18}/>{longDate(booking?.start ?? offer.start)}</p><p><Clock3 size={18}/>{time(booking?.start ?? offer.start)}–{time(booking?.end ?? offer.end)} SAST</p><p><UserRound size={18}/>{booking?.staffName ?? offer.staffName}</p>{offer.address && <p><MapPin size={18}/>{offer.address}</p>}<div className="manage-price"><span>{declined ? 'Offered price' : 'Service total · Pay at the salon'}</span><strong>{money(booking?.price ?? offer.price)}</strong></div><a className="text-link" href={`tel:${offer.phone}`}><Phone size={16}/>Call {offer.phone}</a></section>
        {!declined && <section className="manage-controls" aria-label="Respond to appointment offer">
          {booking ? <>
            <h2>Your booking details</h2>
            <p>Keep your booking reference. If booking emails are enabled, a separate email will include your private Manage booking link.</p>
            <p>To change or cancel, use that booking email or contact the salon.</p>
          </> : canAccept ? <>
            <h2>Does this time work for you?</h2>
            <p>Accept to request this appointment, or decline to stay on the waitlist.</p>
            <p className="waitlist-notice">Reply before {longDate(offer.expiresAt)} at {time(offer.expiresAt)} SAST.</p>
            <div className="waitlist-response-actions">
              <Button disabled={!!pending} onClick={() => void respond('accept')}>
                {pending === 'accept' ? 'Booking your appointment…' : 'Accept appointment'}<ArrowRight size={16}/>
              </Button>
              <Button variant="secondary" disabled={!!pending} onClick={() => void respond('decline')}>
                {pending === 'decline' ? 'Declining…' : 'Decline this time'}
              </Button>
            </div>
            <p className="waitlist-response-note">We check availability when you accept.</p>
          </> : <>
            <h2>This offer has closed.</h2>
            <p>{offer.state === 'Unavailable' ? 'The appointment is no longer available.' : 'The deadline has passed, or the salon has withdrawn this offer.'} Contact the salon to arrange another time.</p>
          </>}
          {error && <ErrorState error={error}/>}
          <Button variant={canAccept ? 'ghost' : 'secondary'} disabled={!!pending} onClick={() => void refresh()}>Refresh offer</Button>
        </section>}
      </div><p className="manage-private">Keep this email link private. {canAccept ? 'Anyone with it can respond to this offer.' : 'Anyone with it can view these details.'} Reopen the email to return after refreshing. To leave the waitlist, use the link in your original waitlist verification email or contact the salon.</p>
    </>}
  </main></div>
}
