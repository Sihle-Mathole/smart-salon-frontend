import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Expenses from './Expenses'
import { today } from '../lib/format'

const month = today().slice(0, 7)
const view = {
  summary: { month: month + '-01', serviceIncome: 9000, productIncome: 1000, totalIncome: 10000, totalExpenses: 12400, net: -2400, dueNotRecorded: 3000,
    expenses: [{ key: 'Rent', label: 'Rent', amount: 12000, automatic: false }, { key: 'CommissionPayouts', label: 'Commission payouts', amount: 400, automatic: true }] },
  entries: [{ id: 'e1', kind: 'Expense', category: 'Rent', amount: 12000, method: 'Eft', paidOn: month + '-01', payee: 'Fictional Properties', reference: 'Lease', staffName: null, reversesId: null, reversed: false, recordedBy: 'Owner' }],
  moreEntries: false,
  due: [{ recurringExpenseId: 'r1', name: 'Wi-Fi', category: 'Utilities', amount: 3000, method: 'DebitOrder', dueOn: month + '-01', staffName: null }],
}
const saved = { ...view.entries[0], id: 'e2', category: 'Utilities', payee: 'Wi-Fi', amount: 3000 }

function mockServer(failFirstPost = false) {
  let posts = 0
  const fetcher = vi.fn(async (url: string | URL | Request, options?: RequestInit) => {
    const path = String(url)
    if (path === '/api/salon/expenses' && options?.method === 'POST') {
      posts++
      if (failFirstPost && posts === 1) return new Response(JSON.stringify({ title: 'Unable to connect. Please try again.' }), { status: 503 })
      return new Response(JSON.stringify(saved))
    }
    if (path.startsWith('/api/salon/expenses?month=')) return new Response(JSON.stringify(view))
    if (path === '/api/salon/recurring-expenses') return new Response(JSON.stringify([]))
    if (path === '/api/salon/staff') return new Response(JSON.stringify([]))
    return new Response(JSON.stringify({ title: 'Unexpected' }), { status: 404 })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } })
  render(<QueryClientProvider client={client}><Expenses/></QueryClientProvider>)
}
const posted = (fetcher: ReturnType<typeof mockServer>) => fetcher.mock.calls.filter(([, o]) => o?.method === 'POST').map(([, o]) => JSON.parse(String(o!.body)))
afterEach(() => { vi.unstubAllGlobals() })

describe('expenses and profit', () => {
  it('shows the month as a loss, marks automatic costs and warns about unrecorded monthly costs', async () => {
    mockServer(); mount()
    const pl = await screen.findByRole('region', { name: /Profit and loss/ })
    expect(within(pl).getByText('Net loss')).toBeVisible()
    expect(within(pl).getByText('Automatic')).toBeVisible()
    expect(within(pl).getByText(/is due this month but not recorded yet/)).toBeVisible()
  })

  it('records a due monthly cost for this month with the amount actually paid', async () => {
    const fetcher = mockServer(); mount(); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Record payment for Wi-Fi' }))
    const form = screen.getByRole('form', { name: 'Record payment for Wi-Fi' })
    await user.clear(within(form).getByLabelText('Amount paid (ZAR)')); await user.type(within(form).getByLabelText('Amount paid (ZAR)'), '3150')
    await user.click(within(form).getByRole('button', { name: 'Record payment' }))
    await screen.findByText('Expense recorded.')
    const body = posted(fetcher)[0]
    expect(body).toMatchObject({ recurringExpenseId: 'r1', period: month + '-01', expense: { amount: 3150, payee: 'Wi-Fi', method: 'DebitOrder' } })
    expect(body.requestId).toEqual(expect.any(String))
  })

  it('reuses the same request ID when an unchanged expense is retried after a failure', async () => {
    const fetcher = mockServer(true); mount(); const user = userEvent.setup()
    const form = within(await screen.findByRole('region', { name: 'Record an expense' }))
    await user.selectOptions(form.getByLabelText('Category'), 'Utilities')
    await user.type(form.getByLabelText('Paid to'), 'City power')
    await user.type(form.getByLabelText('Amount (ZAR)'), '1250.50')
    await user.click(form.getByRole('button', { name: 'Record expense' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect')
    await user.click(form.getByRole('button', { name: 'Record expense' }))
    await screen.findByText('Expense recorded.')
    const [first, second] = posted(fetcher)
    expect(first.expense).toMatchObject({ category: 'Utilities', payee: 'City power', amount: 1250.5, staffId: null })
    expect(second.requestId).toBe(first.requestId)
    // The form starts fresh for the next expense.
    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Record an expense' })).getByLabelText('Paid to')).toHaveValue(''))
  })
})
