import { createContext, useContext, useEffect, useId } from 'react'
import type { ApplicationContext, PanelCard, SelectedAppointment, SelectedItem, WorkspacePlugin } from './types'

export interface WorkspacePanelValue {
  open: boolean
  preview: boolean
  pinned: boolean
  activePluginId: string | null
  plugins: readonly WorkspacePlugin[]
  card: PanelCard | null
  canGoBack: boolean
  applicationContext: ApplicationContext
  openPlugin: (id: string) => void
  previewPlugin: (id: string) => void
  dismissPreview: () => void
  pin: () => void
  unpin: () => void
  close: () => void
  toggle: (id?: string) => void
  pushCard: (card: PanelCard) => void
  popCard: () => void
  resetCards: () => void
  publishSelection: (source: string, item: SelectedItem | null) => void
}
export const WorkspacePanelContext = createContext<WorkspacePanelValue | null>(null)
export function useWorkspacePanel() {
  const value = useContext(WorkspacePanelContext)
  if (!value) throw new Error('useWorkspacePanel requires WorkspacePanelProvider')
  return value
}
export function useApplicationContext() { return useWorkspacePanel().applicationContext }

/** Publish only the visit fields plugins need; clear this page's selection on unmount. */
export function useWorkspaceSelection(appointment: SelectedAppointment | null | undefined) {
  const source = useId()
  const { publishSelection } = useWorkspacePanel()
  useEffect(() => {
    if (appointment) {
      const { id, reference, customerName, serviceName, staffName, start, end, status } = appointment
      publishSelection(source, { kind: 'appointment', appointment: { id, reference, customerName, serviceName, staffName, start, end, status } })
    } else publishSelection(source, null)
    return () => publishSelection(source, null)
  }, [appointment, source, publishSelection])
}
