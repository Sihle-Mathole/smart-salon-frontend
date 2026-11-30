import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Search } from 'lucide-react'
import { api, json } from '../lib/api'
import { Button, ErrorState, Field, Loading } from './ui'
import './BookingClientPicker.css'

export type BookingClient = { id: string; name: string; mobile: string; email: string | null }

export function BookingClientPicker({ salonSlug, client, open, disabled, onOpenChange, onChoose, onClear }: {
  salonSlug: string
  client: BookingClient | null
  open: boolean
  disabled: boolean
  onOpenChange: (open: boolean) => void
  onChoose: (client: BookingClient) => void
  onClear: () => void
}) {
  return <div className="booking-client-picker">
    {!open && client && <div className="booking-client-identity">
      <strong>{client.name}</strong>
      <span>{client.mobile}</span>
    </div>}
    <div className="booking-client-actions">
      <Button type="button" variant="secondary" size="sm" aria-expanded={open} disabled={disabled}
        onClick={() => onOpenChange(!open)}>
        {!open && !client && <Search size={16} aria-hidden="true"/>}
        {open ? 'Cancel search' : client ? 'Change client' : 'Find a saved client'}
      </Button>
      {!open && client && <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onClear}>
        Enter a new client
      </Button>}
    </div>
    {open && <ClientLookup salonSlug={salonSlug} onChoose={onChoose}/>}
  </div>
}

function ClientLookup({ salonSlug, onChoose }: { salonSlug: string; onChoose: (client: BookingClient) => void }) {
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.focus() }, [])

  const matches = useQuery({
    queryKey: ['customers', 'booking-lookup', salonSlug, search],
    queryFn: ({ signal }) => api<BookingClient[]>('/api/salon/customers/booking-lookup', {
      method: 'POST', body: json({ query: search }), signal,
    }),
    enabled: search.length >= 2,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })

  function submitSearch() {
    const query = term.trim()
    if (query.length < 2 || matches.isFetching) return
    if (query === search) void matches.refetch()
    else setSearch(query)
  }

  return <div className="booking-client-lookup">
    <div className="booking-client-search-controls">
      <Field label="Name or mobile number">
        <input ref={input} type="search" autoComplete="off" maxLength={100} placeholder="At least 2 characters"
          value={term} onChange={event => { setTerm(event.target.value); setSearch('') }}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); submitSearch() }
          }}/>
      </Field>
      <Button type="button" disabled={term.trim().length < 2 || matches.isFetching} onClick={submitSearch}>Search</Button>
    </div>
    {search && (matches.isFetching ? <Loading label="Finding clients…"/>
      : matches.error ? <ErrorState error={matches.error} retry={() => void matches.refetch()}/>
      : matches.data?.length ? <>
        <p className="form-hint" role="status">
          {matches.data.length === 12 ? 'Showing up to 12 matches. Add a name or more digits to narrow the search.'
            : `${matches.data.length} ${matches.data.length === 1 ? 'client' : 'clients'} found`}
        </p>
        <ul className="booking-client-results" aria-label="Matching clients">
          {matches.data.map(client => <li key={client.id}>
            <button type="button" onClick={() => onChoose(client)}>
              <span><strong>{client.name}</strong><small>{client.mobile}</small></span>
              <ChevronRight size={16} aria-hidden="true"/>
            </button>
          </li>)}
        </ul>
      </> : <p className="form-hint" role="status">No clients match. Try another name or mobile number.</p>)}
  </div>
}
