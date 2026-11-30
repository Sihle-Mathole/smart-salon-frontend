import { act, render, screen } from '@testing-library/react'
import { CalendarDays } from 'lucide-react'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { WorkspacePanelProvider } from './WorkspacePanelProvider'
import { useWorkspacePanel, useWorkspaceSelection } from './context'
import { initialPanelState, panelReducer } from './state'
import type { ApplicationContext, SelectedAppointment, WorkspacePlugin } from './types'

const plugins: WorkspacePlugin[] = [
  { id: 'first', label: 'First', icon: CalendarDays, rootCard: 'root', cards: { root: () => null, detail: () => null } },
  { id: 'owner', label: 'Owner', icon: CalendarDays, rootCard: 'root', cards: { root: () => null }, isAvailable: context => context.userProfile.role === 'Owner' },
]
const base: Omit<ApplicationContext, 'selectedItem'> = { pathname: '/app/appointments', userProfile: { name: 'Synthetic Owner', role: 'Owner', salonName: 'Fictional Studio', salonSlug: 'fictional', staffId: null } }
const visit: SelectedAppointment = { id: 'a', reference: 'SS-TEST', customerName: 'Synthetic Client', serviceName: 'Cut', staffName: 'Synthetic Stylist', start: '2026-11-10T08:00:00Z', end: '2026-11-10T09:00:00Z', status: 'Confirmed' }
let controller: ReturnType<typeof useWorkspacePanel>
function Probe() { const value = useWorkspacePanel(); useEffect(() => { controller = value }, [value]); return <span>{value.applicationContext.selectedItem?.appointment.customerName ?? 'No selection'}</span> }
function Selection({ appointment }: { appointment: SelectedAppointment }) { useWorkspaceSelection(appointment); return null }

describe('workspace plugin lifecycle', () => {
  it('promotes previews to pinned panels and ignores late hover or leave events while pinned', () => {
    render(<WorkspacePanelProvider plugins={plugins} applicationContext={base}><Probe/></WorkspacePanelProvider>)
    act(() => controller.previewPlugin('first')); expect(controller.preview).toBe(true); expect(controller.pinned).toBe(false)
    act(() => controller.pushCard({ id: 'detail' })); act(() => controller.dismissPreview()); expect(controller.open).toBe(false)
    act(() => controller.previewPlugin('first')); expect(controller.card?.id).toBe('detail')
    act(() => controller.toggle('first')); expect(controller.pinned).toBe(true); expect(controller.preview).toBe(false)
    act(() => controller.previewPlugin('owner')); act(() => controller.dismissPreview()); expect(controller.activePluginId).toBe('first'); expect(controller.pinned).toBe(true)
    act(() => controller.unpin()); expect(controller.preview).toBe(true)
    act(() => controller.pin()); expect(controller.pinned).toBe(true)
    act(() => controller.close()); expect(controller.open).toBe(false); expect(controller.preview).toBe(false)
  })
  it('keeps independent histories, protects the root and restores a closed plugin', () => {
    render(<WorkspacePanelProvider plugins={plugins} applicationContext={base}><Probe/></WorkspacePanelProvider>)
    act(() => controller.openPlugin('first')); act(() => controller.pushCard({ id: 'detail', params: { tab: 'reference' } }))
    act(() => controller.openPlugin('owner')); expect(controller.card?.id).toBe('root'); expect(controller.canGoBack).toBe(false)
    act(() => controller.openPlugin('first')); expect(controller.card).toEqual({ id: 'detail', params: { tab: 'reference' } })
    act(() => controller.close()); expect(controller.open).toBe(false)
    act(() => controller.toggle()); expect(controller.open).toBe(true); expect(controller.canGoBack).toBe(true)
    act(() => controller.popCard()); act(() => controller.popCard()); expect(controller.card?.id).toBe('root')
    act(() => controller.pushCard({ id: 'detail' })); act(() => controller.resetCards()); expect(controller.canGoBack).toBe(false)
    expect(() => controller.pushCard({ id: 'missing' })).toThrow('Unknown card')
  })
  it('publishes fresh context and clears only the selection owned by an unmounted page', () => {
    const wrapper = (show: boolean, appointment = visit) => <WorkspacePanelProvider plugins={plugins} applicationContext={base}><Probe/>{show && <Selection appointment={appointment}/>}</WorkspacePanelProvider>
    const { rerender } = render(wrapper(true)); expect(screen.getByText('Synthetic Client')).toBeVisible()
    rerender(wrapper(true, { ...visit, customerName: 'Updated Client' })); expect(screen.getByText('Updated Client')).toBeVisible()
    act(() => controller.publishSelection('new-page', { kind: 'appointment', appointment: { ...visit, customerName: 'New page selection' } }))
    rerender(wrapper(false)); expect(screen.getByText('New page selection')).toBeVisible()
    act(() => controller.publishSelection('new-page', null)); expect(screen.getByText('No selection')).toBeVisible()
  })
  it('stops rendering an unavailable plugin when account context changes', () => {
    const { rerender } = render(<WorkspacePanelProvider plugins={plugins} applicationContext={base}><Probe/></WorkspacePanelProvider>)
    act(() => controller.openPlugin('owner')); expect(controller.open).toBe(true)
    rerender(<WorkspacePanelProvider plugins={plugins} applicationContext={{ ...base, userProfile: { ...base.userProfile, role: 'Stylist' } }}><Probe/></WorkspacePanelProvider>)
    expect(controller.open).toBe(false); expect(controller.card).toBeNull(); expect(controller.plugins.map(item => item.id)).toEqual(['first'])
    act(() => controller.openPlugin('owner')); expect(controller.open).toBe(false)
  })
  it('ignores stale selection cleanup and has no card actions before a plugin opens', () => {
    expect(panelReducer(initialPanelState, { type: 'push', card: { id: 'root' } })).toBe(initialPanelState)
    const selected = panelReducer(initialPanelState, { type: 'select', source: 'new', item: { kind: 'appointment', appointment: visit } })
    expect(panelReducer(selected, { type: 'select', source: 'old', item: null })).toBe(selected)
  })
})
