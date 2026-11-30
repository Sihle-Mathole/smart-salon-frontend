import { useCallback, useMemo, useReducer, type ReactNode } from 'react'
import { WorkspacePanelContext } from './context'
import { initialPanelState, panelReducer } from './state'
import type { ApplicationContext, PanelCard, SelectedItem, WorkspacePlugin } from './types'

export function WorkspacePanelProvider({ plugins, applicationContext, children }: {
  plugins: readonly WorkspacePlugin[]
  applicationContext: Omit<ApplicationContext, 'selectedItem'>
  children: ReactNode
}) {
  const [state, dispatch] = useReducer(panelReducer, initialPanelState)
  const context = useMemo(() => ({ ...applicationContext, selectedItem: state.selection?.item ?? null }), [applicationContext, state.selection])
  const available = useMemo(() => plugins.filter(plugin => !plugin.isAvailable || plugin.isAvailable(context)), [plugins, context])
  const active = available.find(plugin => plugin.id === state.activePluginId)
  const stack = useMemo(() => active ? state.histories[active.id] ?? [] : [], [active, state.histories])
  const validateCard = useCallback((plugin: WorkspacePlugin, card: PanelCard) => {
    if (!plugin.cards[card.id]) throw new Error(`Unknown card '${card.id}' in plugin '${plugin.id}'`)
  }, [])
  const openPlugin = useCallback((id: string) => {
    const plugin = available.find(item => item.id === id)
    if (!plugin) return
    const root = { id: plugin.rootCard }
    validateCard(plugin, root)
    dispatch({ type: 'open', pluginId: id, root })
  }, [available, validateCard])
  const close = useCallback(() => dispatch({ type: 'close' }), [])
  const dismissPreview = useCallback(() => dispatch({ type: 'dismiss-preview' }), [])
  const pin = useCallback(() => dispatch({ type: 'pin' }), [])
  const unpin = useCallback(() => dispatch({ type: 'unpin' }), [])
  const previewPlugin = useCallback((id: string) => {
    const plugin = available.find(item => item.id === id)
    if (!plugin) return
    const root = { id: plugin.rootCard }
    validateCard(plugin, root)
    dispatch({ type: 'preview', pluginId: id, root })
  }, [available, validateCard])
  const toggle = useCallback((id?: string) => {
    const target = id ?? active?.id ?? available[0]?.id
    if (!target) return
    if (state.open && !state.preview && active?.id === target) close()
    else openPlugin(target)
  }, [active, available, state.open, state.preview, close, openPlugin])
  const pushCard = useCallback((card: PanelCard) => {
    if (!active) return
    validateCard(active, card)
    dispatch({ type: 'push', card })
  }, [active, validateCard])
  const popCard = useCallback(() => dispatch({ type: 'pop' }), [])
  const resetCards = useCallback(() => { if (active) dispatch({ type: 'reset', root: { id: active.rootCard } }) }, [active])
  const publishSelection = useCallback((source: string, item: SelectedItem | null) => dispatch({ type: 'select', source, item }), [])
  const value = useMemo(() => ({
    open: state.open && !!active, activePluginId: active?.id ?? null, plugins: available,
    preview: state.open && !!active && state.preview, pinned: state.open && !!active && !state.preview,
    card: stack.at(-1) ?? null, canGoBack: stack.length > 1, applicationContext: context,
    openPlugin, previewPlugin, dismissPreview, pin, unpin, close, toggle, pushCard, popCard, resetCards, publishSelection,
  }), [state.open, state.preview, active, available, stack, context, openPlugin, previewPlugin, dismissPreview, pin, unpin, close, toggle, pushCard, popCard, resetCards, publishSelection])
  return <WorkspacePanelContext.Provider value={value}>{children}</WorkspacePanelContext.Provider>
}
