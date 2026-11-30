import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EmailLinkRequest, SetPassword, VerifyEmail } from './AccountAccess'
import { authStore } from '../lib/api'
import { InviteForm } from './Staff'

const token = 'A'.repeat(64)
function mount(node: React.ReactNode, route = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } })
  render(<MemoryRouter initialEntries={[route]}><QueryClientProvider client={client}>{node}</QueryClientProvider></MemoryRouter>)
}
afterEach(() => { vi.unstubAllGlobals(); authStore.set(null) })
describe('account access', () => {
  it('requests recovery without revealing whether the account exists', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ message: 'If this email is eligible, a link will arrive shortly.' }), { status: 200 }))
    vi.stubGlobal('fetch', fetcher); mount(<EmailLinkRequest/>)
    const user = userEvent.setup(); await user.type(screen.getByLabelText('Email address'), 'client@example.test'); await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('If this email is eligible')
    expect(fetcher).toHaveBeenCalledWith('/api/auth/forgot-password', expect.objectContaining({ method: 'POST', body: JSON.stringify({ email: 'client@example.test' }) }))
  })
  it('requires an explicit confirmation before consuming a verification link', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 204 })); vi.stubGlobal('fetch', fetcher)
    mount(<VerifyEmail/>, `/verify-email#token=${token}`); expect(fetcher).not.toHaveBeenCalled()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Verify my email' }))
    expect(await screen.findByRole('heading', { name: 'Email verified.' })).toBeVisible()
    expect(fetcher).toHaveBeenCalledWith('/api/auth/verify-email', expect.objectContaining({ body: JSON.stringify({ token }) }))
  })
  it('blocks a missing token without making an API request', () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher); mount(<SetPassword/>, '/reset-password')
    expect(screen.getByRole('alert')).toHaveTextContent('missing or invalid')
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument(); expect(fetcher).not.toHaveBeenCalled()
  })
  it('requires matching passwords then submits only the token and new password', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 204 })); vi.stubGlobal('fetch', fetcher); mount(<SetPassword/>, `/reset-password#token=${token}`)
    const user = userEvent.setup(); await user.type(screen.getByLabelText('New password'), 'UpdatedOnly!2026'); await user.type(screen.getByLabelText('Confirm password'), 'WrongPassword!2026'); await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByText('Your passwords must match.')).toBeVisible(); expect(fetcher).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText('Confirm password')); await user.type(screen.getByLabelText('Confirm password'), 'UpdatedOnly!2026'); await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Previous sessions have been signed out')
    expect(fetcher).toHaveBeenCalledWith('/api/auth/reset-password', expect.objectContaining({ body: JSON.stringify({ token, password: 'UpdatedOnly!2026' }) }))
  })
  it('explains expired invitations and hides password submission', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ title: 'This link is invalid, expired or already used.' }), { status: 400 })))
    mount(<SetPassword invitation/>, `/accept-invitation#token=${token}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('expired')
    expect(screen.getByText('Ask the salon owner to resend your invitation.')).toBeVisible(); expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
  })
  it('queues a staff invitation without asking for a password', async () => {
    const saved = vi.fn(); const fetcher = vi.fn(async () => new Response(JSON.stringify({ id: 'invite-1' }), { status: 200 })); vi.stubGlobal('fetch', fetcher)
    mount(<InviteForm onSaved={saved}/>); expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument()
    const user = userEvent.setup(); await user.type(screen.getByLabelText('Name'), 'Reception Person'); await user.type(screen.getByLabelText('Invitation email'), 'desk@example.test'); await user.click(screen.getByRole('button', { name: 'Send invitation' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Invitation queued for desk@example.test')
    const request = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(request[1].body as string)).toEqual({ name: 'Reception Person', email: 'desk@example.test', role: 'Receptionist', staffId: null })
    await user.click(screen.getByRole('button', { name: 'Done' })); await waitFor(() => expect(saved).toHaveBeenCalledOnce())
  })
})
