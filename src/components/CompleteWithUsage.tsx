import { useState } from 'react'
import type { ServiceProduct, ServiceProductQuantity } from '../lib/inventory'
import { Button, ErrorState, Field } from './ui'

export function CompleteWithUsage({ products, pending, error, onComplete }: {
  products: ServiceProduct[]
  pending: boolean
  error?: Error | null
  onComplete: (usage: ServiceProductQuantity[]) => void
}) {
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(products.map(p => [p.productId, String(p.quantity)])))

  return <form className="form-stack usage-form" onSubmit={event => {
    event.preventDefault()
    onComplete(products.map(p => ({ productId: p.productId, quantity: Number(quantities[p.productId]) })))
  }}>
    {products.length > 0 && <>
      <div>
        <h3>Products used during the service</h3>
        <p className="form-hint">Completion deducts these whole units from stock. Enter 0 for any unused product.</p>
      </div>
      <div className="usage-lines">{products.map(product => {
        const value = quantities[product.productId]
        return <div className="usage-line" key={product.productId}>
          <div><strong>{product.name}</strong><small>{product.sku} · {product.stock} in stock</small></div>
          <Field label="Units used" error={Number(value) > product.stock ? 'Exceeds stock' : undefined}>
            <input type="number" required inputMode="numeric" min={0} max={Math.min(product.stock, 10_000)} step={1}
              aria-label={`Units used for ${product.name}`} disabled={pending} value={value}
              onChange={event => setQuantities(current => ({ ...current, [product.productId]: event.target.value }))}/>
          </Field>
        </div>
      })}</div>
    </>}
    {error && <ErrorState error={error}/>}
    <Button type="submit" disabled={pending}>{pending ? 'Completing…' : 'Complete appointment'}</Button>
  </form>
}
