import { useState, type FormEvent } from 'react'
import { isMatch } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { api } from '../lib/api'
import { dateKey, longDate, shiftDate, time, today } from '../lib/format'
import type { Service, Slot, Staff } from '../lib/types'
import { Button, ErrorState, Field, Loading } from './ui'
import './OpeningSearch.css'

export type BookingOpening = Pick<Slot, 'start' | 'staffId'> & { serviceId: string }
type SearchRange = { serviceId: string; staffId: string; from: string; to: string }
const daysAhead = 6
const initialRows = 4

export function OpeningSearch({ salonSlug, initialDate, initialEndDate, initialServiceId, onChoose }: {
  salonSlug: string
  initialDate: string
  initialEndDate: string | null
  initialServiceId: string | null
  onChoose: (opening: BookingOpening) => void
}) {
  const first = today()
  const last = shiftDate(first, 90)
  const initialFrom = initialDate >= first && initialDate <= last ? initialDate : first
  function maxEnd(start: string) {
    const through = shiftDate(start, daysAhead)
    return through < last ? through : last
  }
  const [from, setFrom] = useState(initialFrom)
  const [to, setTo] = useState(initialEndDate && isMatch(initialEndDate, 'yyyy-MM-dd')
    && initialEndDate >= initialFrom && initialEndDate <= maxEnd(initialFrom)
    ? initialEndDate : maxEnd(initialFrom))
  const [serviceId, setServiceId] = useState(initialServiceId ?? '')
  const [staffId, setStaffId] = useState('')
  const [search, setSearch] = useState<SearchRange | null>(null)
  const services = useQuery({
    queryKey: ['services', salonSlug],
    queryFn: ({ signal }) => api<Service[]>('/api/salon/services', { signal }),
    select: rows => rows.filter(service => service.active),
  })
  const staff = useQuery({
    queryKey: ['staff', salonSlug],
    queryFn: ({ signal }) => api<Staff[]>('/api/salon/staff', { signal }),
  })
  const openings = useQuery({
    queryKey: ['slots', salonSlug, 'openings', search],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams(search!)
      if (!search!.staffId) params.delete('staffId')
      return api<Slot[]>(`/api/salon/appointments/openings?${params}`, { signal })
    },
    enabled: search !== null,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const service = services.data?.find(item => item.id === serviceId)
  const stylists = staff.data?.filter(person => person.active && person.serviceIds.includes(serviceId)) ?? []
  const preferred = stylists.find(person => person.id === staffId)
  const fromError = !from ? 'Choose a start date.'
    : from < first || from > last ? 'Choose a start date within the next 90 days.' : undefined
  const toError = !to ? 'Choose an end date.'
    : to < first || to > last ? 'Choose an end date within the next 90 days.'
    : fromError ? undefined
    : to < from ? 'Choose the start date or a later date.'
    : to > maxEnd(from) ? 'Choose a range of seven days or fewer.' : undefined
  const validRange = !fromError && !toError

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!service || !validRange || openings.isFetching) return
    if (search) void openings.refetch()
    else setSearch({ serviceId: service.id, staffId: preferred?.id ?? '', from, to })
  }

  if (services.isPending || staff.isPending) return <Loading label="Loading services and stylists…"/>
  if (services.error || staff.error) return <ErrorState error={services.error ?? staff.error} retry={() => {
    if (services.error) void services.refetch()
    if (staff.error) void staff.refetch()
  }}/>
  if (services.data.length === 0) return <p className="opening-search-empty">There are no active services to search.</p>

  const results = new Map<string, Slot[]>()
  for (const opening of openings.data ?? []) {
    const date = dateKey(opening.start)
    const day = results.get(date) ?? []
    day.push(opening)
    results.set(date, day)
  }
  return <div className="opening-search">
    <form className="opening-filters" onSubmit={submit}>
      <Field label="Service" hint={service ? `${service.durationMinutes} minutes` : undefined}>
        <select value={service?.id ?? ''} required onChange={event => {
          setServiceId(event.target.value); setStaffId(''); setSearch(null)
        }}>
          <option value="">Choose a service</option>
          {services.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      <Field label="Stylist">
        <select value={preferred?.id ?? ''} disabled={!service} onChange={event => {
          setStaffId(event.target.value); setSearch(null)
        }}>
          <option value="">Any stylist</option>
          {stylists.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </Field>
      <Field label="From" error={fromError}>
        <input type="date" required min={first} max={last} value={from} onChange={event => {
          const date = event.target.value
          setFrom(date)
          if (date >= first && date <= last && (to < date || to > maxEnd(date))) setTo(maxEnd(date))
          setSearch(null)
        }}/>
      </Field>
      <Field label="Through" error={toError}>
        <input type="date" required min={from || first} max={from ? maxEnd(from) : last} value={to} onChange={event => {
          setTo(event.target.value); setSearch(null)
        }}/>
      </Field>
      <div className="opening-search-action">
        <Button type="submit" disabled={!service || !validRange || openings.isFetching}>Search openings</Button>
      </div>
    </form>
    {search && (openings.isFetching ? <Loading label="Checking the diary…"/>
      : openings.error ? <ErrorState error={openings.error} retry={() => void openings.refetch()}/>
      : results.size === 0 ? <p className="opening-search-empty" role="status">
        No openings match this search. Try different dates{search.staffId ? ' or choose Any stylist' : ''}.
      </p> : <section className="opening-results" aria-label="Available openings">
        <p className="sr-only" role="status">{openings.data?.length} openings found</p>
        {[...results].map(([date, slots]) => <section className="opening-day" key={date} aria-label={longDate(date)}>
          <h3>{longDate(date)}</h3>
          <OpeningRows slots={slots.slice(0, initialRows)} date={date} onChoose={choose}/>
          {slots.length > initialRows && <details className="opening-more">
            <summary>
              <span className="opening-more-closed">Show {slots.length - initialRows} more {slots.length - initialRows === 1 ? 'time' : 'times'}</span>
              <span className="opening-more-open">Show fewer times</span>
              <span className="sr-only"> on {longDate(date)}</span>
            </summary>
            <OpeningRows slots={slots.slice(initialRows)} date={date} onChoose={choose}/>
          </details>}
        </section>)}
      </section>)}
  </div>

  function choose(slot: Slot) {
    if (search) onChoose({ start: slot.start, staffId: slot.staffId, serviceId: search.serviceId })
  }
}

function OpeningRows({ slots, date, onChoose }: { slots: Slot[]; date: string; onChoose: (opening: Slot) => void }) {
  return <ul className="opening-times">{slots.map(slot => <li key={`${slot.start}/${slot.staffId}`}>
    <button type="button" aria-label={`Choose ${time(slot.start)} with ${slot.staffName} on ${longDate(date)}`}
      onClick={() => onChoose(slot)}>
      <strong>{time(slot.start)}</strong><span>{slot.staffName}</span><ChevronRight size={16} aria-hidden="true"/>
    </button>
  </li>)}</ul>
}
