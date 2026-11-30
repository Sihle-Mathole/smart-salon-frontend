import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DueRebookings } from '../components/DueRebookings'
import { CustomerBookingHistory } from '../components/CustomerBookingHistory'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ChevronRight, Plus, Search, ShieldCheck } from 'lucide-react'
import { api, json } from '../lib/api'
import { initials, longDate } from '../lib/format'
import type { Customer } from '../lib/types'
import { Button, Empty, ErrorState, Field, FormActions, Loading, Modal, PageHeading } from '../components/ui'

const schema = z.object({ name: z.string().trim().min(2).max(100), mobile: z.string().transform(s => s.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^(?:0[6-8]\d{8}|\+27[6-8]\d{8})$/, 'Use a South African mobile number.')), email: z.union([z.email(), z.literal('')]), notes: z.string().max(2000), followUpOptOut: z.boolean(), consent: z.boolean().refine(v => v, 'Record consent before storing customer details.') })
type Values = z.infer<typeof schema>
const clientsPath = '/app/customers'
const duePath = clientsPath + '?view=due-for-rebooking'

function ClientViews({ due = false }: { due?: boolean }) {
  return <nav className="client-views" aria-label="Client views">
    <Link to={clientsPath} aria-current={due ? undefined : 'page'}>All clients</Link>
    <Link to={duePath} aria-current={due ? 'page' : undefined}>Due for rebooking</Link>
  </nav>
}

export default function Customers() {
  const [params] = useSearchParams()
  return params.get('view') === 'due-for-rebooking' ? <>
    <PageHeading title="Due for rebooking" description="Plan return visits for clients who are due back for a service."/>
    <ClientViews due/>
    <DueRebookings/>
  </> : <ClientDirectory/>
}

function ClientDirectory() {
  const [search, setSearch] = useState(''), [editing, setEditing] = useState<Customer | null | undefined>(undefined)
  const query = useQuery({ queryKey: ['customers'], queryFn: () => api<Customer[]>('/api/salon/customers') })
  const rows = (query.data ?? []).filter(c => `${c.name} ${c.mobile} ${c.email}`.toLowerCase().includes(search.toLowerCase()))
  return <><PageHeading title="Every client, a familiar face." description="A thoughtful place for the details that make a visit personal." action={<Button onClick={() => setEditing(null)}><Plus size={17}/>Add client</Button>}/><ClientViews/><div className="list-toolbar"><label className="search-input"><Search size={17}/><input aria-label="Search clients" placeholder="Find a name, mobile or email…" value={search} onChange={e => setSearch(e.target.value)}/></label><span className="muted">{rows.length} clients in your community</span></div><section className="panel">{query.isPending ? <Loading/> : query.error ? <ErrorState error={query.error} retry={() => void query.refetch()}/> : rows.length === 0 ? <Empty title="The start of something personal" description="Add a client, or wait for your first booking. Your community grows here."/> : <div className="table-scroll"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Client</th><th scope="col" role="columnheader">Contact</th><th scope="col" role="columnheader">Completed visits</th><th scope="col" role="columnheader">Last visit</th><th scope="col" role="columnheader"><span className="sr-only">View client</span></th></tr></thead><tbody role="rowgroup">{rows.map(c => <tr role="row" key={c.id}><td role="cell" data-label="Client"><button className="client-cell" onClick={() => setEditing(c)}><span className="avatar avatar-sand">{initials(c.name)}</span><strong>{c.name}</strong></button></td><td role="cell" data-label="Contact"><div className="contact-cell"><a href={`tel:${c.mobile}`}>{c.mobile}</a><small>{c.email || 'No email provided'}</small></div></td><td role="cell" data-label="Completed visits">{c.completedVisits}</td><td role="cell" data-label="Last visit">{c.lastVisit ? longDate(c.lastVisit) : 'A first visit to come'}</td><td role="cell" data-label="View client"><Button variant="ghost" size="icon" aria-label={`View ${c.name}`} onClick={() => setEditing(c)}><ChevronRight size={17}/></Button></td></tr>)}</tbody></table></div>}</section><div className="privacy-caption"><ShieldCheck size={16}/><span>Private to your salon's authorised front desk team. Store only details needed for client care.</span></div><Modal open={editing !== undefined} onOpenChange={open => { if (!open) setEditing(undefined) }} title={editing ? editing.name : 'Welcome someone new'} description="Contact details, care notes and a little history.">{editing !== undefined && <CustomerForm key={editing?.id ?? 'new'} customer={editing} onSaved={() => setEditing(undefined)}/>}</Modal></>
}
function CustomerForm({ customer, onSaved }: { customer: Customer | null; onSaved: () => void }) {
  const cache = useQueryClient()
  const [tab, setTab] = useState('details')
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: customer?.name ?? '', mobile: customer?.mobile ?? '', email: customer?.email ?? '', notes: customer?.notes ?? '', followUpOptOut: customer?.followUpOptOut ?? false, consent: !!customer?.consentAt } })
  const mutation = useMutation({ mutationFn: (values: Values) => api(`/api/salon/customers${customer ? `/${customer.id}` : ''}`, { method: customer ? 'PUT' : 'POST', body: json({ ...values, email: values.email || null }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['customers'] }); void cache.invalidateQueries({ queryKey: ['appointments'] }); void cache.invalidateQueries({ queryKey: ['due-rebookings'] }); onSaved() } })
  return <>{customer && <div className="category-tabs">{['details', 'history'].map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t === 'details' ? 'Client details' : 'Booking history'}</button>)}</div>}{tab === 'history' ? customer && <CustomerBookingHistory customerId={customer.id}/> : <form className="form-stack" onSubmit={handleSubmit(v => mutation.mutate(v))}><Field label="Full name" error={errors.name?.message}><input autoComplete="name" {...register('name')}/></Field><div className="form-grid"><Field label="Mobile number" error={errors.mobile?.message}><input type="tel" {...register('mobile')}/></Field><Field label="Email (optional)" error={errors.email?.message}><input type="email" {...register('email')}/></Field></div><Field label="Private care notes" hint="Visible only to the owner and reception team. Avoid unnecessary sensitive information." error={errors.notes?.message}><textarea rows={4} {...register('notes')}/></Field><label className="checkbox-label"><input type="checkbox" {...register('followUpOptOut')}/><span>Stop follow-up feedback emails for this client. Pending follow-ups will be cancelled; booking updates and reminders continue.</span></label><small className="form-hint">Record requests from the client here. Clearing this choice does not restart cancelled follow-ups; each new booking still needs its own opt-in.</small><label className="checkbox-label"><input type="checkbox" {...register('consent')}/><span>The client has agreed to their contact details being stored to manage visits.</span></label>{errors.consent && <small className="field-error">{errors.consent.message}</small>}{customer && <small className="muted">Consent recorded {longDate(customer.consentAt)}. Contact the salon owner for access, correction or deletion requests.</small>}{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label={customer ? 'Save client' : 'Add client'}/></form>}</>
}
