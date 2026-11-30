import { useEffect, useRef, useState } from 'react'
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, ApiError, json } from '../lib/api'
import { dateKey, longDate, money, shiftDate, time, today } from '../lib/format'
import type { Slot, Status } from '../lib/types'
import { useSalon } from '../pages/Booking'
import { Badge, Button, ErrorState, Field, Loading } from './ui'

export interface NextAppointment {
  id: string
  reference: string
  serviceName: string
  staffName: string
  start: string
  status: Status
}

export interface RebookDetails {
  serviceId: string
  staffId: string
  bookingEmail: string | null
  nextVisit: NextAppointment | null
}

interface RebookInput {
  requestId: string
  serviceId: string
  staffId: string
  start: string
  email: string | null
  consent: boolean
}

interface FormProps {
  appointmentId: string
  salonSlug: string
  details: RebookDetails
  open: boolean
  onCancel: () => void
  onBooked: (visit: NextAppointment) => void | Promise<void>
  dueServiceName?: string
}

const weeks = [4, 6, 8]
const slotKey = (slot: Slot) => `${slot.start}/${slot.staffId}`
const rebookKey = (appointmentId: string) => ['rebook', appointmentId]

export function NextVisitForm({ appointmentId, salonSlug, details, open, onCancel, onBooked, dueServiceName }: FormProps) {
  const cache = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const salon = useSalon(salonSlug)
  const [serviceId, setService] = useState(details.serviceId)
  const [staffId, setStaff] = useState(details.staffId)
  const [date, setDate] = useState(() => dueServiceName ? today() : shiftDate(today(), 42))
  const [choice, setChoice] = useState('')
  const [email, setEmail] = useState(details.bookingEmail ?? '')
  const [consent, setConsent] = useState(false)
  const service = salon.data?.services.find(item => item.id === serviceId)
  const stylists = (salon.data?.staff ?? []).filter(person => person.serviceIds.includes(serviceId))
  const stylist = stylists.find(person => person.id === staffId)
  const preferredStaff = stylist?.id ?? ''
  const minDate = today()
  const maxDate = shiftDate(minDate, 90)
  const validDate = date >= minDate && date <= maxDate
  const slots = useQuery({
    queryKey: ['slots', salonSlug, serviceId, preferredStaff, date],
    queryFn: ({ signal }) => {
      const search = new URLSearchParams({ serviceId, date })
      if (preferredStaff) search.set('staffId', preferredStaff)
      return api<Slot[]>(`/api/public/salons/${encodeURIComponent(salonSlug)}/availability?${search}`, { signal }, false)
    },
    enabled: open && !!service && validDate && stylists.length > 0,
  })
  const selected = slots.data?.find(slot => slotKey(slot) === choice)
  const mutation = useMutation({
    mutationKey: rebookKey(appointmentId),
    mutationFn: (input: RebookInput) => api<NextAppointment>(dueServiceName
      ? `/api/salon/customers/due-for-rebooking/${appointmentId}/book`
      : `/api/salon/appointments/${appointmentId}/checkout/next-visit`, { method: 'POST', body: json(input) }),
    onSuccess: onBooked,
    onError: error => {
      if (error instanceof ApiError && error.status === 409) {
        setChoice('')
        void slots.refetch()
        void cache.invalidateQueries({ queryKey: ['checkout', appointmentId] })
        void cache.invalidateQueries({ queryKey: ['due-rebookings'] })
      }
    },
  })
  const uncertain = mutation.error && (!(mutation.error instanceof ApiError) || mutation.error.status >= 500)
  const locked = mutation.isPending || !!uncertain
  useEffect(() => { if (open && !dueServiceName) heading.current?.focus() }, [open, dueServiceName])

  function changeSlotCriteria(action: () => void) {
    action()
    setChoice('')
    mutation.reset()
  }

  return <form className="next-visit-form" onSubmit={event => {
    event.preventDefault()
    if (!selected || !service || !consent || locked || !validDate || slots.isFetching || slots.error) return
    mutation.mutate({ requestId: crypto.randomUUID(), serviceId, staffId: selected.staffId, start: selected.start,
      email: email.trim() || null, consent })
  }}>
    {!dueServiceName && <h4 ref={heading} tabIndex={-1}>Booking details</h4>}
    {salon.isPending ? <Loading label="Loading booking options…"/> : salon.error ?
      <ErrorState error={salon.error} retry={() => void salon.refetch()}/> : <>
        <fieldset className="form-stack" disabled={locked}>
          <div className="form-grid next-visit-fields">
            {dueServiceName ? <dl className="field next-visit-service">
              <dt>Service</dt>
              <dd><strong>{service?.name ?? dueServiceName}</strong></dd>
              <dd className="form-hint">{service ? money(service.price) : 'This service is no longer available.'}</dd>
            </dl> : <Field label="Service" hint={service ? money(service.price) : salon.data.services.length > 0 ? 'Choose an active service for the next visit.' : undefined}>
              <select required value={service?.id ?? ''} onChange={event => changeSlotCriteria(() => setService(event.target.value))}>
                <option value="" disabled>{salon.data.services.length ? 'Choose service' : 'No services available'}</option>
                {salon.data.services.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>}
            <Field label="Stylist">
              <select disabled={!service || stylists.length === 0} value={preferredStaff}
                onChange={event => changeSlotCriteria(() => setStaff(event.target.value))}>
                <option value="">Any available stylist</option>
                {stylists.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field>
          </div>
          <div className="next-visit-shortcuts" role="group" aria-label="Suggested intervals">
            {weeks.map(week => {
              const day = shiftDate(minDate, week * 7)
              return <Button key={week} type="button" variant="secondary" size="sm" aria-pressed={date === day}
                onClick={() => changeSlotCriteria(() => setDate(day))}>In {week} weeks</Button>
            })}
          </div>
          <div className="form-grid next-visit-fields">
            <Field label="Appointment date"><input type="date" required min={minDate} max={maxDate} value={date}
              onChange={event => changeSlotCriteria(() => setDate(event.target.value))}/></Field>
            <Field label="Available time (SAST)">
              <select required value={selected ? choice : ''} disabled={!service || slots.isFetching || !slots.data?.length || !validDate}
                onChange={event => { setChoice(event.target.value); mutation.reset() }}>
                <option value="">{slots.isFetching ? 'Finding times…' : 'Choose a time'}</option>
                {slots.data?.map(slot => <option key={slotKey(slot)} value={slotKey(slot)}>
                  {time(slot.start)}{preferredStaff ? '' : ` · ${slot.staffName}`}
                </option>)}
              </select>
            </Field>
          </div>
          {service && !stylists.length && <p className="form-hint">No active stylists offer this service.{!dueServiceName && ' Choose another service.'}</p>}
          {selected && !preferredStaff && <p className="form-hint">Selected stylist {selected.staffName}</p>}
          {slots.error && <ErrorState error={slots.error} retry={() => void slots.refetch()}/>}
          {slots.data?.length === 0 && !slots.isFetching && <p className="form-hint" role="status">No times available. Try another date or stylist.</p>}
          <Field label="Booking email (optional)" hint="Used for this visit’s confirmation and reminder when enabled.">
            <input type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)}/>
          </Field>
          <label className="checkbox-label">
            <input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)}/>
            <span>The client agreed to this appointment and use of their contact details for this booking.</span>
          </label>
        </fieldset>
        {mutation.error && <ErrorState error={mutation.error}/>}
        {uncertain && <p className="form-hint">The booking may have been saved. Retry this same request to check the result.</p>}
        <div className="next-visit-actions">
          {uncertain && mutation.variables ?
            <Button type="button" onClick={() => mutation.mutate(mutation.variables)}>Retry booking request</Button> :
            <Button type="submit" disabled={locked || !selected || !consent || slots.isFetching || !!slots.error}>
              {mutation.isPending ? 'Confirming…' : 'Confirm next visit'}
            </Button>}
          <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={onCancel}>Close booking form</Button>
        </div>
      </>}
    {!salon.data && <Button type="button" variant="ghost" onClick={onCancel}>Close booking form</Button>}
  </form>
}

