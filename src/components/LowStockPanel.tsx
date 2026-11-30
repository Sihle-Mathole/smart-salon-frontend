import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { Button, ErrorState, Loading } from './ui'

interface LowStockProduct {
  id: string
  name: string
  sku: string
  stock: number
  threshold: number
  onOrder: number
  order: { id: string; reference: string; status: string } | null
  hasSupplier: boolean
}

const pageSize = 5

function ReorderLink({ product }: { product: LowStockProduct }) {
  const { order, hasSupplier } = product
  const to = order ? `/app/purchase-orders/${order.id}`
    : hasSupplier ? `/app/purchase-orders/new?product=${product.id}` : '/app/suppliers'
  const label = order ? (order.status === 'Draft' ? 'Open draft' : 'Open order')
    : hasSupplier ? 'Draft purchase order' : 'Manage suppliers'
  return <Button asChild variant="secondary" size="sm">
    <Link to={to} aria-label={`${label} for ${product.name}`}>{label}</Link>
  </Button>
}

export function LowStockPanel() {
  const [offset, setOffset] = useState(0)
  const query = useQuery({
    queryKey: ['products', 'low-stock', offset],
    queryFn: ({ signal }) => api<{ items: LowStockProduct[]; hasMore: boolean }>(`/api/salon/products/low-stock?offset=${offset}`, { signal }),
    refetchInterval: 60_000,
  })

  return <section className="panel low-stock-panel" aria-labelledby="low-stock-heading">
    <div className="panel-heading">
      <div><h2 id="low-stock-heading">Needs reorder</h2><p>Products at or below threshold, with units due across all placed orders.</p></div>
      <Button asChild variant="ghost" size="sm"><Link to="/app/inventory">View inventory <ArrowRight size={15}/></Link></Button>
    </div>
    {query.isPending ? <Loading label="Loading low-stock products…"/>
      : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/>
      : query.data.items.length === 0 ? <p className="low-stock-empty">
        {offset ? 'There are no low-stock products on this page.' : 'No products are at or below their reorder threshold.'}
      </p>
      : <div className="table-scroll">
        <table className="responsive-table" role="table" aria-labelledby="low-stock-heading">
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">Product</th>
            <th scope="col" role="columnheader">In stock</th>
            <th scope="col" role="columnheader">Units due</th>
            <th scope="col" role="columnheader">Actions</th>
          </tr></thead>
          <tbody role="rowgroup">{query.data.items.map(product => <tr role="row" key={product.id}>
            <td role="cell" data-label="Product"><strong>{product.name}</strong><small>{product.sku}</small></td>
            <td role="cell" data-label="In stock"><strong>{product.stock}</strong><small>Threshold {product.threshold}</small></td>
            <td role="cell" data-label="Units due"><strong>{product.onOrder}</strong></td>
            <td role="cell" data-label="Actions">
              <div className="low-stock-action">
                {product.order && <small>{product.order.reference}</small>}
                <ReorderLink product={product}/>
              </div>
            </td>
          </tr>)}</tbody>
        </table>
      </div>}
    {(offset > 0 || query.data?.hasMore) && <nav className="low-stock-pagination" aria-label="Low-stock pages">
      <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(offset - pageSize)}>Previous</Button>
      <span aria-live="polite">Page {offset / pageSize + 1}</span>
      <Button size="sm" variant="secondary" disabled={!query.data?.hasMore} onClick={() => setOffset(offset + pageSize)}>Next</Button>
    </nav>}
  </section>
}
