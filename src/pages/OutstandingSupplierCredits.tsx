import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CreditAmounts } from '../components/SupplierReturnCredit'
import { Button, Empty, ErrorState, Loading, PageHeading } from '../components/ui'
import { api } from '../lib/api'
import { longDate, time } from '../lib/format'
import { purchasingRoot, type OutstandingCredit } from '../lib/purchasing'

const pageSize = 50

export default function OutstandingSupplierCredits() {
  const [offset, setOffset] = useState(0)
  const query = useQuery({
    queryKey: ['outstanding-supplier-credits', offset],
    queryFn: () => api<{ items: OutstandingCredit[]; hasMore: boolean }>(`${purchasingRoot}/outstanding-credits?offset=${offset}`),
  })
  const suppliers = new Map<string, OutstandingCredit[]>()
  for (const entry of query.data?.items ?? []) {
    const rows = suppliers.get(entry.supplierId)
    if (rows) rows.push(entry)
    else suppliers.set(entry.supplierId, [entry])
  }

  return <>
    <PageHeading title="Supplier credits." description="Follow up on returns with outstanding credit."
      action={<Button asChild variant="secondary"><Link to="/app/purchase-orders">Back to orders</Link></Button>}/>
    {query.isPending ? <Loading label="Loading supplier credits…"/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
      !suppliers.size ? <section className="panel purchasing-panel">
        <Empty title={offset ? 'No returns on this page' : 'No outstanding supplier credits'}
          description={offset ? 'Go back to see earlier returns.' : 'Returns appear here once you save an expected credit with an outstanding balance.'}/>
      </section> :
      [...suppliers.entries()].map(([supplierId, entries]) => <section className="panel purchasing-panel" key={supplierId}>
        <h2>{entries[0].supplierName}</h2>
        {entries.map(entry => <article className="purchasing-credit-row" key={entry.returnId}>
          <div>
            <h3>{entry.orderReference}</h3>
            <p>Delivery {entry.deliveryReference}</p>
            <p>{entry.returnReason}</p>
            <p className="form-hint">Returned {longDate(entry.returnedAt)} at {time(entry.returnedAt)} SAST</p>
          </div>
          <CreditAmounts expected={entry.expectedAmount} credited={entry.creditedAmount} outstanding={entry.outstandingAmount}/>
          <Button asChild variant="secondary">
            <Link aria-label={`Open return on ${entry.orderReference}, delivery ${entry.deliveryReference}, ${entry.returnReason}, returned ${longDate(entry.returnedAt)} at ${time(entry.returnedAt)} SAST`}
              to={`/app/purchase-orders/${entry.orderId}#return-${entry.returnId}`}>Open return</Link>
          </Button>
        </article>)}
      </section>)}
    {(offset > 0 || query.data?.hasMore) && <div className="purchasing-pagination">
      <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(value => value - pageSize)}>Previous</Button>
      <Button variant="secondary" disabled={!query.data?.hasMore} onClick={() => setOffset(value => value + pageSize)}>Next</Button>
    </div>}
  </>
}
