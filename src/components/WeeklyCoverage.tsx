import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CalendarClock, ChevronLeft, ChevronRight } from 'lucide-react'
import { api } from '../lib/api'
import { shiftDate, time, today } from '../lib/format'
import type { Service, Staff } from '../lib/types'
import { StaffShiftAdjustmentDialog } from './StaffShiftAdjustments'
import { Button, ErrorState, Field, Loading } from './ui'
import './WeeklyCoverage.css'

type Window = { start: string; end: string }
type Capacity = { bookableMinutes: number; bookedMinutes: number; freeMinutes: number }
type CoverageDay = {
  date: string
  hours: Window | null
  adjustedHours: boolean
  staff: { id: string; name: string; working: Window[]; capacity?: Capacity | null }[]
  gaps: Window[]
}

const dateAtNoon = (date: string) => new Date(date + 'T12:00:00Z')
const dateLabel = new Intl.DateTimeFormat('en-ZA', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })
const weekLabel = new Intl.DateTimeFormat('en-ZA', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
const hoursLabel = ({ start, end }: Window) => `${time(start)}–${time(end)}`
const gapKey = (gap: Window) => `${gap.start}/${gap.end}`
const percentLabel = new Intl.NumberFormat('en-ZA', { style: 'percent', maximumFractionDigits: 1 })

function minutesLabel(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (hours === 0) return `${remainder}m`
  return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`
}

function totalCapacity(staff: CoverageDay['staff']): Capacity {
  return staff.reduce((sum, { capacity }) => capacity ? {
    bookableMinutes: sum.bookableMinutes + capacity.bookableMinutes,
    bookedMinutes: sum.bookedMinutes + capacity.bookedMinutes,
    freeMinutes: sum.freeMinutes + capacity.freeMinutes,
  } : sum, { bookableMinutes: 0, bookedMinutes: 0, freeMinutes: 0 })
}

export function WeeklyCoverage({ salonSlug, staff, services }: { salonSlug: string; staff: Staff[]; services: Service[] }) {
  const todayInSalon = today()
  const currentWeek = shiftDate(todayInSalon, -((dateAtNoon(todayInSalon).getUTCDay() + 6) % 7))
  const [from, setFrom] = useState(currentWeek)
  const [showCapacity, setShowCapacity] = useState(false)
  const [serviceId, setServiceId] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ person: Staff; date: string } | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const activeServices = services.filter(service => service.active)
  const service = activeServices.find(service => service.id === serviceId)
  const eligible = staff.filter(person => person.active && (!service || person.serviceIds.includes(service.id)))
  const query = useQuery({
    queryKey: ['staff-coverage', salonSlug, from, service?.id, showCapacity],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ from })
      if (service) params.set('serviceId', service.id)
      if (showCapacity) params.set('includeCapacity', 'true')
      return api<CoverageDay[]>(`/api/salon/staff/coverage?${params}`, { signal })
    },
    staleTime: showCapacity ? 0 : undefined,
    refetchInterval: showCapacity ? 60_000 : false,
  })
  const days = query.data ?? []
  const gapCount = days.reduce((total, day) => total + day.gaps.length, 0)
  const firstGapDay = days.find(day => day.gaps.length > 0)
  const hasOpenDay = days.some(day => day.hours)
  const last = shiftDate(from, 6)
  const bookingHorizon = shiftDate(todayInSalon, 90)
  const openingFrom = from > todayInSalon ? from : todayInSalon
  const openingThrough = last < bookingHorizon ? last : bookingHorizon
  const openingSearch = new URLSearchParams({ opening: '1', date: openingFrom, through: openingThrough })
  if (service) openingSearch.set('serviceId', service.id)

  function changeWeek(date: string) {
    setFrom(date)
    setSelected(null)
  }

  function changeView(capacity: boolean) {
    setShowCapacity(capacity)
    setSelected(null)
    if (capacity && from < currentWeek) setFrom(currentWeek)
  }

  return <section className="panel weekly-coverage" aria-labelledby="weekly-coverage-title">
    <div className="panel-heading">
      <div>
        <h2 id="weekly-coverage-title">Weekly coverage</h2>
        <p>{showCapacity ? 'Compare booked and free working time. Today shows the rest of the day. All times SAST.'
          : 'See who’s scheduled during opening hours, allowing for breaks and time off. All times SAST.'}</p>
      </div>
    </div>
    <div className="coverage-view-controls">
      <div className="segmented coverage-view-switch" role="group" aria-label="Coverage view">
        <button type="button" className={!showCapacity ? 'selected' : undefined}
          aria-pressed={!showCapacity} onClick={() => changeView(false)}>Staffing</button>
        <button type="button" className={showCapacity ? 'selected' : undefined}
          aria-pressed={showCapacity} onClick={() => changeView(true)}>Booking capacity</button>
      </div>
      {showCapacity && (openingFrom <= openingThrough ? <Button asChild variant="secondary">
        <Link to={`/app/appointments?${openingSearch}`}>Find an opening</Link>
      </Button> : <span className="muted">You can search openings up to 90 days ahead.</span>)}
    </div>
    <div className="coverage-controls">
      <div className="coverage-week" role="group" aria-label="Week">
        <Button type="button" variant="secondary" size="icon" aria-label="Previous week" disabled={showCapacity && from <= currentWeek}
          onClick={() => changeWeek(shiftDate(from, -7))}><ChevronLeft size={18}/></Button>
        <span aria-live="polite">{weekLabel.formatRange(dateAtNoon(from), dateAtNoon(last))}</span>
        <Button type="button" variant="secondary" size="icon" aria-label="Next week"
          onClick={() => changeWeek(shiftDate(from, 7))}><ChevronRight size={18}/></Button>
      </div>
      {from !== currentWeek && <Button type="button" variant="ghost" onClick={() => changeWeek(currentWeek)}>This week</Button>}
      <div className="coverage-filter">
        <Field label="Service">
          <select value={service?.id ?? ''} onChange={event => { setServiceId(event.target.value); setSelected(null) }}>
            <option value="">All services</option>
            {activeServices.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </Field>
      </div>
    </div>
    {query.isPending ? <Loading label="Loading weekly coverage…"/>
      : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/>
      : <>
        {showCapacity ? <>
          <div className="coverage-summary" role="status">
            <span>{from === currentWeek ? 'Rest of this week' : 'Week total'}</span>
            <CapacityReadout capacity={totalCapacity(days.flatMap(day => day.staff))}/>
          </div>
          <p className="coverage-assignment-note">
            {service ? `Showing stylists assigned to ${service.name}. Their pending and confirmed bookings for all services count.`
              : 'Pending and confirmed bookings count toward booked time.'}
          </p>
        </> : <div className="coverage-summary">
          <span role="status">
            {gapCount > 0 ? `${gapCount} coverage ${gapCount === 1 ? 'gap' : 'gaps'}`
              : hasOpenDay ? 'All opening hours covered' : 'Closed all week'}
          </span>
          {firstGapDay && <Button type="button" variant="ghost" size="sm"
            onClick={() => document.getElementById(`coverage-day-${firstGapDay.date}`)?.focus()}>
            Go to first gap
          </Button>}
        </div>}
        {service && eligible.length === 0 && <p className="coverage-assignment-note">No active team member is assigned to this service.</p>}
        <div className="coverage-days">{days.map(day => <CoverageDayRow key={day.date} day={day}
          showCapacity={showCapacity} selected={selected} chooseGap={setSelected} eligible={eligible} editable={day.date >= todayInSalon}
          onEdit={person => {
            setEditing({ person, date: day.date })
            setEditorOpen(true)
          }}/>)}</div>
      </>}
    {editing && <StaffShiftAdjustmentDialog person={editing.person} open={editorOpen} initialDate={editing.date}
      onOpenChange={setEditorOpen} onCloseAutoFocus={event => {
        event.preventDefault()
        document.getElementById(`coverage-day-${editing.date}`)?.focus()
        setEditing(null)
      }}/>}
  </section>
}

function CoverageDayRow({ day, showCapacity, selected, chooseGap, eligible, editable, onEdit }: {
  day: CoverageDay
  showCapacity: boolean
  selected: string | null
  chooseGap: (key: string | null) => void
  eligible: Staff[]
  editable: boolean
  onEdit: (person: Staff) => void
}) {
  const date = dateLabel.format(dateAtNoon(day.date))
  const hours = day.hours
  const selectedGap = day.gaps.find(gap => gapKey(gap) === selected)
  const opening = hours ? Date.parse(hours.start) : 0
  const openDuration = hours ? Date.parse(hours.end) - opening : 0
  return <article className="coverage-day" aria-labelledby={`coverage-day-${day.date}`}>
    <div className="coverage-day-heading">
      <h3 id={`coverage-day-${day.date}`} tabIndex={-1}>{date}</h3>
      <p>{hours ? hoursLabel(hours) : day.adjustedHours ? 'Closed for the day' : 'Closed'}</p>
      {hours && day.adjustedHours && <small>Special hours</small>}
    </div>
    {showCapacity ? <CapacityDay day={day} dateLabel={date}/> : hours && <div className="coverage-day-detail">
      <div className="coverage-track" aria-hidden="true">
        {day.gaps.map(gap => <span key={gapKey(gap)} style={{
          insetInlineStart: `${100 * (Date.parse(gap.start) - opening) / openDuration}%`,
          width: `${100 * (Date.parse(gap.end) - Date.parse(gap.start)) / openDuration}%`,
        }}/>)}
      </div>
      {day.gaps.length ? <ul className="coverage-gaps" aria-label="Coverage gaps">
        {day.gaps.map(gap => {
          const key = gapKey(gap)
          return <li key={key}>{editable && eligible.length > 0
            ? <Button type="button" variant="secondary" size="sm" aria-expanded={key === selected}
              aria-label={`Cover ${hoursLabel(gap)} on ${date}`}
              onClick={() => chooseGap(key === selected ? null : key)}>Gap {hoursLabel(gap)}</Button>
            : <span>Gap {hoursLabel(gap)}</span>}</li>
        })}
      </ul> : <p className="coverage-covered">Fully covered</p>}
      {selectedGap && editable && eligible.length > 0 && <GapEditor key={gapKey(selectedGap)} gap={selectedGap}
        eligible={eligible} onEdit={onEdit}/>}
      {day.staff.length > 0 ? <ul className="coverage-staff" aria-label="Scheduled staff">
        {day.staff.map(person => <li key={person.id}>
          <strong>{person.name}</strong>
          <span>{person.working.map(hoursLabel).join(', ')}</span>
        </li>)}
      </ul> : <p className="coverage-covered">No staff scheduled</p>}
    </div>}
  </article>
}

function CapacityReadout({ capacity }: { capacity: Capacity }) {
  if (capacity.bookableMinutes === 0) return <span className="coverage-covered">No bookable time</span>
  return <span className="capacity-readout">
    <span>{minutesLabel(capacity.bookedMinutes)} booked</span>
    <span>{minutesLabel(capacity.freeMinutes)} free</span>
    <strong>{percentLabel.format(capacity.bookedMinutes / capacity.bookableMinutes)} booked</strong>
  </span>
}

function CapacityDay({ day, dateLabel }: { day: CoverageDay; dateLabel: string }) {
  const scheduled = day.staff.flatMap(person => person.capacity?.bookableMinutes
    ? [{ ...person, capacity: person.capacity }] : [])
  return <div className="capacity-day-detail">
    {day.hours && <div className="coverage-day-detail">
      {scheduled.length > 1 && <div className="capacity-day-total">
        <strong>Day total</strong><CapacityReadout capacity={totalCapacity(scheduled)}/>
      </div>}
      {scheduled.length === 0 ? <p className="coverage-covered">No bookable time</p>
        : <ul className="capacity-staff" aria-label="Booking capacity by stylist">
          {scheduled.map(({ id, name, capacity }) => <li key={id}>
            <strong>{name}</strong>
            <CapacityReadout capacity={capacity}/>
            <div className="capacity-bar" aria-hidden="true">
              <span style={{ width: `${100 * capacity.bookedMinutes / capacity.bookableMinutes}%` }}/>
            </div>
          </li>)}
        </ul>}
    </div>}
    <Link className="capacity-diary" to={`/app/appointments?date=${day.date}`}
      aria-label={`Open diary for ${dateLabel}`}>Open diary</Link>
  </div>
}

function GapEditor({ gap, eligible, onEdit }: {
  gap: Window
  eligible: Staff[]
  onEdit: (person: Staff) => void
}) {
  const [personId, setPersonId] = useState(eligible.length === 1 ? eligible[0].id : '')
  const select = useRef<HTMLSelectElement>(null)
  const editor = useRef<HTMLDivElement>(null)
  const person = eligible.find(staff => staff.id === personId)
  useEffect(() => {
    editor.current?.scrollIntoView({ block: 'nearest' })
    select.current?.focus({ preventScroll: true })
  }, [])
  return <div className="coverage-gap-editor" ref={editor}>
    <Field label={`Team member for ${hoursLabel(gap)}`}>
      <select ref={select} value={person?.id ?? ''} onChange={event => setPersonId(event.target.value)}>
        <option value="">Choose a team member</option>
        {eligible.map(staff => <option key={staff.id} value={staff.id}>{staff.name}</option>)}
      </select>
    </Field>
    <Button type="button" disabled={!person} onClick={() => { if (person) onEdit(person) }}>
      <CalendarClock size={16}/>Edit shift
    </Button>
  </div>
}
