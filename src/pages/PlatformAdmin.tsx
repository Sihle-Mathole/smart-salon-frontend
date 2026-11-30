import { useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, LogOut, RefreshCw } from 'lucide-react'
import { Brand } from '../components/Layout'
import { PasswordInput } from '../components/PasswordInput'
import { Button, Empty, ErrorState, Field, Loading, PageHeading } from '../components/ui'
import { ApiError } from '../lib/api'
import { platformApi, PlatformContext, type PlatformSession, type Totals, type SalonPage, type Automations, type Health, type AuditEntry } from '../lib/platform'

const links = [['/admin', 'Overview'], ['/admin/salons', 'Salons'], ['/admin/automations', 'Automations'], ['/admin/health', 'System health'], ['/admin/audit', 'Audit history']]
const stamp = (value: string | null) => value ? new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Johannesburg' }).format(new Date(value)) : 'Not recorded'

export function PlatformProvider() {
  const [session, updateSession] = useState<PlatformSession | null>(null)
  const [expired, setExpired] = useState(false)
  const setSession = useCallback((value: PlatformSession | null) => { setExpired(value === null); updateSession(value) }, [])
  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => setSession(null), Math.max(0, Date.parse(session.expiresAt) - Date.now()))
    return () => window.clearTimeout(timer)
  }, [session, setSession])
  return <PlatformContext.Provider value={{ session, expired, setSession }}><Outlet/></PlatformContext.Provider>
}

export function PlatformLogin() {
  const { session, setSession } = useContext(PlatformContext)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const location = useLocation()
  if (session) return <Navigate to="/admin" replace/>
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(null)
    const data = new FormData(event.currentTarget)
    try {
      setSession(await platformApi<PlatformSession>('/api/auth/platform/login', undefined, { method: 'POST', body: JSON.stringify({ email: data.get('email'), password: data.get('password'), code: data.get('code') }) }))
    } catch (e) { setError(e instanceof Error ? e : new Error('Unable to sign in. Try again.')) }
    finally { setPending(false) }
  }
  return <div className="platform-login"><Brand/><main><h1>Platform sign in</h1><p>Monitor Smart Salon across all workspaces.</p>{location.state?.expired && <p role="status" className="platform-notice">Your session ended. Sign in again to continue.</p>}<form onSubmit={event => void submit(event)}>
    <Field label="Email address"><input name="email" type="email" autoComplete="username" maxLength={254} required/></Field>
    <Field label="Password"><PasswordInput name="password" autoComplete="current-password" maxLength={128} required/></Field>
    <Field label="Authenticator code" hint="Enter the six-digit code from your authenticator app."><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required/></Field>
    {error && <ErrorState error={error}/>}
    <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in to platform'}<ArrowRight size={16}/></Button>
  </form><p className="platform-setup-links"><Link className="text-link" to="/admin/setup">Set up admin access</Link><Link className="text-link" to="/forgot-password">Forgot your password?</Link></p><p className="form-hint">Access is granted by the platform operator. Sessions last ten minutes; refreshing the browser requires sign-in.</p><Link className="text-link" to="/login">Salon sign in<ArrowRight size={15}/></Link></main></div>
}

