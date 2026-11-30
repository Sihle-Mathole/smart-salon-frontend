import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Plus, Search } from 'lucide-react'
import { api, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dateKey, longDate, money, shiftDate, time, today } from '../lib/format'
import type { Service, Slot, Staff } from '../lib/types'
import { Badge, Button, Empty, ErrorState, Field, FormActions, Loading, PageHeading } from '../components/ui'

interface Offer { id: string; staffName: string; start: string; end: string; price: number; expiresAt: string; state: string; delivery: string; automatic?: boolean }
interface Entry { id: string; name: string; mobile: string; email: string; serviceId: string; serviceName: string; preferredStaffId: string | null; preferredStaffName: string | null; from: string; to: string; earliest: string; latest: string; createdAt: string; state: string; offer: Offer | null }
interface Preferences { enabled: boolean; offerMinutes: number; automationEnabled?: boolean }
const path = '/api/salon/waitlist'
const errorOf = (value: unknown) => value instanceof Error ? value : new Error('Unable to connect. Please try again.')

export default function Waitlist() {
  const session = useAuth()!
  const [editing, setEditing] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Active')
  const [message, setMessage] = useState('')
  const cache = useQueryClient()
  const list = useQuery({ queryKey: ['waitlist'], queryFn: () => api<Entry[]>(path), refetchInterval: 30000 })
  const settings = useQuery({ queryKey: ['waitlist-settings'], queryFn: () => api<Preferences>(path + '/settings') })
  const selected = list.data?.find(x => x.id === editing)
  useEffect(() => {
    if (editing) { const heading = document.querySelector<HTMLHeadingElement>('.waitlist-editor h2'); heading?.focus() }
  }, [editing])
  const rows = (list.data ?? []).filter(x => (filter === 'All' || filter === 'Active' ? filter === 'All' || ['Waiting', 'Offered'].includes(x.state) : x.state === filter) && `${x.name} ${x.mobile} ${x.email} ${x.serviceName}`.toLowerCase().includes(search.toLowerCase()))
  function saved(text: string) { setEditing(null); setMessage(text); void cache.invalidateQueries({ queryKey: ['waitlist'] }) }
  return <><PageHeading title="A place on the waitlist." description="Keep client preferences close. Send an appointment offer when a suitable time opens." action={<Button disabled={!settings.data?.enabled} onClick={() => { setEditing('new'); setMessage('') }}><Plus size={17}/>Add to waitlist</Button>}/>
    {message && <p className="success-message" role="status"><Check size={18}/>{message}</p>}
    {settings.error && <ErrorState error={settings.error} retry={() => void settings.refetch()}/>}
    {settings.data && !settings.data.enabled && <p className="waitlist-notice" role="status">The waitlist is paused. Existing offers have been withdrawn. You can still review or remove requests.</p>}
    {session.role === 'Owner' && <details className="waitlist-settings"><summary>Waitlist settings<ChevronDown size={17} aria-hidden="true"/></summary>{settings.data && <PreferencesForm key={`${settings.data.enabled}-${settings.data.offerMinutes}-${settings.data.automationEnabled}`} initial={settings.data} onEdit={() => setMessage('')} onSaved={() => setMessage('Waitlist settings saved.')}/>}</details>}
    {editing === 'new' ? <section className="panel waitlist-editor" aria-labelledby="waitlist-add-title"><h2 id="waitlist-add-title" tabIndex={-1}>Add a client request</h2><AddRequest onSaved={() => saved('Client added to the waitlist. An email is sent only when a suitable appointment is offered.')} onBack={() => setEditing(null)}/></section> : selected ? <RequestDetails key={selected.id} entry={selected} enabled={!!settings.data?.enabled} onBack={() => setEditing(null)} onSaved={saved}/> : <>
      <div className="list-toolbar"><label className="search-input"><Search size={17}/><input aria-label="Search waitlist" placeholder="Find a client or service…" value={search} onChange={e => setSearch(e.target.value)}/></label><Field label="Show requests"><select value={filter} onChange={e => setFilter(e.target.value)}>{['Active', 'Waiting', 'Offered', 'Booked', 'Removed', 'All'].map(x => <option key={x}>{x}</option>)}</select></Field></div>
      <section className="panel">{list.isPending ? <Loading label="Loading the waitlist…"/> : list.error ? <ErrorState error={list.error} retry={() => void list.refetch()}/> : rows.length === 0 ? <Empty title={search || filter !== 'Active' ? 'No matching requests' : 'Room for the next client'} description={search || filter !== 'Active' ? 'Try another name or change the request filter.' : 'Add a client who would like an appointment when their preferred time becomes available.'}/> : <div className="waitlist-list">{rows.map(e => <article key={e.id} className="waitlist-row"><div><h2>{e.name}</h2><p>{e.serviceName} · {e.preferredStaffName ?? 'Any suitable stylist'}</p><small>{longDate(e.from + 'T12:00:00+02:00')} – {longDate(e.to + 'T12:00:00+02:00')}<br/>{e.earliest.slice(0, 5)}–{e.latest.slice(0, 5)} SAST</small></div><div className="waitlist-row-end"><Badge status={e.state}/>{e.offer?.state === 'Declined' && <small>Offer declined</small>}{e.offer?.state === 'Pending' && <small>{e.offer.automatic ? 'Automatic offer · ' : ''}{e.offer.delivery}</small>}<Button variant="secondary" onClick={() => { setEditing(e.id); setMessage('') }} aria-label={`Review request for ${e.name}`}>Review request<ArrowRight size={16}/></Button></div></article>)}</div>}</section>
      <p className="form-hint">Requests appear in the order they were added. Only your salon owner and reception team can see contact details. Offers do not reserve appointments.</p>
    </>}
  </>
}

