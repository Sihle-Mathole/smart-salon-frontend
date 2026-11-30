import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, api, json } from '../lib/api'
import { longDate, money, time, today } from '../lib/format'
import { purchasingRoot, type PurchaseOrder, type PurchaseReturn, type PurchaseReturnCredit } from '../lib/purchasing'
import { Button, ErrorState, Field } from './ui'

type CreditAction = { kind: 'expected'; amount: number } | { kind: 'note'; amount: number; reference: string; issuedOn: string }
const maxAmount = 99999999.99
const creditedInCents = (credit: PurchaseReturnCredit | null | undefined) =>
  (credit?.notes ?? []).reduce((total, n) => total + Math.round(n.amount * 100), 0)

export function CreditAmounts({ expected, credited, outstanding }: { expected: number; credited: number; outstanding: number }) {
  return <dl className="purchasing-credit-amounts">
    <div><dt>Expected</dt><dd>{money(expected)}</dd></div>
    <div><dt>Credited</dt><dd>{money(credited)}</dd></div>
    <div><dt>Outstanding</dt><dd>{money(outstanding)}</dd></div>
  </dl>
}

export default function SupplierReturnCredit({ orderId, version, entry }: { orderId: string; version: number; entry: PurchaseReturn }) {
  const cache = useQueryClient()
  const [mode, setMode] = useState<'expected' | 'note' | null>(null)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [issuedOn, setIssuedOn] = useState(today)
  const [message, setMessage] = useState('')
  const request = useRef<{ fingerprint: string; id: string; version: number } | null>(null)
  const firstField = useRef<HTMLInputElement>(null)
  const expectedButton = useRef<HTMLButtonElement>(null)
  const noteButton = useRef<HTMLButtonElement>(null)
  const focusAfterClose = useRef<'expected' | 'note' | null>(null)
  useEffect(() => {
    if (mode) firstField.current?.focus()
    else if (focusAfterClose.current) {
      const target = focusAfterClose.current === 'note' ? noteButton.current ?? expectedButton.current : expectedButton.current
      target?.focus()
      focusAfterClose.current = null
    }
  }, [mode])
  const credit = entry.credit
  const creditedCents = creditedInCents(credit)
  const outstanding = (Math.round((credit?.expectedAmount ?? 0) * 100) - creditedCents) / 100
  const orderKey = ['purchase-order', orderId]
  const mutation = useMutation({
    mutationFn: (action: CreditAction) => {
      const isNote = action.kind === 'note'
      const fingerprint = json(action)
      if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID(), version }
      const path = isNote ? 'credit-notes' : 'expected-credit'
      return api<PurchaseOrder>(`${purchasingRoot}/${orderId}/returns/${entry.id}/${path}`, {
        method: isNote ? 'POST' : 'PUT',
        body: json({ ...action, requestId: request.current.id, version: request.current.version }),
      })
    },
    onSuccess: (order, action) => {
      cache.setQueryData<PurchaseOrder>(orderKey, current => current && current.version > order.version ? current : order)
      void cache.invalidateQueries({ queryKey: ['outstanding-supplier-credits'] })
      const saved = order.receipts.flatMap(receipt => receipt.returns ?? []).find(r => r.id === entry.id)?.credit
      if (saved && creditedInCents(saved) === Math.round(saved.expectedAmount * 100)) focusAfterClose.current = 'expected'
      setMessage(action.kind === 'note' ? 'Credit note recorded.' : 'Expected credit saved.')
      setMode(null)
      request.current = null
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) {
        request.current = null
        await cache.invalidateQueries({ queryKey: orderKey })
      }
    },
  })
  const note = mode === 'note'
  const action: CreditAction = note
    ? { kind: 'note', amount: Number(amount), reference: reference.trim().toUpperCase(), issuedOn }
    : { kind: 'expected', amount: Number(amount) }
  const uncertain = mutation.isError && (!(mutation.error instanceof ApiError) || mutation.error.status >= 500)
  const retry = uncertain ? mutation.variables : undefined
  const savedNoteVisible = retry?.kind === 'note' && credit?.notes.some(n =>
    n.reference === retry.reference && n.amount === retry.amount && n.issuedOn === retry.issuedOn)
  const recovery = savedNoteVisible
    ? 'This note appears in the credit history. Check credit status to confirm the original submission.'
    : 'The save response was interrupted. Check credit status to confirm the original submission.'
  const min = note ? 0.01 : Math.max(0.01, creditedCents / 100)
  const max = note ? outstanding : maxAmount

  function open(next: 'expected' | 'note') {
    focusAfterClose.current = next
    setMode(next)
    setMessage('')
    setAmount(next === 'expected' ? String(credit?.expectedAmount ?? '') : '')
    setReference('')
    setIssuedOn(today())
    request.current = null
    mutation.reset()
  }

  return <div className="purchasing-credit">
    <h5>Supplier credit</h5>
    {credit && <CreditAmounts expected={credit.expectedAmount} credited={creditedCents / 100} outstanding={outstanding}/>}
    {message && <p role="status" className="success-message">{message}</p>}
    {mode == null ? <div className="inventory-row-actions">
      {outstanding > 0 && <Button ref={noteButton} variant="secondary" onClick={() => open('note')}>Add credit note</Button>}
      <Button ref={expectedButton} variant={credit ? 'ghost' : 'secondary'} onClick={() => open('expected')}>
        {credit ? 'Edit expected credit' : 'Set expected credit'}
      </Button>
    </div> : <form className="form-stack" aria-label={note ? 'Add supplier credit note' : 'Set expected supplier credit'} onSubmit={event => {
      event.preventDefault()
      if (mutation.isPending || (note && !reference.trim())) return
      mutation.mutate(retry ?? action)
    }}>
      <fieldset className="purchasing-fields" disabled={mutation.isPending || uncertain}>
        {note && <div className="form-grid">
          <Field label="Credit note reference"><input ref={firstField} required maxLength={80} value={reference} onChange={e => setReference(e.target.value)}/></Field>
          <Field label="Date issued"><input type="date" required max={today()} value={issuedOn} onChange={e => setIssuedOn(e.target.value)}/></Field>
        </div>}
        <Field label={note ? 'Credit note amount (ZAR)' : 'Expected credit (ZAR)'} hint={uncertain ? undefined : note ? `${money(outstanding)} outstanding` : 'Enter the amount agreed with the supplier.'}>
          <input ref={note ? undefined : firstField} type="number" required min={min} max={max} step={0.01} value={amount} onChange={e => setAmount(e.target.value)}/>
        </Field>
      </fieldset>
      {retry ? <p role="status" className="form-hint">{recovery}</p> : mutation.error && <ErrorState error={mutation.error}/>}
      <div className="inventory-row-actions">
        <Button type="submit" disabled={mutation.isPending || (uncertain && !retry)}>
          {mutation.isPending ? 'Saving…' : retry ? 'Check credit status' : note ? 'Save credit note' : 'Save expected credit'}
        </Button>
        <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={() => setMode(null)}>Close form</Button>
      </div>
    </form>}
    {!!credit?.notes.length && <ul className="purchasing-credit-notes">
      {credit.notes.map(n => <li key={n.id}>
        <div><strong>{n.reference}</strong><p>Issued {longDate(n.issuedOn)}</p><small>Recorded by {n.recordedBy} · {longDate(n.recordedAt)} {time(n.recordedAt)} SAST</small></div>
        <strong>{money(n.amount)}</strong>
      </li>)}
    </ul>}
  </div>
}
