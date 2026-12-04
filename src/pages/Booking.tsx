import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, CalendarCheck2, Check, ChevronRight, Clock3, MapPin, Phone, Scissors, ShieldCheck, UserRound } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { dateKey, days, describeSalonHours, initials, longDate, money, shiftDate, time, today } from '../lib/format'
import type { Confirmation, Salon, Slot } from '../lib/types'
import { Brand } from '../components/Layout'
import { AppointmentPreparation } from '../components/AppointmentPreparation'
import { NextAvailableDates } from '../components/NextAvailableDates'
import { PublicWaitlistForm } from '../components/PublicWaitlistForm'
import type { BookingOpening } from '../components/OpeningSearch'
import { BookingClientPicker, type BookingClient } from '../components/BookingClientPicker'
import { RecurringPreview, RepeatOptions } from '../components/RecurringBooking'
import { bookRecurring, type RecurringVisit } from '../lib/recurring-booking'
import { Button, Empty, ErrorState, Field, FormActions, Loading } from '../components/ui'

const detailsSchema = z.object({ name: z.string().trim().min(2, 'Enter your full name.').max(100), mobile: z.string().transform(s => s.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^(?:0[6-8]\d{8}|\+27[6-8]\d{8})$/, 'Enter a South African mobile, such as 082 123 4567.')), email: z.union([z.email('Enter a valid email.'), z.literal('')]), consent: z.boolean().refine(v => v, 'Your consent is required to make this booking.'), followUpConsent: z.boolean() }).refine(v => !v.followUpConsent || !!v.email, { path: ['email'], message: 'Add an email address to receive your feedback email.' })
type Details = z.infer<typeof detailsSchema>
const blankDetails: Details = { name: '', mobile: '', email: '', consent: false, followUpConsent: false }
export function useSalon(slug: string) { return useQuery({ queryKey: ['public-salon', slug], queryFn: () => api<Salon>(`/api/public/salons/${encodeURIComponent(slug)}`, {}, false), enabled: !!slug }) }

