import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, ClipboardList, Clock3, ShieldCheck, UserRound } from 'lucide-react'
import { longDate, time } from '../../lib/format'
import { useWorkspacePanel } from './context'
import { Button, CardHeader, CardSection, DecoratedText, SelectionInput, TextParagraph } from './widgets'
import type { PanelCardProps } from './types'

export function WorkspaceCard({ context }: PanelCardProps) {
  const { pushCard, close } = useWorkspacePanel()
  const navigate = useNavigate()
  const [destination, setDestination] = useState('/app/appointments')
  const profile = context.userProfile
  const options = [{ value: '/app/appointments', label: 'Appointments' }, { value: '/app/calendar', label: 'Calendar' }, ...(profile.role === 'Stylist' ? [{ value: '/app/commissions', label: 'My earnings' }] : [{ value: '/app/customers', label: 'Customers' }, { value: '/app/cash-up', label: 'Cash-up' }])]
  return <><CardHeader title="Your workspace" subtitle={profile.salonName}/><CardSection><DecoratedText icon={UserRound} label="Signed in as" text={profile.name} bottomLabel={profile.role === 'Owner' ? 'Salon owner' : profile.role}/></CardSection><CardSection title="Go to a page"><SelectionInput label="Page" value={destination} options={options} onChange={setDestination}/><Button onClick={() => { navigate(destination); close() }}>Open selected page</Button></CardSection><CardSection title="Account"><TextParagraph>Your tools follow your salon access.</TextParagraph><Button variant="secondary" onClick={() => pushCard({ id: 'access' })}>Account &amp; access</Button></CardSection></>
}
export function AccessCard({ context }: PanelCardProps) {
  return <><CardHeader title="Account & access" subtitle={context.userProfile.salonName}/><CardSection><DecoratedText icon={ShieldCheck} label="Current role" text={context.userProfile.role}/><TextParagraph>{context.userProfile.role === 'Stylist' ? 'Your diary and earnings are limited to your assigned work.' : context.userProfile.role === 'Owner' ? 'You can manage this salon’s team, diary, settings and reports.' : 'You can manage bookings, clients and checkout for this salon.'}</TextParagraph></CardSection><CardSection title="Keep your account secure"><TextParagraph>Use Sign out in the main navigation when you finish on a shared device. To reset a password, use Forgot password on the sign-in page.</TextParagraph></CardSection></>
}
export function VisitCard({ context }: PanelCardProps) {
  const { pushCard, close } = useWorkspacePanel()
  const visit = context.selectedItem?.appointment
  if (!visit) return <><CardHeader title="Selected visit" subtitle="Details beside your work"/><CardSection><TextParagraph>No visit selected. In Appointments, open a visit and choose “View in side panel”.</TextParagraph><Button variant="secondary" asChild><Link to="/app/appointments" onClick={close}>Open appointments</Link></Button></CardSection></>
  return <><CardHeader title={visit.customerName} subtitle={visit.serviceName}/><CardSection><DecoratedText icon={CalendarDays} label="Visit date" text={longDate(visit.start)} bottomLabel={`${time(visit.start)} – ${time(visit.end)} SAST`}/><DecoratedText icon={UserRound} label="Team member" text={visit.staffName}/><DecoratedText icon={ClipboardList} label="Status" text={visit.status === 'NoShow' ? 'No-show' : visit.status}/></CardSection><CardSection><Button variant="secondary" onClick={() => pushCard({ id: 'visit-reference' })}>Booking reference</Button>{context.userProfile.role !== 'Stylist' && <Button asChild><Link to={`/app/appointments/${encodeURIComponent(visit.id)}/checkout`} onClick={close}>Open checkout</Link></Button>}</CardSection></>
}
export function VisitReferenceCard({ context }: PanelCardProps) {
  const visit = context.selectedItem?.appointment
  return <><CardHeader title="Booking reference" subtitle="For the selected visit"/><CardSection>{visit ? <><DecoratedText icon={ClipboardList} label="Reference" text={visit.reference} bottomLabel={visit.customerName}/><DecoratedText icon={Clock3} label="Appointment" text={longDate(visit.start)} bottomLabel={`${time(visit.start)} SAST`}/></> : <TextParagraph>This visit is no longer selected. Return to the previous card to choose another visit.</TextParagraph>}</CardSection></>
}
