import { useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { longDate, time } from '../lib/format'
import { rebookingContactHistoryOptions } from '../lib/rebooking-contacts'
import { Button, ErrorState, Loading } from './ui'

export function RebookingContactHistory({ appointmentId, before, onPageChange }:
  { appointmentId: string; before: number | null; onPageChange: (before: number | null) => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const history = useQuery(rebookingContactHistoryOptions(appointmentId, before))
  const oldest = history.data?.items.at(-1)

  function openPage(cursor: number | null) {
    onPageChange(cursor)
    heading.current?.focus()
  }

  function retry() {
    heading.current?.focus()
    void history.refetch()
  }

  return <div className="rebooking-contact-history">
    <h3 ref={heading} tabIndex={-1}>Previous contacts</h3>
    {history.isPending ? <Loading label="Loading contact history…"/> : history.error
      ? <ErrorState error={history.error} retry={retry}/>
      : history.data.items.length === 0 ? <p className="form-hint">No contact has been recorded for this visit.</p>
        : <ul>{history.data.items.map(entry => <li key={entry.version}>
          <strong>{entry.callbackDate ? `Callback for ${longDate(entry.callbackDate)}` : 'Contacted'}</strong>
          <small>{entry.recordedBy} · {longDate(entry.recordedAt)} at {time(entry.recordedAt)} SAST</small>
          {entry.note && <p>{entry.note}</p>}
        </li>)}</ul>}
    {(before !== null || history.data?.hasMore) && <div className="next-visit-actions">
      {before !== null && <Button type="button" variant="secondary" onClick={() => openPage(null)}>Latest contacts</Button>}
      {history.data?.hasMore && oldest && <Button type="button" variant="secondary"
        onClick={() => openPage(oldest.version)}>Older contacts</Button>}
    </div>}
  </div>
}
