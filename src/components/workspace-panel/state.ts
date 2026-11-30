import type { PanelAction, PanelState } from './types'

export const initialPanelState: PanelState = { open: false, preview: false, activePluginId: null, histories: {}, selection: null }

export function panelReducer(state: PanelState, action: PanelAction): PanelState {
  switch (action.type) {
    case 'open': return { ...state, open: true, preview: false, activePluginId: action.pluginId, histories: { ...state.histories, [action.pluginId]: state.histories[action.pluginId] ?? [action.root] } }
    case 'preview': return state.open && !state.preview ? state : { ...state, open: true, preview: true, activePluginId: action.pluginId, histories: { ...state.histories, [action.pluginId]: state.histories[action.pluginId] ?? [action.root] } }
    case 'close': return { ...state, open: false, preview: false }
    case 'dismiss-preview': return state.preview ? { ...state, open: false, preview: false } : state
    case 'pin': return state.open ? { ...state, preview: false } : state
    case 'unpin': return state.open ? { ...state, preview: true } : state
    case 'push': {
      if (!state.activePluginId) return state
      const stack = state.histories[state.activePluginId] ?? []
      return { ...state, histories: { ...state.histories, [state.activePluginId]: [...stack, action.card] } }
    }
    case 'pop': {
      if (!state.activePluginId || state.histories[state.activePluginId].length < 2) return state
      return { ...state, histories: { ...state.histories, [state.activePluginId]: state.histories[state.activePluginId].slice(0, -1) } }
    }
    case 'reset': return state.activePluginId ? { ...state, histories: { ...state.histories, [state.activePluginId]: [action.root] } } : state
    case 'select': {
      if (!action.item && state.selection?.source !== action.source) return state
      return { ...state, selection: action.item ? { source: action.source, item: action.item } : null }
    }
  }
}
