import { useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { ApiError, api, json } from '../lib/api'
import { longDate, money, time } from '../lib/format'
import type { Product } from '../lib/inventory'
import { purchasingRoot, type DraftInput, type PurchaseOrder, type ReturnDelivery, type Supplier, type SupplierInput } from '../lib/purchasing'
import { PurchaseDelivery } from '../components/PurchaseDelivery'
import { Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'

function usePurchasingInvalidation() {
  const cache = useQueryClient()
  return () => { for (const key of ['suppliers', 'purchase-orders', 'purchase-order', 'products', 'stock-history']) void cache.invalidateQueries({ queryKey: [key] }) }
}
function BackToInventory() { return <Button asChild variant="ghost"><Link to="/app/inventory">Back to inventory</Link></Button> }
function Stamp({ at, by }: { at: string; by: string }) { return <small>{longDate(at)} {time(at)} SAST · {by}</small> }

export function Suppliers() {
  const query = useQuery({ queryKey: ['suppliers'], queryFn: () => api<Supplier[]>('/api/salon/suppliers') })
  const products = useQuery({ queryKey: ['products'], queryFn: () => api<Product[]>('/api/salon/products') })
  const [editor, setEditor] = useState<Supplier | 'new' | null>(null), [search, setSearch] = useState(''), [message, setMessage] = useState('')
  if (query.isPending || products.isPending) return <Loading label="Loading suppliers..."/>
  if (query.error || products.error) return <ErrorState error={query.error ?? products.error} retry={() => { void query.refetch(); void products.refetch() }}/>
  const rows = query.data.filter(s => `${s.name} ${s.contactName} ${s.email ?? ''}`.toLowerCase().includes(search.toLowerCase().trim()))
  return <><PageHeading title="Suppliers." description="Keep supplier contacts and supplied products ready for restocking." action={<div className="inventory-heading-actions"><BackToInventory/><Button disabled={editor !== null} onClick={() => { setMessage(''); setEditor('new') }}><Plus size={16}/>Add supplier</Button></div>}/>
    {message && <p className="success-message" role="status">{message}</p>}
    {editor !== null && <SupplierForm key={editor === 'new' ? 'new' : editor.id + editor.version} supplier={editor === 'new' ? undefined : editor} products={products.data} close={() => setEditor(null)} saved={() => { setEditor(null); setMessage('Supplier saved.') }}/ >}
    <section className="panel purchasing-panel" aria-label="Supplier register"><Field label="Search suppliers"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, contact or email"/></Field>
      {!rows.length ? <Empty title={query.data.length ? 'No matching suppliers' : 'No suppliers yet'} description={query.data.length ? 'Change your search to see more suppliers.' : 'Add a supplier and select their products before creating a purchase order.'}/> : rows.map(s => <article className="purchasing-record" key={s.id}><div><h2>{s.name}</h2><p>{s.active ? 'Active' : 'Archived'} · {s.productIds.length} supplied products</p><p>{[s.contactName, s.email, s.phone].filter(Boolean).join(' · ') || 'No contact details saved'}</p></div><div className="inventory-row-actions"><Button variant="secondary" disabled={editor !== null} onClick={() => { setMessage(''); setEditor(s) }}>Edit supplier</Button>{s.active && <Button asChild variant="ghost"><Link to={`/app/purchase-orders/new?supplier=${s.id}`}>Create order</Link></Button>}</div></article>)}
    </section></>
}
function SupplierForm({ supplier, products, close, saved }: { supplier?: Supplier; products: Product[]; close: () => void; saved: () => void }) {
  const invalidate = usePurchasingInvalidation(), [search, setSearch] = useState('')
  const [value, setValue] = useState<SupplierInput>(() => ({ name: supplier?.name ?? '', contactName: supplier?.contactName ?? '', email: supplier?.email ?? '', phone: supplier?.phone ?? '', active: supplier?.active ?? true, productIds: supplier?.productIds ?? [] })), [request, setRequest] = useState(() => crypto.randomUUID())
  const edit = (p: Partial<SupplierInput>) => { setValue(v => ({ ...v, ...p })); setRequest(crypto.randomUUID()) }
  const mutation = useMutation({ mutationFn: () => api<Supplier>(`/api/salon/suppliers${supplier ? '/' + supplier.id : ''}`, { method: supplier ? 'PUT' : 'POST', body: json({ requestId: request, version: supplier?.version ?? 0, supplier: value }) }), onSuccess: () => { invalidate(); saved() } })
  const rows = products.filter(p => `${p.name} ${p.sku}`.toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="panel purchasing-panel" aria-label={supplier ? 'Edit supplier' : 'New supplier'}><h2>{supplier ? 'Edit supplier' : 'New supplier'}</h2><p className="form-hint">Archive a supplier to stop new orders. Existing orders keep their saved supplier details.</p>{mutation.error && <ErrorState error={mutation.error}/>}
    <form className="form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}><fieldset disabled={mutation.isPending} className="purchasing-fields"><div className="form-grid"><Field label="Supplier name"><input autoFocus required maxLength={120} value={value.name} onChange={e => edit({ name: e.target.value })}/></Field><Field label="Contact name (optional)"><input maxLength={100} value={value.contactName} onChange={e => edit({ contactName: e.target.value })}/></Field><Field label="Supplier email (optional)"><input type="email" maxLength={254} value={value.email ?? ''} onChange={e => edit({ email: e.target.value })}/></Field><Field label="Supplier phone (optional)"><input type="tel" maxLength={40} value={value.phone} onChange={e => edit({ phone: e.target.value })}/></Field></div>
      <Field label="Supplier status"><select value={value.active ? 'active' : 'archived'} onChange={e => edit({ active: e.target.value === 'active' })}><option value="active">Active</option><option value="archived">Archived</option></select></Field>
      <fieldset className="purchasing-products"><legend>Supplied products ({value.productIds.length} selected)</legend><Field label="Find supplied products"><input value={search} onChange={e => setSearch(e.target.value)}/></Field><div className="purchasing-checks">{!rows.length ? <p>No matching products. Add products in Inventory first.</p> : rows.map(p => <label key={p.id}><input type="checkbox" checked={value.productIds.includes(p.id)} onChange={e => edit({ productIds: e.target.checked ? [...value.productIds, p.id] : value.productIds.filter(x => x !== p.id) })}/><span>{p.name}<small>{p.sku}{!p.active ? ' · Archived product' : ''}</small></span></label>)}</div></fieldset>
    </fieldset><div className="inventory-row-actions"><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving...' : 'Save supplier'}</Button><Button type="button" variant="ghost" disabled={mutation.isPending} onClick={close}>Cancel edit</Button></div>{supplier && <p className="form-hint">If this supplier changed elsewhere, cancel this edit and reopen it after refreshing.</p>}</form></section>
}

export default function PurchaseOrders() {
  const [search, setSearch] = useState(''), [filter, setFilter] = useState({ search: '', status: '', offset: 0 })
  const query = useQuery({ queryKey: ['purchase-orders', filter], queryFn: () => api<{ items: PurchaseOrder[]; total: number; offset: number }>(`${purchasingRoot}?${new URLSearchParams({ ...filter, offset: String(filter.offset) })}`) })
  return <><PageHeading title="Purchase orders." description="Plan restocking and receive deliveries into inventory." action={<div className="inventory-heading-actions"><BackToInventory/><Button asChild variant="secondary"><Link to="/app/purchase-orders/outstanding-credits">Supplier credits</Link></Button><Button asChild variant="secondary"><Link to="/app/suppliers">Suppliers</Link></Button><Button asChild><Link to="/app/purchase-orders/new"><Plus size={16}/>New order</Link></Button></div>}/>
    <section className="panel purchasing-panel" aria-label="Purchase order register"><form className="purchasing-toolbar" onSubmit={e => { e.preventDefault(); setFilter(f => ({ ...f, search: search.trim(), offset: 0 })) }}><Field label="Search orders"><input maxLength={100} value={search} onChange={e => setSearch(e.target.value)} placeholder="Order reference or supplier"/></Field><Field label="Order status"><select value={filter.status} onChange={e => setFilter(f => ({ ...f, status: e.target.value, offset: 0 }))}><option value="">All statuses</option>{['Draft', 'Ordered', 'Partially received', 'Received', 'Cancelled'].map(s => <option key={s}>{s}</option>)}</select></Field><Button variant="secondary" type="submit">Search</Button><Button variant="ghost" type="button" onClick={() => void query.refetch()}>Refresh</Button></form>
      {query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : !query.data.items.length ? <Empty title={filter.search || filter.status ? 'No matching orders' : 'No purchase orders yet'} description="Add a supplier and their products, then save your first order as a draft."/> : <>{query.data.items.map(o => <article className="purchasing-record" key={o.id}><div><h2>{o.supplierName}</h2><p>{o.reference} · <strong>{o.status}</strong></p><p>{o.lines.reduce((n, l) => n + l.received, 0)} of {o.lines.reduce((n, l) => n + l.quantity, 0)} units received · {money(o.total)}</p><Stamp at={o.recordedAt} by={o.recordedBy}/></div><Button asChild variant="secondary"><Link to={`/app/purchase-orders/${o.id}`}>Open order</Link></Button></article>)}<div className="purchasing-pagination"><span>{filter.offset + 1}–{Math.min(filter.offset + 50, query.data.total)} of {query.data.total} orders</span><Button variant="secondary" disabled={!filter.offset} onClick={() => setFilter(f => ({ ...f, offset: Math.max(0, f.offset - 50) }))}>Previous</Button><Button variant="secondary" disabled={filter.offset + 50 >= query.data.total} onClick={() => setFilter(f => ({ ...f, offset: f.offset + 50 }))}>Next</Button></div></>}
    </section></>
}
export function PurchaseDraft() {
  const { id } = useParams(), [params] = useSearchParams()
  const suppliers = useQuery({ queryKey: ['suppliers'], queryFn: () => api<Supplier[]>('/api/salon/suppliers') }), products = useQuery({ queryKey: ['products'], queryFn: () => api<Product[]>('/api/salon/products') })
  const order = useQuery({ queryKey: ['purchase-order', id], queryFn: () => api<PurchaseOrder>(`${purchasingRoot}/${id}`), enabled: !!id })
  if (suppliers.isPending || products.isPending || id && order.isPending) return <Loading label="Loading purchase draft..."/>
  if (suppliers.error || products.error || order.error) return <ErrorState error={suppliers.error ?? products.error ?? order.error} retry={() => { void suppliers.refetch(); void products.refetch(); if (id) void order.refetch() }}/>
  if (order.data && order.data.status !== 'Draft') return <><ErrorState error={new Error('This order is no longer a draft. Open it to see its current status.')}/><Button asChild><Link to={`/app/purchase-orders/${id}`}>Open order</Link></Button></>
  return <DraftForm key={id ? id + ':' + order.data?.version : 'new'} order={order.data} suppliers={suppliers.data} products={products.data} productId={params.get('product')} supplierId={params.get('supplier')}/>
}
function DraftForm({ order, suppliers, products, productId, supplierId }: { order?: PurchaseOrder; suppliers: Supplier[]; products: Product[]; productId: string | null; supplierId: string | null }) {
  const navigate = useNavigate(), invalidate = usePurchasingInvalidation()
  const [value, setValue] = useState<DraftInput>(() => {
    if (order) return { supplierId: order.supplierId, expectedOn: order.expectedOn, notes: order.notes, lines: order.lines.map(l => ({ productId: l.productId, quantity: l.quantity, unitCost: l.unitCost })) }
    const p = products.find(x => x.id === productId && x.active), s = suppliers.find(x => x.active && (supplierId ? x.id === supplierId : p ? x.productIds.includes(p.id) : false))
    return { supplierId: s?.id ?? '', expectedOn: null, notes: '', lines: p && s ? [{ productId: p.id, quantity: Math.min(10000, Math.max(1, p.lowStockThreshold - p.stock + 1)), unitCost: p.cost ?? 0 }] : [] }
  })
  const [request, setRequest] = useState(() => crypto.randomUUID()), [selected, setSelected] = useState('')
  const edit = (p: Partial<DraftInput>) => { setValue(v => ({ ...v, ...p })); setRequest(crypto.randomUUID()) }
  const supplier = suppliers.find(s => s.id === value.supplierId), available = products.filter(p => p.active && supplier?.productIds.includes(p.id) && value.lines.every(l => l.productId !== p.id))
  const mutation = useMutation({ mutationFn: () => api<PurchaseOrder>(purchasingRoot + (order ? '/' + order.id : ''), { method: order ? 'PUT' : 'POST', body: json({ ...value, requestId: request, version: order?.version ?? 0 }) }), onSuccess: o => { invalidate(); navigate(`/app/purchase-orders/${o.id}`) } })
  const total = value.lines.reduce((n, l) => n + l.quantity * l.unitCost, 0)
  return <><PageHeading title={order ? 'Edit purchase draft.' : 'New purchase order.'} description="Choose a supplier and expected costs. Stock changes only when deliveries are received." action={<Button asChild variant="ghost"><Link to="/app/purchase-orders">Back to orders</Link></Button>}/>
    <section className="panel purchasing-panel"><h2>{order?.reference ?? 'Order details'}</h2>{mutation.error && <ErrorState error={mutation.error}/>}
      {!suppliers.some(s => s.active) && <p className="inventory-notice">Add an active supplier first. <Link to="/app/suppliers">Manage suppliers</Link></p>}
      {productId && !value.lines.length && <p className="form-hint">Choose an active supplier that supplies this product. You can update supplied products in Suppliers.</p>}
      <form className="form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}><fieldset disabled={mutation.isPending} className="purchasing-fields"><div className="form-grid"><Field label="Order supplier" hint="Changing supplier clears product lines."><select required value={value.supplierId} onChange={e => { edit({ supplierId: e.target.value, lines: [] }); setSelected('') }}><option value="">Choose supplier</option>{suppliers.filter(s => s.active || s.id === value.supplierId).map(s => <option key={s.id} value={s.id}>{s.name}{!s.active ? ' (Archived)' : ''}</option>)}</select></Field><Field label="Expected delivery date (optional)"><input type="date" value={value.expectedOn ?? ''} onChange={e => edit({ expectedOn: e.target.value || null })}/></Field></div><Field label="Order notes (optional)"><input maxLength={500} value={value.notes} onChange={e => edit({ notes: e.target.value })}/></Field>
      <div className="purchasing-picker"><Field label="Product to order"><select value={selected} onChange={e => setSelected(e.target.value)}><option value="">Choose supplied product</option>{available.map(p => <option key={p.id} value={p.id}>{p.name} · {p.sku} · {p.stock} on hand</option>)}</select></Field><Button type="button" variant="secondary" disabled={!selected || value.lines.length >= 30} onClick={() => { const p = available.find(p => p.id === selected); if (p) edit({ lines: [...value.lines, { productId: p.id, quantity: 1, unitCost: p.cost ?? 0 }] }); setSelected('') }}>Add order line</Button></div>
      {supplier && !available.length && !value.lines.length && <p className="form-hint">No active products are assigned to this supplier. <Link to="/app/suppliers">Update supplied products</Link>.</p>}
      {value.lines.map((l, i) => { const p = products.find(p => p.id === l.productId); return <div className="purchasing-draft-line" key={l.productId}><div><strong>{p?.name ?? 'Unavailable product'}</strong><small>{p?.sku}</small></div><Field label="Order quantity"><input aria-label={`Order quantity for ${p?.name}`} required type="number" min="1" max="10000" step="1" value={l.quantity} onChange={e => edit({ lines: value.lines.map((x, j) => j === i ? { ...x, quantity: Number(e.target.value) } : x) })}/></Field><Field label="Unit cost (ZAR)"><input aria-label={`Unit cost (ZAR) for ${p?.name}`} required type="number" min="0" max="999999.99" step="0.01" value={l.unitCost} onChange={e => edit({ lines: value.lines.map((x, j) => j === i ? { ...x, unitCost: Number(e.target.value) } : x) })}/></Field><Button type="button" variant="ghost" aria-label={`Remove ${p?.name}`} onClick={() => edit({ lines: value.lines.filter((_, j) => i !== j) })}>Remove</Button></div> })}
      </fieldset><p className="purchasing-total">Expected order cost <strong>{money(total)}</strong></p><p className="form-hint">Up to 30 products per order. Expected costs do not update catalogue costs or record a supplier payment.</p><Button type="submit" disabled={mutation.isPending || !value.lines.length || !supplier?.active || total > 99999999.99}>{mutation.isPending ? 'Saving...' : 'Save draft'}</Button></form>
    </section></>
}

type OrderAction = { kind: 'place' | 'cancel'; reason?: string } | { kind: 'receive'; deliveryReference: string; notes: string; lines: { orderLineId: string; quantity: number }[] } | ReturnDelivery
export function PurchaseDetail() {
  const { id } = useParams(), invalidate = usePurchasingInvalidation(), cache = useQueryClient()
  const query = useQuery({ queryKey: ['purchase-order', id], queryFn: () => api<PurchaseOrder>(`${purchasingRoot}/${id}`) })
  const request = useRef({ fp: '', id: '', version: 0 }), [cancel, setCancel] = useState(false), [reason, setReason] = useState(''), [message, setMessage] = useState('')
  const [returning, setReturning] = useState<string | null>(null)
  const [lastReturn, setLastReturn] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (action: OrderAction) => {
      const fingerprint = json(action)
      if (request.current.fp !== fingerprint) request.current = { fp: fingerprint, id: crypto.randomUUID(), version: query.data!.version }
      const path = action.kind === 'return' ? `deliveries/${action.receiptId}/returns` : action.kind
      return api<PurchaseOrder>(`${purchasingRoot}/${id}/${path}`, {
        method: 'POST', body: json({ ...action, version: request.current.version, requestId: request.current.id }),
      })
    },
    onSuccess: (order, action) => {
      request.current = { fp: '', id: '', version: 0 }
      cache.setQueryData(['purchase-order', id], order)
      invalidate()
      setLastReturn(action.kind === 'return' ? action.receiptId : null)
      setReturning(null)
      setCancel(false)
      setReason('')
      setMessage({
        receive: 'Delivery recorded and stock updated.',
        place: 'Order marked as ordered.',
        cancel: 'Order cancelled. Received stock is retained.',
        return: '',
      }[action.kind])
    },
    onError: async (error, action) => {
      await query.refetch()
      if (action.kind === 'return') {
        await cache.invalidateQueries({ queryKey: ['products'] })
        if (error instanceof ApiError && error.status === 409) request.current = { fp: '', id: '', version: 0 }
      }
    },
  })
  if (query.isPending) return <Loading label="Loading purchase order..."/>
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()}/>
  const o = query.data, open = o.status === 'Ordered' || o.status === 'Partially received', closed = o.status === 'Received' || o.status === 'Cancelled'
  const failedReturn = mutation.isError && mutation.variables?.kind === 'return' ? mutation.variables : null
  const retryReturn = failedReturn && (!(mutation.error instanceof ApiError) || mutation.error.status >= 500) ? failedReturn : null
  function refreshOrder() {
    if (!retryReturn) {
      request.current = { fp: '', id: '', version: 0 }
      mutation.reset()
    }
    void query.refetch()
    if (returning) void cache.invalidateQueries({ queryKey: ['products'] })
  }
  return <><PageHeading title="Purchase order." description={o.reference} action={<div className="inventory-heading-actions"><Button asChild variant="ghost"><Link to="/app/purchase-orders">Back to orders</Link></Button><Button variant="secondary" disabled={mutation.isPending} onClick={refreshOrder}>Refresh order</Button></div>}/>
    {message && <p role="status" className="success-message">{message}</p>}{mutation.error && mutation.variables?.kind !== 'return' && <ErrorState error={mutation.error}/>}
    <section className="panel purchasing-panel"><div className="purchasing-record purchasing-summary"><div><h2>{o.supplierName}</h2><p className="checkout-payment-state">{o.status}</p><p>{[o.supplierContact, o.supplierEmail, o.supplierPhone].filter(Boolean).join(' · ')}</p><Stamp at={o.recordedAt} by={o.recordedBy}/></div><div><strong>{money(o.total)}</strong><p>Expected order cost</p><p>{o.expectedOn ? `Expected ${longDate(o.expectedOn + 'T12:00:00+02:00')}` : 'No delivery date set'}</p></div></div>{o.notes && <p>{o.notes}</p>}
      <div className="table-scroll"><table className="responsive-table purchasing-table"><caption>Ordered products and delivery progress</caption><thead><tr><th>Product</th><th>Unit cost</th><th>Ordered</th><th>Received</th><th>{o.status === 'Cancelled' ? 'Not received (cancelled)' : 'Outstanding'}</th></tr></thead><tbody>{o.lines.map(l => <tr key={l.id}><td data-label="Product"><strong>{l.name}</strong><small>{l.sku}</small></td><td data-label="Unit cost">{money(l.unitCost)}</td><td data-label="Ordered">{l.quantity}</td><td data-label="Received">{l.received}</td><td data-label={o.status === 'Cancelled' ? 'Cancelled' : 'Outstanding'}><strong>{l.quantity - l.received}</strong></td></tr>)}</tbody></table></div>
      {o.status === 'Draft' && <div className="form-stack"><p className="form-hint">Arrange this order with your supplier yourself. Marking it as ordered saves its status; it does not send an email or place an external order. Product and supplier snapshots are locked once ordered.</p><div className="inventory-row-actions"><Button disabled={mutation.isPending} onClick={() => mutation.mutate({ kind: 'place' })}>Mark as ordered</Button><Button asChild variant="secondary"><Link to={`/app/purchase-orders/${id}/edit`}>Edit draft</Link></Button></div></div>}
      {o.cancelReason && <p>Cancellation reason: {o.cancelReason}</p>}
    </section>
    {open && <ReceiveForm key={o.id + ':' + o.version} order={o} pending={mutation.isPending} submit={a => mutation.mutate(a)}/>}
    {!closed && <section className="panel purchasing-panel"><h2>Cancel remaining order</h2><p className="form-hint">Received deliveries and stock stay recorded. Cancellation stops further receiving.</p>{cancel ? <form className="form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate({ kind: 'cancel', reason }) }}><Field label="Cancellation reason"><input required maxLength={300} disabled={mutation.isPending} value={reason} onChange={e => setReason(e.target.value)}/></Field><div className="inventory-row-actions"><Button type="submit" variant="destructive" disabled={mutation.isPending}>Confirm order cancellation</Button><Button type="button" variant="ghost" disabled={mutation.isPending} onClick={() => setCancel(false)}>Keep order</Button></div></form> : <Button variant="ghost" disabled={mutation.isPending} onClick={() => setCancel(true)}>Cancel order</Button>}</section>}
    <section className="panel purchasing-panel">
      <h2>Delivery history</h2>
      {!o.receipts.length && <p className="form-hint">No deliveries received yet. Stock changes only after receiving.</p>}
      {o.receipts.map(receipt => <PurchaseDelivery key={receipt.id} orderId={o.id} version={o.version} receipt={receipt} lines={o.lines}
        returning={returning === receipt.id} busy={mutation.isPending} saved={lastReturn === receipt.id}
        error={failedReturn?.receiptId === receipt.id ? mutation.error : null}
        retry={retryReturn?.receiptId === receipt.id ? retryReturn : null}
        toggle={() => {
          setReturning(returning === receipt.id ? null : receipt.id)
          setLastReturn(null)
          setMessage('')
          if (mutation.variables?.kind === 'return') mutation.reset()
        }}
        submit={action => mutation.mutate(action)}/>)}
    </section>
    <section className="panel purchasing-panel"><h2>Order history</h2>{o.history.map((h, i) => <div className="purchasing-history" key={i}><strong>{h.kind}</strong><Stamp at={h.recordedAt} by={h.recordedBy}/></div>)}</section></>
}
function ReceiveForm({ order, pending, submit }: { order: PurchaseOrder; pending: boolean; submit: (a: Extract<OrderAction, { kind: 'receive' }>) => void }) {
  const [reference, setReference] = useState(''), [notes, setNotes] = useState(''), [quantities, setQuantities] = useState<Record<string, number>>({})
  const lines = order.lines.filter(l => l.received < l.quantity), selected = lines.filter(l => (quantities[l.id] ?? 0) > 0)
  return <section className="panel purchasing-panel"><h2>Receive a delivery</h2><p className="form-hint">Enter only the units that arrived. Zero leaves a product for a later delivery. Receiving adds stock even if a product or supplier was archived after ordering.</p><form className="form-stack" onSubmit={e => { e.preventDefault(); submit({ kind: 'receive', deliveryReference: reference, notes, lines: selected.map(l => ({ orderLineId: l.id, quantity: quantities[l.id] })) }) }}><fieldset className="purchasing-fields" disabled={pending}><Field label="Delivery reference" hint="Use a unique delivery note or invoice reference for each delivery on this order. Reusing a reference is blocked."><input required maxLength={80} value={reference} onChange={e => setReference(e.target.value)}/></Field><Field label="Delivery notes (optional)"><input maxLength={300} value={notes} onChange={e => setNotes(e.target.value)}/></Field>{lines.map(l => <div className="purchasing-receive-line" key={l.id}><div><strong>{l.name}</strong><p>{l.quantity - l.received} outstanding of {l.quantity} ordered</p></div><Field label="Units received"><input aria-label={`Receive quantity for ${l.name}`} required type="number" min="0" max={l.quantity - l.received} step="1" value={quantities[l.id] ?? 0} onChange={e => setQuantities(v => ({ ...v, [l.id]: Number(e.target.value) }))}/></Field></div>)}</fieldset><Button type="submit" disabled={pending || !selected.length}>{pending ? 'Receiving...' : 'Record delivery and update stock'}</Button></form></section>
}
