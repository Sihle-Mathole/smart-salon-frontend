import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Download, RefreshCw } from 'lucide-react'
import { ApiError, api, json } from '../lib/api'
import { money, today } from '../lib/format'
import type { Staff } from '../lib/types'
import { Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import './Expenses.css'

interface Line { key: string; label: string; amount: number; automatic: boolean }
interface Summary { month: string; serviceIncome: number; productIncome: number; totalIncome: number; expenses: Line[]; totalExpenses: number; net: number; dueNotRecorded: number }
interface Entry { id: string; kind: string; category: string; amount: number; method: string; paidOn: string; payee: string; reference: string; staffName: string | null; reversesId: string | null; reversed: boolean; recordedBy: string }
interface Due { recurringExpenseId: string; name: string; category: string; amount: number; method: string; dueOn: string; staffName: string | null }
interface MonthView { summary: Summary; entries: Entry[]; moreEntries: boolean; due: Due[] }
interface Recurring { id: string; name: string; category: string; amount: number; method: string; dayOfMonth: number; startsOn: string; staffId: string | null; staffName: string | null; active: boolean; version: number }

const categories: [string, string][] = [['Rent', 'Rent'], ['Salaries', 'Salaries & wages'], ['Utilities', 'Utilities'], ['SalonSupplies', 'Salon supplies'], ['Equipment', 'Equipment'],
  ['Marketing', 'Marketing'], ['Insurance', 'Insurance'], ['BankFees', 'Bank fees'], ['Software', 'Software & subscriptions'], ['Other', 'Other']]
const methods: [string, string][] = [['Eft', 'EFT'], ['DebitOrder', 'Debit order'], ['Card', 'Card'], ['Cash', 'Cash']]
const categoryName = (c: string) => categories.find(x => x[0] === c)?.[1] ?? c
const methodName = (m: string) => methods.find(x => x[0] === m)?.[1] ?? m
const shiftMonth = (month: string, by: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + by, 1)); return d.toISOString().slice(0, 7) }
const monthName = (month: string) => new Intl.DateTimeFormat('en-ZA', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'))
const shortDate = (date: string) => new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))
type Payload = Record<string, unknown>

// A request ID stays the same while the payload is unchanged, so retrying after a lost response never records twice.
function useSend<T>(onDone: (result: T) => void) {
  const pending = useRef<{ signature: string; requestId: string } | null>(null)
  return useMutation({
    mutationFn: ({ path, body, method = 'POST' }: { path: string; body: Payload; method?: string }) => {
      const signature = json({ path, body })
      if (pending.current?.signature !== signature) pending.current = { signature, requestId: crypto.randomUUID() }
      return api<T>(path, { method, body: json(method === 'POST' ? { requestId: pending.current.requestId, ...body } : body) })
    },
    onSuccess: result => { pending.current = null; onDone(result) },
    onError: error => { if (error instanceof ApiError && error.status === 409) pending.current = null },
  })
}

