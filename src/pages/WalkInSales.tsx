import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, Download, Mail, Plus } from 'lucide-react'
import { api, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, money, time } from '../lib/format'
import { Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import { RetailCheckout, type BasketInput } from '../components/RetailCheckout'
import { CheckoutBack } from '../components/CheckoutBack'
import { Correction, PaymentForm, type Payment } from './Checkout'
import type { RetailSale } from '../lib/inventory'

interface Sale { id: string; reference: string; clientName: string; receiptEmail: string | null; recordedAt: string; recordedBy: string; status: string; total: number; paid: number; balance: number; basket: RetailSale; payments: Payment[] }
interface SalePage { items: Sale[]; total: number; offset: number }
const root = '/api/salon/walk-in-sales'
const noDraft = () => {}
function Back() { return <Button asChild variant="ghost"><Link to="/app/inventory"><ArrowLeft size={16}/>Back to inventory</Link></Button> }

export default function WalkInSales() {
  const [search, setSearch] = useState(''), [term, setTerm] = useState(''), [offset, setOffset] = useState(0)
  const query = useQuery({ queryKey: ['walk-in-sales', offset, term], queryFn: () => api<SalePage>(`${root}?offset=${offset}&search=${encodeURIComponent(term)}`) })
  return <><Back/><PageHeading title="Product sales." description="Find walk-in sales, collect an outstanding balance or review payment history." action={<Button asChild><Link to="/app/sales/new"><Plus size={16}/>New sale</Link></Button>}/>
    <section className="panel walk-in-register" aria-label="Walk-in sales"><form className="inventory-toolbar" onSubmit={e => { e.preventDefault(); setOffset(0); setTerm(search.trim()) }}><Field label="Search sales"><input maxLength={100} placeholder="Sale reference or client name" value={search} onChange={e => setSearch(e.target.value)}/></Field><Button type="submit" variant="secondary">Search</Button><Button type="button" variant="ghost" onClick={() => { setSearch(''); setTerm(''); setOffset(0); void query.refetch() }}>Reset and refresh</Button></form>
    {query.isPending ? <Loading label="Loading sales…"/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : !query.data.items.length ? <Empty title={term ? 'No matching sales' : 'No product sales yet'} description={term ? 'Try a different sale reference or client name.' : 'Choose New sale to sell products without an appointment.'}/> : <><div className="collection-rows">{query.data.items.map(s => <article key={s.id}><div><strong>{s.clientName}</strong><p>{s.reference} · {s.status}</p><small>{longDate(s.recordedAt)} {time(s.recordedAt)} SAST · {s.recordedBy}</small></div><div><strong>{money(s.total)}</strong><p>{s.status === 'Cancelled' || s.status === 'Returned' ? s.status : `${money(s.balance)} due`}</p></div><Button asChild variant="secondary"><Link to={`/app/sales/${s.id}`}>Open sale</Link></Button></article>)}</div><div className="walk-in-pagination"><span>{offset + 1}–{offset + query.data.items.length} of {query.data.total} sales</span><Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</Button><Button variant="secondary" disabled={offset + 50 >= query.data.total} onClick={() => setOffset(offset + 50)}>Next</Button></div></>}
    </section></>
}

export function NewWalkIn() {
  const navigate = useNavigate(), cache = useQueryClient(), [customerId, setCustomerId] = useState('')
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => api<{ id: string; name: string; mobile: string; email: string | null }[]>('/api/salon/customers') })
  const mutation = useMutation({ mutationFn: (input: BasketInput) => api<Sale>(root, { method: 'POST', body: json({ ...input, customerId: customerId || null }) }), onSuccess: sale => { cache.setQueryData(['walk-in-sale', sale.id], sale); void cache.invalidateQueries({ queryKey: ['walk-in-sales'] }); void cache.invalidateQueries({ queryKey: ['outstanding-balances'] }); navigate(`/app/sales/${sale.id}`) } })
  const creation = useRef({ fingerprint: '', requestId: '' })
  const save = (input: BasketInput) => {
    const fingerprint = JSON.stringify({ customerId, basketRequest: input.requestId })
    if (creation.current.fingerprint !== fingerprint) creation.current = { fingerprint, requestId: crypto.randomUUID() }
    mutation.mutate({ ...input, requestId: creation.current.requestId })
  }
  const selected = customers.data?.find(c => c.id === customerId)
  return <><Back/><PageHeading title="New product sale." description="Build a walk-in basket without creating an appointment."/>
    {mutation.error && <><ErrorState error={mutation.error}/><p className="form-hint">Retry unchanged to avoid a duplicate sale. If stock or prices changed, refresh products and rebuild the basket. Check Sales history if the connection was interrupted.</p></>}
    <section className="panel walk-in-client"><h2>Who is buying?</h2><p>A client record is optional. Receipt emails are sent only when requested from payment history.</p>{customers.error && <ErrorState error={customers.error} retry={() => void customers.refetch()}/>}<Field label="Existing client (optional)"><select value={customerId} disabled={mutation.isPending || customers.isPending} onChange={e => { setCustomerId(e.target.value); mutation.reset() }}><option value="">Walk-in customer</option>{customers.data?.map(c => <option value={c.id} key={c.id}>{c.name} · {c.mobile}</option>)}</select></Field><p className="form-hint">{customers.isPending ? 'Loading clients…' : selected?.email ? `Receipt address: ${selected.email}. The address is saved with this sale.` : 'No receipt email selected. You can download a receipt after recording payment.'}</p></section>
    <RetailCheckout walkIn sales={[]} canAdd owner={false} paid={0} busy={mutation.isPending} onConfirm={save} onRemove={() => {}} onDraftChange={noDraft}/>
  </>
}

