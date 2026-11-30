import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { Appointment, Session } from '../../lib/types'

export type PanelProfile = Pick<Session, 'name' | 'role' | 'salonName' | 'salonSlug' | 'staffId'>
export type SelectedAppointment = Pick<Appointment, 'id' | 'reference' | 'customerName' | 'serviceName' | 'staffName' | 'start' | 'end' | 'status'>
export type SelectedItem = { kind: 'appointment'; appointment: SelectedAppointment }
export interface ApplicationContext {
  userProfile: PanelProfile
  pathname: string
  selectedItem: SelectedItem | null
}
export interface PanelCard { id: string; params?: Readonly<Record<string, string>> }
export interface PanelCardProps { card: PanelCard; context: ApplicationContext }
export interface WorkspacePlugin {
  id: string
  label: string
  icon: LucideIcon
  rootCard: string
  cards: Readonly<Record<string, ComponentType<PanelCardProps>>>
  isAvailable?: (context: ApplicationContext) => boolean
}
export interface PanelState {
  open: boolean
  preview: boolean
  activePluginId: string | null
  histories: Record<string, PanelCard[]>
  selection: { source: string; item: SelectedItem } | null
}
export type PanelAction =
  | { type: 'open'; pluginId: string; root: PanelCard }
  | { type: 'preview'; pluginId: string; root: PanelCard }
  | { type: 'dismiss-preview' }
  | { type: 'pin' | 'unpin' }
  | { type: 'close' }
  | { type: 'push'; card: PanelCard }
  | { type: 'pop' }
  | { type: 'reset'; root: PanelCard }
  | { type: 'select'; source: string; item: SelectedItem | null }

