import { useEffect, useRef, useState } from 'react'
import { isMatch } from 'date-fns'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, List, Plus, Search } from 'lucide-react'
import { api, ApiError, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dateKey, initials, longDate, money, shiftDate, time, today } from '../lib/format'
import type { Appointment, Confirmation, Slot, Staff, Status } from '../lib/types'
import type { ServiceProduct, ServiceProductQuantity } from '../lib/inventory'
import { CompleteWithUsage } from '../components/CompleteWithUsage'
import { DiaryWaitlist } from '../components/DiaryWaitlist'
import { AppointmentOutcomeList, type OutcomeCursor, type OutcomePage } from '../components/AppointmentOutcomeList'
import { AppointmentDiaryBadge, VisitProgress, WaitingAppointments } from '../components/VisitAttendance'
import { AppointmentActivity } from '../components/AppointmentActivity'
import { VisitNotes } from '../components/VisitNotes'
import { WalkInService } from '../components/WalkInService'
import { WalkInQueue } from '../components/WalkInQueue'
import { OpeningSearch, type BookingOpening } from '../components/OpeningSearch'
import { isOpenVisit, type VisitTiming } from '../lib/appointment-attendance'
import { AppointmentSeries, type SeriesVisit } from '../components/AppointmentSeries'
import { RecurringSaved } from '../components/RecurringBooking'
import type { RecurringVisit } from '../lib/recurring-booking'
import { Button, Empty, ErrorState, Field, Loading, Modal, PageHeading } from '../components/ui'
import { BookingWizard } from './Booking'
import { useWorkspacePanel, useWorkspaceSelection } from '../components/workspace-panel/context'

const statuses: Status[] = ['Pending', 'Confirmed', 'Completed', 'Cancelled', 'NoShow']
const outcomeView = 'needs-outcome'
const waitingView = 'waiting-now'
const diaryRefreshMs = 15_000
type AppointmentUpdate = { action: 'status'; payload: { status: Status; productUsage?: ServiceProductQuantity[] } }
  | { action: 'reschedule'; payload: { start: string; staffId: string } }
