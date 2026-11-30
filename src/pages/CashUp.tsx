import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { isMatch } from 'date-fns'
import { Download, RefreshCw } from 'lucide-react'
import { ApiError, api, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, money, time, today } from '../lib/format'
import { Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import { CheckoutBack } from '../components/CheckoutBack'

interface Method { method: string; received: number; reversed: number; expected: number; counted: number | null; difference: number | null }
interface Snapshot { openingFloat: number; cashIn: number; cashOut: number; methods: Method[]; payments: { id: string; appointmentId: string | null; walkInSaleId?: string | null; reference: string; clientName: string; kind: string; method: string; amount: number; recordedBy: string; recordedAt: string }[] }
interface History { id: string; version: number; kind: string; amount: number; reason: string; recordedBy: string; recordedAt: string; snapshot: Snapshot | null }
interface Data { date: string; state: string; version: number; totals: Snapshot; history: History[] }
const methodName = (method: string) => method === 'Eft' ? 'EFT' : method
const actionName: Record<string, string> = { Open: 'Cash-up started', CashIn: 'Cash added', CashOut: 'Cash removed', Close: 'Day closed', Reopen: 'Day reopened' }
type Fields = Record<string, string | number | boolean>

export default function CashUp() {
  const { state } = useLocation()
  const [params] = useSearchParams()
  const [date, setDate] = useState(() => {
    const day = params.get('date')
    return day && /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today() && isMatch(day, 'yyyy-MM-dd') ? day : today()
  })
  return <>
    {state?.fromClosingReview === true && <CheckoutBack to="/app/closing-review" label="Back to checklist"/>}
    <PageHeading title="Daily cash-up." description="Compare recorded collections with money counted or confirmed by the team." action={<Field label="Cash-up date (SAST)"><input type="date" required value={date} max={today()} onChange={e => { if (e.target.value) setDate(e.target.value) }}/></Field>}/>
    <CashUpDay key={date} date={date}/>
  </>
}
function CashUpDay({ date }: { date: string }) {
  const user = useAuth()!, cache = useQueryClient(), root = `/api/salon/cash-up/${date}`, key = ['cash-up', date]
  const query = useQuery({ queryKey: key, queryFn: () => api<Data>(root) })
  const [message, setMessage] = useState(''), [revision, setRevision] = useState(0), [exportError, setExportError] = useState<Error | null>(null), [exporting, setExporting] = useState(false)
  const retry = useRef<{ signature: string; payload: Fields } | null>(null)
  const mutation = useMutation({
    mutationFn: ({ action, fields }: { action: string; fields: Fields }) => {
      const signature = json({ action, fields })
      if (retry.current?.signature !== signature) retry.current = { signature, payload: { ...fields, requestId: crypto.randomUUID(), ...(action === 'open' ? {} : { version: query.data!.version }) } }
      return api<Data>(`${root}/${action}`, { method: 'POST', body: json(retry.current.payload) })
    },
    onSuccess: (data, { action }) => { cache.setQueryData(key, data); retry.current = null; setRevision(v => v + 1); setMessage(action === 'movements' ? 'Cash movement recorded.' : action === 'close' ? 'Day closed. The closing report has been saved.' : action === 'reopen' ? 'Day reopened. The previous closing report remains in history.' : 'Cash-up started.'); void cache.invalidateQueries({ queryKey: ['checkout'] }) },
    onError: error => { if (error instanceof ApiError && error.status === 409) retry.current = null; void query.refetch() },
  })
  async function download() {
    setExportError(null); setExporting(true)
    try { const file = await api<{ fileName: string; csv: string }>(root + '/export'); const url = URL.createObjectURL(new Blob([file.csv], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = file.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
    catch (error) { setExportError(error as Error) } finally { setExporting(false) }
  }
  if (query.isPending) return <Loading label="Loading cash-up…"/>
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()}/>
  const d = query.data, closed = d.state === 'Closed', busy = mutation.isPending || exporting
  function submit(action: string, fields: Fields) { setMessage(''); mutation.mutate({ action, fields }) }
  return <div className="cash-up" onChange={() => setMessage('')}>
    <div className="cash-up-toolbar"><div><strong>{longDate(date)}</strong><span className="cash-up-state">{d.state} · SAST · ZAR</span></div><div className="cash-up-actions">{!closed && <Button asChild><a href="#cash-up-action">{d.state === 'Not started' ? 'Start cash-up' : 'Count and close'}</a></Button>}<Button variant="ghost" disabled={busy || query.isFetching} onClick={() => { mutation.reset(); void query.refetch() }}><RefreshCw size={16}/>Refresh totals</Button><Button variant="secondary" disabled={busy} onClick={() => void download()}><Download size={16}/>Export daily report</Button></div></div>
    {message && <p className="success-message" role="status">{message}</p>}
    {mutation.error && <div className="cash-up-feedback" role="alert"><strong>{mutation.error.message}</strong><p>Review the latest totals and history before retrying. An unchanged retry will not record the same action twice.</p></div>}
    {exportError && <ErrorState error={exportError} retry={() => void download()}/>}
    <section className="panel cash-up-panel" aria-labelledby="cash-up-totals"><h2 id="cash-up-totals">{closed ? 'Saved closing totals' : 'Expected totals'}</h2><p>Cash includes the opening float, recorded cash payments, record reversals and cash movements.</p>
      <dl className="cash-up-float"><div><dt>Opening float</dt><dd>{money(d.totals.openingFloat)}</dd></div><div><dt>Cash added</dt><dd>{money(d.totals.cashIn)}</dd></div><div><dt>Cash removed</dt><dd>{money(d.totals.cashOut)}</dd></div></dl>
      <div className="cash-up-methods">{d.totals.methods.map(m => <section key={m.method} aria-label={`${methodName(m.method)} comparison`}><h3>{methodName(m.method)}</h3><dl><div><dt>Payments recorded</dt><dd>{money(m.received)}</dd></div><div><dt>Record reversals</dt><dd>{money(m.reversed)}</dd></div><div><dt>{m.method === 'Cash' ? 'Expected in drawer' : 'Expected net'}</dt><dd><strong>{money(m.expected)}</strong></dd></div>{m.counted !== null && <><div><dt>{m.method === 'Cash' ? 'Counted' : 'Confirmed'}</dt><dd>{money(m.counted)}</dd></div><div><dt>Difference</dt><dd>{money(m.difference!)}</dd></div></>}</dl></section>)}</div>
      <p className="form-hint">Card and EFT totals are confirmed manually from terminal or bank records. A record reversal corrects the ledger; record any separate drawer adjustment as a cash movement with a reason.</p>
    </section>
    {d.state === 'Not started' ? <section id="cash-up-action" tabIndex={-1} className="panel cash-up-panel cash-up-form"><h2>Start cash-up</h2><p>Enter the float that was in the drawer at the start of this date. Use zero if there was none. Payments already recorded on this date are included above.</p><ActionForm key={revision} pending={busy} label="Start cash-up" onSubmit={f => submit('open', { openingFloat: Number(f.get('openingFloat')) })}><Amount label="Opening float (ZAR)" name="openingFloat" initial="0"/></ActionForm></section>
      : !closed ? <div className="cash-up-work"><section id="cash-up-action" tabIndex={-1} className="panel cash-up-panel"><h2>Count and close</h2><p>Count the drawer and confirm net card and EFT totals. Explain any difference before closing. Closing today blocks further payment entries until an owner reopens it.</p><CloseForm key={revision} methods={d.totals.methods} pending={busy} onSubmit={fields => submit('close', fields)}/></section>
        <section className="panel cash-up-panel"><h2>Cash movements</h2><p>Record cash physically added or removed, such as a float top-up, expense or bank deposit. These movements do not change appointment balances.</p><ActionForm key={revision} pending={busy} label="Record cash movement" onSubmit={f => submit('movements', { cashIn: f.get('direction') === 'in', amount: Number(f.get('amount')), reason: String(f.get('reason')) })}><Field label="Movement"><select name="direction" defaultValue="out"><option value="out">Cash removed</option><option value="in">Cash added</option></select></Field><Amount label="Movement amount (ZAR)" name="amount" positive/><Field label="Movement reason"><input name="reason" required maxLength={300}/></Field></ActionForm></section></div>
        : <section className="panel cash-up-panel cash-up-form"><h2>Day closed</h2><p>The totals above are saved at closing. Previous closing reports remain in history if this day is reopened.</p>{user.role === 'Owner' ? <ActionForm key={revision} pending={busy} label="Reopen day" onSubmit={f => submit('reopen', { reason: String(f.get('reason')) })}><Field label="Reason for reopening"><input name="reason" required maxLength={300}/></Field></ActionForm> : <p>Ask an owner to reopen the day if a correction is needed.</p>}</section>}
    <section className="panel cash-up-panel" aria-labelledby="cash-up-history"><h2 id="cash-up-history">Cash-up history</h2>{d.history.length === 0 ? <Empty title="No cash-up actions yet" description="Starting cash-up and each later action will appear here with its time and team member."/> : d.history.map(e => <article className="cash-up-event" key={e.id}><h3>{actionName[e.kind]}{e.kind === 'CashIn' || e.kind === 'CashOut' ? ` · ${money(e.amount)}` : ''}</h3><p>{e.reason || 'All methods matched the expected totals.'}</p><small>{longDate(e.recordedAt)} at {time(e.recordedAt)} SAST · {e.recordedBy} · Version {e.version}</small>{e.snapshot && <details><summary>View this closing report</summary><div className="cash-up-snapshot">{e.snapshot.methods.map(m => <p key={m.method}><strong>{methodName(m.method)}</strong><span>Expected {money(m.expected)}</span><span>{m.method === 'Cash' ? 'Counted' : 'Confirmed'} {money(m.counted!)}</span><span>Difference {money(m.difference!)}</span></p>)}</div></details>}</article>)}</section>
    <section className="panel cash-up-panel"><h2>Payment entries for this date</h2>{!d.totals.payments.length ? <Empty title="No payment entries" description="Payments and record reversals use the date they were entered, regardless of the appointment date."/> : <div className="collection-rows">{d.totals.payments.map(p => <article key={p.id}><div><strong>{p.clientName}</strong><p>{p.reference} · {p.kind === 'Reversal' ? 'Reversal' : methodName(p.method)}</p><small>{time(p.recordedAt)} SAST · {p.recordedBy}</small></div><strong>{p.kind === 'Reversal' ? '−' : ''}{money(p.amount)}</strong><Button asChild variant="ghost"><Link to={p.walkInSaleId ? `/app/sales/${p.walkInSaleId}` : `/app/appointments/${p.appointmentId}/checkout`}>View checkout</Link></Button></article>)}</div>}</section>
  </div>
}
function ActionForm({ children, pending, label, onSubmit }: { children: React.ReactNode; pending: boolean; label: string; onSubmit: (data: FormData) => void }) {
  return <form className="form-stack" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}><fieldset disabled={pending}>{children}<Button type="submit" disabled={pending}>{pending ? 'Saving…' : label}</Button></fieldset></form>
}
function Amount({ label, name, initial, positive = false, signed = false }: { label: string; name: string; initial?: string; positive?: boolean; signed?: boolean }) {
  return <Field label={label}><input name={name} type="number" inputMode="decimal" step="0.01" min={signed ? '-99999999.99' : positive ? '0.01' : '0'} max="99999999.99" required defaultValue={initial}/></Field>
}
function CloseForm({ methods, pending, onSubmit }: { methods: Method[]; pending: boolean; onSubmit: (fields: Fields) => void }) {
  const [counts, setCounts] = useState(['', '', ''])
  const differs = methods.some((m, i) => counts[i] !== '' && Math.round((Number(counts[i]) - m.expected) * 100) !== 0)
  return <ActionForm pending={pending} label="Close day" onSubmit={f => onSubmit({ countedCash: Number(f.get('countedCash')), confirmedCard: Number(f.get('confirmedCard')), confirmedEft: Number(f.get('confirmedEft')), explanation: String(f.get('explanation')) })}>
    {methods.map((m, i) => <div key={m.method} onChange={e => { const value = (e.target as HTMLInputElement).value; setCounts(old => old.map((v, index) => index === i ? value : v)) }}><Amount label={`${m.method === 'Cash' ? 'Counted cash' : m.method === 'Card' ? 'Confirmed card' : 'Confirmed EFT'} (ZAR)`} name={m.method === 'Cash' ? 'countedCash' : m.method === 'Card' ? 'confirmedCard' : 'confirmedEft'} signed={m.method !== 'Cash'}/>{counts[i] !== '' && <p className="cash-up-difference">Difference: <strong>{money(Math.round((Number(counts[i]) - m.expected) * 100) / 100)}</strong></p>}</div>)}
    <Field label={differs ? 'Discrepancy explanation' : 'Closing note (optional)'} hint="Difference = counted or confirmed minus expected. A negative difference is a shortage."><input name="explanation" required={differs} maxLength={300}/></Field>
  </ActionForm>
}
