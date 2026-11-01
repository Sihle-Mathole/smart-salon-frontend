import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, ChevronDown, ChevronRight, ClipboardList, ExternalLink, LayoutDashboard, LogOut, Menu, Scissors, Settings, Users, UsersRound, X } from 'lucide-react'
import { useAuth, signOut } from '../lib/auth'
import { initials } from '../lib/format'
import { Button, cn } from './ui'

const nav = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, owner: true },
  { to: '/app/appointments', label: 'Appointments', icon: ClipboardList },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/app/customers', label: 'Customers', icon: UsersRound, desk: true },
  { to: '/app/services', label: 'Services', icon: Scissors, desk: true },
  { to: '/app/staff', label: 'Team', icon: Users, desk: true },
  { to: '/app/reports', label: 'Reports', icon: ChartNoAxesCombined, owner: true },
]
export function Brand({ light = false }: { light?: boolean }) { return <Link to="/" className={cn('brand', light && 'brand-light')} aria-label="Smart Salon home"><span className="brand-symbol"><Scissors size={23} strokeWidth={1.7}/></span><span>smart<span className="brand-weight">salon</span><span className="brand-period">.</span></span></Link> }
export function Layout() {
  const user = useAuth()!
  const [mobile, setMobile] = useState(false)
  const location = useLocation()
  const current = [...nav, { to: '/app/settings', label: 'Settings' }].find(x => x.to === location.pathname)?.label ?? 'Salon workspace'
  return <div className="app-shell"><a className="skip-link" href="#main-content">Skip to content</a>{mobile && <button className="nav-scrim" onClick={() => setMobile(false)} aria-label="Close navigation"/>}<aside className={cn('sidebar', mobile && 'sidebar-open')}><div className="sidebar-brand"><Brand light/><Button variant="ghost" size="icon" className="mobile-close" onClick={() => setMobile(false)} aria-label="Close navigation"><X size={20}/></Button></div>
    <div className="salon-switch"><span className="salon-monogram">{initials(user.salonName)}</span><div><strong>{user.salonName}</strong><span>Salon workspace</span></div><ChevronDown size={15}/></div>
    <nav aria-label="Main navigation">{nav.filter(x => (!x.owner || user.role === 'Owner') && (!x.desk || user.role !== 'Stylist')).map(item => <NavLink key={item.to} to={item.to} end={item.to === '/app'} onClick={() => setMobile(false)} className={({ isActive }) => cn('nav-item', isActive && 'nav-active')}><item.icon size={19} strokeWidth={1.7}/>{item.label}</NavLink>)}</nav>
    <div className="sidebar-bottom"><Link className="booking-link" to={`/s/${user.salonSlug}`} target="_blank" rel="noreferrer"><div className="booking-link-icon"><ArrowUpRight size={20}/></div><strong>Your booking page</strong><span>See what your clients see <ExternalLink size={12}/></span></Link>{user.role === 'Owner' && <NavLink className="nav-item" to="/app/settings" onClick={() => setMobile(false)}><Settings size={19}/>Salon settings</NavLink>}<button className="user-profile" onClick={() => void signOut()} title="Sign out"><span className="avatar avatar-sage">{initials(user.name)}</span><span><strong>{user.name}</strong><small>{user.role === 'Owner' ? 'Salon owner' : user.role}</small></span><LogOut size={17}/></button></div>
  </aside><div className="workspace"><header className="topbar"><div className="breadcrumb"><Button className="mobile-menu" variant="ghost" size="icon" onClick={() => setMobile(true)} aria-label="Open navigation"><Menu size={21}/></Button><span>Workspace</span><ChevronRight size={14}/><strong>{current}</strong></div><div className="topbar-right">{import.meta.env.DEV && user.salonSlug === 'lumiere-studio' && <span className="demo-label"><span className="demo-desktop">Local demo · fictional records</span><span className="demo-mobile">Fictional demo</span></span>}<span className="timezone"><span className="live-dot"/>South Africa · SAST</span><span className="avatar avatar-peach" title={user.name}>{initials(user.name)}</span></div></header><main id="main-content" className="main-content" key={location.pathname}><Outlet/></main><footer className="workspace-footer"><span>More time for your craft.</span><span>Smart Salon · Made for your everyday</span></footer></div></div>
}
