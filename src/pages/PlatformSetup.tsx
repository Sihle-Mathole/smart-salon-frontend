import { useContext, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Brand } from '../components/Layout'
import { Button, ErrorState, Field, Loading } from '../components/ui'
import { api, ApiError, json } from '../lib/api'
import { PlatformContext, type PlatformSession } from '../lib/platform'

interface SetupDetails { name: string; email: string; expiresAt: string; manualKey: string; qrCodeDataUrl: string }
const passwordSchema = z.object({
  password: z.string().min(10, 'Use at least 10 characters.').max(128).regex(/[A-Z]/, 'Include an uppercase letter.').regex(/[a-z]/, 'Include a lowercase letter.').regex(/\d/, 'Include a number.').regex(/[^a-zA-Z0-9]/, 'Include a symbol.'),
  confirmPassword: z.string(),
}).refine(value => value.password === value.confirmPassword, { message: 'Your passwords must match.', path: ['confirmPassword'] })

export default function PlatformSetup() {
  const location = useLocation()
  const { session, setSession } = useContext(PlatformContext)
  const [token, setToken] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token') ?? '')
  const [details, setDetails] = useState<SetupDetails | null>(null)
  const [checking, setChecking] = useState(!token)
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [complete, setComplete] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [code, setCode] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const form = useForm<z.infer<typeof passwordSchema>>({ resolver: zodResolver(passwordSchema) })
  const step = complete ? 2 : details ? 1 : 0
  const validToken = /^[a-fA-F0-9]{64}$/.test(token)

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    if (token) return
    let active = true
    api<SetupDetails>('/api/auth/platform/setup/session', { method: 'POST' }, false)
      .then(value => { if (active) setDetails(value) })
      .catch(value => { if (active && (!(value instanceof ApiError) || value.status !== 401)) setError(value instanceof Error ? value : new Error('Unable to check setup. Try again.')) })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
    // Capture an email credential once; removing it after begin must not resume again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (!checking) heading.current?.focus() }, [step, checking])
  useEffect(() => {
    if (!details) return
    const timer = window.setTimeout(() => {
      setDetails(null); setCode(''); setError(new Error('This setup session has ended. Request a new setup link to continue.'))
    }, Math.max(0, Date.parse(details.expiresAt) - Date.now()))
    return () => window.clearTimeout(timer)
  }, [details])

  if (session && !complete) return <Navigate to="/admin" replace/>

  async function begin(values: z.infer<typeof passwordSchema>) {
    setPending(true); setError(null)
    try {
      const value = await api<SetupDetails>('/api/auth/platform/setup/begin', { method: 'POST', body: json({ token, password: values.password }) }, false)
      setToken(''); form.reset(); setDetails(value)
    } catch (value) { setError(value instanceof Error ? value : new Error('Unable to start setup. Try again.')) }
    finally { setPending(false) }
  }
  async function request(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const email = String(new FormData(event.currentTarget).get('email') ?? '')
    setPending(true); setError(null)
    try { await api('/api/auth/platform/setup/request', { method: 'POST', body: json({ email }) }, false); setSent(true) }
    catch (value) { setError(value instanceof Error ? value : new Error('Unable to request a setup link. Try again.')) }
    finally { setPending(false) }
  }
  async function confirm(event: React.FormEvent) {
    event.preventDefault(); setPending(true); setError(null)
    try {
      const value = await api<PlatformSession>('/api/auth/platform/setup/confirm', { method: 'POST', body: json({ code }) }, false)
      setDetails(null); setCode(''); setComplete(true); setSession(value)
    } catch (value) {
      setError(value instanceof Error ? value : new Error('Unable to confirm the code. Try again.'))
      if (value instanceof ApiError && (value.status === 401 || value.status === 403)) { setDetails(null); setCode('') }
    } finally { setPending(false) }
  }
  const title = complete ? 'Your admin access is ready.' : details ? 'Connect your authenticator.' : validToken ? 'Choose your admin password.' : 'Set up admin access.'
  return <div className="platform-login platform-setup"><Brand/><main>
    <Link className="back-link" to="/admin/login"><ArrowLeft size={16}/>Back to admin sign in</Link>
    <ol className="setup-progress" aria-label="Admin setup progress">{['Password', 'Authenticator', 'Ready'].map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined}><span>{index < step ? <Check size={14}/> : index + 1}</span>{label}</li>)}</ol>
    <h1 ref={heading} tabIndex={-1}>{title}</h1>
    <p>{complete ? 'Your email is verified and your authenticator is connected.' : details ? `Your password is saved. Connect an authenticator for ${details.email} to finish.` : validToken ? 'Choose a password to verify your email and continue to authenticator setup.' : 'For invited platform administrators. Request a private setup link to get started or continue an unfinished setup.'}</p>
    {checking ? <Loading label="Checking your setup…"/> : complete ? <div className="setup-complete"><p className="success-message" role="status"><Check size={18}/>Setup complete. You can now open the dashboard.</p><Button asChild><Link to="/admin">Open dashboard<ArrowRight size={16}/></Link></Button></div> : details ? <>
      <div className="setup-authenticator"><div className="setup-qr"><img src={details.qrCodeDataUrl} alt="Scan this QR code with your authenticator app" draggable={false}/></div><div><h2>Scan the QR code</h2><p>In Microsoft Authenticator, choose <strong>Add account → Other account → Scan QR code</strong>. Google Authenticator and other TOTP apps also work.</p><details className="setup-manual"><summary>Can’t scan the QR code?</summary><p>Add a time-based account manually.</p><dl><dt>Account name</dt><dd>Smart Salon Platform ({details.email})</dd><dt>Setup key</dt><dd><code>{details.manualKey}</code></dd><dt>Settings</dt><dd>6 digits · 30 seconds · SHA1</dd></dl></details></div></div>
      <form onSubmit={event => void confirm(event)}><Field label="Authenticator code" hint="Enter the current six-digit code. Connecting the app alone does not finish setup."><input name="code" value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} minLength={6} required/></Field>{error && <ErrorState error={error}/>}<Button type="submit" disabled={pending}>{pending ? 'Confirming…' : 'Confirm authenticator'}<ArrowRight size={16}/></Button></form><p className="form-hint">Finish within ten minutes. Keep this QR code and setup key private.</p>
    </> : validToken ? <><form onSubmit={form.handleSubmit(begin)}><Field label="New password" hint="10+ characters with uppercase, lowercase, a number and a symbol." error={form.formState.errors.password?.message}><input type="password" autoComplete="new-password" maxLength={128} {...form.register('password')}/></Field><Field label="Confirm password" error={form.formState.errors.confirmPassword?.message}><input type="password" autoComplete="new-password" maxLength={128} {...form.register('confirmPassword')}/></Field>{error && <ErrorState error={error}/>}<Button type="submit" disabled={pending}>{pending ? 'Saving password…' : 'Continue to authenticator'}<ArrowRight size={16}/></Button></form><Button variant="ghost" onClick={() => { setToken(''); form.reset(); setError(null) }}>Request a new setup link</Button></> : <>
      {error && <ErrorState error={error}/>}{token && <p role="alert" className="platform-notice">This setup link is invalid. Request a new link below.</p>}
      {sent ? <p className="success-message" role="status"><Check size={18}/>If this email is eligible, a link will arrive shortly. Check your inbox and spam folder.</p> : <form onSubmit={event => void request(event)}><Field label="Admin email address"><input name="email" type="email" autoComplete="email" maxLength={254} required/></Field><Button type="submit" disabled={pending}>{pending ? 'Requesting…' : 'Send setup link'}<ArrowRight size={16}/></Button></form>}
      <p className="form-hint">Already connected an authenticator? <Link className="text-link" to="/admin/login">Sign in to the platform</Link>. If you only need a new password, <Link className="text-link" to="/forgot-password">reset your password</Link>.</p>
    </>}
  </main></div>
}
