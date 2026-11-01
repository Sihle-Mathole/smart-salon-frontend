import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { AuthBootstrap, Protected, useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import { Button, Loading } from './components/ui'
import Landing from './pages/Landing'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Appointments = lazy(() => import('./pages/Appointments'))
const Customers = lazy(() => import('./pages/Customers'))
const Services = lazy(() => import('./pages/Services'))
const Staff = lazy(() => import('./pages/Staff'))
const Settings = lazy(() => import('./pages/Settings'))
const Auth = lazy(() => import('./pages/Auth'))
const ForgotPassword = lazy(() => import('./pages/Auth').then(m => ({ default: m.ForgotPassword })))
const Booking = lazy(() => import('./pages/Booking'))
const Confirmation = lazy(() => import('./pages/Booking').then(m => ({ default: m.BookingConfirmation })))
function Overview() { const session = useAuth()!; return session.role === 'Owner' ? <Dashboard/> : <Navigate to="/app/appointments" replace/> }
export default function App() { return <><AuthBootstrap/><Suspense fallback={<Loading/>}><Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={<Auth/>}/><Route path="/register" element={<Auth register/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/s/:salonSlug" element={<Booking/>}/><Route path="/s/:salonSlug/confirmation" element={<Confirmation/>}/><Route element={<Protected/>}><Route path="/app" element={<Layout/>}><Route index element={<Overview/>}/><Route path="appointments" element={<Appointments/>}/><Route path="calendar" element={<Appointments calendar/>}/><Route element={<Protected roles={['Owner', 'Receptionist']}/>}><Route path="customers" element={<Customers/>}/><Route path="services" element={<Services/>}/><Route path="staff" element={<Staff/>}/></Route><Route element={<Protected roles={['Owner']}/>}><Route path="reports" element={<Dashboard reports/>}/><Route path="settings" element={<Settings/>}/></Route></Route></Route><Route path="*" element={<div className="simple-page"><div className="simple-content"><h1>A little off the beaten path.</h1><p>We couldn't find that page.</p><Button asChild><Link to="/">Back to Smart Salon</Link></Button></div></div>}/></Routes></Suspense></> }