export default function Expenses() {
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [exportError, setExportError] = useState<Error | null>(null)
  async function download() {
    setExportError(null)
    try {
      const file = await api<{ fileName: string; csv: string }>(`/api/salon/expenses/export?month=${month}`)
      const url = URL.createObjectURL(new Blob([file.csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a'); a.href = url; a.download = file.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) { setExportError(error as Error) }
  }
  return <>
    <PageHeading title="Expenses and profit." description="Record what the salon pays out and see each month's profit. Amounts are in ZAR, dated in SAST."
      action={<Button variant="secondary" onClick={() => void download()}><Download size={16}/>Export for your accountant</Button>}/>
    {exportError && <ErrorState error={exportError}/>}
    <div className="expense-month-bar">
      <Button variant="secondary" size="icon" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={17}/></Button>
      <Field label="Month"><input type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value) }}/></Field>
      <Button variant="secondary" size="icon" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={17}/></Button>
      <Button variant="ghost" size="sm" onClick={() => setMonth(today().slice(0, 7))}>This month</Button>
    </div>
    <MonthPanels key={month} month={month}/>
    <RecurringCosts/>
  </>
}

function MonthPanels({ month }: { month: string }) {
  const cache = useQueryClient()
  const query = useQuery({ queryKey: ['expenses', month], queryFn: () => api<MonthView>(`/api/salon/expenses?month=${month}`) })
  const [message, setMessage] = useState('')
  const [paying, setPaying] = useState<Due | null>(null)
  const [reversing, setReversing] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const send = useSend<Entry>(entry => {
    setMessage(entry.kind === 'Reversal' ? 'Expense reversed. The original stays in the history.' : 'Expense recorded.')
    setPaying(null); setReversing(null); setRevision(v => v + 1)
    void cache.invalidateQueries({ queryKey: ['expenses'] })
  })
  if (query.isPending) return <Loading label="Loading this month…"/>
  if (!query.data) return <ErrorState error={query.error!} retry={() => void query.refetch()}/>
  const { summary: s, entries, due, moreEntries } = query.data, busy = send.isPending
  const post = (path: string, body: Payload) => { setMessage(''); send.mutate({ path, body }) }
  return <>
    {message && <p className="success-message" role="status">{message}</p>}
    {send.error && <div className="expense-error" role="alert"><strong>{send.error.message}</strong><p>Check the history below before trying again. Retrying the same details will not record it twice.</p></div>}
    <section className="panel expense-panel" aria-labelledby="pl-heading">
      <div className="expense-panel-heading"><h2 id="pl-heading">Profit and loss · {monthName(month)}</h2>
        <Button variant="ghost" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={15}/>Refresh</Button></div>
      <dl className="collection-totals">
        <div><dt>Money in</dt><dd>{money(s.totalIncome)}</dd></div>
        <div><dt>Money out</dt><dd>{money(s.totalExpenses)}</dd></div>
        <div className={s.net < 0 ? 'expense-loss' : 'expense-profit'}><dt>{s.net < 0 ? 'Net loss' : 'Net profit'}</dt><dd>{money(Math.abs(s.net))}</dd></div>
      </dl>
      <table className="expense-table" aria-label="Profit and loss lines"><tbody>
        <tr className="expense-group"><th scope="rowgroup" colSpan={2}>Money in (payments received)</th></tr>
        <tr><th scope="row">Services</th><td>{money(s.serviceIncome)}</td></tr>
        <tr><th scope="row">Product sales</th><td>{money(s.productIncome)}</td></tr>
        <tr className="expense-group"><th scope="rowgroup" colSpan={2}>Money out</th></tr>
        {s.expenses.length === 0 && <tr><th scope="row">Nothing recorded yet</th><td>{money(0)}</td></tr>}
        {s.expenses.map(l => <tr key={l.key}><th scope="row">{l.label}{l.automatic && <span className="expense-tag">Automatic</span>}</th><td>{money(l.amount)}</td></tr>)}
      </tbody></table>
      <p className="form-hint">Cash basis: money counts in the month it was received or paid. Commission payouts and stock received through purchase orders are added automatically.</p>
      {s.dueNotRecorded > 0 && <p className="expense-warning">{money(s.dueNotRecorded)} of monthly costs is due this month but not recorded yet, so it is not in the totals above.</p>}
    </section>

    {due.length > 0 && <section className="panel expense-panel" aria-labelledby="due-heading">
      <h2 id="due-heading">Monthly costs due</h2>
      <p>Record each one when it is actually paid. You can change the amount if it differed this month.</p>
      <ul className="expense-due">{due.map(d => <li key={d.recurringExpenseId}>
        <div><strong>{d.name}</strong><small>{categoryName(d.category)}{d.staffName ? ` · ${d.staffName}` : ''} · due {shortDate(d.dueOn)} · {methodName(d.method)}</small></div>
        <span>{money(d.amount)}</span>
        <Button variant="secondary" size="sm" disabled={busy} aria-label={`Record payment for ${d.name}`} onClick={() => { setPaying(d); setMessage('') }}>Record payment</Button>
      </li>)}</ul>
      {paying && <form key={paying.recurringExpenseId} className="form-stack expense-inline-form" aria-label={`Record payment for ${paying.name}`} onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); const f = new FormData(e.currentTarget)
        post('/api/salon/expenses', { recurringExpenseId: paying.recurringExpenseId, period: month + '-01', expense: { category: paying.category, amount: Number(f.get('amount')), method: f.get('method'), paidOn: f.get('paidOn'), payee: paying.name, reference: f.get('reference'), staffId: null } })
      }}><fieldset disabled={busy}>
        <div className="form-grid">
          <Field label="Amount paid (ZAR)"><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required defaultValue={paying.amount}/></Field>
          <Field label="Paid on"><input name="paidOn" type="date" required max={today()} defaultValue={paying.dueOn < today() ? paying.dueOn : today()}/></Field>
          <Field label="Payment method"><select name="method" defaultValue={paying.method}>{methods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Reference (optional)"><input name="reference" maxLength={300}/></Field>
        </div>
        <div className="expense-actions"><Button type="submit">{busy ? 'Saving…' : 'Record payment'}</Button><Button type="button" variant="ghost" onClick={() => setPaying(null)}>Cancel</Button></div>
      </fieldset></form>}
    </section>}

    <ExpenseForm key={revision} busy={busy} onSubmit={body => post('/api/salon/expenses', body)}/>

    <section className="panel expense-panel" aria-labelledby="entries-heading">
      <h2 id="entries-heading">Recorded in {monthName(month)}</h2>
      {entries.length === 0 ? <Empty title="No expenses recorded" description="Expenses you record for this month will appear here with who recorded them."/> :
        <div className="table-scroll"><table className="responsive-table expense-entries" role="table" aria-labelledby="entries-heading">
          <thead role="rowgroup"><tr role="row"><th role="columnheader">Paid on</th><th role="columnheader">Paid to</th><th role="columnheader">Category</th><th role="columnheader">Method</th><th role="columnheader">Amount</th><th role="columnheader">Actions</th></tr></thead>
          <tbody role="rowgroup">{entries.map(e => <tr role="row" key={e.id} className={e.reversed || e.kind === 'Reversal' ? 'expense-muted' : undefined}>
            <td role="cell" data-label="Paid on">{shortDate(e.paidOn)}</td>
            <td role="cell" data-label="Paid to"><strong>{e.payee}</strong><small>{[e.kind === 'Reversal' ? `Reversal: ${e.reference}` : e.reference, e.staffName, `by ${e.recordedBy}`].filter(Boolean).join(' · ')}</small></td>
            <td role="cell" data-label="Category">{categoryName(e.category)}</td>
            <td role="cell" data-label="Method">{methodName(e.method)}</td>
            <td role="cell" data-label="Amount">{money(e.amount)}</td>
            <td role="cell" data-label="Actions">{e.kind === 'Expense' && !e.reversed ? <Button variant="ghost" size="sm" disabled={busy} aria-label={`Reverse ${e.payee} ${money(e.amount)}`} onClick={() => { setReversing(e.id); setMessage('') }}>Reverse</Button> : e.reversed ? <small>Reversed</small> : null}
              {reversing === e.id && <form className="expense-reverse" onSubmit={(ev: FormEvent<HTMLFormElement>) => { ev.preventDefault(); post(`/api/salon/expenses/${e.id}/reverse`, { reason: new FormData(ev.currentTarget).get('reason') }) }}>
                <Field label="Reason for the correction"><input name="reason" required maxLength={300}/></Field>
                <div className="expense-actions"><Button type="submit" size="sm" disabled={busy}>Reverse expense</Button><Button type="button" size="sm" variant="ghost" onClick={() => setReversing(null)}>Keep it</Button></div>
              </form>}</td>
          </tr>)}</tbody>
        </table></div>}
      {moreEntries && <p className="form-hint">Showing the latest 300 records. The totals and the export include everything.</p>}
    </section>
  </>
}

