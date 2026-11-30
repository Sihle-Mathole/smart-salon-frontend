import { useId, type ComponentProps, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button as SharedButton } from '../ui'

export function CardHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return <header className="workspace-card-header"><h2 tabIndex={-1} data-card-heading>{title}</h2>{subtitle && <p>{subtitle}</p>}</header>
}
export function CardSection({ title, children }: { title?: string; children: ReactNode }) {
  const id = useId()
  return <section className="workspace-card-section" aria-labelledby={title ? id : undefined}>{title && <h3 id={id}>{title}</h3>}{children}</section>
}
export function TextParagraph({ children }: { children: ReactNode }) { return <p className="workspace-card-paragraph">{children}</p> }
export function Button(props: ComponentProps<typeof SharedButton>) { return <SharedButton {...props}/> }
export function SelectionInput({ label, value, options, onChange, disabled = false }: {
  label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean
}) {
  const id = useId()
  return <div className="field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
}
export function DecoratedText({ icon: Icon, label, text, bottomLabel, action }: {
  icon?: LucideIcon; label?: string; text: string; bottomLabel?: string; action?: ReactNode
}) {
  return <div className="workspace-decorated-text">{Icon && <Icon size={18} aria-hidden="true"/>}<div>{label && <span>{label}</span>}<strong>{text}</strong>{bottomLabel && <small>{bottomLabel}</small>}</div>{action}</div>
}