export default function Appointments({ calendar = false }: { calendar?: boolean }) {
  const session = useAuth()!
  const cache = useQueryClient()
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const frontDesk = session.role === 'Owner' || session.role === 'Receptionist'
  const canReviewOutcomes = !calendar && frontDesk
  const fromClosingReview = canReviewOutcomes && state?.fromClosingReview === true && params.has('appointment')
  const needsOutcome = canReviewOutcomes && params.get('view') === outcomeView
  const waiting = !calendar && params.get('view') === waitingView
  const outcomeHeading = useRef<HTMLHeadingElement>(null)
  const waitingHeading = useRef<HTMLHeadingElement>(null)
  const walkInQueueHeading = useRef<HTMLHeadingElement>(null)
  const reviewTrigger = useRef<HTMLButtonElement | null>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), diaryRefreshMs)
    return () => window.clearInterval(timer)
  }, [])
  const [date, setDate] = useState(() => {
    const linkedDate = params.get('date')
    return linkedDate && /^\d{4}-\d{2}-\d{2}$/.test(linkedDate) && isMatch(linkedDate, 'yyyy-MM-dd') ? linkedDate : today()
  })
  const [view, setView] = useState('day')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [seriesId, setSeriesId] = useState<string | null>(null)
  const restoreSeriesFocus = useRef(false)
  const [panelAppointment, setPanelAppointment] = useState<Appointment | null>(null)
  const { openPlugin } = useWorkspacePanel()
  const [bookingDialog, setBookingDialog] = useState<'opening' | 'booking' | null>(() =>
    frontDesk && params.has('opening') ? 'opening' : frontDesk && params.has('new') ? 'booking' : null)
  const [opening, setOpening] = useState<BookingOpening>()
  const bookingTrigger = useRef<HTMLButtonElement>(null)
  const openingTrigger = useRef<HTMLButtonElement>(null)
  const returnTo = useRef(params.has('new') && !params.has('opening') ? 'booking' : 'opening')
  const [walkInNotice, setWalkInNotice] = useState<{ reference?: string } | null>(null)
  useEffect(() => {
    if (waiting && walkInNotice) (walkInNotice.reference ? waitingHeading : walkInQueueHeading).current?.focus()
  }, [waiting, walkInNotice])
  const [recurringVisits, setRecurringVisits] = useState<RecurringVisit[]>([])
  const todayInSalon = dateKey(now.toISOString())
  const from = waiting ? todayInSalon : date
  const end = calendar && view === 'week' ? shiftDate(from, 6) : from
  const diaryKey = ['appointments', from, end]
  const query = useQuery({
    queryKey: diaryKey,
    queryFn: ({ signal }) => api<Appointment[]>(`/api/salon/appointments?from=${from}&to=${end}`, { signal }),
    enabled: !needsOutcome,
    refetchInterval: from <= todayInSalon && end >= todayInSalon ? diaryRefreshMs : false,
  })
  const outcomeKey = ['appointments', outcomeView, session.salonSlug]
  const outcomes = useInfiniteQuery({
    queryKey: outcomeKey,
    enabled: needsOutcome,
    initialPageParam: null as OutcomeCursor | null,
    queryFn: ({ pageParam, signal }) => {
      const params = pageParam ? '?' + new URLSearchParams({ afterEnd: pageParam.end, afterId: pageParam.id }) : ''
      return api<OutcomePage>(`/api/salon/appointments/needs-outcome${params}`, { signal })
    },
    getNextPageParam: page => page.next ?? undefined,
    refetchInterval: 60_000,
  })
  const outcomeRows = outcomes.data?.pages.flatMap(page => page.items) ?? []
  const matches = (query.data ?? []).filter(a => (status === 'All statuses' || a.status === status) && `${a.customerName} ${a.serviceName} ${a.staffName} ${a.reference}`.toLowerCase().includes(search.toLowerCase()))
  const waitingRows = waiting ? (query.data ?? [])
    .filter(a => isOpenVisit(a) && a.checkedInAt && !a.serviceStartedAt)
    .sort((a, b) => Date.parse(a.checkedInAt!) - Date.parse(b.checkedInAt!) || a.id.localeCompare(b.id)) : []
  const currentAppointments = needsOutcome ? outcomeRows : query.data
  const detail = selected ? currentAppointments?.find(appointment => appointment.id === selected.id) ?? selected
    : currentAppointments?.find(appointment => appointment.id === params.get('appointment'))
  const viewingSeries = !!detail && seriesId === detail.id
  useWorkspaceSelection(panelAppointment ? currentAppointments?.find(a => a.id === panelAppointment.id) ?? panelAppointment : null)
  const bookingHorizon = shiftDate(todayInSalon, 90)
  const canFillOpening = (day: string) => (session.role === 'Owner' || session.role === 'Receptionist')
    && day >= todayInSalon && day <= bookingHorizon
  function clearDialogParams() {
    setParams(needsOutcome ? { view: outcomeView } : waiting ? { view: waitingView } : {}, { replace: true })
  }

  function closeDetail(returnToChecklist = true) {
    if (fromClosingReview && returnToChecklist) {
      navigate('/app/closing-review', { replace: true })
      return
    }
    setSeriesId(null)
    restoreSeriesFocus.current = false
    setSelected(null)
    clearDialogParams()
  }

  async function seriesSaved(visits: SeriesVisit[]) {
    setSelected(current => {
      if (!current) return null
      const match = visits.find(visit => visit.id === current.id)
      return match ? { ...current, start: match.start, end: match.end, status: match.status } : current
    })
    await Promise.all(['appointments', 'appointment-activity', 'dashboard', 'slots', 'customers', 'due-rebookings', 'checkout', 'waitlist-performance', 'rebooking-performance']
      .map(key => cache.invalidateQueries({ queryKey: [key] })))
  }

  function bookingSaved(confirmation?: Confirmation) {
    setBookingDialog(null)
    if (opening && confirmation) {
      setDate(dateKey(confirmation.start))
      setParams({}, { replace: true })
    } else clearDialogParams()
    setOpening(undefined)
    for (const key of ['appointments', 'dashboard', 'customers', 'slots', 'due-rebookings'])
      void cache.invalidateQueries({ queryKey: [key] })
  }

  function recurringSaved(visits: RecurringVisit[]) {
    bookingSaved()
    setRecurringVisits(visits)
    if (visits.length) setDate(dateKey(visits[0].start))
    if (needsOutcome) setParams({}, { replace: true })
  }

  function walkInSaved(reference: string) {
    const checkedInNow = new Date()
    setNow(checkedInNow)
    setDate(dateKey(checkedInNow.toISOString()))
    setSelected(null)
    setParams({ view: waitingView })
    setWalkInNotice({ reference })
    for (const key of ['appointments', 'dashboard', 'customers', 'slots', 'walk-in-availability', 'walk-in-queue', 'walk-in-queue-outcomes'])
      void cache.invalidateQueries({ queryKey: [key] })
  }

  function walkInJoined() {
    if (!waiting) setParams({ view: waitingView })
    setWalkInNotice({})
    void cache.invalidateQueries({ queryKey: ['walk-in-queue', session.salonSlug] })
    void cache.invalidateQueries({ queryKey: ['walk-in-queue-outcomes', session.salonSlug] })
    void cache.invalidateQueries({ queryKey: ['customers', session.salonSlug] })
  }

  async function updateOutcome(appointment: Appointment, update: AppointmentUpdate) {
    const status = update.action === 'status' ? update.payload.status : null
    const stillNeedsOutcome = status === 'Confirmed' || status === 'Pending'
    await cache.cancelQueries({ queryKey: outcomeKey, exact: true })
    cache.setQueryData<InfiniteData<OutcomePage>>(outcomeKey, previous => previous && {
      ...previous,
      pages: previous.pages.map(page => ({
        ...page,
        items: page.items.flatMap(row => row.id !== appointment.id ? [row]
          : stillNeedsOutcome ? [{ ...row, status }] : []),
      })),
    })
    setSelected(current => current?.id !== appointment.id ? current : status ? { ...current, status } : null)
  }

  async function attendanceSaved(id: string, timing: VisitTiming) {
    await cache.cancelQueries({ queryKey: ['appointments'] })
    const merge = (visit: Appointment) => visit.id === id ? { ...visit, ...timing } : visit
    setSelected(current => current ? merge(current) : null)
    cache.setQueryData<Appointment[]>(diaryKey, previous => previous?.map(merge))
    cache.setQueryData<InfiniteData<OutcomePage>>(outcomeKey, previous => previous && {
      ...previous, pages: previous.pages.map(page => ({ ...page, items: page.items.map(merge) })),
    })
    void cache.invalidateQueries({ queryKey: ['appointments'] })
    void cache.invalidateQueries({ queryKey: ['checkout', id] })
    if (timing.serviceStartedAt) {
      void cache.invalidateQueries({ queryKey: ['visit-timing', session.salonSlug] })
      void cache.invalidateQueries({ queryKey: ['walk-in-queue-outcomes', session.salonSlug] })
    }
  }
  return <><PageHeading title={calendar ? 'A little space for every client.' : 'Your appointments.'} description={session.role === 'Stylist' ? 'Your assigned appointments, in one clear view.' : calendar ? 'See how the day unfolds. Keep your whole team in sync.' : 'From the first hello to the finishing touch. Keep every visit in view.'} action={session.role !== 'Stylist' && <>
    {canReviewOutcomes && <Button asChild variant="secondary"><Link to="/app/closing-review">Review today</Link></Button>}
    {canReviewOutcomes && <WalkInService salonSlug={session.salonSlug} onBooked={walkInSaved} onJoined={walkInJoined}/>}
    {frontDesk && <Button ref={openingTrigger} variant="secondary" onClick={() => {
      returnTo.current = 'opening'
      setBookingDialog('opening')
    }}><Search size={16}/>Find an opening</Button>}
    <Button ref={bookingTrigger} onClick={() => {
      returnTo.current = 'booking'
      setBookingDialog('booking')
    }}><Plus size={17}/>New appointment</Button>
  </>}/>
  {!!recurringVisits.length && <RecurringSaved visits={recurringVisits}/>}
  {!calendar && <div className="segmented appointment-view-switch" role="group" aria-label="Appointment view">
    <button type="button" className={needsOutcome || waiting ? '' : 'selected'} aria-pressed={!needsOutcome && !waiting}
      onClick={() => { if (needsOutcome || waiting) { setWalkInNotice(null); setParams({}) } }}>By date</button>
    <button type="button" className={waiting ? 'selected' : ''} aria-pressed={waiting}
      onClick={() => { if (!waiting) setParams({ view: waitingView }) }}>Waiting now</button>
    {canReviewOutcomes && <button type="button" className={needsOutcome ? 'selected' : ''} aria-pressed={needsOutcome}
      onClick={() => { if (!needsOutcome) { setWalkInNotice(null); setParams({ view: outcomeView }) } }}>Needs outcome</button>}
  </div>}
  {waiting && walkInNotice && <p className="notice walk-in-booked" role="status">
    {walkInNotice.reference
      ? <span><strong>Walk-in checked in.</strong> Booking {walkInNotice.reference}</span>
      : <span><strong>Walk-in added to the queue.</strong></span>}
  </p>}
  {!needsOutcome && !waiting && <div className="diary-toolbar"><div className="date-navigation"><Button variant="secondary" size="icon" onClick={() => setDate(shiftDate(date, view === 'week' && calendar ? -7 : -1))} aria-label="Previous period"><ChevronLeft size={17}/></Button><Field label="Diary date"><input type="date" value={date} onChange={e => { if (e.target.value) setDate(e.target.value) }}/></Field><Button variant="secondary" size="icon" onClick={() => setDate(shiftDate(date, view === 'week' && calendar ? 7 : 1))} aria-label="Next period"><ChevronRight size={17}/></Button><Button variant="ghost" size="sm" onClick={() => setDate(today())}>Today</Button></div><div className="diary-tools">{calendar ? <div className="segmented">{['day', 'week'].map(v => <button aria-pressed={view === v} onClick={() => setView(v)} className={view === v ? 'selected' : ''} key={v}>{v === 'day' ? 'Day' : 'Week'}</button>)}</div> : <label className="search-input"><Search size={17}/><input aria-label="Search appointments" placeholder="Find a client, service or reference…" value={search} onChange={e => setSearch(e.target.value)}/></label>}<select aria-label="Filter appointment status" value={status} onChange={e => setStatus(e.target.value)}><option>All statuses</option>{statuses.map(s => <option key={s} value={s}>{s === 'NoShow' ? 'No-show' : s}</option>)}</select><Button variant="secondary" size="icon" asChild><Link to={calendar ? '/app/appointments' : '/app/calendar'} aria-label={calendar ? 'List view' : 'Calendar view'}>{calendar ? <List size={18}/> : <CalendarDays size={18}/>}</Link></Button></div></div>}
  {waiting ? <><WaitingAppointments
    items={waitingRows} now={now} headingRef={waitingHeading} frontDesk={session.role !== 'Stylist'}
    loading={query.isPending} error={query.error}
    onReview={(visit, event) => { reviewTrigger.current = event.currentTarget; setSelected(visit) }}
    onRetry={() => { void query.refetch() }}/>
    {canReviewOutcomes && <WalkInQueue salonSlug={session.salonSlug} now={now} heading={walkInQueueHeading}
      onBooked={walkInSaved} onJoined={walkInJoined}/>}
    </>
    : needsOutcome ? <AppointmentOutcomeList
    items={outcomeRows} headingRef={outcomeHeading} loading={outcomes.isPending} error={outcomes.error}
    more={outcomes.hasNextPage} loadingMore={outcomes.isFetching}
    onReview={(appointment, event) => { reviewTrigger.current = event.currentTarget; setSelected(appointment) }}
    onRetry={() => { void (outcomes.isFetchNextPageError ? outcomes.fetchNextPage() : outcomes.refetch()) }}
    onLoadMore={() => { void outcomes.fetchNextPage() }}/>
    : query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : calendar ? <section className="panel calendar-panel"><div className="panel-heading"><h2>{view === 'week' ? `${longDate(date)} — ${longDate(end)}` : longDate(date)}</h2><span>{matches.length} appointments · SAST</span></div>{view === 'week' && <p className="calendar-scroll-hint">Scroll sideways to see the full week.</p>}<div className={view === 'week' ? 'calendar-week' : 'calendar-day'} tabIndex={view === 'week' ? 0 : undefined} role="region" aria-label={view === 'week' ? 'Weekly appointment calendar' : 'Daily appointment calendar'}>{Array.from({ length: view === 'week' ? 7 : 1 }, (_, i) => shiftDate(date, i)).map(day => <div className="calendar-column" key={day}><div className="calendar-date"><span>{new Date(day + 'T12:00:00').toLocaleDateString('en-ZA', { weekday: 'short' })}</span><strong className={day === today() ? 'is-today' : ''}>{Number(day.slice(-2))}</strong>{canFillOpening(day) && <DiaryWaitlist date={day} showDateInTrigger={view === 'week'}/>}</div>{matches.filter(a => dateKey(a.start) === day).map(a => <button className={`calendar-appointment calendar-${a.status.toLowerCase()}`} key={a.id} onClick={() => setSelected(a)}><span className="calendar-time"><Clock3 size={12}/>{time(a.start)} – {time(a.end)}</span><strong>{a.customerName}</strong><span>{a.serviceName}</span><span className="calendar-staff"><i style={{ background: a.staffColor }}/>{a.staffName}</span><AppointmentDiaryBadge visit={a} now={now}/></button>)}{!matches.some(a => dateKey(a.start) === day) && <p className="calendar-free">A little breathing room.</p>}</div>)}</div></section> : <section className="panel appointments-panel"><div className="panel-heading"><h2>{longDate(date)}</h2><div className="diary-list-actions"><span>{matches.length} appointments · SAST</span>{canFillOpening(date) && <DiaryWaitlist key={date} date={date}/>}</div></div>{matches.length === 0 ? <Empty title="A fresh page in the diary" description={search || status !== 'All statuses' ? 'Try clearing your filters to find more appointments.' : 'No appointments on this day. Choose another date or add a booking.'}/> : <div className="table-scroll"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Client</th><th scope="col" role="columnheader">Service</th><th scope="col" role="columnheader">Time</th><th scope="col" role="columnheader">Team member</th>{session.role !== 'Stylist' && <th scope="col" role="columnheader">Amount</th>}<th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader"><span className="sr-only">Manage</span></th></tr></thead><tbody role="rowgroup">{matches.map(a => <tr role="row" key={a.id}><td role="cell" data-label="Client"><button className="client-cell" onClick={() => setSelected(a)}><span className="avatar avatar-sand">{initials(a.customerName)}</span><span><strong>{a.customerName}</strong><small>{a.mobile}</small></span></button></td><td role="cell" data-label="Service">{a.serviceName}</td><td role="cell" data-label="Time"><span className="nowrap">{time(a.start)} – {time(a.end)}</span></td><td role="cell" data-label="Team member"><span className="staff-dot" style={{ background: a.staffColor }}/>{a.staffName}</td>{session.role !== 'Stylist' && <td role="cell" data-label="Amount" className="number">{money(a.price ?? 0)}</td>}<td role="cell" data-label="Status"><AppointmentDiaryBadge visit={a} now={now}/></td><td role="cell" data-label="Manage"><Button variant="ghost" size="icon" onClick={() => setSelected(a)} aria-label={`Manage ${a.customerName}'s appointment`}><ChevronRight size={17}/></Button></td></tr>)}</tbody></table></div>}</section>}
  <Modal open={frontDesk && bookingDialog !== null} onOpenChange={open => {
    if (!open) { setBookingDialog(null); setOpening(undefined); clearDialogParams() }
  }} onCloseAutoFocus={event => {
    event.preventDefault()
    const target = returnTo.current === 'booking' ? bookingTrigger : openingTrigger
    target.current?.focus()
  }}
    className={bookingDialog === 'opening' ? 'opening-search-dialog' : undefined}
    title={bookingDialog === 'opening' ? 'Find an opening' : opening ? 'New appointment' : 'A new little moment'}
    description={bookingDialog === 'opening' ? 'Search up to seven days. All times are shown in SAST.' : 'Add an appointment to the salon diary.'}>
    {bookingDialog === 'opening' ? <OpeningSearch salonSlug={session.salonSlug} initialDate={date}
      initialEndDate={params.get('through')} initialServiceId={params.get('serviceId')} onChoose={choice => {
        setOpening(choice)
        setBookingDialog('booking')
      }}/> : bookingDialog === 'booking' && <BookingWizard frontDesk salonSlug={session.salonSlug} initialOpening={opening}
        onBooked={bookingSaved} onRecurringBooked={recurringSaved}/>}
  </Modal>
  <Modal open={!!detail} onOpenChange={open => { if (!open) closeDetail() }}
    onCloseAutoFocus={needsOutcome || waiting ? event => {
      event.preventDefault()
      const target = reviewTrigger.current?.isConnected ? reviewTrigger.current : (waiting ? waitingHeading : outcomeHeading).current
      target?.focus()
    } : undefined}
    title={viewingSeries ? 'Appointment series' : 'Appointment details'}
    description={viewingSeries ? detail?.customerName : 'Review the visit and update the diary.'}>
    {detail && (viewingSeries ? <AppointmentSeries key={detail.id} id={detail.id} onSaved={seriesSaved}
      onBack={() => { restoreSeriesFocus.current = true; setSeriesId(null) }}/> : <>
      <div className="appointment-panel-action appointment-toolbar">
        <Button variant="secondary"
          onClick={() => { setPanelAppointment(detail); closeDetail(false); openPlugin('visit') }}>View in side panel</Button>
        {detail.hasSeries && (session.role === 'Owner' || session.role === 'Receptionist') &&
          <Button variant="secondary" ref={button => {
            if (button && restoreSeriesFocus.current) {
              restoreSeriesFocus.current = false
              button.focus()
            }
          }} onClick={() => { setSelected(detail); setSeriesId(detail.id) }}>View series</Button>}
      </div>
      <AppointmentDetails key={detail.id} appointment={detail} outcomeReview={needsOutcome || fromClosingReview} fromClosingReview={fromClosingReview}
        now={now} onAttendanceSaved={timing => attendanceSaved(detail.id, timing)}
        onSaved={needsOutcome ? update => updateOutcome(detail, update) : undefined}/>
    </>)}</Modal></>
}

function AppointmentDetails({ appointment: a, outcomeReview, fromClosingReview, now, onAttendanceSaved, onSaved }: {
  appointment: Appointment
  outcomeReview: boolean
  fromClosingReview: boolean
  now: Date
  onAttendanceSaved: (timing: VisitTiming) => Promise<void>
  onSaved?: (update: AppointmentUpdate) => Promise<void>
}) {
  const cache = useQueryClient(), session = useAuth()!
  const [reschedule, setReschedule] = useState(false)
  const [date, setDate] = useState(dateKey(a.start) < today() ? today() : dateKey(a.start))
  const [staffId, setStaffId] = useState(a.staffId)
  const [start, setStart] = useState('')
  const chooseStatus = outcomeReview || (session.role !== 'Stylist' && dateKey(a.start) === dateKey(now.toISOString()))
  const [targetStatus, setTargetStatus] = useState<Status | ''>(outcomeReview ? '' : a.serviceStartedAt ? 'Completed' : chooseStatus ? '' : 'Confirmed')
  const progressHeading = useRef<HTMLHeadingElement>(null)
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api<Staff[]>('/api/salon/staff'), enabled: session.role !== 'Stylist' })
  const slots = useQuery({ queryKey: ['slots', 'reschedule', a.id, staffId, date], queryFn: () => api<Slot[]>(`/api/salon/appointments/${a.id}/availability?staffId=${staffId}&date=${date}`), enabled: reschedule, staleTime: 0 })
  const editable = isOpenVisit(a)
  const ended = outcomeReview || new Date(a.end) <= now
  const canComplete = ended || !!a.serviceStartedAt
  const options: Status[] = session.role === 'Stylist' ? (canComplete ? ['Completed'] : []) : [
    ...(a.status === 'Pending' ? ['Confirmed'] as const : []), 'Cancelled',
    ...(canComplete ? ['Completed'] as const : []), ...(ended ? ['NoShow'] as const : []),
  ]
  const selectedStatus = targetStatus && options.includes(targetStatus) ? targetStatus : chooseStatus ? '' : options[0]
  const completing = editable && selectedStatus === 'Completed'
  const usage = useQuery({
    queryKey: ['appointment-usage', a.id],
    queryFn: () => api<ServiceProduct[]>(`/api/salon/appointments/${a.id}/product-usage`),
    enabled: completing,
    staleTime: 0,
  })
  const mutation = useMutation({
    mutationFn: (input: AppointmentUpdate) => api(`/api/salon/appointments/${a.id}/${input.action}`, { method: 'PUT', body: json(input.payload) }),
    onSuccess: async (_, update) => {
      setReschedule(false)
      await onSaved?.(update)
      for (const key of ['appointments', 'appointment-activity', 'dashboard', 'slots', 'customers', 'checkout', 'outstanding-balances', 'products', 'stock-history', 'appointment-usage', 'service-margins', 'rebooking-performance', 'waitlist-performance'])
        void cache.invalidateQueries({ queryKey: [key] })
    },
    onError: error => {
      if (completing) void usage.refetch()
      if (outcomeReview && error instanceof ApiError && error.status === 409)
        void cache.invalidateQueries({ queryKey: ['appointments', outcomeView, session.salonSlug] })
    },
  })
  const attendance = useMutation({
    mutationFn: (action: 'check-in' | 'start-service') =>
      api<VisitTiming>(`/api/salon/appointments/${a.id}/${action}`, { method: 'PUT' }),
    onSuccess: async (timing, action) => {
      progressHeading.current?.focus()
      await onAttendanceSaved(timing)
      if (action === 'start-service') {
        setReschedule(false)
        setTargetStatus('Completed')
      }
    },
    onError: () => { void cache.invalidateQueries({ queryKey: ['appointments'] }) },
  })
  const busy = mutation.isPending || attendance.isPending
  return <div className={completing ? "appointment-detail appointment-completing" : "appointment-detail"}><div className="detail-client"><span className="avatar avatar-large avatar-sand">{initials(a.customerName)}</span><div><h2>{a.customerName}</h2>{a.mobile && <a href={`tel:${a.mobile}`}>{a.mobile}</a>}</div><AppointmentDiaryBadge visit={a} now={now}/></div><div className="detail-service"><strong>{a.serviceName}</strong>{a.price != null && <strong>{money(a.price)}</strong>}</div><div className="detail-lines"><p>{longDate(a.start)}</p><p>{time(a.start)} – {time(a.end)} SAST · {a.staffName}</p><small>Reference: {a.reference}</small></div>
      <VisitNotes appointmentId={a.id} includePrevious/>
      {session.role !== 'Stylist' && <AppointmentActivity appointmentId={a.id} salonSlug={session.salonSlug}/>}
      <VisitProgress visit={a} now={now} headingRef={progressHeading} canCheckIn={session.role !== 'Stylist'}
        busy={busy} error={attendance.error} onAction={action => attendance.mutate(action)}/>
      {session.role !== 'Stylist' && <Button asChild variant="secondary"><Link to={`/app/appointments/${a.id}/checkout`} state={fromClosingReview ? { fromClosingReview: true } : outcomeReview ? { fromNeedsOutcome: true } : undefined}>Open checkout</Link></Button>}{editable && <>{(session.role !== 'Stylist' || !completing) && <div className="detail-actions">
      <Field label={a.serviceStartedAt ? 'Next outcome' : 'Appointment status'}><select value={selectedStatus ?? ''} onChange={event => setTargetStatus(event.target.value as Status | '')} disabled={!options.length || busy}>
        {chooseStatus && <option value="">{outcomeReview ? 'Choose an outcome' : 'Choose a status'}</option>}
        {options.length ? options.map(s => <option key={s} value={s}>{s === 'NoShow' ? 'No-show' : s === 'Completed' && a.serviceStartedAt ? 'Complete visit' : s}</option>) : <option>Appointment has not ended</option>}
      </select></Field>
      {!completing && <Button disabled={busy || !selectedStatus}
        onClick={() => { if (selectedStatus) mutation.mutate({ action: 'status', payload: { status: selectedStatus } }) }}>Update status</Button>}
    </div>}{completing && (usage.isPending ? <Loading label="Loading service products…"/>
      : usage.error ? <ErrorState error={usage.error} retry={() => void usage.refetch()}/>
      : <CompleteWithUsage key={usage.data.map(p => p.productId).sort().join(',')} products={usage.data} pending={busy}
        onComplete={productUsage => mutation.mutate({ action: 'status', payload: { status: 'Completed', productUsage } })}/>)}{session.role !== 'Stylist' && !a.serviceStartedAt && <Button variant="secondary" disabled={busy} onClick={() => setReschedule(!reschedule)}>{reschedule ? 'Keep current time' : 'Reschedule appointment'}</Button>}</>}{reschedule && !a.serviceStartedAt && <div className="reschedule-form"><h3>Find another time</h3><p>The original service duration and price are preserved.</p><div className="form-grid"><Field label="Date"><input type="date" value={date} min={today()} max={shiftDate(today(), 90)} onChange={e => { if (e.target.value) { setDate(e.target.value); setStart('') } }}/></Field><Field label="Team member"><select value={staffId} onChange={e => { setStaffId(e.target.value); setStart('') }}>{(staff.data ?? []).filter(s => s.active && s.serviceIds.includes(a.serviceId)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field></div>{slots.isPending ? <Loading/> : slots.error ? <ErrorState error={slots.error}/> : <Field label="Available time"><select value={start} onChange={e => setStart(e.target.value)}><option value="">Select a new time</option>{slots.data.map(slot => <option key={slot.start} value={slot.start}>{time(slot.start)}</option>)}</select></Field>}<Button disabled={!start || busy} onClick={() => mutation.mutate({ action: 'reschedule', payload: { start, staffId } })}>Save new time</Button></div>}{mutation.error && <ErrorState error={mutation.error}/ >}{mutation.isSuccess && <p className="success-message" role="status">The diary has been updated.</p>}</div>
}