type Action = { kind: 'pay'; requestId: string; amount: number; method: string; note: string } | { kind: 'reverse'; paymentId: string; requestId: string; reason: string } | { kind: 'remove'; requestId: string; reason: string } | { kind: 'email' | 'download'; paymentId: string }
export function WalkInCheckout() {
  const { id } = useParams(), cache = useQueryClient(), owner = useAuth()!.role === 'Owner', path = `${root}/${id}`
  const query = useQuery({ queryKey: ['walk-in-sale', id], queryFn: () => api<Sale>(path), refetchInterval: q => q.state.data?.payments.some(p => p.emailStatus === 'Queued') ? 5000 : false })
  const [message, setMessage] = useState(''), [revision, setRevision] = useState(0), [reversing, setReversing] = useState<Payment | null>(null)
  const mutation = useMutation({ mutationFn: async (action: Action) => {
    if (action.kind === 'download') {
      const document = await api<{ fileName: string; html: string }>(`${path}/payments/${action.paymentId}/receipt`), url = URL.createObjectURL(new Blob([document.html], { type: 'text/html;charset=utf-8' }))
      const anchor = window.document.createElement('a'); anchor.href = url; anchor.download = document.fileName; window.document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      return { action }
    }
    const suffix = action.kind === 'pay' ? '/payments' : action.kind === 'remove' ? '/remove' : `/payments/${action.paymentId}/${action.kind === 'reverse' ? 'reverse' : 'email'}`
    return { action, sale: await api<Sale>(path + suffix, { method: 'POST', body: json(action) }) }
  }, onMutate: () => setMessage(''), onSuccess: ({ action, sale }) => {
    if (sale) cache.setQueryData(['walk-in-sale', id], sale)
    if (['pay', 'reverse', 'remove'].includes(action.kind)) setRevision(v => v + 1)
    setReversing(null); setMessage(action.kind === 'download' ? 'Receipt downloaded. Open it to view or print.' : action.kind === 'email' ? 'Receipt email requested. Check its status below.' : action.kind === 'reverse' ? 'Payment record reversed. Review the balance before returning products.' : action.kind === 'remove' ? 'Sale closed. Product and stock history have been updated.' : 'Payment recorded. The balance has been updated.')
    for (const key of ['walk-in-sales', 'products', 'stock-history', 'collections', 'outstanding-balances', 'cash-up']) void cache.invalidateQueries({ queryKey: [key] })
  }, onError: () => { void query.refetch() } })
  const edit = () => { mutation.reset(); setMessage('') }
  if (query.isPending) return <Loading label="Opening sale…"/>
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()}/>
  const s = query.data, busy = mutation.isPending, closed = ['Cancelled', 'Returned'].includes(s.status)
  return <><CheckoutBack to="/app/sales" label="Back to sales"/><PageHeading title="Product checkout." description="Record payments received for this walk-in sale." action={<Button asChild variant="secondary"><Link to="/app/cash-up">Daily cash-up</Link></Button>}/>
    {message && <p className="success-message" role="status"><Check size={18}/>{message}</p>}{mutation.error && <><ErrorState error={mutation.error}/><p className="form-hint">Review the current balance and payment history before retrying. An unchanged retry keeps the same request ID.</p></>}
    <div className="checkout-layout"><section className="panel checkout-visit" aria-label="Sale and balance"><div className="checkout-title"><h2>{s.clientName}</h2><span className="inventory-state">{s.status}</span></div><p>{s.reference}<br/>{longDate(s.recordedAt)} {time(s.recordedAt)} SAST · {s.recordedBy}</p><dl className="checkout-totals"><div><dt>Product total</dt><dd>{money(s.total)}</dd></div><div><dt>Payments recorded</dt><dd>{money(s.paid)}</dd></div><div className="checkout-balance"><dt>Balance due</dt><dd>{money(s.balance)}</dd></div></dl><p className="form-hint">{closed ? 'This sale is closed. Its original basket and payment history remain available.' : 'The basket keeps its saved prices. Stock is not reserved and is checked again at full payment.'}</p></section>
    <section className="panel checkout-entry" aria-label="Record payment"><h2>{closed ? 'Sale closed' : s.balance > 0 ? 'Record a payment' : 'Balance settled'}</h2>{!closed && s.balance > 0 ? <PaymentForm key={revision} balance={s.balance} pending={busy} blocked={false} onEdit={edit} onSubmit={input => mutation.mutate({ kind: 'pay', ...input })}/> : <p>{closed ? 'Payment recording is unavailable for a cancelled or returned sale.' : 'Products are sold and stock has been deducted. Download or email a receipt below.'}</p>}</section></div>
    <RetailCheckout walkIn sales={[s.basket]} canAdd={false} owner={owner} paid={s.paid} busy={busy} onConfirm={() => {}} onRemove={(_, input) => mutation.mutate({ kind: 'remove', ...input })} onDraftChange={noDraft}/>
    <section className="panel checkout-history"><div className="panel-heading"><h2>Payment history</h2><span>{s.payments.length} {s.payments.length === 1 ? 'entry' : 'entries'}</span></div>{!s.payments.length ? <Empty title="No payments recorded" description="Payments and owner corrections appear here with their time and team member."/> : s.payments.map(p => <article className="checkout-payment" key={p.id}><div><h3>{p.kind === 'Reversal' ? 'Record reversal' : `${p.method === 'Eft' ? 'EFT' : p.method} payment`} <span>{p.kind === 'Reversal' ? '−' : ''}{money(p.amount)}</span></h3><p>{longDate(p.recordedAt)} {time(p.recordedAt)} SAST · {p.recordedBy}</p>{p.note && <p>{p.note}</p>}{p.kind === 'Payment' && <><small>{p.receiptNumber}{p.reversed ? ' · Reversed' : ''}</small>{p.receiptEmail && <p className="form-hint">Receipt email: {p.receiptEmail}<br/>{p.emailStatus === 'Processed' ? 'Processed by the email service; inbox delivery is not confirmed.' : p.emailStatus}</p>}</>}</div>{p.kind === 'Payment' && <div className="checkout-receipt-actions"><Button variant="secondary" disabled={busy} onClick={() => mutation.mutate({ kind: 'download', paymentId: p.id })}><Download size={16}/>Download receipt</Button>{!p.reversed && p.receiptEmail && <Button variant="secondary" disabled={busy || ['Queued', 'Processed'].includes(p.emailStatus)} onClick={() => mutation.mutate({ kind: 'email', paymentId: p.id })}><Mail size={16}/>{p.emailStatus === 'Queued' ? 'Receipt email queued' : p.emailStatus === 'Processed' ? 'Receipt email processed' : p.emailStatus === 'Delivery failed' ? 'Retry receipt email' : 'Email receipt'}</Button>}{!p.receiptEmail && <p className="form-hint">No receipt email was selected. Download the receipt to share it.</p>}{owner && !p.reversed && <Button variant="ghost" disabled={busy} onClick={() => { setReversing(p); edit() }}>Correct this record</Button>}</div>}</article>)}
    {reversing && <Correction key={reversing.id} payment={reversing} pending={busy} onEdit={edit} onCancel={() => setReversing(null)} onSubmit={input => mutation.mutate({ kind: 'reverse', paymentId: reversing.id, ...input })}/>}</section>
  </>
}
