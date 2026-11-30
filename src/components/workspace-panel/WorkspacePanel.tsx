import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowLeft, PanelRight, Pin, PinOff, X } from 'lucide-react'
import { Button, cn } from '../ui'
import { useWorkspacePanel } from './context'

export function WorkspacePanelTrigger() {
  const panel = useWorkspacePanel()
  return <Button id="workspace-tools-toggle" className="workspace-tools-trigger" variant="ghost" size="icon" aria-label={panel.open ? 'Close workspace tools' : 'Open workspace tools'} aria-expanded={panel.open} aria-controls={panel.open ? 'workspace-tool-drawer' : undefined} onClick={() => panel.toggle()}><PanelRight size={20} aria-hidden="true"/></Button>
}

function focusTrigger(pluginId: string | null) {
  const mobile = document.getElementById('workspace-tools-toggle')
  const target = mobile?.getClientRects().length ? mobile : document.querySelector<HTMLButtonElement>(`[data-panel-trigger="${pluginId}"]`)
  target?.focus()
}

function CardView({ allowPin = false, onClose }: { allowPin?: boolean; onClose?: () => void }) {
  const { plugins, activePluginId, card, canGoBack, popCard, close, applicationContext, preview, pinned, pin, unpin } = useWorkspacePanel()
  const container = useRef<HTMLDivElement>(null)
  const previous = useRef<{ card: typeof card; pluginId: typeof activePluginId } | null>(null)
  const plugin = plugins.find(item => item.id === activePluginId)
  const View = card && plugin?.cards[card.id]
  useEffect(() => {
    const changed = previous.current?.card !== card || previous.current?.pluginId !== activePluginId
    const navigating = previous.current?.pluginId === activePluginId && previous.current?.card !== card
    const railFocused = document.activeElement?.hasAttribute('data-panel-trigger')
    previous.current = { card, pluginId: activePluginId }
    // A mouse preview must not steal focus from the page being worked on.
    if ((changed && (!preview || navigating)) || (!preview && railFocused)) container.current?.querySelector<HTMLElement>('[data-card-heading]')?.focus({ preventScroll: true })
    if (changed) container.current?.scrollTo({ top: 0 })
  }, [card, activePluginId, preview])
  return <div className="workspace-card-shell"><div className="workspace-card-toolbar"><div>{canGoBack && <Button variant="ghost" size="icon" aria-label="Back to previous card" onClick={popCard}><ArrowLeft size={19} aria-hidden="true"/></Button>}<span>{plugin?.label}</span></div><div>{allowPin && <Button variant="ghost" size="icon" aria-label={pinned ? 'Unpin side panel' : 'Pin side panel'} title={pinned ? 'Unpin side panel' : 'Pin side panel'} aria-pressed={pinned} onClick={pinned ? unpin : pin}>{pinned ? <PinOff size={18} aria-hidden="true"/> : <Pin size={18} aria-hidden="true"/>}</Button>}<Button variant="ghost" size="icon" aria-label="Close side panel" onClick={() => { if (onClose) onClose(); else close(); focusTrigger(activePluginId) }}><X size={19} aria-hidden="true"/></Button></div></div><div className="workspace-card-scroll" ref={container}>{View && card && <View key={`${activePluginId}:${card.id}`} card={card} context={applicationContext}/>}</div></div>
}

export function WorkspacePanel() {
  const panel = useWorkspacePanel()
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1100px)').matches)
  const aside = useRef<HTMLElement>(null)
  const pointerInside = useRef(false)
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const dismissPreview = panel.dismissPreview
  function cancelTimers() { clearTimeout(openTimer.current); clearTimeout(closeTimer.current) }
  function schedulePreview(pluginId: string) {
    cancelTimers()
    if (narrow || panel.pinned || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    openTimer.current = setTimeout(() => panel.previewPlugin(pluginId), 120)
  }
  function scheduleDismiss() {
    cancelTimers()
    closeTimer.current = setTimeout(() => {
      const keyboardFocusInside = aside.current?.contains(document.activeElement) && document.activeElement?.matches(':focus-visible')
      if (!pointerInside.current && !keyboardFocusInside) dismissPreview()
    }, 180)
  }
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1100px)')
    const resize = () => { clearTimeout(openTimer.current); clearTimeout(closeTimer.current); pointerInside.current = false; if (media.matches) dismissPreview(); setNarrow(media.matches) }
    media.addEventListener('change', resize)
    return () => { media.removeEventListener('change', resize); clearTimeout(openTimer.current); clearTimeout(closeTimer.current) }
  }, [dismissPreview])
  useEffect(() => {
    if (!panel.preview || narrow) return
    const escapePreview = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      clearTimeout(openTimer.current); clearTimeout(closeTimer.current)
      dismissPreview()
    }
    document.addEventListener('keydown', escapePreview)
    return () => document.removeEventListener('keydown', escapePreview)
  }, [panel.preview, narrow, dismissPreview])
  const rail = <nav className="workspace-panel-rail" aria-label="Workspace tools">{panel.plugins.map(plugin => <Button key={plugin.id} data-panel-trigger={plugin.id} variant="ghost" size="icon" className={cn('workspace-plugin-button', panel.open && panel.activePluginId === plugin.id && 'workspace-plugin-active')} title={plugin.label} aria-label={`${panel.pinned && panel.activePluginId === plugin.id ? 'Close' : 'Open'} ${plugin.label} panel`} aria-expanded={panel.open && panel.activePluginId === plugin.id} aria-controls={panel.open && panel.activePluginId === plugin.id ? 'workspace-tool-drawer' : undefined} onPointerEnter={event => { if (event.pointerType === 'mouse') schedulePreview(plugin.id) }} onClick={() => { cancelTimers(); panel.toggle(plugin.id) }}><plugin.icon size={20} strokeWidth={1.7} aria-hidden="true"/></Button>)}</nav>
  if (narrow) return <Dialog.Root open={panel.open} onOpenChange={open => { if (!open) panel.close() }}><Dialog.Portal><Dialog.Overlay className="workspace-panel-scrim"/><Dialog.Content className="workspace-panel-mobile" aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); focusTrigger(panel.activePluginId) }}><Dialog.Title className="sr-only">Workspace tools</Dialog.Title><div id="workspace-tool-drawer" className="workspace-panel-drawer"><CardView/></div>{rail}</Dialog.Content></Dialog.Portal></Dialog.Root>
  return <aside ref={aside} className={cn('workspace-panel', panel.open && 'workspace-panel-open', panel.preview && 'workspace-panel-preview')} aria-label="Workspace side panel" onPointerEnter={event => { if (event.pointerType === 'mouse') { pointerInside.current = true; clearTimeout(closeTimer.current) } }} onPointerLeave={event => { if (event.pointerType === 'mouse') { pointerInside.current = false; scheduleDismiss() } }} onBlur={event => { if (!pointerInside.current && !event.currentTarget.contains(event.relatedTarget)) scheduleDismiss() }} onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented && panel.open) { event.preventDefault(); cancelTimers(); panel.close(); focusTrigger(panel.activePluginId) } }}><div id={panel.open ? 'workspace-tool-drawer' : undefined} className="workspace-panel-drawer" inert={!panel.open} aria-hidden={!panel.open}>{panel.open && <CardView allowPin onClose={() => { cancelTimers(); panel.close() }}/>}</div>{rail}</aside>
}
