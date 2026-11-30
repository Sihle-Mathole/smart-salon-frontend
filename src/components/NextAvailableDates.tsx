import { useId, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { api } from '../lib/api'
import { longDate } from '../lib/format'
import { ErrorState, Loading } from './ui'
import './NextAvailableDates.css'

type AvailableDates = { through: string; dates: string[] }

export function NextAvailableDates({ salonSlug, serviceId, staffId, after, onChoose }: {
  salonSlug: string; serviceId: string; staffId: string; after: string; onChoose: (date: string) => void
}) {
  const heading = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const dates = useQuery({
    queryKey: ['slots', salonSlug, 'next-available-dates', serviceId, staffId, after],
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({ serviceId, after })
      if (staffId) query.set('staffId', staffId)
      return api<AvailableDates>(`/api/public/salons/${encodeURIComponent(salonSlug)}/next-available-dates?${query}`, { signal }, false)
    },
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  })

  return <section className="next-available-dates" aria-labelledby={heading}>
    <h4 id={heading} ref={headingRef} tabIndex={-1}>Next available dates</h4>
    {dates.isFetching ? <Loading label="Checking the next few days…"/>
      : dates.error ? <ErrorState error={new Error('We couldn’t check the next available dates.')}
          retry={() => { headingRef.current?.focus(); void dates.refetch() }} retryLabel="Retry date search"/>
      : dates.data && (dates.data.dates.length > 0 ? <>
        <p className="form-hint" role="status">Choose a date to see its available times.</p>
        <ul>
          {dates.data.dates.map(date => <li key={date}>
            <button type="button" onClick={() => onChoose(date)}>
              <time dateTime={date}>{longDate(date)}</time>
              <ChevronRight size={17} aria-hidden="true"/>
            </button>
          </li>)}
        </ul>
      </> : <p className="form-hint" role="status">No openings through {longDate(dates.data.through)}. Try another date or specialist.</p>)}
  </section>
}
