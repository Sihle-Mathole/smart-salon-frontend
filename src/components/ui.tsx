import { cloneElement, forwardRef, isValidElement, useId, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { AlertCircle, ArrowRight, CalendarDays, LoaderCircle, X } from 'lucide-react'
import type { Status } from '../lib/types'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
const buttonVariants = cva('button', { variants: { variant: { default: 'button-primary', secondary: 'button-secondary', ghost: 'button-ghost', destructive: 'button-danger' }, size: { default: '', sm: 'button-sm', icon: 'button-icon' } }, defaultVariants: { variant: 'default', size: 'default' } })
// shadcn/ui composition: Radix Slot, CVA variants and forwarded native props.
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean }>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />
})
Button.displayName = 'Button'
export function Field({ label, error, children, hint, htmlFor }: { label: string; error?: string; children: ReactNode; hint?: string; htmlFor?: string }) {
  const generatedId = useId()
  const id = htmlFor ?? generatedId
  const control = isValidElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>(children) ? cloneElement(children, { id, 'aria-invalid': !!error, 'aria-describedby': [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined }) : children
  return <div className="field"><label htmlFor={id}>{label}</label>{control}{hint && <small id={`${id}-hint`}>{hint}</small>}{error && <small id={`${id}-error`} className="field-error" role="alert">{error}</small>}</div>
}
export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) { return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action && <div className="heading-actions">{action}</div>}</div> }
export function Modal({ title, description, children, open, onOpenChange, onCloseAutoFocus, trigger, className }: { title: string; description?: string; children: ReactNode; open: boolean; onOpenChange: (open: boolean) => void; onCloseAutoFocus?: (event: Event) => void; trigger?: ReactElement; className?: string }) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>}
    <DialogPrimitive.Portal><DialogPrimitive.Overlay className="dialog-overlay" /><DialogPrimitive.Content className={cn('dialog-content', className)} onCloseAutoFocus={onCloseAutoFocus}><div className="dialog-header"><DialogPrimitive.Title>{title}</DialogPrimitive.Title>{description && <DialogPrimitive.Description>{description}</DialogPrimitive.Description>}<DialogPrimitive.Close asChild><Button variant="ghost" size="icon" aria-label="Close dialog"><X size={20}/></Button></DialogPrimitive.Close></div><div className="dialog-body">{children}</div></DialogPrimitive.Content></DialogPrimitive.Portal>
  </DialogPrimitive.Root>
}
export function Loading({ label = 'Getting things ready…' }: { label?: string }) { return <div className="loading" role="status"><LoaderCircle className="spin" size={23}/><p>{label}</p></div> }
export function ErrorState({ error, retry, retryLabel = 'Try again' }: { error: Error | null; retry?: () => void; retryLabel?: string }) { return <div className="error-state" role="alert"><AlertCircle size={21}/><div><strong>{error?.message ?? 'Something went wrong.'}</strong>{retry && <Button variant="secondary" size="sm" onClick={retry}>{retryLabel}</Button>}</div></div> }
export function Empty({ title, description, action }: { title: string; description: string; action?: ReactNode }) { return <div className="empty"><CalendarDays size={30} strokeWidth={1.5}/><h2>{title}</h2><p>{description}</p>{action}</div> }
export function Badge({ status }: { status: Status | string }) { return <span className={`badge status-${status.toLowerCase()}`}><span/>{status === 'NoShow' ? 'No-show' : status}</span> }
export function FormActions({ pending, label = 'Save changes' }: { pending: boolean; label?: string }) { return <div className="form-actions"><Button type="submit" disabled={pending}>{pending ? <LoaderCircle size={16} className="spin"/> : null}{pending ? 'Saving…' : label}{!pending && <ArrowRight size={16}/>}</Button></div> }
