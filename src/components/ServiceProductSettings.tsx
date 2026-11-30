import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, json } from '../lib/api'
import type { Product, ServiceProduct } from '../lib/inventory'
import { Button, ErrorState, Field, FormActions, Loading } from './ui'

export function ServiceProductSettings({ serviceId }: { serviceId: string }) {
  const path = `/api/salon/services/${serviceId}/products`
  const configured = useQuery({ queryKey: ['service-products', serviceId], queryFn: () => api<ServiceProduct[]>(path) })
  const products = useQuery({ queryKey: ['products'], queryFn: () => api<Product[]>('/api/salon/products') })
  if (configured.isPending || products.isPending) return <Loading label="Loading service products…"/>
  if (configured.error || products.error) return <ErrorState error={configured.error ?? products.error}
    retry={() => { void configured.refetch(); void products.refetch() }}/>
  return <ProductSettingsForm path={path} serviceId={serviceId} configured={configured.data} products={products.data}/>
}

function ProductSettingsForm({ path, serviceId, configured, products }: {
  path: string
  serviceId: string
  configured: ServiceProduct[]
  products: Product[]
}) {
  const cache = useQueryClient()
  const [lines, setLines] = useState(() => configured.map(p => ({ productId: p.productId, quantity: String(p.quantity) })))
  const [selected, setSelected] = useState('')
  const mutation = useMutation({
    mutationFn: () => api(path, { method: 'PUT', body: json({ products: lines.map(p => ({ ...p, quantity: Number(p.quantity) })) }) }),
    onSuccess: () => {
      for (const key of [['service-products', serviceId], ['appointment-usage'], ['checkout']])
        void cache.invalidateQueries({ queryKey: key })
    },
  })
  const available = products.filter(p => p.active && !lines.some(line => line.productId === p.id))
  return <form className="form-stack" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    <div className="usage-settings-intro">
      <h3>Products used</h3>
      <p className="form-hint">Suggest whole units for this service. Staff confirm actual quantities when they complete the visit.</p>
    </div>
    <fieldset className="usage-settings-fields" disabled={mutation.isPending}>
      <div className="usage-picker">
        <Field label="Product from inventory">
          <select value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="">Choose product</option>
            {available.map(p => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
          </select>
        </Field>
        <Button type="button" variant="secondary" disabled={!available.some(p => p.id === selected) || lines.length >= 30} onClick={() => {
          setLines(current => [...current, { productId: selected, quantity: '1' }])
          setSelected('')
          mutation.reset()
        }}>Add product</Button>
      </div>
      {!products.some(p => p.active) && <p className="form-hint">Add an active product in <Link className="text-link" to="/app/inventory">Inventory</Link> to use it here.</p>}
      {lines.length >= 30 && <p className="form-hint">A service can have up to 30 products.</p>}
      <div className="usage-lines">{lines.map(line => {
        const product = products.find(p => p.id === line.productId) ?? configured.find(p => p.productId === line.productId)
        const name = product?.name ?? 'Unavailable product'
        return <div className="usage-line" key={line.productId}>
          <div><strong>{name}</strong><small>{product?.sku}{!product?.active && ' · Archived'}</small>
            <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${name}`} onClick={() => {
              setLines(current => current.filter(p => p.productId !== line.productId))
              mutation.reset()
            }}>Remove</Button>
          </div>
          <Field label="Suggested units">
            <input type="number" min={1} max={10_000} step={1} inputMode="numeric" required
              aria-label={`Suggested units for ${name}`} value={line.quantity} onChange={event => {
                setLines(current => current.map(p => p.productId === line.productId ? { ...p, quantity: event.target.value } : p))
                mutation.reset()
              }}/>
          </Field>
        </div>
      })}</div>
    </fieldset>
    {mutation.error && <ErrorState error={mutation.error}/>}
    {mutation.isSuccess && <p role="status" className="success-message">Service products saved.</p>}
    <FormActions pending={mutation.isPending} label="Save service products"/>
  </form>
}
