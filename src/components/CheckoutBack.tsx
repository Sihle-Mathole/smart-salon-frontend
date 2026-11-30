import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from './ui'

export function CheckoutBack({ to, label }: { to: string; label: string }) {
  const { state } = useLocation()
  const fromBalances = typeof state?.balanceSearch === 'string'
  const fromOutcomes = state?.fromNeedsOutcome === true
  if (state?.fromClosingReview === true) return <Button asChild variant="ghost">
    <Link to="/app/closing-review"><ArrowLeft size={16}/>Back to checklist</Link>
  </Button>
  if (fromOutcomes) return <Button asChild variant="ghost">
    <Link to="/app/appointments?view=needs-outcome"><ArrowLeft size={16}/>Back to Needs outcome</Link>
  </Button>
  return <Button asChild variant="ghost">
    <Link to={fromBalances ? { pathname: '/app/outstanding-balances', search: state.balanceSearch } : to}>
      <ArrowLeft size={16}/>{fromBalances ? 'Back to outstanding balances' : label}
    </Link>
  </Button>
}