function AddRequest({ onSaved, onBack }: { onSaved: () => void; onBack: () => void }) {
  const services = useQuery({ queryKey: ['services'], queryFn: () => api<Service[]>('/api/salon/services') })
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api<Staff[]>('/api/salon/staff') })
  const [values, setValues] = useState({ name: '', mobile: '', email: '', serviceId: '', preferredStaffId: '', from: today(), to: shiftDate(today(), 7), earliest: '09:00', latest: '18:00', consent: false })
  const mutation = useMutation({ mutationFn: () => api(path, { method: 'POST', body: json({ ...values, preferredStaffId: values.preferredStaffId || null }) }), onSuccess: onSaved })
  const update = (key: keyof typeof values, value: string | boolean) => { mutation.reset(); setValues(v => ({ ...v, [key]: value })) }
  if (services.isPending || staff.isPending) return <Loading/>
  if (services.error || staff.error) return <ErrorState error={services.error ?? staff.error} retry={() => { void services.refetch(); void staff.refetch() }}/>
  return <form className="form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}>
    <div className="form-grid"><Field label="Client name"><input required maxLength={100} autoComplete="name" value={values.name} onChange={e => update('name', e.target.value)}/></Field><Field label="Mobile number"><input required type="tel" autoComplete="tel" value={values.mobile} onChange={e => update('mobile', e.target.value)}/></Field></div>
    <Field label="Email address" hint="Appointment offers go to this address. Confirm it with the client."><input required type="email" maxLength={254} autoComplete="email" value={values.email} onChange={e => update('email', e.target.value)}/></Field>
    <div className="form-grid"><Field label="Requested service"><select required value={values.serviceId} onChange={e => { setValues(v => ({ ...v, serviceId: e.target.value, preferredStaffId: '' })); mutation.reset() }}><option value="">Choose a service</option>{services.data.filter(x => x.active).map(s => <option key={s.id} value={s.id}>{s.name} · {money(s.price)}</option>)}</select></Field><Field label="Preferred stylist"><select value={values.preferredStaffId} onChange={e => update('preferredStaffId', e.target.value)}><option value="">Any suitable stylist</option>{staff.data.filter(x => x.active && x.serviceIds.includes(values.serviceId)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field></div>
    <div className="form-grid"><Field label="From date"><input required type="date" min={today()} max={shiftDate(today(), 90)} value={values.from} onChange={e => update('from', e.target.value)}/></Field><Field label="Until date"><input required type="date" min={values.from} max={shiftDate(today(), 90)} value={values.to} onChange={e => update('to', e.target.value)}/></Field></div>
    <div className="form-grid"><Field label="Earliest start (SAST)"><input required type="time" value={values.earliest} onChange={e => update('earliest', e.target.value)}/></Field><Field label="Latest finish (SAST)"><input required type="time" min={values.earliest} value={values.latest} onChange={e => update('latest', e.target.value)}/></Field></div>
    <label className="checkbox-label"><input required type="checkbox" checked={values.consent} onChange={e => update('consent', e.target.checked)}/><span>The client agrees to their details being stored for this waitlist request and to receiving appointment offers by email.</span></label>
    <p className="form-hint">This does not opt the client into feedback or marketing emails.</p>{mutation.error && <ErrorState error={mutation.error}/>}<div className="manage-actions"><Button type="button" variant="secondary" onClick={onBack} disabled={mutation.isPending}>Back to waitlist</Button><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Adding…' : 'Add client request'}</Button></div>
  </form>
}

function RequestDetails({ entry: e, enabled, onBack, onSaved }: { entry: Entry; enabled: boolean; onBack: () => void; onSaved: (text: string) => void }) {
  const [date, setDate] = useState(e.from > today() ? e.from : today())
  const [slot, setSlot] = useState<Slot | null>(null)
  const [remove, setRemove] = useState(false)
  const active = ['Waiting', 'Offered'].includes(e.state)
  const slots = useQuery({ queryKey: ['waitlist-slots', e.id, date], queryFn: ({ signal }) => api<Slot[]>(`${path}/${e.id}/availability?date=${date}`, { signal }), enabled: active && enabled && !!date })
  const mutation = useMutation({ mutationFn: async (action: 'offer' | 'remove' | 'withdraw') => {
    if (action === 'offer') { if (!slot) throw new Error('Choose an available time.'); await api(`${path}/${e.id}/offers`, { method: 'POST', body: json({ staffId: slot.staffId, start: slot.start }) }) }
    else await api(`${path}/${e.id}${action === 'withdraw' ? '/withdraw' : ''}`, { method: action === 'remove' ? 'DELETE' : 'POST' })
    return action
  }, onSuccess: action => onSaved(action === 'offer' ? 'Offer queued for email delivery. This time is not reserved.' : action === 'remove' ? 'Client removed from the waitlist. Any open offer has been withdrawn.' : 'Offer withdrawn. The client remains on the waitlist.'), onError: () => { setSlot(null); void slots.refetch() } })
  return <section className="panel waitlist-editor"><Button variant="ghost" onClick={onBack}><ArrowLeft size={16}/>Back to waitlist</Button><div className="waitlist-detail-head"><h2 tabIndex={-1}>{e.name}</h2><Badge status={e.state}/></div><div className="waitlist-detail-grid"><div className="waitlist-contact"><h3>{e.serviceName}</h3><p>{e.preferredStaffName ?? 'Any suitable stylist'}</p><p>{longDate(e.from + 'T12:00:00+02:00')} – {longDate(e.to + 'T12:00:00+02:00')}<br/>{e.earliest.slice(0, 5)}–{e.latest.slice(0, 5)} SAST</p><a href={`tel:${e.mobile}`}>{e.mobile}</a><a href={`mailto:${e.email}`}>{e.email}</a>
      {e.offer && <div className="waitlist-offer-summary">
        <h3>{e.offer.automatic ? 'Automatic offer' : 'Latest offer'}</h3>
        <p>{longDate(e.offer.start)} · {time(e.offer.start)} SAST<br/>{e.offer.staffName} · {money(e.offer.price)}</p>
        {e.offer.state === 'Declined' ? <>
          <p><strong>Client declined this time</strong></p>
          <small>Email delivery · {e.offer.delivery}</small>
        </> : <p>{e.offer.state} · {e.offer.delivery}</p>}
        {e.offer.state === 'Declined' && (e.offer.automatic
          ? <p className="form-hint">Automatic matching checks for the next eligible client while this time is free.</p>
          : dateKey(e.offer.start) >= today() &&
            <Button asChild variant="secondary"><Link to={`/app/calendar?date=${dateKey(e.offer.start)}`}>Open day in calendar</Link></Button>)}
        {e.offer.state === 'Pending' && <>
          {e.offer.automatic && <p className="form-hint">If this offer expires or the client declines, matching can offer the time to the next eligible client. Withdrawing or replacing it stops that sequence.</p>}
          <small>Closes {longDate(e.offer.expiresAt)} at {time(e.offer.expiresAt)} SAST.</small>
          {e.state === 'Offered' && <Button disabled={mutation.isPending} variant="secondary" onClick={() => mutation.mutate('withdraw')}>Withdraw offer</Button>}
        </>}
      </div>}
      {active && !remove && <Button variant="ghost" disabled={mutation.isPending} onClick={() => setRemove(true)}>Remove from waitlist</Button>}
      {remove && <div className="waitlist-remove"><p>Remove this request and close any open offer? Existing appointments stay in the diary.</p><div className="manage-actions"><Button variant="secondary" disabled={mutation.isPending} onClick={() => setRemove(false)}>Keep request</Button><Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate('remove')}>Yes, remove request</Button></div></div>}
    </div><div className="form-stack"><h3>{active ? 'Choose an appointment to offer' : 'Request closed'}</h3>{active && enabled ? <><p className="form-hint">Choose a time that fits the client's preferences. Sending a replacement offer closes the previous link. The client still needs to accept.</p><Field label="Offer date"><input required type="date" min={e.from > today() ? e.from : today()} max={e.to} value={date} onChange={event => { setDate(event.target.value); setSlot(null); mutation.reset() }}/></Field>{slots.isPending ? <Loading label="Checking available times…"/> : slots.error ? <ErrorState error={slots.error} retry={() => void slots.refetch()}/> : !slots.data?.length ? <Empty title="No matching times" description="Try another day in the client's date range. Only times that fit the service, stylist and working hours appear."/> : <div className="time-slots waitlist-slots" role="group" aria-label="Available offer times">{slots.data.map(s => <button key={s.start + s.staffId} aria-pressed={slot?.start === s.start && slot.staffId === s.staffId} className={slot?.start === s.start && slot.staffId === s.staffId ? 'time-slot selected' : 'time-slot'} onClick={() => { setSlot(s); mutation.reset() }}>{time(s.start)} SAST<span>{s.staffName}</span></button>)}</div>}{slot && <p className="waitlist-notice" role="status">Offer {longDate(slot.start)} at {time(slot.start)} SAST with {slot.staffName}. The email will show the current service price.</p>}<Button disabled={!slot || mutation.isPending || slots.isFetching} onClick={() => mutation.mutate('offer')}>{mutation.isPending ? 'Queuing offer…' : e.offer ? 'Send new email offer' : 'Send email offer'}<ArrowRight size={16}/></Button></> : <p>{active ? 'The owner has paused offers. Contact the client or return to the waitlist.' : e.state === 'Booked' ? 'The client accepted an offer. Manage the appointment from the diary.' : 'This request has been removed.'}</p>}</div></div>{mutation.error && <ErrorState error={mutation.error}/>}</section>
}

function PreferencesForm({ initial, onEdit, onSaved }: { initial: Preferences; onEdit: () => void; onSaved: () => void }) {
  const [value, setValue] = useState({ ...initial, automationEnabled: !!initial.automationEnabled })
  const cache = useQueryClient()
  const mutation = useMutation({ mutationFn: () => api(path + '/settings', { method: 'PUT', body: json(value) }), onSuccess: () => { onSaved(); void cache.invalidateQueries({ queryKey: ['waitlist-settings'] }); void cache.invalidateQueries({ queryKey: ['waitlist'] }) } })
  function submit(e: FormEvent) { e.preventDefault(); mutation.mutate() }
  return <form className="form-stack" onSubmit={submit}><label className="checkbox-label"><input type="checkbox" checked={value.enabled} onChange={e => { onEdit(); mutation.reset(); setValue(v => ({ ...v, enabled: e.target.checked, automationEnabled: e.target.checked && v.automationEnabled })) }}/><span>Enable waitlist requests and email offers</span></label>
    <label className="checkbox-label"><input type="checkbox" disabled={!value.enabled || mutation.isPending} checked={value.automationEnabled} onChange={e => { onEdit(); mutation.reset(); setValue(v => ({ ...v, automationEnabled: e.target.checked })) }}/><span>Automatically offer cancelled and rescheduled times</span></label>
    <p className="form-hint">Applies to times freed after you enable it. The oldest eligible client receives an email first; when the offer expires, the next eligible client is offered the time. Offers do not reserve appointments.</p>
    {!value.automationEnabled && initial.automationEnabled && <p className="waitlist-notice">Saving will withdraw open automatic offers and stop their sequences. Manual offers stay available. Re-enabling applies to newly freed times.</p>}
    <Field label="Offer expiry (minutes)" hint="15–1440 minutes. An offer always closes before the appointment starts."><input required type="number" min={15} max={1440} value={value.offerMinutes} onChange={e => { onEdit(); mutation.reset(); setValue(v => ({ ...v, offerMinutes: Number(e.target.value) })) }}/></Field>{!value.enabled && <p className="form-hint">Saving will withdraw all open offers. Re-enabling will require new offers to be sent.</p>}{mutation.error && <ErrorState error={errorOf(mutation.error)}/ >}<FormActions pending={mutation.isPending}/></form>
}
