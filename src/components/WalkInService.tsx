import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { UserRoundPlus } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { money, time } from '../lib/format'
import type { Customer, Service, Slot, Staff } from '../lib/types'
import { Button, ErrorState, Field, Loading, Modal } from './ui'
import './WalkInService.css'

const endpoint = '/api/salon/appointments/walk-ins'
const newClient = 'new-client'
const slotKey = (slot: Slot) => `${slot.staffId}/${slot.start}`

interface WalkInClientSelection {
  requestId: string
  serviceId: string
  customerId: string | null
  newClient: { name: string; mobile: string; consent: boolean } | null
}

type WalkInSubmission = WalkInClientSelection & (
  { mode: 'book'; staffId: string; start: string } |
  { mode: 'queue'; preferredStaffId: string | null }
)

export function WalkInService({ salonSlug, onBooked, onJoined, queueOnly = false }: {
  salonSlug: string
  onBooked: (reference: string) => void
  onJoined: () => void
  queueOnly?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [requestId, setRequestId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [client, setClient] = useState('')
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [consent, setConsent] = useState(false)
  const [selectedTime, setSelectedTime] = useState('')
  const [joining, setJoining] = useState(queueOnly)
  const [preferredStaffId, setPreferredStaffId] = useState('')
  const savedVisit = useRef<{ reference?: string } | null>(null)

  const services = useQuery({
    queryKey: ['services', salonSlug],
    queryFn: ({ signal }) => api<Service[]>('/api/salon/services', { signal }),
    enabled: open,
    select: rows => rows.filter(service => service.active),
  })
  const customers = useQuery({
    queryKey: ['customers', salonSlug],
    queryFn: ({ signal }) => api<Customer[]>('/api/salon/customers', { signal }),
    enabled: open,
  })
  const availability = useQuery({
    queryKey: ['walk-in-availability', salonSlug, serviceId],
    queryFn: ({ signal }) => api<Slot[]>(`${endpoint}/availability?serviceId=${encodeURIComponent(serviceId)}`, { signal }),
    enabled: open && !!serviceId && !joining,
    staleTime: 0,
    refetchInterval: 30_000,
  })
  const staff = useQuery({
    queryKey: ['staff', salonSlug],
    queryFn: ({ signal }) => api<Staff[]>('/api/salon/staff', { signal }),
    enabled: open && joining,
  })
  const slot = availability.data?.find(row => slotKey(row) === selectedTime)
  const service = services.data?.find(row => row.id === serviceId)
  const selectedClient = customers.data?.find(row => row.id === client)
  const validClient = client === newClient
    ? !!name.trim() && !!mobile.trim() && consent
    : !!selectedClient
  const canBook = service && slot && validClient && !availability.isFetching && !availability.error
  const qualifiedStaff = staff.data?.filter(person => person.active && person.serviceIds.includes(serviceId))
  const unavailablePreference = !!preferredStaffId && !qualifiedStaff?.some(person => person.id === preferredStaffId)
  const canJoin = service && validClient && !staff.error && qualifiedStaff?.length && !unavailablePreference
  const canSubmit = joining ? canJoin : canBook

  const booking = useMutation({
    mutationFn: async ({ mode, ...input }: WalkInSubmission) => {
      if (mode === 'queue') {
        await api<string>(`${endpoint}/queue`, { method: 'POST', body: json(input) })
        return {}
      }
      return api<{ reference: string }>(endpoint, { method: 'POST', body: json(input) })
    },
    onSuccess: result => {
      savedVisit.current = result
      setOpen(false)
    },
    onError: (error, input) => {
      if (error instanceof ApiError && error.status === 409) {
        setSelectedTime('')
        if (input.mode === 'book') void availability.refetch()
        else void staff.refetch()
        void customers.refetch()
      }
    },
  })
  const uncertain = booking.error && (!(booking.error instanceof ApiError) || booking.error.status >= 500)

  function changeOpen(next: boolean) {
    if (booking.isPending) return
    if (next) {
      setRequestId(crypto.randomUUID())
      setServiceId('')
      setClient('')
      setName('')
      setMobile('')
      setConsent(false)
      setSelectedTime('')
      setJoining(queueOnly)
      setPreferredStaffId('')
      booking.reset()
    }
    setOpen(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (booking.isPending) return
    if (uncertain && booking.variables) {
      booking.mutate(booking.variables)
    } else if (canSubmit) {
      const selection = {
        requestId, serviceId,
        customerId: client === newClient ? null : client,
        newClient: client === newClient ? { name, mobile, consent } : null,
      }
      if (joining) booking.mutate({ ...selection, mode: 'queue', preferredStaffId: preferredStaffId || null })
      else if (slot) booking.mutate({ ...selection, mode: 'book', staffId: slot.staffId, start: slot.start })
    }
  }

  return <Modal open={open} onOpenChange={changeOpen}
    title={joining ? 'Join walk-in queue' : 'Add walk-in'}
    description={joining ? 'Record the client’s arrival while they wait for an opening today.' : 'Book today’s service and check the client in.'}
    className="walk-in-service-dialog"
    trigger={<Button variant="secondary"><UserRoundPlus size={17}/>{queueOnly ? 'Join queue' : 'Add walk-in'}</Button>}
    onCloseAutoFocus={event => {
      const saved = savedVisit.current
      if (!saved) return
      event.preventDefault()
      savedVisit.current = null
      if (saved.reference) onBooked(saved.reference)
      else onJoined()
    }}>
    {services.isPending || customers.isPending ? <Loading label="Loading services and clients…"/> :
      services.error || customers.error ? <ErrorState error={services.error || customers.error}
        retry={() => { void services.refetch(); void customers.refetch() }}/> :
      !services.data?.length ? <p className="form-hint">Add an active service before booking a walk-in.</p> :
      <form className="walk-in-service-form" onSubmit={submit}>
        <fieldset disabled={booking.isPending || !!uncertain} className="walk-in-service-fields">
          <Field label="Service" hint={service && `${service.durationMinutes} min · ${money(service.price)}`}>
            <select value={serviceId} onChange={event => {
              setServiceId(event.target.value)
              setSelectedTime('')
              setPreferredStaffId('')
              booking.reset()
            }} required>
              <option value="">Choose a service</option>
              {services.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </Field>
          <div className="walk-in-client-picker">
            <Field label="Client" hint={selectedClient && `${selectedClient.name} · ${selectedClient.mobile}`}>
              <select value={client} onChange={event => { setClient(event.target.value); booking.reset() }} required>
                <option value="">Choose a client</option>
                <option value={newClient}>Add a new client</option>
                {customers.data?.map(item => <option key={item.id} value={item.id}>{item.name} · {item.mobile}</option>)}
              </select>
            </Field>
          </div>
          {client === newClient && <div className="walk-in-client-fields">
            <Field label="Full name">
              <input value={name} autoComplete="off" maxLength={100} required
                onChange={event => { setName(event.target.value); booking.reset() }}/>
            </Field>
            <Field label="Mobile number">
              <input type="tel" value={mobile} autoComplete="off" placeholder="082 123 4567" maxLength={32} required
                onChange={event => { setMobile(event.target.value); booking.reset() }}/>
            </Field>
            <label className="checkbox-label walk-in-consent">
              <input type="checkbox" checked={consent} required
                onChange={event => { setConsent(event.target.checked); booking.reset() }}/>
              {joining
                ? 'The client agrees to the salon storing their contact details for this walk-in.'
                : 'The client agrees to the salon storing their contact details for this booking.'}
            </label>
          </div>}
          {service && joining && (staff.isPending ? <Loading label="Loading team members…"/> :
            staff.error ? <ErrorState error={staff.error} retry={() => void staff.refetch()}/> :
            qualifiedStaff?.length ? <Field label="Preferred stylist"
              hint={unavailablePreference ? 'Choose another stylist or Any qualified stylist.' : undefined}>
              <select value={preferredStaffId} onChange={event => { setPreferredStaffId(event.target.value); booking.reset() }}>
                <option value="">Any qualified stylist</option>
                {unavailablePreference && <option value={preferredStaffId} disabled>Preferred stylist unavailable</option>}
                {qualifiedStaff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field> : <p className="form-hint">No active team member offers this service.</p>)}
          {service && !joining && !uncertain && <fieldset className="walk-in-times">
            <legend>Earliest times today <span>SAST</span></legend>
            {availability.isPending ? <Loading label="Looking for times…"/> :
              availability.error ? <ErrorState error={availability.error} retry={() => void availability.refetch()}/> :
              !availability.data?.length ? <p className="form-hint" role="status">No more times for this service today. Use Wait for an opening if the client can stay.</p> :
              <div className="walk-in-time-list">{availability.data.map(row => <label key={slotKey(row)}>
                <input type="radio" name="walk-in-time" value={slotKey(row)} checked={selectedTime === slotKey(row)}
                  onChange={() => { setSelectedTime(slotKey(row)); booking.reset() }}/>
                <span>{row.staffName}</span>
                <strong>{time(row.start)}</strong>
              </label>)}</div>}
            {selectedTime && !slot && availability.isSuccess && !booking.isPending &&
              <p className="form-hint" role="status">That time has changed. Choose another slot.</p>}
          </fieldset>}
        </fieldset>
        {booking.error && <ErrorState error={uncertain
          ? new Error(joining ? 'The queue entry could not be confirmed. Retry to recover it.' : 'The check-in could not be confirmed. Retry to recover this booking.')
          : booking.error}/>}
        <div className="form-actions">
          {!queueOnly && service && !uncertain && <Button variant="secondary" type="button" disabled={booking.isPending}
            onClick={() => { setJoining(!joining); booking.reset() }}>
            {joining ? 'Choose a time' : 'Wait for an opening'}
          </Button>}
          <Button type="submit" disabled={(!canSubmit && !uncertain) || booking.isPending}>
            {booking.isPending ? 'Saving…' : joining ? uncertain ? 'Retry joining' : 'Join queue' : uncertain ? 'Retry check-in' : 'Book and check in'}
          </Button>
        </div>
      </form>}
  </Modal>
}
