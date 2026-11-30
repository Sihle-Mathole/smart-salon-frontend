import { CalendarDays, Compass } from 'lucide-react'
import { WorkspaceCard, AccessCard, VisitCard, VisitReferenceCard } from './PluginCards'
import type { WorkspacePlugin } from './types'

export const workspacePlugins: readonly WorkspacePlugin[] = [
  { id: 'visit', label: 'Selected visit', icon: CalendarDays, rootCard: 'visit', cards: { visit: VisitCard, 'visit-reference': VisitReferenceCard } },
  { id: 'workspace', label: 'Workspace', icon: Compass, rootCard: 'workspace', cards: { workspace: WorkspaceCard, access: AccessCard } },
]