export function PlatformLayout() {
  const { session, expired, setSession } = useContext(PlatformContext)
  if (!session) return <Navigate to="/admin/login" state={{ expired }} replace/>
  return <div className="platform-shell"><a className="skip-link" href="#platform-content">Skip to content</a><header className="platform-header"><Brand/><div><span>{session.name}</span><Button variant="secondary" onClick={() => setSession(null)}><LogOut size={16}/>Sign out</Button></div></header><nav className="platform-nav" aria-label="Platform navigation">{links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/admin'}>{label}</NavLink>)}</nav><main id="platform-content" className="platform-content"><Outlet/></main><footer className="platform-footer">Read-only platform access · Times shown in SAST</footer></div>
}

function usePlatformQuery<T>(key: string, path: string) {
  const { session, setSession } = useContext(PlatformContext)
  const navigate = useNavigate()
  const query = useQuery({ queryKey: ['platform', session?.expiresAt, key, path], queryFn: () => platformApi<T>(path, session!), enabled: !!session, retry: false, gcTime: 0, refetchOnWindowFocus: false })
  useEffect(() => {
    if (query.error instanceof ApiError && (query.error.status === 401 || query.error.status === 403)) {
      setSession(null); navigate('/admin/login', { replace: true, state: { expired: true } })
    }
  }, [query.error, setSession, navigate])
  return query
}
function Refresh({ pending, action }: { pending: boolean; action: () => void }) { return <Button variant="secondary" disabled={pending} onClick={action}><RefreshCw size={16} className={pending ? 'spin' : undefined}/>{pending ? 'Refreshing…' : 'Refresh'}</Button> }
function Records({ headers, rows, label }: { headers: string[]; rows: { key: string; values: ReactNode[] }[]; label: string }) {
  return <div className="table-scroll"><table className="responsive-table platform-table" role="table" aria-label={label}><thead role="rowgroup"><tr role="row">{headers.map(h => <th key={h} scope="col" role="columnheader">{h}</th>)}</tr></thead><tbody role="rowgroup">{rows.map(row => <tr key={row.key} role="row">{row.values.map((value, i) => <td key={headers[i]} role="cell" data-label={headers[i]}>{value}</td>)}</tr>)}</tbody></table></div>
}

export function PlatformOverview() {
  const query = usePlatformQuery<Totals>('overview', '/api/platform/overview')
  return <><PageHeading title="Platform overview" description="A shared view of salon activity and service operations." action={<Refresh pending={query.isFetching} action={() => void query.refetch()}/>}/>{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <><section className="panel platform-section"><div className="panel-heading"><h2>Across Smart Salon</h2><span>As of {stamp(new Date(query.dataUpdatedAt).toISOString())}</span></div><dl className="platform-totals">{[['Salons', query.data.salons], ['User accounts', query.data.users], ['Verified accounts', query.data.verifiedUsers], ['Active salon memberships', query.data.activeMemberships], ['Bookings created in the last 24 hours', query.data.bookingsLast24Hours]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{Number(value).toLocaleString('en-ZA')}</dd></div>)}</dl></section><section className="panel platform-section"><div className="panel-heading"><h2>Operational checks</h2></div><div className="platform-check-links">{[['/admin/automations', 'Check email queues', 'Inspect retries, overdue work and recent failures.'], ['/admin/health', 'Check service health', 'Review database connectivity and worker freshness.'], ['/admin/salons', 'Review salons', 'Find a workspace and review its activity.']].map(([to, label, text]) => <Link key={to} to={to}><div><strong>{label}</strong><p>{text}</p></div><ArrowRight size={18}/></Link>)}</div></section></>}</>
}

export function PlatformSalons() {
  const [search, setSearch] = useState(''), [page, setPage] = useState(1)
  const [draft, setDraft] = useState('')
  const query = usePlatformQuery<SalonPage>('salons', `/api/platform/salons?page=${page}&search=${encodeURIComponent(search)}`)
  return <><PageHeading title="Salons" description="Workspace activity without client records or private salon content." action={<Refresh pending={query.isFetching} action={() => void query.refetch()}/>}/><form className="platform-search" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(String(new FormData(e.currentTarget).get('search') ?? '').trim()) }}><Field label="Find a salon"><input name="search" value={draft} onChange={e => setDraft(e.target.value)} type="search" maxLength={100} placeholder="Salon name or booking address"/></Field><Button type="submit">Search</Button>{search && <Button variant="ghost" type="button" onClick={() => { setDraft(''); setSearch(''); setPage(1) }}>Clear search</Button>}</form>{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <section className="panel platform-section"><div className="panel-heading"><h2>Workspaces</h2><span>{query.data.total} salons · As of {stamp(new Date(query.dataUpdatedAt).toISOString())}</span></div>{query.data.items.length === 0 ? <Empty title="No salons found" description="Try another name or clear the search."/> : <Records label="Salons" headers={['Salon', 'Registered', 'Active members', 'Verified owners', 'Bookings · 30 days', 'Latest booking created']} rows={query.data.items.map(row => ({ key: row.id, values: [<div><strong>{row.name}</strong><small className="platform-subtext">{row.slug}</small></div>, stamp(row.createdAt), row.activeMembers, row.verifiedOwners, row.bookingsLast30Days, stamp(row.lastBookingAt)] }))}/>}<div className="history-controls"><span>Page {page} of {Math.max(1, Math.ceil(query.data.total / query.data.pageSize))}</span><Button variant="secondary" disabled={page <= 1 || query.isFetching} onClick={() => setPage(n => n - 1)}>Previous</Button><Button variant="secondary" disabled={page * query.data.pageSize >= query.data.total || query.isFetching} onClick={() => setPage(n => n + 1)}>Next</Button></div></section>}</>
}

