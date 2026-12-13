import { useEffect, useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowUpRight, Banknote, CalendarDays, CalendarOff, ChartNoAxesCombined, ChevronDown, ChevronRight, ClipboardList, ExternalLink, LayoutDashboard, ListOrdered, LogOut, Menu, Package, Percent, Receipt, Scissors, Settings, Users, UsersRound, Wallet, X } from 'lucide-react'
import { useAuth, signOut } from '../lib/auth'
import { initials } from '../lib/format'
import { Button, cn } from './ui'
import { WorkspacePanelProvider } from './workspace-panel/WorkspacePanelProvider'
import { WorkspacePanel, WorkspacePanelTrigger } from './workspace-panel/WorkspacePanel'
import { workspacePlugins } from './workspace-panel/plugins'
import { useWorkspacePanel } from './workspace-panel/context'
import { DesktopSidebar } from './DesktopSidebar'

const nav = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, owner: true },
  { to: '/app/appointments', label: 'Appointments', icon: ClipboardList },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/app/waitlist', label: 'Waitlist', icon: ListOrdered, desk: true },
  { to: '/app/customers', label: 'Customers', icon: UsersRound, desk: true },
  { to: '/app/services', label: 'Services', icon: Scissors, desk: true },
  { to: '/app/staff', label: 'Team', icon: Users, desk: true },
  { to: '/app/inventory', label: 'Inventory', icon: Package, desk: true },
  { to: '/app/outstanding-balances', label: 'Outstanding balances', icon: Receipt, desk: true },
  { to: '/app/cash-up', label: 'Cash-up', icon: Wallet, desk: true },
  { to: '/app/commissions', label: 'Commissions', icon: Percent, owner: true },
  { to: '/app/commissions', label: 'My earnings', icon: Percent, stylist: true },
  { to: '/app/time-off', label: 'My time off', icon: CalendarOff, stylist: true },
  { to: '/app/expenses', label: 'Expenses', icon: Banknote, owner: true },
  { to: '/app/reports', label: 'Reports', icon: ChartNoAxesCombined, owner: true },
]
export function Brand({ light = false }: { light?: boolean }) { return <Link to="/" className={cn('brand', light && 'brand-light')} aria-label="Smart Salon home"><span className="brand-symbol"><Scissors size={23} strokeWidth={1.7}/></span><span>smart<span className="brand-weight">salon</span><span className="brand-period">.</span></span></Link> }
export function Layout() {
  const user = useAuth()!
  const location = useLocation()
  const applicationContext = useMemo(() => ({ pathname: location.pathname, userProfile: { name: user.name, role: user.role, salonName: user.salonName, salonSlug: user.salonSlug, staffId: user.staffId } }), [location.pathname, user.name, user.role, user.salonName, user.salonSlug, user.staffId])
  return <WorkspacePanelProvider key={`${user.salonSlug}:${user.name}:${user.role}`} plugins={workspacePlugins} applicationContext={applicationContext}><SalonLayout/></WorkspacePanelProvider>
}
function SalonLayout() {
  const user = useAuth()!
  const panel = useWorkspacePanel()
  const [mobile, setMobile] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('smart-salon:sidebar-collapsed') === 'true' } catch { return false }
  })
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const compact = !narrow && collapsed
  useEffect(() => {
    try { localStorage.setItem('smart-salon:sidebar-collapsed', String(collapsed)) } catch { /* Navigation works when browser storage is unavailable. */ }
  }, [collapsed])
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const resize = () => { setNarrow(media.matches); setMobile(false) }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  const location = useLocation()
  const current = location.pathname === '/app/closing-review' ? 'End-of-day checklist' : location.pathname.startsWith('/app/purchase-orders') ? 'Purchase orders' : location.pathname === '/app/suppliers' ? 'Suppliers' : location.pathname === '/app/commissions' && user.role === 'Stylist' ? 'My earnings' : location.pathname.endsWith('/checkout') ? 'Checkout' : [...nav, { to: '/app/settings', label: 'Settings' }].find(x => x.to === location.pathname)?.label ?? 'Salon workspace'
  const sidebar = <><div className="sidebar-brand"><Brand light/><Button variant="ghost" size="icon" className="mobile-close" onClick={() => setMobile(false)} aria-label="Close navigation"><X size={20}/></Button></div>
    <div className="salon-switch" title={compact ? user.salonName : undefined}><span className="salon-monogram" aria-label={user.salonName}>{initials(user.salonName)}</span><div><strong>{user.salonName}</strong><span>Salon workspace</span></div><ChevronDown size={15}/></div>
    <nav id="salon-navigation" aria-label="Main navigation">{nav.filter(x => (!x.owner || user.role === 'Owner') && (!x.stylist || user.role === 'Stylist') && (!x.desk || user.role !== 'Stylist')).map(item => <NavLink key={item.to} to={item.to} end={item.to === '/app'} aria-label={item.label} title={compact ? item.label : undefined} onClick={() => setMobile(false)} className={({ isActive }) => cn('nav-item', isActive && 'nav-active')}><item.icon size={19} strokeWidth={1.7} aria-hidden="true"/><span className="sidebar-label">{item.label}</span></NavLink>)}</nav>
    <div className="sidebar-bottom"><Link className="booking-link" aria-label="Your booking page" title={compact ? 'Your booking page' : undefined} to={`/s/${user.salonSlug}`} target="_blank" rel="noreferrer"><div className="booking-link-icon"><ArrowUpRight size={20}/></div><strong>Your booking page</strong><span>See what your clients see <ExternalLink size={12}/></span></Link>{user.role === 'Owner' && <NavLink aria-label="Salon settings" title={compact ? 'Salon settings' : undefined} className={({ isActive }) => cn('nav-item', isActive && 'nav-active')} to="/app/settings" onClick={() => setMobile(false)}><Settings size={19} aria-hidden="true"/><span className="sidebar-label">Salon settings</span></NavLink>}<button className="user-profile" aria-label={`Sign out ${user.name}`} onClick={() => void signOut()} title="Sign out"><span className="avatar avatar-sage">{initials(user.name)}</span><span><strong>{user.name}</strong><small>{user.role === 'Owner' ? 'Salon owner' : user.role}</small></span><LogOut size={17} aria-hidden="true"/></button></div>
  </>
  return <Dialog.Root open={narrow && mobile} onOpenChange={setMobile}><div className={cn('app-shell', compact && 'app-shell-compact', panel.pinned && 'workspace-panel-expanded')}><a className="skip-link" href="#main-content">Skip to content</a>{narrow ? <Dialog.Portal><Dialog.Overlay className="nav-scrim"/><Dialog.Content className="sidebar sidebar-open" aria-describedby={undefined}><Dialog.Title className="sr-only">Salon navigation</Dialog.Title>{sidebar}</Dialog.Content></Dialog.Portal> : <DesktopSidebar key={compact ? 'rail' : 'expanded'} compact={compact} onPin={() => setCollapsed(false)}>{sidebar}</DesktopSidebar>}<div className="workspace"><header className="topbar"><div className="breadcrumb">{narrow ? <Dialog.Trigger asChild><Button className="mobile-menu" variant="ghost" size="icon" aria-label="Open navigation"><Menu size={21}/></Button></Dialog.Trigger> : <Button className="sidebar-toggle" variant="ghost" size="icon" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="salon-navigation" onClick={() => setCollapsed(value => !value)}><Menu size={21} aria-hidden="true"/></Button>}<span>Workspace</span><ChevronRight size={14}/><strong>{current}</strong></div><div className="topbar-right"><WorkspacePanelTrigger/>{import.meta.env.DEV && user.salonSlug === 'lumiere-studio' && <span className="demo-label"><span className="demo-desktop">Local demo · fictional records</span><span className="demo-mobile">Fictional demo</span></span>}<span className="timezone"><span className="live-dot"/>South Africa · SAST</span><span className="avatar avatar-peach" title={user.name}>{initials(user.name)}</span></div></header><main id="main-content" className="main-content" key={location.pathname}><Outlet/></main><footer className="workspace-footer"><span>More time for your craft.</span><span>Smart Salon · Made for your everyday</span></footer></div><WorkspacePanel/></div></Dialog.Root>
}
