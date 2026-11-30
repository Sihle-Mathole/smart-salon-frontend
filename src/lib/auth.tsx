import { useEffect, useSyncExternalStore } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, authStore, bootstrap } from './api'
import type { Role } from './types'
import { Loading, Empty } from '../components/ui'

export function useAuth() { return useSyncExternalStore(authStore.subscribe, authStore.get) }
export function AuthBootstrap() {
  const session = useAuth()
  const cache = useQueryClient()
  useEffect(() => { bootstrap() }, [])
  useEffect(() => { if (session === null) cache.clear() }, [session, cache])
  return null
}
export function Protected({ roles, deniedTitle = 'This page is for salon owners' }: { roles?: Role[]; deniedTitle?: string }) {
  const session = useAuth()
  const location = useLocation()
  if (session === undefined) return <Loading />
  if (!session) return <Navigate to="/login" state={{ from: location.pathname + location.search + location.hash }} replace />
  if (roles && !roles.includes(session.role)) return <Empty title={deniedTitle} description="Your account can access the diary and your permitted salon tools." />
  return <Outlet />
}
export async function signOut() { await api('/api/auth/logout', { method: 'POST' }, false).finally(() => authStore.set(null)) }
