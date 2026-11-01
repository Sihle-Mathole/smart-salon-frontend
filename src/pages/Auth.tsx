import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Check, Scissors } from 'lucide-react'
import { api, authStore, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Session } from '../lib/types'
import { Brand } from '../components/Layout'
import { Button, ErrorState, Field, FormActions } from '../components/ui'

const loginSchema = z.object({ email: z.email('Enter a valid email address.'), password: z.string().min(1, 'Enter your password.') })
const registerSchema = z.object({ name: z.string().trim().min(2, 'Enter your full name.').max(100), email: z.email('Enter a valid email address.'), password: z.string().min(10, 'Use at least 10 characters.').max(128).regex(/[A-Z]/, 'Include an uppercase letter.').regex(/[a-z]/, 'Include a lowercase letter.').regex(/\d/, 'Include a number.').regex(/[^a-zA-Z0-9]/, 'Include a symbol.'), salonName: z.string().trim().min(2, 'Enter your salon name.').max(120), slug: z.string().min(3).max(70).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.'), mobile: z.string().regex(/^(?:0[6-8]\d{8}|\+27[6-8]\d{8})$/, 'Use 0821234567 or +27821234567.') })
type RegisterValues = z.infer<typeof registerSchema>
type LoginValues = z.infer<typeof loginSchema>

export default function Auth({ register = false }: { register?: boolean }) {
  const session = useAuth()
  if (session) return <Navigate to={session.role === 'Owner' ? '/app' : '/app/appointments'} replace/>
  return <div className="auth-page"><div className="auth-form-side"><Brand/><div className="auth-form"><Link className="back-link" to="/"><ArrowLeft size={16}/>Back to Smart Salon</Link><h1>{register ? 'Make room for better days.' : 'Welcome back.'}</h1><p>{register ? 'Create your salon workspace. Your next chapter starts here.' : 'Your salon, your people, your day. All in one place.'}</p>{register ? <RegisterForm/> : <LoginForm/>}<p className="auth-alternative">{register ? 'Already have a workspace?' : 'New to Smart Salon?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create your salon'}</Link></p></div><small className="auth-bottom">Thoughtfully made for South African beauty businesses.</small></div><aside className="auth-story"><Scissors size={42} strokeWidth={1}/><h2>Your craft deserves<br/>a little more space.</h2><p>Less admin. A clearer diary. More of the work you love.</p><div className="auth-promises">{['One diary for your whole team', 'Bookings that fit your availability', 'A clear view of your business'].map(s => <span key={s}><Check size={17}/>{s}</span>)}</div><span className="auth-story-footer">Smart Salon · Built around your everyday</span></aside></div>
}
function LoginForm() {
  const navigate = useNavigate(), location = useLocation()
  const { register, handleSubmit, formState: { errors } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })
  const mutation = useMutation({ mutationFn: (values: LoginValues) => api<Session>('/api/auth/login', { method: 'POST', body: json(values) }, false), onSuccess: session => { authStore.set(session); const from: unknown = location.state?.from; navigate(typeof from === 'string' && from.startsWith('/app') ? from : session.role === 'Owner' ? '/app' : '/app/appointments', { replace: true }) } })
  return <form className="form-stack" onSubmit={handleSubmit(v => mutation.mutate(v))}><Field label="Email address" error={errors.email?.message}><input type="email" autoComplete="email" placeholder="you@your-salon.co.za" {...register('email')}/></Field><Field label="Password" error={errors.password?.message}><input type="password" autoComplete="current-password" {...register('password')}/></Field><Link className="forgot-link" to="/forgot-password">Forgot your password?</Link>{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label="Sign in to your salon"/></form>
}
function RegisterForm() {
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) })
  const mutation = useMutation({ mutationFn: (values: RegisterValues) => api<Session>('/api/auth/register', { method: 'POST', body: json(values) }, false), onSuccess: session => { authStore.set(session); navigate('/app') } })
  return <form className="form-stack" onSubmit={handleSubmit(v => mutation.mutate(v))}><div className="form-grid"><Field label="Your full name" error={errors.name?.message}><input autoComplete="name" {...register('name')}/></Field><Field label="Salon name" error={errors.salonName?.message}><input autoComplete="organization" {...register('salonName')}/></Field></div><Field label="Your booking address" hint="Your clients will book at /s/your-salon-name" error={errors.slug?.message}><input placeholder="your-salon-name" {...register('slug')}/></Field><Field label="Email address" error={errors.email?.message}><input type="email" autoComplete="email" {...register('email')}/></Field><Field label="South African mobile" error={errors.mobile?.message}><input type="tel" autoComplete="tel" placeholder="0821234567" {...register('mobile')}/></Field><Field label="Create a password" hint="10+ characters, with an uppercase letter, lowercase letter, number and symbol." error={errors.password?.message}><input type="password" autoComplete="new-password" {...register('password')}/></Field>{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label="Create salon workspace"/></form>
}
export function ForgotPassword() { return <div className="simple-page"><Brand/><div className="simple-content"><h1>Password recovery</h1><p>Automated password recovery is a later milestone. It will be available once secure email delivery is configured.</p><p>For this local demonstration, ask the person running the application to help restore your development account.</p><Button asChild><Link to="/login"><ArrowLeft size={16}/>Back to sign in</Link></Button></div></div> }
