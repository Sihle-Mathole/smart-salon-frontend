import { useEffect, useId, useRef, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { api, json } from '../lib/api'
import { shiftDate, today } from '../lib/format'
import { Button, ErrorState, Field } from './ui'

interface WaitlistFormProps {
  salonSlug: string
  salonName: string
  serviceId: string
  serviceName: string
  preferredStaffId: string | null
  staffName?: string
  selectedDate: string
  onBack: () => void
}

export function PublicWaitlistForm({ salonSlug, salonName, serviceId, serviceName, preferredStaffId, staffName,
  selectedDate, onBack }: WaitlistFormProps) {
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const firstDate = today()
  const lastDate = shiftDate(firstDate, 90)
  const defaults = selectedDate < firstDate ? firstDate : selectedDate
  const signup = useMutation({
    mutationFn: (details: Record<string, FormDataEntryValue>) => api<{ verificationRequired: boolean }>(
      `/api/public/salons/${encodeURIComponent(salonSlug)}/waitlist`,
      { method: 'POST', body: json({ ...details, earliest: `${details.earliest}:00`, latest: `${details.latest}:00`,
        consent: details.consent === 'on', serviceId, preferredStaffId }) },
      false),
  })

  useEffect(() => { heading.current?.focus() }, [signup.isSuccess])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (signup.isPending) return
    signup.mutate(Object.fromEntries(new FormData(event.currentTarget)))
  }

  const back = <Button type="button" variant="ghost" disabled={signup.isPending} onClick={onBack}>
    <ArrowLeft size={16}/>Back to available times
  </Button>

  return <section className="public-waitlist-form" aria-labelledby={titleId}>
    <h2 id={titleId} ref={heading} tabIndex={-1}>{signup.isSuccess ? 'Check your email' : 'Join the waitlist'}</h2>
    {signup.isSuccess ? <>
      <p>Use the private link in your email to confirm within 24 hours. Reopen it to edit your preferences or leave the waitlist.</p>
      <p>If you recently requested a link, check your inbox and spam folder for the earlier email.</p>
      <div className="public-waitlist-actions">{back}</div>
    </> : <>
      <p><strong>{serviceName}</strong> · {staffName ?? 'Any available specialist'}</p>
      <form className="form-stack" onSubmit={submit} aria-busy={signup.isPending}>
        <fieldset className="form-stack" disabled={signup.isPending}>
          <div className="form-grid public-waitlist-window">
            <Field label="First acceptable date"><input type="date" name="from" min={firstDate} max={lastDate} defaultValue={defaults} required/></Field>
            <Field label="Last acceptable date"><input type="date" name="to" min={firstDate} max={lastDate} defaultValue={defaults} required/></Field>
          </div>
          <div className="form-grid public-waitlist-window">
            <Field label="Earliest start (SAST)"><input type="time" name="earliest" defaultValue="09:00" required/></Field>
            <Field label="Latest finish (SAST)"><input type="time" name="latest" defaultValue="18:00" required/></Field>
          </div>
          <Field label="Full name"><input name="name" autoComplete="name" required minLength={2} maxLength={100}/></Field>
          <div className="form-grid">
            <Field label="Mobile number"><input name="mobile" type="tel" autoComplete="tel" placeholder="082 123 4567" required maxLength={24}/></Field>
            <Field label="Email address"><input name="email" type="email" autoComplete="email" required maxLength={254}/></Field>
          </div>
          <label className="checkbox-label">
            <input name="consent" type="checkbox" required/>
            <span>I agree that {salonName} may store my contact details and email me about this waitlist request and matching appointment offers.</span>
          </label>
        </fieldset>
        {signup.error && <ErrorState error={signup.error}/>}
        <div className="public-waitlist-actions">
          {back}
          <Button type="submit" disabled={signup.isPending}>{signup.isPending ? 'Submitting…' : 'Send verification email'}</Button>
        </div>
      </form>
    </>}
  </section>
}
