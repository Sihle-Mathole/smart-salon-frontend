import { useId } from 'react'
import './AppointmentPreparation.css'

export function AppointmentPreparation({ instructions }: { instructions?: string | null }) {
  const heading = useId()
  if (!instructions) return null
  return <section className="appointment-preparation" aria-labelledby={heading}>
    <h3 id={heading}>Before your appointment</h3>
    <p>{instructions}</p>
  </section>
}