export function PlatformAutomations() {
  const query = usePlatformQuery<Automations>('automations', '/api/platform/automations')
  return <><PageHeading title="Email and automations" description="Find delivery problems across account emails, bookings and daily jobs." action={<Refresh pending={query.isFetching} action={() => void query.refetch()}/>}/>{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <><p className="platform-notice">Current delivery mode: <strong>{query.data.deliveryMode}</strong>. Processed means SMTP accepted the message or a local preview was written. It does not confirm inbox delivery; history can include both modes.</p><section className="panel platform-section"><div className="panel-heading"><h2>Queue status</h2><span>As of {stamp(query.data.asOf)}</span></div><Records label="Email queues" headers={['Queue', 'Pending', 'Retrying', 'Overdue', 'Failed · 24h', 'Processed · 24h', 'Skipped · 24h', 'Expired · 24h']} rows={query.data.queues.map(row => ({ key: row.kind, values: [<strong>{row.kind}</strong>, row.pending, row.retrying, row.overdue, row.failed, row.processed, row.skipped, row.expired] }))}/><p className="platform-panel-note">Retrying and overdue are subsets of pending. Overdue means due more than 15 minutes ago. Expired counts unclosed jobs whose sending window ended in the last 24 hours.</p></section><section className="panel platform-section"><div className="panel-heading"><h2>Needs attention</h2><span>Up to 50 jobs · failures first, then oldest due</span></div>{query.data.issues.length === 0 ? <Empty title="No queue issues found" description="There are no current retries, overdue jobs or recent failed or expired jobs."/> : <Records label="Queue issues" headers={['Queue and reference', 'Salon reference', 'Status', 'Attempts', 'Due', 'Next attempt']} rows={query.data.issues.map(row => ({ key: row.id, values: [<div><strong>{row.kind}</strong><small className="platform-subtext">{row.id}</small></div>, row.salonId ?? 'Account service', <span className="platform-state">{row.state}</span>, row.attempts, stamp(row.dueAt), stamp(row.nextAttemptAt)] }))}/>}</section></>}</>
}

export function PlatformHealth() {
  const query = usePlatformQuery<Health>('health', '/api/platform/health')
  return <><PageHeading title="System health" description="A snapshot of this API instance. External uptime alerts are configured separately." action={<Refresh pending={query.isFetching} action={() => void query.refetch()}/>}/>{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <><section className="panel platform-section"><div className="panel-heading"><h2>Service checks</h2><span>As of {stamp(query.data.asOf)}</span></div><dl className="platform-totals">{[['Database', `${query.data.database} · ${query.data.databaseCheckMs} ms`], ['Instance started', stamp(query.data.runtime.startedAt)], ['Requests · last minute', query.data.runtime.requestsLastMinute], ['Server errors · last minute', query.data.runtime.serverErrorsLastMinute], ['Average response · last minute', query.data.runtime.averageResponseMs == null ? 'No samples' : `${query.data.runtime.averageResponseMs} ms`]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="platform-panel-note">Request statistics cover at most the latest 10,000 requests in the past minute and reset when this instance restarts.</p></section><section className="panel platform-section"><div className="panel-heading"><h2>Background workers</h2><span>This API instance</span></div><Records label="Background workers" headers={['Worker', 'Status', 'Latest poll', 'Latest error']} rows={query.data.runtime.workers.map(row => ({ key: row.name, values: [<strong>{row.name}</strong>, <span className="platform-state">{row.status}</span>, stamp(row.lastPollAt), stamp(row.lastErrorAt)] }))}/><p className="platform-panel-note">Polling confirms activity, not successful delivery. Stale means no poll in two minutes; recent errors remain visible for five minutes. Monitoring data resets after a restart.</p></section></>}</>
}

export function PlatformAudit() {
  const query = usePlatformQuery<AuditEntry[]>('audit', '/api/platform/audit')
  return <><PageHeading title="Audit history" description="The latest 50 platform sign-in attempts and dashboard access events." action={<Refresh pending={query.isFetching} action={() => void query.refetch()}/>}/>{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : <section className="panel platform-section"><div className="panel-heading"><h2>Latest events</h2><span>As of {stamp(new Date(query.dataUpdatedAt).toISOString())}</span></div>{query.data.length === 0 ? <Empty title="No platform events yet" description="Platform sign-ins and monitoring access appear here."/> : <Records label="Platform audit history" headers={['Event', 'Operator reference', 'Time']} rows={query.data.map(row => ({ key: row.id, values: [row.event, row.actorId ?? 'Unidentified', stamp(row.at)] }))}/>}</section>}</>
}
