import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Check } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { api, authStore, json } from '../lib/api'
import { Brand } from '../components/Layout'
import { Button, ErrorState, Field, FormActions, Loading } from '../components/ui'

const passwordSchema = z.string().min(10, 'Use at least 10 characters.').max(128)
  .regex(/[A-Z]/, 'Include an uppercase letter.').regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/\d/, 'Include a number.').regex(/[^a-zA-Z0-9]/, 'Include a symbol.')
const passwordForm = z.object({ password: passwordSchema, confirmPassword: z.string() })
  .refine(v => v.password === v.confirmPassword, { message: 'Your passwords must match.', path: ['confirmPassword'] })
const emailForm = z.object({ email: z.email('Enter a valid email address.') })

function AccessPage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="simple-page"><Brand/><main className="simple-content account-access"><Link className="back-link" to="/login"><ArrowLeft size={16}/>Back to sign in</Link><h1>{title}</h1><p>{description}</p>{children}</main></div>
}
function Success({ children }: { children: ReactNode }) { return <p className="success-message" role="status"><Check size={18}/><span>{children}</span></p> }
function useLinkToken() {
  const location = useLocation()
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token') ?? '')
  useEffect(() => {
    // Keep the credential in memory rather than leaving it in browser history.
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }, [])
  return /^[a-fA-F0-9]{64}$/.test(token) ? token : ''
}
export function EmailLinkRequest({ verification = false }: { verification?: boolean }) {
  const location = useLocation()
  const [sent, setSent] = useState(false)
  const form = useForm<z.infer<typeof emailForm>>({ resolver: zodResolver(emailForm), defaultValues: { email: typeof location.state?.email === 'string' ? location.state.email : '' } })
  const mutation = useMutation({ mutationFn: (values: z.infer<typeof emailForm>) => api<{ message: string }>(`/api/auth/${verification ? 'resend-verification' : 'forgot-password'}`, { method: 'POST', body: json(values) }, false), onSuccess: () => setSent(true) })
  return <AccessPage title={verification ? 'Verify your email.' : 'A fresh start.'} description={verification ? 'Confirm your email address to access your salon workspace.' : 'Enter your account email and we’ll send you a link to choose a new password.'}>
    {location.state?.registered && <Success>Your workspace is ready. We’ve queued your verification email.</Success>}
    {sent ? <><Success>{mutation.data?.message}</Success><p className="form-hint">{verification ? 'Verification links expire after 24 hours.' : 'Reset links expire after 30 minutes.'} Use the newest email. You can request another link after a minute.</p><Button variant="secondary" onClick={() => { setSent(false); mutation.reset() }}>Request another link</Button></> :
      <form className="form-stack" onSubmit={form.handleSubmit(values => mutation.mutate(values))}><Field label="Email address" error={form.formState.errors.email?.message}><input type="email" autoComplete="email" maxLength={254} {...form.register('email')}/></Field>{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label={verification ? 'Send verification email' : 'Send reset link'}/></form>}
    <Link to={verification ? '/forgot-password' : '/verification-email'}>{verification ? 'Need to reset your password?' : 'Need to verify your email?'}</Link>
  </AccessPage>
}
export function VerifyEmail() {
  const token = useLinkToken()
  const mutation = useMutation({ mutationFn: () => api('/api/auth/verify-email', { method: 'POST', body: json({ token }) }, false) })
  return <AccessPage title={mutation.isSuccess ? 'Email verified.' : 'Your workspace is waiting.'} description={mutation.isSuccess ? 'Your email is confirmed. You can now sign in to your salon.' : 'Confirm this email address to finish setting up your account.'}>
    {mutation.isSuccess ? <><Success>Your email address has been verified.</Success><Button asChild><Link to="/login">Sign in</Link></Button></> : !token ? <InvalidLink verification/> : <>{mutation.error && <ErrorState error={mutation.error}/>}<Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Verifying…' : 'Verify my email'}</Button><Link to="/verification-email">Request a new verification email</Link></>}
  </AccessPage>
}
function InvalidLink({ verification = false, invitation = false }: { verification?: boolean; invitation?: boolean }) {
  return <><ErrorState error={new Error(invitation ? 'Open the full invitation link from your email. If it has expired or was revoked, ask the salon owner to send a new invitation.' : 'This link is missing or invalid. Open the full link from your email or request a new one.')}/>{!invitation && <Button asChild variant="secondary"><Link to={verification ? '/verification-email' : '/forgot-password'}>Request a new link</Link></Button>}</>
}
type InvitationDetails = { name: string; email: string; role: string; salonName: string }
export function SetPassword({ invitation = false }: { invitation?: boolean }) {
  const token = useLinkToken()
  const details = useQuery({ queryKey: ['invitation-details', token], queryFn: () => api<InvitationDetails>('/api/auth/invitation', { method: 'POST', body: json({ token }) }, false), enabled: invitation && !!token, retry: false, gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false })
  const form = useForm<z.infer<typeof passwordForm>>({ resolver: zodResolver(passwordForm) })
  const mutation = useMutation({ mutationFn: (values: z.infer<typeof passwordForm>) => api(`/api/auth/${invitation ? 'accept-invitation' : 'reset-password'}`, { method: 'POST', body: json({ token, password: values.password }) }, false), onSuccess: () => { authStore.set(null); form.reset() } })
  return <AccessPage title={mutation.isSuccess ? (invitation ? 'You’re part of the team.' : 'Your password is updated.') : (invitation ? 'Make yourself at home.' : 'Choose a new password.')} description={mutation.isSuccess ? 'Sign in with your email address and the password you just chose.' : invitation ? 'Accept your salon invitation and set your own password.' : 'Use a unique password you haven’t used for another account.'}>
    {mutation.isSuccess ? <><Success>{invitation ? 'Invitation accepted. Your email is verified.' : 'Your password has changed. Previous sessions have been signed out.'}</Success><Button asChild><Link to="/login">Sign in</Link></Button></> : !token ? <InvalidLink invitation={invitation}/> : invitation && details.isPending ? <Loading label="Checking your invitation…"/> : invitation && details.error ? <><ErrorState error={details.error}/><p>Ask the salon owner to resend your invitation.</p></> : <>
      {invitation && details.data && <div className="invitation-summary"><strong>{details.data.salonName}</strong><span>{details.data.name} · {details.data.role}</span><span>{details.data.email}</span></div>}
      <form className="form-stack" onSubmit={form.handleSubmit(values => mutation.mutate(values))}><Field label="New password" hint="10+ characters with uppercase, lowercase, a number and a symbol." error={form.formState.errors.password?.message}><input type="password" autoComplete="new-password" maxLength={128} {...form.register('password')}/></Field><Field label="Confirm password" error={form.formState.errors.confirmPassword?.message}><input type="password" autoComplete="new-password" maxLength={128} {...form.register('confirmPassword')}/></Field>{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label={invitation ? 'Accept invitation' : 'Update password'}/></form>
      {!invitation && <Link to="/forgot-password">Request a new reset link</Link>}
    </>}
  </AccessPage>
}
