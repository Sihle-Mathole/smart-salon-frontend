import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Download, Mail } from 'lucide-react'
import { api, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, money, time } from '../lib/format'
import { Badge, Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import { useWorkspaceSelection } from '../components/workspace-panel/context'
import { RetailCheckout, type BasketInput } from '../components/RetailCheckout'
import type { RetailSale, ServiceProduct, ServiceProductQuantity } from '../lib/inventory'
import { CompleteWithUsage } from '../components/CompleteWithUsage'
import { CheckoutBack } from '../components/CheckoutBack'
import { NextVisitBooking, type RebookDetails, type NextAppointment } from '../components/NextVisitBooking'
import type { Status } from '../lib/types'

export interface Payment { id: string; kind: string; method: string; amount: number; reversesId: string | null; recordedBy: string; note: string; recordedAt: string; receiptNumber: string; reversed: boolean; receiptEmail: string | null; emailStatus: string }
interface Visit { appointmentId: string; reference: string; clientName: string; serviceName: string; staffName: string; start: string; end: string; appointmentStatus: string; price: number; paid: number; balance: number; paymentStatus: string; canComplete: boolean; canPay: boolean; payments: Payment[]; retail: RetailSale[]; retailTotal: number; total: number; canAddProducts: boolean; serviceProducts?: ServiceProduct[]; rebooking?: RebookDetails | null }
const methodName = (method: string) => method === 'Eft' ? 'EFT' : method
type Action = { kind: 'retail'; input: BasketInput } | { kind: 'remove-retail'; saleId: string; requestId: string; reason: string } | { kind: 'complete'; productUsage: ServiceProductQuantity[] } | { kind: 'pay'; requestId: string; amount: number; method: string; note: string } | { kind: 'reverse'; paymentId: string; requestId: string; reason: string } | { kind: 'email' | 'download'; paymentId: string }

export default function Checkout() {
  const { id } = useParams(), session = useAuth()!, cache = useQueryClient()
  const path = `/api/salon/appointments/${id}/checkout`
  const query = useQuery({ queryKey: ['checkout', id], queryFn: () => api<Visit>(path), refetchInterval: query => query.state.data?.payments.some(p => p.emailStatus === 'Queued') ? 5000 : false })
  const selectedVisit = useMemo(() => query.data ? { id: query.data.appointmentId, reference: query.data.reference, customerName: query.data.clientName, serviceName: query.data.serviceName, staffName: query.data.staffName, start: query.data.start, end: query.data.end, status: query.data.appointmentStatus as Status } : null, [query.data])
  useWorkspaceSelection(selectedVisit)
  const [message, setMessage] = useState('')
  const [hasRetailDraft, setHasRetailDraft] = useState(false)
  const [formRevision, setFormRevision] = useState(0)
  const [reversing, setReversing] = useState<Payment | null>(null)
  const mutation = useMutation({ mutationFn: async (action: Action) => {
    if (action.kind === 'download') {
      const document = await api<{ fileName: string; html: string }>(`${path}/payments/${action.paymentId}/receipt`)
      const url = URL.createObjectURL(new Blob([document.html], { type: 'text/html;charset=utf-8' }))
      const anchor = window.document.createElement('a'); anchor.href = url; anchor.download = document.fileName; window.document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      return { action }
    }
    const suffix = action.kind === 'retail' ? '/retail' : action.kind === 'remove-retail' ? `/retail/${action.saleId}/remove` : action.kind === 'complete' ? '/complete' : action.kind === 'pay' ? '/payments' : `/payments/${action.paymentId}/${action.kind === 'reverse' ? 'reverse' : 'email'}`
    const data = await api<Visit>(path + suffix, { method: 'POST', body: json(action.kind === 'retail' ? action.input : action) })
    return { action, data }
  }, onMutate: () => setMessage(''), onSuccess: ({ action, data }) => {
    if (data) cache.setQueryData(['checkout', id], data)
    if (['pay', 'reverse', 'retail', 'remove-retail'].includes(action.kind)) setFormRevision(value => value + 1)
    setReversing(null)
    setMessage(action.kind === 'retail' ? 'Products added to the bill. Review the balance before recording payment.' : action.kind === 'remove-retail' ? 'Product basket removed. Stock and balance have been updated.' : action.kind === 'download' ? 'Receipt downloaded. Open the file to view or print it.' : action.kind === 'email' ? 'Receipt email requested. Check its processing status below.' : action.kind === 'reverse' ? 'Payment record reversed. The balance has been updated.' : action.kind === 'complete' ? 'Appointment completed. You can now record payment.' : 'Payment recorded. The balance has been updated.')
    for (const key of ['appointments', 'dashboard', 'collections', 'outstanding-balances', 'cash-up', 'commissions', 'products', 'stock-history', 'service-margins', 'due-rebookings']) void cache.invalidateQueries({ queryKey: [key] })
    if (action.kind === 'complete') {
      void cache.invalidateQueries({ queryKey: ['rebooking-performance'] })
      void cache.invalidateQueries({ queryKey: ['waitlist-performance'] })
    }
  }, onError: () => { void query.refetch() } })
  const edit = () => { setMessage(''); mutation.reset() }
  async function nextVisitBooked(visit: NextAppointment) {
    await cache.cancelQueries({ queryKey: ['checkout', id] })
    cache.setQueryData<Visit>(['checkout', id], previous => previous?.rebooking ?
      { ...previous, rebooking: { ...previous.rebooking, nextVisit: visit } } : previous)
    for (const key of ['checkout', 'appointments', 'dashboard', 'slots', 'due-rebookings', 'rebooking-performance'])
      void cache.invalidateQueries({ queryKey: key === 'checkout' ? [key, id] : [key] })
  }
  if (query.isPending) return <Loading label="Opening checkout…"/>
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()}/>
  const a = query.data, busy = mutation.isPending, closed = ['Cancelled', 'NoShow'].includes(query.data.appointmentStatus)
  const serviceProducts = a.serviceProducts ?? []
  return <><CheckoutBack to="/app/appointments" label="Back to appointments"/>
    <PageHeading title="Appointment checkout." description="Record payments received by the salon and keep a clear history of this visit." action={<Button asChild variant="secondary"><Link to="/app/cash-up">Daily cash-up</Link></Button>}/>
    {message && <p className="success-message" role="status"><Check size={18}/>{message}</p>}
    {mutation.error && mutation.variables.kind !== 'complete' && <><ErrorState error={mutation.error}/>{mutation.variables.kind === 'pay' && <p className="form-hint">Review payment history before retrying or changing the amount. Retrying the same payment will not create a duplicate record.</p>}</>}
    <div className="checkout-layout appointment-checkout-layout"><section className="panel checkout-visit" aria-label="Visit and balance"><div className="checkout-title"><h2>{a.clientName}</h2><Badge status={a.appointmentStatus}/></div><h3>{a.serviceName}</h3><p>{longDate(a.start)}<br/>{time(a.start)}–{time(a.end)} SAST · {a.staffName}</p><p className="form-hint">Appointment {a.reference}</p>
      <dl className="checkout-totals"><div><dt>Booked price</dt><dd>{money(a.price)}</dd></div>{a.retailTotal > 0 && <><div><dt>Products</dt><dd>{money(a.retailTotal)}</dd></div><div><dt>Bill total</dt><dd>{money(a.total)}</dd></div></>}<div><dt>Payments recorded</dt><dd>{money(a.paid)}</dd></div>{!closed && <div className="checkout-balance"><dt>Balance due</dt><dd>{money(a.balance)}</dd></div>}</dl><p className="checkout-payment-state">{closed ? 'Not applicable' : a.paymentStatus}</p><p className="form-hint">The price was saved with this appointment. Payment status and appointment status are tracked separately.</p>
      {a.rebooking && <NextVisitBooking key={a.appointmentId} appointmentId={a.appointmentId} salonSlug={session.salonSlug}
        details={a.rebooking} onBooked={nextVisitBooked}/>}
    </section><section className="panel checkout-entry" aria-label="Record payment"><h2>{closed ? 'Checkout unavailable' : a.canPay ? 'Record a payment' : a.balance === 0 ? 'Balance settled' : 'Before recording payment'}</h2>
      {a.canAddProducts && <p className="form-hint checkout-retail-link"><a href="#retail-heading">Add retail products</a> before recording the first payment.</p>}{hasRetailDraft && <p className="form-hint" role="status">Add your product basket to the bill or clear it before recording payment.</p>}
      {a.canPay ? <PaymentForm key={formRevision} balance={a.balance} pending={busy} blocked={hasRetailDraft} onEdit={edit} onSubmit={input => mutation.mutate({ kind: 'pay', ...input })}/> : a.canComplete ? <>
        <p>Complete this visit before recording payment.</p>
        <CompleteWithUsage key={a.appointmentId + serviceProducts.map(p => p.productId).sort().join(',')} products={serviceProducts} pending={busy}
          error={mutation.variables?.kind === 'complete' ? mutation.error : null}
          onComplete={productUsage => mutation.mutate({ kind: 'complete', productUsage })}/>
      </> : <p>{closed ? 'Payment recording is unavailable for cancelled or no-show appointments.' : a.balance === 0 ? 'The full bill is covered. Download or email a receipt from the history below.' : 'Payment recording becomes available after the appointment has ended and is marked completed.'}</p>}
    </section></div>
    <RetailCheckout onDraftChange={setHasRetailDraft} sales={a.retail ?? []} canAdd={a.canAddProducts ?? false} owner={session.role === 'Owner'} paid={a.paid} busy={busy} onConfirm={input => mutation.mutate({ kind: 'retail', input })} onRemove={(saleId, input) => mutation.mutate({ kind: 'remove-retail', saleId, ...input })}/>
    <section className="panel checkout-history"><div className="panel-heading"><h2>Payment history</h2><span>{a.payments.length} {a.payments.length === 1 ? 'entry' : 'entries'}</span></div>
      {a.payments.length === 0 ? <Empty title="No payments recorded" description="Payments and any later corrections will appear here with the time and team member."/> : <div>{a.payments.map(p => <article className="checkout-payment" key={p.id}><div><h3>{p.kind === 'Reversal' ? 'Record reversal' : methodName(p.method) + ' payment'} <span>{p.kind === 'Reversal' ? '−' : ''}{money(p.amount)}</span></h3><p>{longDate(p.recordedAt)} at {time(p.recordedAt)} SAST · {p.recordedBy}</p>{p.note && <p>{p.note}</p>}{p.kind === 'Payment' && <><small>{p.receiptNumber}{p.reversed ? ' · Reversed' : ''}</small>{p.receiptEmail && <p className="form-hint">Receipt email: {p.receiptEmail}<br/>{p.emailStatus === 'Processed' ? 'Processed by the email service; inbox delivery is not confirmed.' : p.emailStatus}</p>}</>}</div>
        {p.kind === 'Payment' && <div className="checkout-receipt-actions"><Button variant="secondary" disabled={busy} onClick={() => mutation.mutate({ kind: 'download', paymentId: p.id })}><Download size={16}/>Download receipt</Button>{!p.reversed && p.receiptEmail && <Button variant="secondary" disabled={busy || ['Queued', 'Processed'].includes(p.emailStatus)} onClick={() => mutation.mutate({ kind: 'email', paymentId: p.id })}><Mail size={16}/>{p.emailStatus === 'Queued' ? 'Receipt email queued' : p.emailStatus === 'Processed' ? 'Receipt email processed' : p.emailStatus === 'Delivery failed' ? 'Retry receipt email' : 'Email receipt'}</Button>}{!p.receiptEmail && <p className="form-hint">No email was supplied for this booking. Download the receipt to share it.</p>}{session.role === 'Owner' && !p.reversed && <Button variant="ghost" disabled={busy} onClick={() => { setReversing(p); edit() }}>Correct this record</Button>}</div>}
      </article>)}</div>}
      {reversing && <Correction key={reversing.id} payment={reversing} pending={busy} onEdit={edit} onCancel={() => setReversing(null)} onSubmit={input => mutation.mutate({ kind: 'reverse', paymentId: reversing.id, ...input })}/>}
    </section>
  </>
}

