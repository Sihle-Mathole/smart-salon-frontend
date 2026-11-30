import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorState, Loading } from './ui'

interface OpeningCounts {
  tracked: number
  booked: number
  completed: number
  upcoming: number
  cancelled: number
  noShow: number
  awaitingOutcome: number
}

interface OfferCounts {
  total: number
  accepted: number
  declined: number
  expired: number
  pending: number
  withdrawn: number
  unavailable: number
}

interface Report {
  openings: OpeningCounts
  reception: OfferCounts
  automatic: OfferCounts
}

const offerOutcomes = [
  ['accepted', 'Accepted'],
  ['declined', 'Declined'],
  ['expired', 'Expired'],
  ['pending', 'Pending'],
  ['withdrawn', 'Withdrawn'],
  ['unavailable', 'Unavailable'],
] as const

export function WaitlistPerformance({ from, to }: { from: string; to: string }) {
  const salon = useAuth()!.salonSlug
  const query = useQuery({
    queryKey: ['waitlist-performance', salon, from, to],
    queryFn: ({ signal }) => api<Report>(`/api/salon/waitlist-performance?from=${from}&to=${to}`, { signal }),
    refetchOnMount: 'always',
  })

  return <section className="panel waitlist-report" aria-labelledby="waitlist-report-title">
    <div className="panel-heading">
      <div>
        <h2 id="waitlist-report-title">Waitlist performance</h2>
        <p>Openings and offers recorded in the selected period, with their current outcomes.</p>
      </div>
    </div>
    {query.isPending ? <Loading label="Loading waitlist performance…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      <WaitlistResults report={query.data}/>}
  </section>
}

function WaitlistResults({ report: { openings, reception, automatic } }: { report: Report }) {
  const hasOffers = reception.total + automatic.total > 0
  if (openings.tracked === 0 && !hasOffers) {
    return <div className="waitlist-report-empty">
      <h3>No waitlist activity in this period</h3>
      <p className="form-hint">Choose a wider report period to include earlier openings and offers.</p>
    </div>
  }

  return <div className="waitlist-report-body">
    <section aria-labelledby="waitlist-opening-counts">
      <h3 id="waitlist-opening-counts">Openings tracked by automatic matching</h3>
      {openings.tracked > 0 ? <>
        <dl className="waitlist-report-totals">
          <div><dt>Tracked</dt><dd>{openings.tracked}</dd></div>
          <div><dt>Booked</dt><dd>{openings.booked}</dd></div>
          <div><dt>Completed</dt><dd>{openings.completed}</dd></div>
        </dl>
        <p className="form-hint">Each opening counts once, even if several clients received offers.</p>
        <dl className="waitlist-report-visits" aria-label="Other booking outcomes">
          <div><dt>Upcoming</dt><dd>{openings.upcoming}</dd></div>
          <div><dt>Cancelled</dt><dd>{openings.cancelled}</dd></div>
          <div><dt>No-show</dt><dd>{openings.noShow}</dd></div>
          <div><dt>Awaiting outcome</dt><dd>{openings.awaitingOutcome}</dd></div>
        </dl>
      </> : <p className="form-hint">No openings were tracked in this period.</p>}
    </section>
    <section aria-labelledby="waitlist-offer-counts">
      <h3 id="waitlist-offer-counts">Offer outcomes</h3>
      {hasOffers ? <table aria-labelledby="waitlist-offer-counts">
        <thead><tr><th scope="col">Outcome</th><th scope="col">Reception</th><th scope="col">Automatic</th></tr></thead>
        <tbody>
          {offerOutcomes.map(([key, label]) => <tr key={key}>
            <th scope="row">{label}</th><td>{reception[key]}</td><td>{automatic[key]}</td>
          </tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Total offers</th><td>{reception.total}</td><td>{automatic.total}</td></tr></tfoot>
      </table> : <p className="form-hint">No offers were recorded in this period.</p>}
    </section>
  </div>
}
