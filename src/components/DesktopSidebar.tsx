import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pin } from 'lucide-react'
import { Button, cn } from './ui'

/** A temporary label flyout; the parent keeps the workspace's 76px rail reservation. */
export function DesktopSidebar({ compact, onPin, children }: { compact: boolean; onPin: () => void; children: ReactNode }) {
  const [preview, setPreview] = useState(false)
  const element = useRef<HTMLElement>(null)
  const pointerInside = useRef(false)
  const enterTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function cancelTimers() { clearTimeout(enterTimer.current); clearTimeout(leaveTimer.current) }
  function scheduleDismiss() {
    cancelTimers()
    leaveTimer.current = setTimeout(() => {
      const keyboardFocusInside = element.current?.contains(document.activeElement) && document.activeElement?.matches(':focus-visible')
      if (!pointerInside.current && !keyboardFocusInside) setPreview(false)
    }, 180)
  }
  useEffect(() => () => { clearTimeout(enterTimer.current); clearTimeout(leaveTimer.current) }, [])
  useEffect(() => {
    if (!preview) return
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      clearTimeout(enterTimer.current); clearTimeout(leaveTimer.current)
      if (document.activeElement?.classList.contains('sidebar-flyout-pin')) document.querySelector<HTMLButtonElement>('.sidebar-toggle')?.focus()
      setPreview(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [preview])
  return <aside ref={element} className={cn('sidebar', compact && preview && 'sidebar-flyout')} aria-label="Salon navigation" onPointerEnter={event => {
    if (event.pointerType !== 'mouse') return
    pointerInside.current = true
    cancelTimers()
    if (compact && window.matchMedia('(hover: hover) and (pointer: fine)').matches) enterTimer.current = setTimeout(() => setPreview(true), 120)
  }} onPointerLeave={event => { if (event.pointerType === 'mouse') { pointerInside.current = false; scheduleDismiss() } }} onBlur={event => { if (!pointerInside.current && !event.currentTarget.contains(event.relatedTarget)) scheduleDismiss() }}>
    {children}
    {compact && <Button className="sidebar-flyout-pin" variant="ghost" size="icon" inert={!preview} aria-hidden={!preview} aria-label="Pin navigation open" title="Pin navigation open" onClick={() => { cancelTimers(); onPin(); document.querySelector<HTMLButtonElement>('.sidebar-toggle')?.focus({ preventScroll: true }) }}><Pin size={18} aria-hidden="true"/></Button>}
  </aside>
}