export function NextVisitBooking({ appointmentId, salonSlug, details, onBooked }: Omit<FormProps, 'open' | 'onCancel' | 'dueServiceName'>) {
  const [panel, setPanel] = useState<'closed' | 'open' | 'hidden'>('closed')
  const open = panel === 'open'
  const pending = useIsMutating({ mutationKey: rebookKey(appointmentId) }) > 0
  const heading = useRef<HTMLHeadingElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const visit = details.nextVisit
  const canBook = !visit || visit.status === 'Cancelled' || visit.status === 'NoShow'

  return <section className="next-visit" aria-labelledby="next-visit-heading">
    <h3 id="next-visit-heading" ref={heading} tabIndex={-1}>Next visit</h3>
    {visit && <div className="next-visit-saved">
      <p><strong>{visit.serviceName}</strong> <Badge status={visit.status}/></p>
      <p>{longDate(visit.start)} at {time(visit.start)} SAST · {visit.staffName}</p>
      <p className="form-hint">{visit.reference}</p>
      <Button asChild variant="secondary">
        <Link to={`/app/appointments?date=${dateKey(visit.start)}&appointment=${visit.id}`}>View next visit</Link>
      </Button>
    </div>}
    {canBook && <>
      <Button ref={trigger} type="button" variant="secondary" aria-expanded={open} aria-controls="next-visit-booking"
        disabled={pending} onClick={() => setPanel(open ? 'hidden' : 'open')}>
        <CalendarPlus size={16}/>{open ? 'Hide booking options' : visit ? 'Book a replacement visit' : 'Book next visit'}
      </Button>
      <div id="next-visit-booking" hidden={!open}>
        {panel !== 'closed' && <NextVisitForm appointmentId={appointmentId} salonSlug={salonSlug} details={details} open={open}
          onCancel={() => { setPanel('hidden'); trigger.current?.focus() }}
          onBooked={async next => { await onBooked(next); setPanel('closed'); heading.current?.focus() }}/>}
      </div>
    </>}
  </section>
}
