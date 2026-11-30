import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CircleCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { longDate, money, time } from '../lib/format'
import type { Status } from '../lib/types'
import { Badge, Button, ErrorState, Loading } from '../components/ui'
import './ClosingReview.css'

interface ClosingData {
  date: string
  appointments: { id: string; customerName: string; serviceName: string; reference: string; end: string; status: Status }[]
  balances: { id: string; source: 'Appointment' | 'WalkIn'; reference: string; clientName: string; balance: number }[]
  totalDue: number
  cashUpState: 'Not started' | 'Open' | 'Closed'
}

const fromClosingReview = { fromClosingReview: true }
const cashUpActions = { 'Not started': 'Start cash-up', Open: 'Continue cash-up', Closed: 'View cash-up' }

export default function ClosingReview() {
  const session = useAuth()!
  const title = useRef<HTMLHeadingElement>(null)
  const query = useQuery({
    queryKey: ['closing-review', session.salonSlug],
    queryFn: ({ signal }) => api<ClosingData>('/api/salon/closing-review', { signal }),
    refetchOnMount: 'always',
    refetchInterval: 60_000,
  })
  useEffect(() => { title.current?.focus() }, [])
  const back = session.role === 'Owner' ? '/app' : '/app/appointments'
  const data = query.data

  return <div className="closing-review">
    <Button asChild variant="ghost"><Link to={back}><ArrowLeft size={16} aria-hidden="true"/>
      {session.role === 'Owner' ? 'Back to overview' : 'Back to appointments'}
    </Link></Button>
    <div className="page-heading">
      <div>
        <h1 ref={title} tabIndex={-1}>End-of-day checklist</h1>
        {data && <p>{longDate(data.date)} · SAST</p>}
      </div>
    </div>
    {query.error && <ErrorState error={query.error} retry={() => void query.refetch()}/>}
    {query.isPending && <Loading label="Loading today’s checklist…"/>}
    {data && <div className="panel closing-task-list">
      <section aria-labelledby="closing-outcomes">
        <div className="closing-task-heading">
          <h2 id="closing-outcomes">Finish appointment records</h2>
          <span className="closing-task-status" role="status">
            {data.appointments.length ? `${data.appointments.length} to review`
              : <><CircleCheck size={16} aria-hidden="true"/>All ended visits reviewed</>}
          </span>
        </div>
        {!!data.appointments.length && <ul className="closing-entries" role="list">
          {data.appointments.map(visit => <li key={visit.id}>
            <div>
              <strong>{visit.customerName}</strong>
              <p>{visit.serviceName} · Ended {time(visit.end)} · {visit.reference}</p>
            </div>
            <div className="closing-entry-actions">
              <Badge status={visit.status}/>
              <Button asChild variant="secondary"><Link
                to={`/app/appointments?date=${data.date}&appointment=${visit.id}`} state={fromClosingReview}
                aria-label={`Review visit for ${visit.customerName}, ${visit.reference}`}>
                Review visit <ArrowRight size={15} aria-hidden="true"/>
              </Link></Button>
            </div>
          </li>)}
        </ul>}
      </section>
      <section aria-labelledby="closing-balances">
        <div className="closing-task-heading">
          <h2 id="closing-balances">Review outstanding payments</h2>
          <span className="closing-task-status" role="status">
            {data.balances.length ? `${money(data.totalDue)} outstanding`
              : <><CircleCheck size={16} aria-hidden="true"/>No outstanding payments today</>}
          </span>
        </div>
        {!!data.balances.length && <>
          <p className="closing-task-note">Balances can carry forward. Find them later in <Link className="text-link" to="/app/outstanding-balances">Outstanding balances</Link>.</p>
          <ul className="closing-entries" role="list">
            {data.balances.map(row => <li key={`${row.source}-${row.id}`}>
              <div>
                <strong>{row.clientName}</strong>
                <p>{row.source === 'WalkIn' ? 'Walk-in sale' : 'Appointment'} · {row.reference}</p>
              </div>
              <div className="closing-entry-actions">
                <strong>{money(row.balance)}</strong>
                <Button asChild variant="secondary"><Link
                  to={row.source === 'WalkIn' ? `/app/sales/${row.id}` : `/app/appointments/${row.id}/checkout`}
                  state={fromClosingReview} aria-label={`Open checkout for ${row.clientName}, ${row.reference}`}>
                  Open checkout <ArrowRight size={15} aria-hidden="true"/>
                </Link></Button>
              </div>
            </li>)}
          </ul>
        </>}
      </section>
      <section aria-labelledby="closing-cash-up">
        <div className="closing-task-heading">
          <h2 id="closing-cash-up">Close the till</h2>
          <span className="closing-task-status" role="status">
            {data.cashUpState === 'Closed' && <CircleCheck size={16} aria-hidden="true"/>}Cash-up {data.cashUpState.toLowerCase()}
          </span>
        </div>
        <div className="closing-cash-up">
          <p>{data.cashUpState === 'Closed' ? 'Today’s closing report is saved.' : 'Count the drawer and confirm card and EFT totals in Daily cash-up.'}</p>
          <Button asChild variant={data.cashUpState === 'Closed' ? 'secondary' : 'default'}>
            <Link to={`/app/cash-up?date=${data.date}`} state={fromClosingReview}>
              {cashUpActions[data.cashUpState]} <ArrowRight size={15} aria-hidden="true"/>
            </Link>
          </Button>
        </div>
      </section>
    </div>}
  </div>
}
