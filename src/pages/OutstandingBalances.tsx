import { useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import { PaymentReminderPanel } from '../components/PaymentReminderPanel'
import { reminderStatus, type ReminderState } from '../lib/payment-reminders'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, money } from '../lib/format'

type BalanceSource = 'Appointment' | 'WalkIn'

interface Balance {
  id: string
  source: BalanceSource
  reference: string
  clientName: string
  date: string
  total: number
  paid: number
  balance: number
  hasReminderEmail: boolean
  lastReminderState: ReminderState | null
}

interface BalancePage {
  items: Balance[]
  count: number
  totalDue: number
  offset: number
  pageSize: number
}

export default function OutstandingBalances() {
  const [params, setParams] = useSearchParams()
  const [openReminder, setOpenReminder] = useState<string | null>(null)
  const applyButton = useRef<HTMLButtonElement>(null)
  const register = useRef<HTMLElement>(null)
  const salon = useAuth()!.salonSlug
  const search = params.get('search')?.trim().slice(0, 100) ?? ''
  const source = params.get('source')
  const saleType = source === 'Appointment' || source === 'WalkIn' ? source : ''
  const requestedOffset = Number(params.get('offset'))
  const offset = Number.isInteger(requestedOffset) && requestedOffset > 0 && requestedOffset <= 2147483647 ? requestedOffset : 0
  const filtered = Boolean(search || saleType)
  const query = useQuery<BalancePage>({
    queryKey: ['outstanding-balances', salon, search, saleType, offset],
    staleTime: 0,
    refetchInterval: query => query.state.data?.items.some(row => row.lastReminderState === 'Queued') ? 4000 : false,
    queryFn: ({ signal }) => {
      const request = new URLSearchParams({ offset: String(offset) })
      if (search) request.set('search', search)
      if (saleType) request.set('source', saleType)
      return api<BalancePage>(`/api/salon/outstanding-balances?${request}`, { signal })
    },
  })

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const term = String(fields.get('search') ?? '').trim()
    const type = String(fields.get('source') ?? '')
    const next = new URLSearchParams()
    if (term) next.set('search', term)
    if (type) next.set('source', type)
    applyButton.current?.focus()
    setParams(next)
  }

  function goToPage(nextOffset: number) {
    const next = new URLSearchParams(params)
    if (nextOffset > 0) next.set('offset', String(nextOffset))
    else next.delete('offset')
    register.current?.focus()
    setParams(next)
  }

  const data = query.data
  const hasResults = Boolean(data?.items.length)
  const summary = data && `${data.count} open ${data.count === 1 ? 'balance' : 'balances'} · ${money(data.totalDue)} due`

  return <>
    <PageHeading title="Outstanding balances" description="Collect unpaid or partially paid balances on completed appointments and walk-in sales."/>
    <section className="panel balance-register" aria-label="Balances to collect" ref={register} tabIndex={-1}>
      <form className="balance-filters" onSubmit={applyFilters} aria-label="Filter outstanding balances">
        <Field key={search} label="Client or reference"><input type="search" name="search" defaultValue={search} maxLength={100}/></Field>
        <Field key={saleType} label="Sale type"><select name="source" defaultValue={saleType}>
          <option value="">All sales</option>
          <option value="Appointment">Appointments</option>
          <option value="WalkIn">Walk-in sales</option>
        </select></Field>
        <div className="balance-filter-actions">
          <Button type="submit" ref={applyButton}>Apply filters</Button>
          {filtered && <Button type="button" variant="ghost" onClick={event => {
            event.currentTarget.form?.reset()
            applyButton.current?.focus()
            setParams({})
          }}>Clear filters</Button>}
        </div>
      </form>
      {query.isPending ? <Loading label="Loading outstanding balances…"/> :
        query.isError ? <ErrorState error={query.error} retry={() => void query.refetch()}/> :
        !data?.items.length ? <Empty
          title={offset ? 'No balances on this page' : filtered ? 'No matching balances' : 'No outstanding balances'}
          description={offset ? 'Return to the first page for the latest list.' : filtered ? 'Change the client name, reference or sale type to search again.' : 'Unpaid amounts on completed appointments and walk-in sales will appear here.'}/> :
        <div className="balance-results">
          <div className="balance-summary">
            <h2 role="status">{summary}</h2>
            <span>Oldest first · SAST</span>
          </div>
          <ul className="balance-list">
            {data.items.map(row => {
              const panelId = `reminder-${row.source}-${row.id}`
              const expanded = openReminder === panelId
              const reminderAction = expanded ? 'Hide reminder' : row.hasReminderEmail ? 'Send reminder' : 'Reminder history'
              return <li key={panelId}>
                <div className="balance-identity">
                  <h3>{row.clientName}</h3>
                  <p>{row.source === 'Appointment' ? 'Appointment' : 'Walk-in sale'} · {row.reference}</p>
                  <time dateTime={row.date}>{longDate(row.date)}</time>
                  {row.lastReminderState && <p>Reminder · {reminderStatus[row.lastReminderState]}</p>}
                  {!row.hasReminderEmail && <p>No email on file</p>}
                </div>
                <dl className="balance-amounts">
                  <div><dt>Total</dt><dd>{money(row.total)}</dd></div>
                  <div><dt>Paid</dt><dd>{money(row.paid)}</dd></div>
                  <div><dt>Balance due</dt><dd>{money(row.balance)}</dd></div>
                </dl>
                <div className="balance-row-actions">
                  <Button asChild variant="secondary"><Link
                    to={row.source === 'Appointment' ? `/app/appointments/${row.id}/checkout` : `/app/sales/${row.id}`}
                    state={{ balanceSearch: params.toString() }}
                    aria-label={`Open checkout for ${row.clientName}, ${row.reference}`}>Open checkout</Link></Button>
                  {(row.hasReminderEmail || row.lastReminderState) && <Button type="button" variant="ghost"
                    aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
                    aria-label={`${reminderAction} for ${row.clientName}, ${row.reference}`}
                    onClick={() => setOpenReminder(expanded ? null : panelId)}>
                    {reminderAction}
                  </Button>}
                </div>
                {expanded && <PaymentReminderPanel panelId={panelId} source={row.source} saleId={row.id}/>}
              </li>
            })}
          </ul>
        </div>}
      {data && (offset > 0 || data.count > data.pageSize) && <div className="walk-in-pagination">
        {hasResults && <span>{offset + 1}–{offset + data.items.length} of {data.count}</span>}
        <Button variant="secondary" disabled={offset === 0} onClick={() => goToPage(hasResults ? Math.max(0, offset - data.pageSize) : 0)}>
          {offset > 0 && !hasResults ? 'First page' : 'Previous'}
        </Button>
        <Button variant="secondary" disabled={offset + data.pageSize >= data.count} onClick={() => goToPage(offset + data.pageSize)}>Next</Button>
      </div>}
    </section>
  </>
}
