import { useEffect, useId, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { api } from '../lib/api'
import { longDate, time } from '../lib/format'
import type { Status } from '../lib/types'
import { Button, ErrorState, Loading } from './ui'
import './AppointmentActivity.css'

const labels = {
  Booked: 'Booked', Confirmed: 'Confirmed', Rescheduled: 'Rescheduled',
  StylistChanged: 'Stylist changed', Cancelled: 'Cancelled', Completed: 'Completed', NoShow: 'Marked no-show',
}
const sources = {
  Staff: 'Salon staff', OnlineBooking: 'Client via online booking',
  BookingLink: 'Client via booking link', WaitlistOffer: 'Client via waitlist offer',
}
type Entry = {
  sequence: number; recordedAt: string; kind: keyof typeof labels; source: keyof typeof sources
  actorName: string | null; status: Status; previousStart: string | null; previousStylist: string | null
  start: string | null; stylist: string | null
}
type Page = { entries: Entry[]; nextBefore: number | null }

export function AppointmentActivity({ appointmentId, salonSlug }: { appointmentId: string; salonSlug: string }) {
  const panel = useId()
  const [open, setOpen] = useState(false)
  const content = useRef<HTMLElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const empty = useRef<HTMLParagraphElement>(null)
  const nextFocus = useRef<number | null>(null)
  const activity = useInfiniteQuery({
    queryKey: ['appointment-activity', salonSlug, appointmentId],
    initialPageParam: null as number | null,
    queryFn: ({ pageParam, signal }) => api<Page>(
      `/api/salon/appointments/${appointmentId}/activity${pageParam === null ? '' : `?before=${pageParam}`}`, { signal }),
    getNextPageParam: page => page.nextBefore ?? undefined,
    enabled: open, gcTime: 0, retry: false,
  })
  const entries = activity.data?.pages.flatMap(page => page.entries) ?? []

  useEffect(() => {
    const index = nextFocus.current
    if (index === null || activity.isFetching) return
    nextFocus.current = null
    if (document.activeElement !== content.current) return
    if (activity.error) {
      content.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
      return
    }
    const entry = list.current?.children.item(index) ?? list.current?.lastElementChild
    if (entry instanceof HTMLElement) entry.focus()
    else empty.current?.focus()
  }, [activity.isFetching, activity.error, activity.data])

  function requestPage(index: number) {
    nextFocus.current = index
    content.current?.focus({ preventScroll: true })
    if (index === 0) void activity.refetch()
    else void activity.fetchNextPage()
  }

  return <div className="appointment-activity">
    <Button type="button" variant="ghost" size="sm" className="appointment-activity-toggle" aria-expanded={open}
      aria-controls={panel} onClick={() => setOpen(!open)}>
      {open ? 'Hide activity timeline' : 'Activity timeline'}<ChevronDown size={16} aria-hidden="true"/>
    </Button>
    <section id={panel} ref={content} tabIndex={-1} aria-label="Appointment activity" hidden={!open} className="appointment-activity-content">
      {open && (activity.isPending ? <Loading label="Loading appointment activity…"/>
        : activity.error && !activity.data ? <ErrorState error={activity.error} retry={() => requestPage(0)}/>
        : entries.length === 0 ? <p ref={empty} tabIndex={-1} className="appointment-activity-empty" role="status">
          No activity has been recorded yet. Future booking changes will appear here.
        </p> : <>
          <ol ref={list} role="list">{entries.map(entry => <li key={entry.sequence} tabIndex={-1} className="appointment-activity-entry">
            <strong>{entry.kind === 'Booked' && entry.status === 'Confirmed' ? 'Booked and confirmed' : labels[entry.kind]}</strong>
            <p className="appointment-activity-meta">
              <span>{entry.actorName ?? sources[entry.source]}</span>
              <time dateTime={entry.recordedAt}>{longDate(entry.recordedAt)} · <span className="appointment-activity-clock">{time(entry.recordedAt)} SAST</span></time>
            </p>
            {entry.previousStart && entry.start ? <dl className="appointment-activity-change">
              <div><dt>Previous</dt><dd><ActivitySlot start={entry.previousStart} stylist={entry.previousStylist}/></dd></div>
              <div><dt>New</dt><dd><ActivitySlot start={entry.start} stylist={entry.stylist}/></dd></div>
            </dl> : entry.start && <p className="appointment-activity-slot">
              <ActivitySlot start={entry.start} stylist={entry.stylist}/>
            </p>}
          </li>)}</ol>
          {activity.isFetchNextPageError && <ErrorState error={new Error('Couldn’t load older activity. Try again below.')}/>}
          {activity.hasNextPage && <Button type="button" size="sm" variant="secondary"
            disabled={activity.isFetching} onClick={() => requestPage(entries.length)}>
            {activity.isFetchingNextPage ? 'Loading older activity…' : 'Load older activity'}
          </Button>}
        </>)}
    </section>
  </div>
}

function ActivitySlot({ start, stylist }: { start: string; stylist: string | null }) {
  return <>
    <time dateTime={start} className="appointment-activity-slot-time">
      <span>{longDate(start)}</span><span className="appointment-activity-clock">{time(start)} SAST</span>
    </time>
    {stylist && <span>{stylist}</span>}
  </>
}
