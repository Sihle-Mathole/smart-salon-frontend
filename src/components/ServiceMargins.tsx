import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, money } from '../lib/format'
import { Button, Empty, ErrorState, Loading } from './ui'

interface Amounts {
  serviceValue: number
  collected: number
  commission: number
  productCost: number | null
  outstanding: number
  remaining: number | null
}

interface Summary extends Amounts {
  serviceId: string
  serviceName: string
  visitCount: number
  unknownCostVisits: number
}

interface Visit extends Amounts {
  appointmentId: string
  reference: string
  start: string
  serviceName: string
  products: { name: string; sku: string; quantity: number; unitCost: number | null; cost: number | null }[]
}

interface VisitPage {
  items: Visit[]
  count: number
  offset: number
  pageSize: number
}

const endpoint = '/api/salon/service-margins'
const formatCost = (amount: number | null) => amount === null ? 'Unavailable' : money(amount)

function MarginAmounts({ amounts }: { amounts: Amounts }) {
  return <dl className="service-margin-amounts">
    <div><dt>Service value</dt><dd>{money(amounts.serviceValue)}</dd></div>
    <div><dt>Net collected</dt><dd>{money(amounts.collected)}</dd></div>
    <div><dt>Product cost</dt><dd>{formatCost(amounts.productCost)}</dd></div>
    <div><dt>Net commission</dt><dd>{money(amounts.commission)}</dd></div>
    <div><dt>Service balance due</dt><dd>{money(amounts.outstanding)}</dd></div>
    <div><dt>Left before overheads</dt><dd>{formatCost(amounts.remaining)}</dd></div>
  </dl>
}

function MarginVisits({ serviceId, from, to }: { serviceId: string; from: string; to: string }) {
  const salon = useAuth()!.salonSlug
  const [offset, setOffset] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const query = useQuery({
    queryKey: ['service-margins', salon, from, to, serviceId, offset],
    queryFn: ({ signal }) => api<VisitPage>(`${endpoint}/${serviceId}/visits?from=${from}&to=${to}&offset=${offset}`, { signal }),
  })

  function changePage(nextOffset: number) {
    heading.current?.focus()
    setOffset(nextOffset)
  }

  return <div className="service-margin-visits">
    <h4 ref={heading} tabIndex={-1}>Completed visits</h4>
    {query.isPending ? <Loading label="Loading completed visits…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      <>
        {!query.data.items.length && <p className="form-hint">No visits on this page.</p>}
        {query.data.items.map(visit => <article className="service-margin-visit" key={visit.appointmentId}>
          <div className="service-margin-visit-heading">
            <div><strong>{visit.reference}</strong><p>{visit.serviceName} · {longDate(visit.start)}</p></div>
            <Button asChild variant="secondary">
              <Link to={`/app/appointments/${visit.appointmentId}/checkout`} aria-label={`Open checkout for ${visit.reference}`}>Open checkout</Link>
            </Button>
          </div>
          <MarginAmounts amounts={visit}/>
          {visit.products.length > 0 && <div className="service-margin-products">
            <strong>Products used</strong>
            <ul>{visit.products.map(product => <li key={product.sku}>
              {product.name} ({product.sku}) · {product.quantity} × {formatCost(product.unitCost)} · {formatCost(product.cost)} total
            </li>)}</ul>
          </div>}
          {!visit.products.length && <p className="form-hint">{visit.productCost === null ? 'No saved product costs for this visit.' : 'No products used.'}</p>}
        </article>)}
        {(offset > 0 || query.data.count > query.data.pageSize) && <div className="service-margin-pagination">
          <Button variant="secondary" disabled={offset === 0} onClick={() => changePage(Math.max(0, offset - query.data.pageSize))}>Previous</Button>
          <span aria-live="polite">{query.data.items.length > 0 && `${offset + 1}–${offset + query.data.items.length} of ${query.data.count}`}</span>
          <Button variant="secondary" disabled={offset + query.data.pageSize >= query.data.count} onClick={() => changePage(offset + query.data.pageSize)}>Next</Button>
        </div>}
      </>}
  </div>
}

export function ServiceMargins({ from, to }: { from: string; to: string }) {
  const salon = useAuth()!.salonSlug
  const [selected, setSelected] = useState<string | null>(null)
  const query = useQuery({
    queryKey: ['service-margins', salon, from, to],
    queryFn: ({ signal }) => api<Summary[]>(`${endpoint}?from=${from}&to=${to}`, { signal }),
  })

  return <section className="panel service-margin-panel" aria-labelledby="service-margin-title">
    <div className="panel-heading">
      <div>
        <h2 id="service-margin-title">Service margins</h2>
        <p>Completed visits in the selected period, including payments and reversals recorded later.</p>
      </div>
    </div>
    <p className="form-hint service-margin-note">
      Left before overheads is net service collections minus the cost of products used and net commission.
      Product costs are saved at completion. Net commission includes reversals.
    </p>
    {query.isPending ? <Loading label="Loading service margins…"/> :
      query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      !query.data.length ? <Empty title="No completed visits in this period" description="Choose a wider report period to see more visits."/> :
      <div>
        {query.data.map(row => {
          const open = selected === row.serviceId
          const target = `margin-visits-${row.serviceId}`
          return <article className="service-margin-row" key={row.serviceId}>
            <div className="service-margin-row-heading">
              <div>
                <h3>{row.serviceName}</h3>
                <p>{row.visitCount} {row.visitCount === 1 ? 'visit' : 'visits'}
                  {row.unknownCostVisits > 0 && ` · ${row.unknownCostVisits} with unknown product costs`}</p>
              </div>
              <Button variant="secondary" aria-expanded={open} aria-controls={target} aria-label={`${open ? 'Hide' : 'View'} visits for ${row.serviceName}`}
                onClick={() => setSelected(open ? null : row.serviceId)}>
                {open ? 'Hide visits' : 'View visits'} <ChevronDown className="service-margin-chevron" size={16}/>
              </Button>
            </div>
            <MarginAmounts amounts={row}/>
            <div id={target} hidden={!open}>
              {open && <MarginVisits key={`${from}/${to}`} serviceId={row.serviceId} from={from} to={to}/>}
            </div>
          </article>
        })}
      </div>}
  </section>
}
