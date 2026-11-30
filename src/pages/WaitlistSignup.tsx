import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, ApiError, json } from '../lib/api'
import { longDate, time } from '../lib/format'
import { Button, ErrorState, Field, Loading } from '../components/ui'
import { PublicHeader } from './Booking'

interface Signup {
  salonName: string
  salonSlug: string
  serviceName: string
  staffName: string | null
  from: string
  to: string
  earliest: string
  latest: string
  state: 'PendingVerification' | 'Joined' | 'Removed' | 'Booked' | 'Paused' | 'Expired'
  editor?: {
    firstAllowedDate: string
    lastAllowedDate: string
    preferredStaffId: string | null
    stylists: { id: string; name: string }[]
  } | null
}

interface Preferences {
  from: string
  to: string
  earliest: string
  latest: string
  preferredStaffId: string | null
  confirmCloseOfferId?: string
}

interface OfferToClose {
  id: string
  staffName: string
  start: string
  end: string
}

type PreferenceResult = { signup: Signup; offerToClose: null } | { signup: null; offerToClose: OfferToClose }

const headings: Record<Signup['state'], string> = {
  PendingVerification: 'Confirm your waitlist request',
  Joined: 'You’re on the waitlist',
  Removed: 'You’ve left the waitlist',
  Booked: 'Your request became an appointment',
  Paused: 'The salon has paused its waitlist',
  Expired: 'Your waitlist request has expired',
}

const descriptions: Record<Signup['state'], string> = {
  PendingVerification: 'Confirm this email address so the salon can send you offers for the dates and times below.',
  Joined: 'The salon may email you when a matching appointment opens.',
  Removed: 'The salon will stop sending offers for this request.',
  Booked: 'Use your booking email or contact the salon to manage the appointment.',
  Paused: 'Check the booking page for available appointments.',
  Expired: 'Return to the booking page to choose new dates.',
}

function tokenFromFragment() {
  return new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
}

export default function WaitlistSignup() {
  const [link, setLink] = useState(() => ({ token: tokenFromFragment(), revision: 0 }))
  useEffect(() => {
    const clearFragment = () =>
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    const reopen = () => {
      if (!window.location.hash) return
      const token = tokenFromFragment()
      clearFragment()
      setLink(previous => ({ token, revision: previous.revision + 1 }))
    }
    if (window.location.hash) clearFragment()
    window.addEventListener('hashchange', reopen)
    return () => window.removeEventListener('hashchange', reopen)
  }, [])

  return <div className="public-page"><PublicHeader/><SignupDetails key={link.revision} {...link}/></div>
}

function SignupDetails({ token, revision }: { token: string; revision: number }) {
  const cache = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const editTrigger = useRef<HTMLButtonElement>(null)
  const restoreEditFocus = useRef(false)
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const valid = /^[a-f0-9]{64}$/i.test(token)
  const queryKey = ['public-waitlist-signup', token, revision]
  const request = (action: 'view' | 'confirm' | 'leave', signal?: AbortSignal) =>
    api<Signup>(`/api/public/waitlist-signups/${action}`, { method: 'POST', body: json({ token }), signal }, false)
  const query = useQuery({
    queryKey, enabled: valid,
    queryFn: ({ signal }) => request('view', signal),
    retry: false,
  })
  const action = useMutation({
    mutationFn: (operation: 'confirm' | 'leave') => request(operation),
    onSuccess: data => cache.setQueryData(queryKey, data),
    onError: () => { void cache.invalidateQueries({ queryKey }) },
  })
  const details = query.data
  const title = details ? headings[details.state] : 'Your waitlist request'
  useEffect(() => { if (!query.isLoading) heading.current?.focus() }, [title, query.isLoading])
  useLayoutEffect(() => {
    if (editing || !restoreEditFocus.current) return
    restoreEditFocus.current = false
    const target = editTrigger.current ?? heading.current
    target?.focus()
  }, [editing])

  async function closeEditor(updated?: Signup) {
    if (updated) {
      await cache.cancelQueries({ queryKey, exact: true })
      cache.setQueryData(queryKey, updated)
    }
    setSaved(Boolean(updated))
    restoreEditFocus.current = true
    setEditing(false)
  }

  return <main className="manage-booking public-waitlist-request">
    <h1 ref={heading} tabIndex={-1}>{title}</h1>
    {!valid ? <p>Open the private link in your waitlist email to review your request.</p>
      : query.isLoading ? <Loading label="Opening your waitlist request…"/>
        : !details ? <ErrorState error={query.error}
          retry={query.error instanceof ApiError && query.error.status === 404 ? undefined : () => void query.refetch()}/>
          : <>
            <p>{descriptions[details.state]}</p>
            {editing && details.state === 'Joined' && details.editor
              ? <PreferenceEditor details={details} editor={details.editor} token={token} onClose={closeEditor}/>
              : <>
                <section className="public-waitlist-preferences" aria-label="Requested appointment">
                  <h2>{details.serviceName}</h2>
                  <p>{details.salonName} · {details.staffName ?? 'Any available specialist'}</p>
                  <p>{longDate(details.from)}{details.to !== details.from && <> to {longDate(details.to)}</>}</p>
                  <p>{details.earliest.slice(0, 5)}–{details.latest.slice(0, 5)} SAST</p>
                </section>
                {saved && details.state === 'Joined' &&
                  <p className="waitlist-preferences-saved" role="status">Preferences saved. You kept your place on the waitlist.</p>}
                {action.error && <ErrorState error={action.error}/>}
                <div className="public-waitlist-actions">
                  {details.state === 'PendingVerification' &&
                    <Button disabled={action.isPending} onClick={() => action.mutate('confirm')}>Confirm and join</Button>}
                  {details.state === 'Joined' &&
                    <>
                      {details.editor && <Button ref={editTrigger} disabled={action.isPending} onClick={() => {
                        action.reset()
                        setSaved(false)
                        setEditing(true)
                      }}>Edit preferences</Button>}
                      <Button variant="secondary" disabled={action.isPending} onClick={() => action.mutate('leave')}>Leave waitlist</Button>
                    </>}
                  <Button asChild variant="ghost"><Link to={`/s/${encodeURIComponent(details.salonSlug)}`}>Salon booking page</Link></Button>
                </div>
              </>}
            {(details.state === 'Joined' || details.state === 'PendingVerification') &&
              <p className="form-hint">Keep this link private. Reopen the email to return after refreshing.</p>}
          </>}
  </main>
}