function useStaff() { return useQuery({ queryKey: ['staff'], queryFn: () => api<Staff[]>('/api/salon/staff') }) }

function ExpenseForm({ busy, onSubmit }: { busy: boolean; onSubmit: (body: Payload) => void }) {
  const staff = useStaff()
  const [category, setCategory] = useState('Rent')
  return <section className="panel expense-panel" aria-labelledby="record-heading">
    <h2 id="record-heading">Record an expense</h2>
    <p>For rent, wages, utilities and other running costs. Stock received through purchase orders and commission payouts are already counted, so don't record them again.</p>
    <form className="form-stack" onSubmit={(e: FormEvent<HTMLFormElement>) => {
      e.preventDefault(); const f = new FormData(e.currentTarget)
      onSubmit({ expense: { category, amount: Number(f.get('amount')), method: f.get('method'), paidOn: f.get('paidOn'), payee: f.get('payee'), reference: f.get('reference'), staffId: f.get('staffId') || null } })
    }}><fieldset disabled={busy}>
      <div className="form-grid">
        <Field label="Category"><select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Paid to"><input name="payee" required maxLength={120} placeholder="Landlord, supplier or person"/></Field>
        <Field label="Amount (ZAR)"><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required/></Field>
        <Field label="Paid on"><input name="paidOn" type="date" required max={today()} defaultValue={today()}/></Field>
        <Field label="Payment method"><select name="method" defaultValue="Eft">{methods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {category === 'Salaries' && <Field label="Team member (optional)"><select name="staffId" defaultValue=""><option value="">Not linked</option>{staff.data?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
        <Field label="Reference or note (optional)" hint="An invoice number or EFT reference. Keep bank details private."><input name="reference" maxLength={300}/></Field>
      </div>
      <Button type="submit">{busy ? 'Saving…' : 'Record expense'}</Button>
    </fieldset></form>
  </section>
}

function RecurringCosts() {
  const cache = useQueryClient(), staff = useStaff()
  const query = useQuery({ queryKey: ['recurring-expenses'], queryFn: () => api<Recurring[]>('/api/salon/recurring-expenses') })
  const [editing, setEditing] = useState<Recurring | 'new' | null>(null)
  const [message, setMessage] = useState('')
  const send = useSend<Recurring>(r => { setMessage(`${r.name} saved.`); setEditing(null); void cache.invalidateQueries({ queryKey: ['recurring-expenses'] }); void cache.invalidateQueries({ queryKey: ['expenses'] }) })
  const busy = send.isPending, current = editing === 'new' ? null : editing
  return <section className="panel expense-panel" aria-labelledby="recurring-heading">
    <div className="expense-panel-heading"><h2 id="recurring-heading">Monthly costs</h2>
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => { setEditing('new'); setMessage('') }}>Add monthly cost</Button></div>
    <p>Rent, fixed salaries and subscriptions you pay every month. Each month they show as due until you record the payment.</p>
    {message && <p className="success-message" role="status">{message}</p>}
    {send.error && <ErrorState error={send.error}/>}
    {query.isPending ? <Loading label="Loading monthly costs…"/> : !query.data ? <ErrorState error={query.error!} retry={() => void query.refetch()}/> :
      query.data.length === 0 && !editing ? <Empty title="No monthly costs yet" description="Add rent or a fixed salary once, and it will be ready to record every month."/> :
      <ul className="expense-due">{query.data.map(r => <li key={r.id} className={r.active ? undefined : 'expense-muted'}>
        <div><strong>{r.name}</strong><small>{categoryName(r.category)}{r.staffName ? ` · ${r.staffName}` : ''} · day {r.dayOfMonth} · {methodName(r.method)}{r.active ? '' : ' · paused'}</small></div>
        <span>{money(r.amount)}</span>
        <Button variant="ghost" size="sm" disabled={busy} aria-label={`Edit ${r.name}`} onClick={() => { setEditing(r); setMessage('') }}>Edit</Button>
      </li>)}</ul>}
    {editing && <form key={current?.id ?? 'new'} className="form-stack expense-inline-form" aria-label={current ? `Edit ${current.name}` : 'New monthly cost'} onSubmit={(e: FormEvent<HTMLFormElement>) => {
      e.preventDefault(); const f = new FormData(e.currentTarget)
      const recurring = { name: f.get('name'), category: f.get('category'), amount: Number(f.get('amount')), method: f.get('method'), dayOfMonth: Number(f.get('dayOfMonth')),
        startsOn: f.get('startsOn') + '-01', staffId: f.get('staffId') || null, active: f.get('active') === 'on' }
      setMessage('')
      if (current) send.mutate({ path: `/api/salon/recurring-expenses/${current.id}`, method: 'PUT', body: { version: current.version, recurring } })
      else send.mutate({ path: '/api/salon/recurring-expenses', body: { recurring } })
    }}><fieldset disabled={busy}>
      <div className="form-grid">
        <Field label="Name"><input name="name" required maxLength={120} defaultValue={current?.name} placeholder="Shop rent"/></Field>
        <Field label="Category"><select name="category" defaultValue={current?.category ?? 'Rent'}>{categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Usual amount (ZAR)"><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required defaultValue={current?.amount}/></Field>
        <Field label="Payment method"><select name="method" defaultValue={current?.method ?? 'Eft'}>{methods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Due day of the month" hint="1 to 28, so it falls in every month."><input name="dayOfMonth" type="number" min="1" max="28" required defaultValue={current?.dayOfMonth ?? 1}/></Field>
        <Field label="First month due"><input name="startsOn" type="month" required defaultValue={(current?.startsOn ?? today()).slice(0, 7)}/></Field>
        <Field label="Team member (for a salary)"><select name="staffId" defaultValue={current?.staffId ?? ''}><option value="">Not linked</option>{staff.data?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      </div>
      <label className="checkbox-label"><input type="checkbox" name="active" defaultChecked={current?.active ?? true}/><span>Active. Untick to pause it without losing its history.</span></label>
      <div className="expense-actions"><Button type="submit">{busy ? 'Saving…' : current ? 'Save changes' : 'Add monthly cost'}</Button><Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
    </fieldset></form>}
  </section>
}
