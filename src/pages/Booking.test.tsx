import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BookingWizard } from './Booking'
import { shiftDate, today } from '../lib/format'
import type { Salon } from '../lib/types'

const salon: Salon = { name: 'Test Salon', slug: 'test', description: '', address: 'Rosebank', phone: '+27820000000', email: 'fake@example.test', logoUrl: null, timeZone: 'Africa/Johannesburg', hours: [], services: [{ id: 'service-1', name: 'Wash & style', categoryId: 'cat-1', category: 'Hair', durationMinutes: 60, price: 250, description: '', active: true, imageUrl: null }], staff: [{ id: 'staff-1', name: 'Test Stylist', title: 'Stylist', color: '#245849', active: true, membershipId: null, serviceIds: ['service-1'], workingHours: [] }] }
const start = shiftDate(today(), 1) + 'T07:00:00Z'
function mockServer(mode: 'success' | 'conflict' | 'empty' | 'error' = 'success', salonData: Salon = salon) {
  const fetcher = vi.fn(async (url: string | URL | Request, options?: RequestInit) => {
    const path = String(url)
    if (path.includes('/next-available-dates?')) return new Response(JSON.stringify({ through: shiftDate(today(), 7), dates: [] }))
    if (path.endsWith('/bookings') && options?.method === 'POST') return new Response(JSON.stringify(mode === 'conflict' ? { title: 'That time is no longer available. Please choose another slot.' } : { reference: 'SS-TEST123', salonName: 'Test Salon', staffName: 'Test Stylist', serviceName: 'Wash & style', start, price: 250 }), { status: mode === 'conflict' ? 409 : 200 })
    if (path.includes('/availability')) return new Response(JSON.stringify(mode === 'error' ? { title: 'Unable to load availability.' } : mode === 'empty' ? [] : [{ start, staffId: 'staff-1', staffName: 'Test Stylist' }]), { status: mode === 'error' ? 503 : 200 })
    return new Response(JSON.stringify(salonData), { status: 200 })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } })
  const onBooked = vi.fn()
  render(<QueryClientProvider client={client}><BookingWizard salonSlug="test" onBooked={onBooked}/></QueryClientProvider>)
  return onBooked
}
async function chooseTime() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /Wash & style/ }))
  await user.click(screen.getByRole('button', { name: /Find a time/ }))
  await user.click(await screen.findByRole('button', { name: '09:00' }))
  await user.click(screen.getByRole('button', { name: /Your details/ }))
  return user
}
afterEach(() => { vi.unstubAllGlobals() })
describe('public appointment booking', () => {
  it('tells clients their booking is confirmed straight away when the salon auto-confirms', async () => {
    mockServer('success', { ...salon, autoConfirm: true }); const onBooked = mount(), user = await chooseTime()
    expect(screen.getByText(/confirmed as soon as you book/)).toBeVisible()
    expect(screen.queryByText(/confirmed manually by the salon/)).toBeNull()
    await user.type(screen.getByLabelText('Full name'), 'Fictional Client')
    await user.type(screen.getByLabelText('Mobile number'), '0821234567')
    await user.click(screen.getByRole('checkbox', { name: /I agree that/ }))
    await user.click(screen.getByRole('button', { name: /Book appointment/ }))
    await waitFor(() => expect(onBooked).toHaveBeenCalled())
  })
  it('keeps the manual-confirmation wording by default', async () => {
    mockServer(); mount(); await chooseTime()
    expect(screen.getByText(/confirmed manually by the salon/)).toBeVisible()
    expect(screen.getByRole('button', { name: /Request appointment/ })).toBeVisible()
  })
  it('books a selected service and time with contact consent', async () => {
    const fetcher = mockServer(), onBooked = mount(), user = await chooseTime()
    await user.type(screen.getByLabelText('Full name'), 'Fictional Client')
    await user.type(screen.getByLabelText('Mobile number'), '082 123 4567')
    expect(screen.getByRole('checkbox', { name: /Email me one thank-you/ })).not.toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: /I agree that/ }))
    await user.click(screen.getByRole('button', { name: /Request appointment/ }))
    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(expect.objectContaining({ reference: 'SS-TEST123' })))
    const request = fetcher.mock.calls.find(([path]) => String(path).endsWith('/bookings'))!
    expect(JSON.parse(request[1]!.body as string)).toEqual(expect.objectContaining({ serviceId: 'service-1', staffId: null, start, mobile: '0821234567', consent: true, followUpConsent: false }))
  })
  it('does not submit details without consent or a valid SA mobile', async () => {
    const fetcher = mockServer(); mount(); const user = await chooseTime()
    await user.type(screen.getByLabelText('Full name'), 'Fictional Client')
    await user.type(screen.getByLabelText('Mobile number'), '123')
    await user.click(screen.getByRole('button', { name: /Request appointment/ }))
    expect(await screen.findByText('Your consent is required to make this booking.')).toBeVisible()
    expect(await screen.findByText(/Enter a South African mobile/)).toBeVisible()
    expect(fetcher.mock.calls.some(([path]) => String(path).endsWith('/bookings'))).toBe(false)
  })
  it('returns to time selection and clears a stale slot after a booking conflict', async () => {
    mockServer('conflict'); const onBooked = mount(), user = await chooseTime()
    await user.type(screen.getByLabelText('Full name'), 'Fictional Client')
    await user.type(screen.getByLabelText('Mobile number'), '0821234567')
    await user.click(screen.getByRole('checkbox', { name: /I agree that/ }))
    await user.click(screen.getByRole('button', { name: /Request appointment/ }))
    expect(await screen.findByText(/That time is no longer available/)).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Make time for yourself.' })).toBeVisible()
    await waitFor(() => expect(screen.getByRole('button', { name: /Your details/ })).toBeDisabled())
    expect(onBooked).not.toHaveBeenCalled()
  })
  it('explains a fully booked day', async () => {
    mockServer('empty'); mount(); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Wash & style/ }))
    await user.click(screen.getByRole('button', { name: /Find a time/ }))
    expect(await screen.findByText('A full diary on this day')).toBeVisible()
    expect(await screen.findByText(/No openings through/)).toBeVisible()
    expect(screen.getByRole('button', { name: /Your details/ })).toBeDisabled()
  })
  it('requires email for a separate follow-up opt-in and submits the explicit choice', async () => {
    const fetcher = mockServer(), onBooked = mount(), user = await chooseTime()
    await user.type(screen.getByLabelText('Full name'), 'Fictional Client')
    await user.type(screen.getByLabelText('Mobile number'), '0821234567')
    await user.click(screen.getByRole('checkbox', { name: /I agree that/ }))
    await user.click(screen.getByRole('checkbox', { name: /Email me one thank-you/ }))
    await user.click(screen.getByRole('button', { name: /Request appointment/ }))
    expect(await screen.findByText('Add an email address to receive your feedback email.')).toBeVisible()
    expect(fetcher.mock.calls.some(([path]) => String(path).endsWith('/bookings'))).toBe(false)
    await user.type(screen.getByLabelText('Email address (optional)'), 'fictional@feedback.example')
    await user.click(screen.getByRole('button', { name: /Request appointment/ }))
    await waitFor(() => expect(onBooked).toHaveBeenCalled())
    const request = fetcher.mock.calls.find(([path]) => String(path).endsWith('/bookings'))!
    expect(JSON.parse(request[1]!.body as string)).toEqual(expect.objectContaining({ email: 'fictional@feedback.example', followUpConsent: true }))
  })
  it('offers retry when availability fails', async () => {
    mockServer('error'); mount(); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Wash & style/ }))
    await user.click(screen.getByRole('button', { name: /Find a time/ }))
    expect(await screen.findByText('Unable to load availability.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
  })
})