function PreferenceEditor({ details, editor, token, onClose }: {
  details: Signup
  editor: NonNullable<Signup['editor']>
  token: string
  onClose: (updated?: Signup) => Promise<void>
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const warning = useRef<HTMLHeadingElement>(null)
  const [confirmation, setConfirmation] = useState<{ offer: OfferToClose; preferences: Preferences }>()
  const { firstAllowedDate, lastAllowedDate, preferredStaffId, stylists } = editor
  const preferredUnavailable = preferredStaffId !== null && !stylists.some(stylist => stylist.id === preferredStaffId)
  const defaults = (date: string) => date < firstAllowedDate ? firstAllowedDate : date
  const save = useMutation({
    mutationFn: (preferences: Preferences) => api<PreferenceResult>('/api/public/waitlist-signups/preferences',
      { method: 'POST', body: json({ token, ...preferences }) }, false),
    onSuccess: (result, preferences) => {
      if (result.signup) return onClose(result.signup)
      else setConfirmation({ offer: result.offerToClose, preferences })
    },
  })
  useEffect(() => {
    if (confirmation) warning.current?.focus()
    else heading.current?.focus()
  }, [confirmation])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (save.isPending || confirmation) return
    const fields = new FormData(event.currentTarget)
    const stylist = String(fields.get('preferredStaffId') ?? '')
    save.mutate({
      from: String(fields.get('from')),
      to: String(fields.get('to')),
      earliest: `${fields.get('earliest')}:00`,
      latest: `${fields.get('latest')}:00`,
      preferredStaffId: stylist === 'any' ? null : stylist,
    })
  }

  return <section className="public-waitlist-preferences waitlist-preferences-editor" aria-labelledby="edit-waitlist-heading">
    <h2 id="edit-waitlist-heading" tabIndex={-1} ref={heading}>Edit waitlist preferences</h2>
    <p><strong>{details.serviceName}</strong> · {details.salonName}</p>
    <form className="form-stack" onSubmit={submit} aria-busy={save.isPending}>
      <fieldset className="form-stack" hidden={Boolean(confirmation)} disabled={save.isPending || Boolean(confirmation)}>
        <Field label="Preferred stylist">
          <select name="preferredStaffId" defaultValue={preferredUnavailable ? '' : preferredStaffId ?? 'any'} required>
            {preferredUnavailable && <option value="" disabled>{details.staffName} · unavailable</option>}
            <option value="any">Any available specialist</option>
            {stylists.map(stylist => <option key={stylist.id} value={stylist.id}>{stylist.name}</option>)}
          </select>
        </Field>
        <div className="form-grid">
          <Field label="First acceptable date"><input type="date" name="from" min={firstAllowedDate} max={lastAllowedDate} defaultValue={defaults(details.from)} required/></Field>
          <Field label="Last acceptable date"><input type="date" name="to" min={firstAllowedDate} max={lastAllowedDate} defaultValue={defaults(details.to)} required/></Field>
        </div>
        <div className="form-grid">
          <Field label="Earliest start (SAST)"><input type="time" name="earliest" defaultValue={details.earliest.slice(0, 5)} required/></Field>
          <Field label="Latest finish (SAST)"><input type="time" name="latest" defaultValue={details.latest.slice(0, 5)} required/></Field>
        </div>
      </fieldset>
      {confirmation && <div className="waitlist-preferences-confirmation">
        <h3 ref={warning} tabIndex={-1} aria-describedby="waitlist-offer-consequence">Saving will close this offer</h3>
        <div id="waitlist-offer-consequence">
          <p><strong>{longDate(confirmation.offer.start)}</strong></p>
          <p>{time(confirmation.offer.start)}–{time(confirmation.offer.end)} SAST · {confirmation.offer.staffName}</p>
          <p>This appointment falls outside your new preferences. You’ll keep your place on the waitlist.</p>
        </div>
      </div>}
      {save.error && <ErrorState error={save.error}/>}
      <div className="public-waitlist-actions">
        {confirmation ? <>
          <Button type="button" disabled={save.isPending} onClick={() => save.mutate({
            ...confirmation.preferences, confirmCloseOfferId: confirmation.offer.id,
          })}>{save.isPending ? 'Saving…' : 'Save and close offer'}</Button>
          <Button type="button" variant="secondary" disabled={save.isPending} onClick={() => {
            save.reset()
            setConfirmation(undefined)
          }}>Back to editing</Button>
        </> : <>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save preferences'}</Button>
          <Button type="button" variant="secondary" disabled={save.isPending} onClick={() => onClose()}>Cancel</Button>
        </>}
      </div>
    </form>
  </section>
}