export default function SalonProfile() {
  const { salonSlug = '' } = useParams(), navigate = useNavigate()
  const salon = useSalon(salonSlug)
  const [category, setCategory] = useState('All services')
  const [service, setService] = useState<string | null>(null)
  if (salon.isPending) return <Loading/>
  if (salon.error) return <div className="public-page"><PublicHeader/><ErrorState error={salon.error} retry={() => void salon.refetch()}/></div>
  const data = salon.data
  const categories = ['All services', ...new Set(data.services.map(s => s.category))]
  return <div className="public-page"><PublicHeader/>{import.meta.env.DEV && salonSlug === 'lumiere-studio' && <div className="public-demo">Fictional demo salon. This is a local product demonstration.</div>}<main className="salon-public"><section className="salon-hero"><div className="salon-hero-copy"><div className="salon-identity">{data.logoUrl ? <img src={data.logoUrl} alt="" className="salon-logo" referrerPolicy="no-referrer"/> : <span className="salon-logo-monogram">{initials(data.name)}</span>}</div><h1>{data.name}</h1><p>{data.description || 'Make a little time for yourself. Find your treatment and book a visit with our team.'}</p><div className="salon-contact">{data.address && <span><MapPin size={16}/>{data.address}</span>}<a href={`tel:${data.phone}`}><Phone size={16}/>{data.phone}</a></div></div><div className="salon-hero-note"><Scissors size={40} strokeWidth={1}/><h2>Good hair.<br/>Better days.</h2><p>Your next appointment,<br/>a few easy steps away.</p></div></section>
  {service ? <section className="public-booking-section"><Button variant="ghost" onClick={() => setService(null)}><ArrowLeft size={16}/>Back to services</Button><BookingWizard salonSlug={salonSlug} initialServiceId={service} onBooked={result => navigate(`/s/${salonSlug}/confirmation`, { state: result })}/></section> : <div className="public-columns"><section><div className="section-intro"><h2>A little care, your way.</h2><p>Choose a service. We'll find a time that fits.</p></div><div className="category-tabs" aria-label="Service categories">{categories.map(c => <button className={category === c ? 'active' : ''} onClick={() => setCategory(c)} key={c}>{c}</button>)}</div><div className="service-menu">{data.services.filter(s => category === 'All services' || s.category === category).map(s => <article key={s.id} className="service-menu-item">{s.imageUrl && <img src={s.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer"/>}<div><h3>{s.name}</h3><span className="service-category">{s.category}</span><p>{s.description}</p><span className="duration"><Clock3 size={13}/>{s.durationMinutes} min</span></div><div className="service-menu-price"><strong>{money(s.price)}</strong><Button variant="secondary" size="sm" onClick={() => setService(s.id)} aria-label={`Book ${s.name}`}>Book<ChevronRight size={15}/></Button></div></article>)}</div>{data.services.length === 0 && <Empty title="Something lovely is on its way" description="This salon is still setting up its services. Please call to arrange a visit."/>}</section><aside className="public-info"><h3>A space for you.</h3><p>Meet the people who make it happen.</p>{data.staff.map(s => <div className="public-person" key={s.id}><span className="avatar" style={{ background: s.color + '18', color: s.color }}>{initials(s.name)}</span><div><strong>{s.name}</strong><span>{s.title}</span></div></div>)}<div className="opening-hours"><h3>Regular opening hours</h3>{[1, 2, 3, 4, 5, 6, 0].map(day => { const h = data.hours.find(x => x.day === day); return <div key={day}><span>{days[day]}</span><span>{h ? `${h.open.slice(0, 5)} – ${h.close.slice(0, 5)}` : 'Closed'}</span></div> })}{data.hoursAdjustments && data.hoursAdjustments.length > 0 && <section className="public-hours-adjustments"><h3>Upcoming changes</h3><dl>{data.hoursAdjustments.map(change => <div key={change.date}><dt>{longDate(change.date)}</dt><dd>{describeSalonHours(change)}</dd></div>)}</dl></section>}<small>All times are South Africa Standard Time (SAST).</small></div><div className="privacy-note"><ShieldCheck size={18}/><p>Your contact details are used by this salon to manage your appointment. No account needed.</p></div></aside></div>}</main><footer className="public-footer"><Brand/><span>Thoughtful tools. Beautiful businesses.</span><Link to="/">Powered by Smart Salon<ArrowUpRightIcon/></Link></footer></div>
}
function ArrowUpRightIcon() { return <ArrowRight size={14}/> }
export function PublicHeader() { return <header className="public-header"><Brand/><Link className="text-link" to="/login">Salon sign in<ArrowRight size={15}/></Link></header> }

export function BookingWizard({ salonSlug, initialServiceId = '', initialOpening, frontDesk = false, onBooked, onRecurringBooked }: {
  salonSlug: string; initialServiceId?: string; frontDesk?: boolean; onBooked: (data: Confirmation) => void
  initialOpening?: BookingOpening
  onRecurringBooked?: (visits: RecurringVisit[]) => void
}) {
  const salon = useSalon(salonSlug)
  const [serviceId, setServiceId] = useState(initialOpening?.serviceId ?? initialServiceId)
  const [staffId, setStaffId] = useState(initialOpening?.staffId ?? '')
  const [date, setDate] = useState(() => initialOpening ? dateKey(initialOpening.start) : today())
  const [selectedTime, setSelectedTime] = useState(initialOpening?.start ?? '')
  const [step, setStep] = useState(initialOpening ? 2 : initialServiceId ? 1 : 0)
  const [savedClient, setSavedClient] = useState<BookingClient | null>(null)
  const [lookingUpClient, setLookingUpClient] = useState(false)
  const [showWaitlist, setShowWaitlist] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [intervalWeeks, setIntervalWeeks] = useState(1)
  const [count, setCount] = useState(2)
  const [replacements, setReplacements] = useState<Record<number, string>>({})
  const [recurringFirstStart, setRecurringFirstStart] = useState('')
  const recurringRequest = useRef<string | null>(null)
  const horizon = shiftDate(today(), 90)
  const maxVisits = Math.min(12, 1 + Math.floor((Date.parse(horizon) - Date.parse(date)) / (604_800_000 * intervalWeeks)))
  const visitCount = Math.max(2, Math.min(count, maxVisits))
  const pattern = { serviceId, staffId, start: selectedTime, intervalWeeks, visitCount, replacements }
  const detailsStep = repeat ? 3 : 2
  const summaryStart = repeat && step === detailsStep ? recurringFirstStart : selectedTime
  const waitlistTrigger = useRef<HTMLButtonElement>(null)
  const timesHeading = useRef<HTMLHeadingElement>(null)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const clientFieldFocus = useRef<'email' | 'name' | null>(null)
  useEffect(() => {
    if (initialOpening && salon.isSuccess) stepHeading.current?.focus()
  }, [initialOpening, salon.isSuccess, step])
  const slots = useQuery({ queryKey: ['slots', salonSlug, serviceId, staffId, date], queryFn: () => api<Slot[]>(`/api/public/salons/${encodeURIComponent(salonSlug)}/availability?serviceId=${serviceId}&date=${date}${staffId ? `&staffId=${staffId}` : ''}`, {}, false), enabled: !!serviceId && step === 1, staleTime: 0, refetchOnMount: 'always' })
  const { register, handleSubmit, reset, setFocus, formState: { errors } } = useForm<Details>({
    resolver: zodResolver(detailsSchema), defaultValues: blankDetails,
  })
  useEffect(() => {
    if (lookingUpClient || step !== detailsStep || !clientFieldFocus.current) return
    setFocus(clientFieldFocus.current)
    clientFieldFocus.current = null
  }, [lookingUpClient, savedClient, step, detailsStep, setFocus])

  function bookingContact({ name, mobile, email, consent, followUpConsent }: Details) {
    return {
      ...(frontDesk && savedClient ? { customerId: savedClient.id } : { name, mobile }),
      email: email || null, consent, followUpConsent,
    }
  }

  const mutation = useMutation({
    mutationFn: (values: Details) => api<Confirmation>(
      frontDesk ? '/api/salon/appointments' : `/api/public/salons/${encodeURIComponent(salonSlug)}/bookings`, {
        method: 'POST',
        body: json({ ...bookingContact(values), serviceId, staffId: staffId || null, start: selectedTime }),
      }, frontDesk),
    onSuccess: data => onBooked(data),
    onError: error => {
      if (error instanceof ApiError && error.status === 409) {
        setSelectedTime(''); setStep(1); void slots.refetch()
      }
    },
  })
  const recurring = useMutation({
    mutationFn: (values: Details) => bookRecurring(pattern, {
      ...bookingContact(values), requestId: recurringRequest.current ??= crypto.randomUUID(),
    }),
    onSuccess: visits => onRecurringBooked?.(visits),
    onError: error => { if (error instanceof ApiError && error.status === 409) setStep(2) },
  })

  function chooseClient(client: BookingClient | null) {
    clientFieldFocus.current = client ? 'email' : 'name'
    reset(client ? { ...blankDetails, name: client.name, mobile: client.mobile, email: client.email ?? '' } : blankDetails)
    setSavedClient(client)
    setLookingUpClient(false)
    mutation.reset()
    recurring.reset()
  }

  if (salon.isPending) return <Loading/>
  if (salon.error) return <ErrorState error={salon.error} retry={initialOpening ? () => void salon.refetch() : undefined}/>
  const service = salon.data.services.find(s => s.id === serviceId)
  // The salon confirms client bookings automatically; front-desk bookings keep their own flow.
  const instantConfirm = !frontDesk && !!salon.data.autoConfirm
  const datedHours = salon.data.hoursAdjustments?.find(change => change.date === date)
  const salonClosed = datedHours?.open === null
  const uniqueSlots = [...new Map((slots.data ?? []).map(s => [s.start, s])).values()]
  const staff = salon.data.staff.filter(s => s.serviceIds.includes(serviceId))
  const suggestDates = !frontDesk && slots.isSuccess && staff.length > 0 && date < horizon

  function changeDate(next: string) {
    if (!next) return
    setDate(next)
    setSelectedTime('')
    setReplacements({})
    mutation.reset()
  }
  if (initialOpening && step === detailsStep && (!service || (staffId && !staff.some(person => person.id === staffId))))
    return <div className="form-stack">
      <ErrorState error={new Error('This service or stylist is no longer available for the selected opening.')}/>
      <Button type="button" variant="secondary" onClick={() => {
        setServiceId(''); setStaffId(''); setSelectedTime(''); setStep(0)
      }}>Choose a service</Button>
    </div>
  return <div className={repeat ? "booking-wizard booking-wizard-repeating" : "booking-wizard"}>{!showWaitlist && <div className="booking-stepper" aria-label="Booking progress">{(repeat ? ['Service', 'First visit', 'Review', 'Details'] : ['Your service', 'A time for you', 'Your details']).map((label, i) => <div className={i <= step ? 'step active' : 'step'} key={label} aria-current={i === step ? 'step' : undefined}><span>{i < step ? <Check size={14}/> : i + 1}</span>{label}</div>)}</div>}<div className={repeat && step === 2 ? "booking-layout booking-repeat-layout" : "booking-layout"}><div className="booking-main">{step === 0 && <><h2>What can we do for you?</h2><p>Choose one service for this appointment.</p><div className="wizard-services">{salon.data.services.map(s => <button key={s.id} className={serviceId === s.id ? 'choice selected-choice' : 'choice'} onClick={() => { setServiceId(s.id); setStaffId(''); setSelectedTime(''); setReplacements({}); mutation.reset() }}><span><strong>{s.name}</strong><small>{s.durationMinutes} min · {s.category}</small></span><strong>{money(s.price)}</strong><span className="radio-indicator"/></button>)}</div>{salon.data.services.length === 0 && <Empty title="No services available yet" description="Please contact the salon to arrange an appointment."/>}<div className="booking-actions"><Button disabled={!serviceId} onClick={() => setStep(1)}>Find a time<ArrowRight size={16}/></Button></div></>}
    {step === 1 && (showWaitlist && service ? <PublicWaitlistForm
      salonSlug={salonSlug} salonName={salon.data.name} serviceId={service.id} serviceName={service.name}
      preferredStaffId={staffId || null} staffName={staff.find(person => person.id === staffId)?.name}
      selectedDate={date} onBack={() => {
        setShowWaitlist(false)
        requestAnimationFrame(() => waitlistTrigger.current?.focus())
      }}/> : <>
      <h2 ref={stepHeading} tabIndex={initialOpening ? -1 : undefined}>Make time for yourself.</h2>
      <p>Every time shown fits the service and your stylist's availability.</p>
      <div className="form-grid">
        <Field label="Your preferred specialist">
          <select value={staffId} onChange={e => { setStaffId(e.target.value); setSelectedTime(''); setReplacements({}); mutation.reset() }}>
            <option value="">Any available specialist</option>
            {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Appointment date">
          <input type="date" value={date} min={today()} max={horizon} onChange={e => changeDate(e.target.value)}/>
        </Field>
      </div>
      {datedHours && <p className="form-hint" role="status">{salonClosed ? 'The salon is closed on this date.' : `Special hours for this date: ${describeSalonHours(datedHours)} SAST.`}</p>}
      <div className="slot-heading">
        <h3 className="available-times-heading" ref={timesHeading} tabIndex={-1}>Available times</h3>
        <span>SAST · UTC+02:00</span>
      </div>
      {slots.isFetching ? <Loading label="Finding a little space in the diary…"/>
        : slots.error ? <ErrorState error={slots.error} retry={() => void slots.refetch()}/>
        : uniqueSlots.length > 0 ? <div className="time-slots" role="group" aria-label="Available appointment times">
          {uniqueSlots.map(slot => <button key={slot.start} className={selectedTime === slot.start ? 'time-slot selected-slot' : 'time-slot'}
            aria-pressed={selectedTime === slot.start} onClick={() => { if (slot.start !== selectedTime) setReplacements({}); setSelectedTime(slot.start); mutation.reset() }}>
            {time(slot.start)}
          </button>)}
        </div>
        : frontDesk ? <Empty title={salonClosed ? 'No appointments on this date' : 'A full diary on this day'}
          description={salonClosed ? 'Choose a different date to find a time.' : 'Try a different date or choose any available specialist.'}/>
        : <div className="public-unavailable-times">
          <h4>{salonClosed ? 'No appointments on this date' : staffId ? 'No times with this specialist' : 'A full diary on this day'}</h4>
          {suggestDates ? <NextAvailableDates salonSlug={salonSlug} serviceId={serviceId} staffId={staffId} after={date}
            onChoose={next => { changeDate(next); timesHeading.current?.focus() }}/>
            : <p className="form-hint">Try a different date or choose any available specialist.</p>}
          {!salonClosed && staff.length > 0 && salon.data.waitlistEnabled &&
            <Button ref={waitlistTrigger} variant="secondary" className="public-waitlist-trigger" onClick={() => setShowWaitlist(true)}>Join the waitlist</Button>}
        </div>}
      {frontDesk && onRecurringBooked && <RepeatOptions enabled={repeat} interval={intervalWeeks} count={visitCount} max={maxVisits} hasStaff={!!staffId}
        onToggle={enabled => { setRepeat(enabled); setReplacements({}) }}
        onInterval={interval => { setIntervalWeeks(interval); setReplacements({}) }}
        onCount={next => { setCount(next); setReplacements({}) }}/>}
      {mutation.error && <ErrorState error={mutation.error}/>}<div className="booking-actions"><Button variant="ghost" onClick={() => { setStep(0); mutation.reset() }}><ArrowLeft size={16}/>Back</Button><Button disabled={!selectedTime || slots.isFetching || !!slots.error || (repeat && (!staffId || maxVisits < 2))} onClick={() => { recurring.reset(); setStep(2) }}>{repeat ? 'Review repeat visits' : 'Your details'}<ArrowRight size={16}/></Button></div></>)}
    {repeat && step === 2 && service && <RecurringPreview pattern={pattern} salonSlug={salonSlug}
      serviceName={service.name} durationMinutes={service.durationMinutes} staffName={staff.find(person => person.id === staffId)?.name ?? ''}
      error={recurring.error} onReplace={(index, start) => {
        setReplacements(current => ({ ...current, [index]: start }))
        recurring.reset()
      }} onBack={() => setStep(1)} onContinue={visits => {
        setRecurringFirstStart(visits.reduce((first, visit) => Date.parse(visit.start) < Date.parse(first) ? visit.start : first, visits[0].start))
        recurring.reset()
        setStep(3)
      }}/>}
    {step === detailsStep && <><h2 ref={stepHeading} tabIndex={initialOpening ? -1 : undefined}>{frontDesk ? 'Client details' : 'Almost your time.'}</h2>
    <p>{repeat ? `Confirm ${visitCount} visits for this client.`
      : frontDesk ? 'Confirm the client’s contact details for this appointment.'
      : 'A few details so the salon can look after your booking.'}</p>
    <AppointmentPreparation instructions={service?.preparationInstructions}/>
    <form className="form-stack" onSubmit={event => {
      if (lookingUpClient) { event.preventDefault(); return }
      void handleSubmit(values => repeat ? recurring.mutate(values) : mutation.mutate(values))(event)
    }}>
      {frontDesk && <BookingClientPicker salonSlug={salonSlug} client={savedClient} open={lookingUpClient}
        disabled={mutation.isPending || recurring.isPending} onOpenChange={setLookingUpClient}
        onChoose={chooseClient} onClear={() => chooseClient(null)}/>}
      {!lookingUpClient && <>
        {!savedClient && <>
          <Field label="Full name" error={errors.name?.message}><input autoComplete="name" {...register('name')}/></Field>
          <Field label="Mobile number" error={errors.mobile?.message}>
            <input type="tel" autoComplete="tel" placeholder="082 123 4567" {...register('mobile')}/>
          </Field>
        </>}
        <Field label={savedClient ? 'Booking email (optional)' : 'Email address (optional)'}
          hint={savedClient ? (repeat ? 'Changes apply only to these visits. The saved email stays the same.'
            : 'Changes apply only to this appointment. The saved email stays the same.')
            : 'Add an email for booking updates, reminders and a private Manage booking link when emails are enabled.'}
          error={errors.email?.message}>
          <input type="email" autoComplete="email" {...register('email')}/>
        </Field>
        <label className="checkbox-label">
          <input type="checkbox" {...register('consent')}/>
          <span>{frontDesk
            ? `The client agrees that ${salon.data.name} may store their contact details and send service emails for ${repeat ? 'these visits' : 'this appointment'}. They can ask the salon to access, correct or delete their information.`
            : `I agree that ${salon.data.name} may store my contact details and send service emails to manage this appointment. I can ask the salon to access, correct or delete my information.`}
          </span>
        </label>
        {errors.consent && <small className="field-error" role="alert">{errors.consent.message}</small>}
        <label className="checkbox-label">
          <input type="checkbox" {...register('followUpConsent')}/>
          <span>{repeat ? 'The client has opted in to one thank-you and feedback email after each visit (optional).'
            : frontDesk ? 'The client has opted in to one thank-you and feedback email after this visit (optional).'
            : 'Email me one thank-you and feedback message after this visit (optional).'} Contact the salon to stop follow-ups.
          </span>
        </label>
        <div className="notice"><ShieldCheck size={18}/><span>{repeat ? 'Each visit is confirmed separately and can be changed from the diary.'
          : instantConfirm ? 'Your appointment is confirmed as soon as you book, while the time is still free. Payment is arranged with the salon. Use your booking email link for eligible changes, or call the salon.'
          : 'Your request is confirmed manually by the salon. Payment is arranged with the salon. Use your booking email link for eligible changes, or call the salon.'}</span></div>
        {(repeat ? recurring.error : mutation.error) && <ErrorState error={repeat ? recurring.error : mutation.error}/>}
        <div className="booking-actions">
          <Button type="button" variant="ghost" disabled={mutation.isPending || recurring.isPending}
            onClick={() => { setStep(detailsStep - 1); mutation.reset(); recurring.reset() }}><ArrowLeft size={16}/>Back</Button>
          <FormActions pending={mutation.isPending || recurring.isPending}
            label={repeat ? `Confirm ${visitCount} visits` : instantConfirm ? 'Book appointment' : 'Request appointment'}/>
        </div>
      </>}
    </form></>}
    </div>{!showWaitlist && !(repeat && step === 2) && <aside className={step === detailsStep ? "booking-summary booking-summary-review" : "booking-summary"} aria-label="Appointment summary"><span className="summary-icon"><Scissors size={24} strokeWidth={1.5}/></span><h3>Your little moment.</h3><span>{salon.data.name}</span>{service && <><div className="summary-service"><strong>{service.name}</strong><span><Clock3 size={14}/>{service.durationMinutes} minutes</span></div><div className="summary-detail"><CalendarCheck2 size={16}/><span>{longDate(summaryStart || date)}{summaryStart && <strong>{time(summaryStart)} SAST</strong>}</span></div><div className="summary-detail"><UserRound size={16}/><span>{staffId ? staff.find(s => s.id === staffId)?.name : 'Any available specialist'}</span></div><div className="summary-total"><span>{repeat ? 'Per visit' : 'Service total'}</span><strong>{money(service.price)}</strong></div><small>Pay at the salon. No online payment is taken.</small></>}</aside>}</div></div>
}
export function BookingConfirmation() {
  const { salonSlug = '' } = useParams()
  const location = useLocation()
  const confirmation = location.state as Confirmation | null
  if (!confirmation?.reference) return <div className="public-page"><PublicHeader/><Empty title="Your next little moment starts here" description="Choose a service to request an appointment." action={<Button asChild><Link to={`/s/${salonSlug}`}>View services</Link></Button>}/></div>
  return <div className="public-page"><PublicHeader/><main className="confirmation-page">
    <span className="confirmation-check"><Check size={32}/></span>
    <h1>A little you-time,<br/>on the horizon.</h1>
    {confirmation.status === 'Confirmed'
      ? <p>Your appointment with {confirmation.salonName} is booked.<br/><strong>Confirmed. We look forward to seeing you.</strong></p>
      : <p>Your appointment request is with {confirmation.salonName}.<br/><strong>Awaiting the salon's confirmation.</strong></p>}
    <div className="confirmation-details">
      <div className="confirmation-reference"><span>Booking reference</span><strong>{confirmation.reference}</strong></div>
      <h2>{confirmation.serviceName}</h2>
      <p><CalendarCheck2 size={17}/>{longDate(confirmation.start)}</p>
      <p><Clock3 size={17}/>{time(confirmation.start)} – {time(confirmation.end)} SAST</p>
      <p><UserRound size={17}/>{confirmation.staffName}</p>
      {confirmation.address && <p><MapPin size={17}/>{confirmation.address}</p>}
      <div className="confirmation-total"><span>Pay at the salon</span><strong>{money(confirmation.price)}</strong></div>
    </div>
    <AppointmentPreparation instructions={confirmation.preparationInstructions}/>
    <div className="notice"><Clock3 size={19}/><p>Keep your reference. If you provided an email, new appointment emails include a private Manage booking link for eligible changes. You can also call the salon.</p></div>
    <div className="confirmation-actions">
      <Button asChild><a href={`tel:${confirmation.phone}`}><Phone size={16}/>Call the salon</a></Button>
      <Button variant="secondary" asChild><Link to={`/s/${salonSlug}`}>Back to salon</Link></Button>
    </div>
  </main></div>
}