export function PaymentForm({ balance, pending, blocked, onEdit, onSubmit }: { balance: number; pending: boolean; blocked: boolean; onEdit: () => void; onSubmit: (input: { requestId: string; amount: number; method: string; note: string }) => void }) {
  const [amount, setAmount] = useState(balance.toFixed(2)), [method, setMethod] = useState('Cash'), [note, setNote] = useState(''), [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const edit = () => { setRequestId(crypto.randomUUID()); onEdit() }
  return <form className="form-stack" onSubmit={e => { e.preventDefault(); onSubmit({ requestId, amount: Number(amount), method, note }) }}><p className="form-hint">Enter money already received through the salon's existing cash, card or EFT method.</p><Field label="Amount received (ZAR)" hint={`Remaining balance: ${money(balance)}. Partial payments are welcome.`}><input required type="number" inputMode="decimal" min="0.01" max={balance} step="0.01" value={amount} disabled={pending || blocked} onChange={e => { setAmount(e.target.value); edit() }}/></Field><Field label="Payment method"><select disabled={pending || blocked} value={method} onChange={e => { setMethod(e.target.value); edit() }}>{['Cash', 'Card', 'Eft'].map(m => <option value={m} key={m}>{methodName(m)}</option>)}</select></Field><Field label="Reference or note (optional)" hint="Use a terminal or EFT reference. Keep card numbers and banking credentials private."><input maxLength={300} disabled={pending || blocked} value={note} onChange={e => { setNote(e.target.value); edit() }}/></Field><Button type="submit" disabled={pending || blocked}>{pending ? 'Recording…' : 'Record payment'}</Button></form>
}
export function Correction({ payment, pending, onEdit, onCancel, onSubmit }: { payment: Payment; pending: boolean; onEdit: () => void; onCancel: () => void; onSubmit: (input: { requestId: string; reason: string }) => void }) {
  const [reason, setReason] = useState(''), [requestId, setRequestId] = useState(() => crypto.randomUUID())
  return <form className="checkout-correction form-stack" onSubmit={e => { e.preventDefault(); onSubmit({ requestId, reason }) }}><h3>Reverse this payment record?</h3><p>This adds a correction for {money(payment.amount)} and increases the recorded balance. The original entry stays in the history. Arrange any actual refund through the salon's payment method.</p><Field label="Correction reason"><input required maxLength={300} value={reason} disabled={pending} onChange={e => { setReason(e.target.value); setRequestId(crypto.randomUUID()); onEdit() }}/></Field><div className="manage-actions"><Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Keep payment record</Button><Button type="submit" variant="destructive" disabled={pending || !reason.trim()}>{pending ? 'Reversing…' : 'Reverse payment record'}</Button></div></form>
}
