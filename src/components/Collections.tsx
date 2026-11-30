import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { longDate, money, time } from '../lib/format'
import { Button, Empty, ErrorState, Loading } from './ui'

interface Data { serviceCollections?: number; retailCollections?: number; received: number; reversed: number; net: number; completedValue: number; outstanding: number; methods: { method: string; received: number; reversed: number; net: number }[]; entries: { id: string; appointmentId: string | null; walkInSaleId?: string | null; reference: string; clientName: string; recordedAt: string; kind: string; method: string; amount: number; recordedBy: string }[]; unpaid: { appointmentId: string; reference: string; clientName: string; start: string; price: number; paid: number; balance: number }[] }
export function Collections({ from, to }: { from: string; to: string }) {
  const query = useQuery({ queryKey: ['collections', from, to], queryFn: () => api<Data>(`/api/salon/collections?from=${from}&to=${to}`) })
  if (query.isPending) return <Loading label="Loading collections…"/>
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()}/>
  const d = query.data
  return <section className="panel collections-panel" aria-labelledby="collections-title"><div className="panel-heading"><div><h2 id="collections-title">Payment collections</h2><p>Money recorded during this period · ZAR</p></div></div>
    <dl className="collection-totals"><div><dt>Payments received</dt><dd>{money(d.received)}</dd></div><div><dt>Record reversals</dt><dd>{money(d.reversed)}</dd></div><div><dt>Net collections</dt><dd>{money(d.net)}</dd></div><div><dt>Service collections</dt><dd>{money(d.serviceCollections ?? d.net)}</dd></div><div><dt>Product collections</dt><dd>{money(d.retailCollections ?? 0)}</dd></div><div><dt>Completed service value</dt><dd>{money(d.completedValue)}</dd></div><div><dt>Outstanding on these visits</dt><dd>{money(d.outstanding)}</dd></div></dl>
    <p className="form-hint">Collections use the date each payment or reversal was recorded. Payments cover services first, then products. These allocations follow payments and reversals. Completed service value uses visit dates. Outstanding balances include all recorded payments on completed visits in this period, including later payments.</p>
    <div className="collection-methods">{d.methods.map(m => <p key={m.method}><span>{m.method === 'Eft' ? 'EFT' : m.method}</span><strong>{money(m.net)}</strong></p>)}</div>
    <h3>Outstanding balances</h3>{!d.unpaid.length ? <Empty title="No outstanding balances in this period" description="Completed visits with a balance will appear here."/> : <div className="collection-rows">{d.unpaid.map(a => <article key={a.appointmentId}><div><strong>{a.clientName}</strong><p>{a.reference} · {longDate(a.start)}</p><small>{money(a.paid)} paid of {money(a.price)}</small></div><strong>{money(a.balance)} due</strong><Button asChild variant="secondary"><Link to={`/app/appointments/${a.appointmentId}/checkout`}>Open checkout</Link></Button></article>)}</div>}
    <h3>Collection history</h3>{!d.entries.length ? <Empty title="No collection entries" description="Recorded payments and corrections will appear here with the team member who entered them."/> : <div className="collection-rows">{d.entries.map(p => <article key={p.id}><div><strong>{p.clientName}</strong><p>{p.reference} · {p.kind === 'Reversal' ? 'Reversal' : p.method === 'Eft' ? 'EFT' : p.method}</p><small>{longDate(p.recordedAt)} at {time(p.recordedAt)} SAST · {p.recordedBy}</small></div><strong>{p.kind === 'Reversal' ? '−' : ''}{money(p.amount)}</strong><Button asChild variant="ghost"><Link to={p.walkInSaleId ? `/app/sales/${p.walkInSaleId}` : `/app/appointments/${p.appointmentId}/checkout`}>View payment history</Link></Button></article>)}</div>}
  </section>
}
