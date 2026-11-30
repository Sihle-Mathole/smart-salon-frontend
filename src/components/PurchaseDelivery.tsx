import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { longDate, time } from '../lib/format'
import type { Product } from '../lib/inventory'
import type { PurchaseLine, PurchaseReceipt, ReturnDelivery } from '../lib/purchasing'
import { Button, ErrorState, Field, Loading } from './ui'
import SupplierReturnCredit from './SupplierReturnCredit'

export function PurchaseDelivery({ orderId, version, receipt, lines, returning, busy, error, retry, saved, toggle, submit }: {
  orderId: string
  version: number
  receipt: PurchaseReceipt
  lines: PurchaseLine[]
  returning: boolean
  busy: boolean
  error: Error | null
  retry: ReturnDelivery | null
  saved: boolean
  toggle: () => void
  submit: (input: ReturnDelivery) => void
}) {
  const id = `delivery-${receipt.id}`
  const { hash } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const matchesReturn = receipt.returns?.some(entry => hash === `#return-${entry.id}`)
  useEffect(() => {
    const target = hash === `#${id}` ? heading.current : matchesReturn ? document.getElementById(hash.slice(1)) : null
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }, [hash, id, matchesReturn])

  const returns = receipt.returns ?? []
  const returnedLines = returns.flatMap(entry => entry.lines)
  const products = receipt.lines.map(item => ({
    ...lines.find(line => line.id === item.orderLineId)!,
    delivered: item.quantity,
    returned: returnedLines.reduce((sum, line) =>
      sum + (line.orderLineId === item.orderLineId ? line.quantity : 0), 0),
  }))
  const canReturn = products.some(p => p.delivered > p.returned)

  return <article className="purchasing-delivery" aria-labelledby={id}>
    <div className="purchasing-delivery-heading">
      <div>
        <h3 id={id} ref={heading} tabIndex={-1}>{receipt.deliveryReference}</h3>
        <small>{longDate(receipt.recordedAt)} {time(receipt.recordedAt)} SAST · {receipt.recordedBy}</small>
      </div>
      {(canReturn || returning) && <Button type="button" variant="secondary" disabled={busy} aria-expanded={returning} onClick={toggle}>
        {returning ? 'Cancel return' : 'Return items'}
      </Button>}
    </div>
    {receipt.notes && <p>{receipt.notes}</p>}
    <ul className="purchasing-delivery-lines">
      {products.map(p => <li key={p.id}>{p.name} · {p.delivered} received{p.returned > 0 && ` · ${p.returned} returned`}</li>)}
    </ul>
    {returning && <ReturnForm receiptId={receipt.id} products={products} busy={busy} error={error} retry={retry} submit={submit}/>}
    {saved && <p role="status" className="success-message">Return recorded and stock updated.</p>}
    {returns.map(entry => <div className="purchasing-return-record" key={entry.id}>
      <h4 id={`return-${entry.id}`} tabIndex={-1}>Supplier return</h4>
      <small>{longDate(entry.recordedAt)} {time(entry.recordedAt)} SAST · {entry.recordedBy}</small>
      <p>{entry.reason}</p>
      <ul className="purchasing-delivery-lines">
        {entry.lines.map(line => <li key={line.orderLineId}>{lines.find(p => p.id === line.orderLineId)?.name} · {line.quantity} returned</li>)}
      </ul>
      <SupplierReturnCredit orderId={orderId} version={version} entry={entry}/>
    </div>)}
  </article>
}

function ReturnForm({ receiptId, products, busy, error, retry, submit }: {
  receiptId: string
  products: (PurchaseLine & { delivered: number; returned: number })[]
  busy: boolean
  error: Error | null
  retry: ReturnDelivery | null
  submit: (input: ReturnDelivery) => void
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [reason, setReason] = useState('')
  const stock = useQuery({ queryKey: ['products'], queryFn: () => api<Product[]>('/api/salon/products') })
  const rows = products.map(product => {
    const onHand = stock.data?.find(p => p.id === product.productId)?.stock ?? 0
    const remaining = product.delivered - product.returned
    return { ...product, onHand, remaining, max: Math.min(onHand, remaining) }
  })
  const selected = rows.filter(row => Number(quantities[row.id]) > 0)
  const lines = selected.map(row => ({ orderLineId: row.id, quantity: Number(quantities[row.id]) }))
  const trimmedReason = reason.replace(/[\r\n\t]+/g, ' ').trim()
  const retrying = retry?.reason === trimmedReason && retry.lines.length === lines.length &&
    retry.lines.every(item => Number(quantities[item.orderLineId]) === item.quantity)
  const exceedsLimit = !retrying && selected.some(row => Number(quantities[row.id]) > row.max)
  return <form className="form-stack purchasing-return-form" aria-label="Return items from this delivery" onSubmit={event => {
    event.preventDefault()
    if (busy || !selected.length || exceedsLimit || !trimmedReason) return
    submit(retrying ? retry : { kind: 'return', receiptId, reason: trimmedReason, lines })
  }}>
    <h4>Return items from this delivery</h4>
    <p className="form-hint">Recording a return deducts these units from stock. Enter 0 for items you’re keeping.</p>
    {stock.isPending ? <Loading label="Checking stock…"/> : stock.error ? <ErrorState error={stock.error} retry={() => void stock.refetch()}/> :
      <fieldset className="purchasing-fields" disabled={busy}>
        {rows.map(row => <div className="purchasing-receive-line" key={row.id}>
          <div><strong>{row.name}</strong><p>{row.remaining} returnable · {row.onHand} on hand</p></div>
          <Field label="Units to return">
            <input aria-label={`Return quantity for ${row.name}`} required type="number" min={0} max={retrying ? undefined : row.max} step={1}
              value={quantities[row.id] ?? '0'} onChange={event => setQuantities({ ...quantities, [row.id]: event.target.value })}/>
          </Field>
        </div>)}
        <Field label="Return reason">
          <textarea required rows={2} maxLength={300} value={reason} onChange={event => setReason(event.target.value)}/>
        </Field>
      </fieldset>}
    {error && <ErrorState error={error}/>}
    {exceedsLimit && <p className="form-hint" role="status">Adjust the quantities to fit the stock and delivery limits above.</p>}
    <Button type="submit" disabled={busy || stock.isPending || !!stock.error || !selected.length || exceedsLimit || !trimmedReason}>
      {busy ? 'Saving…' : retrying ? 'Check return status' : 'Record supplier return'}
    </Button>
  </form>
}
