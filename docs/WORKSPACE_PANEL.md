# Workspace side panel

The authenticated salon workspace has optional tools beside the current page. This is a reusable React/TypeScript card host inspired by the Gmail side panel, using Smart Salon's existing typography, palette and Lucide icons. It has no Google connection, OAuth flow, new network requests or backend endpoints.

## Using the tools

Above 1100px, the right edge reserves a 56px icon rail. Choose **Selected visit** or **Workspace** to open a 320px drawer to its left; the page gives up an additional 320px with a 240ms transition. Choose the active icon again or use Close to collapse it. The left navigation operates independently.

With a mouse, hover over either tool icon to preview its current card in a floating drawer. Hover previews leave the main page width and keyboard focus unchanged. A 120ms dwell avoids accidental openings; leaving the rail and drawer dismisses a preview after 180ms. Entering the drawer or returning before that delay cancels dismissal. Hovering a different icon switches the preview and keeps that plugin's existing card history. Escape also dismisses a hover preview while focus remains on the main page, without moving that focus.

Choose **Pin side panel**, or click the preview's tool icon, to lock it open and reserve the normal desktop drawer space. **Unpin side panel** returns it to a temporary flyout; it closes when the mouse leaves. Keyboard focus visibly inside a preview keeps it available until focus leaves or Escape/Close dismisses it. Hover never replaces or dismisses a pinned tool. Pin state is kept only for this mounted workspace, alongside the existing in-memory card state.

At 1100px and below, **Open workspace tools** in the header opens a right-hand modal containing the card and plugin rail. Its total width is `min(376px, 100vw)`; the card uses the available width minus the 56px rail. The underlying page keeps its width. Focus stays inside the modal; Escape, outside dismissal or Close returns focus to the header launcher. Desktop Escape works while focus is inside the panel. Card headings receive focus after card navigation, and the card body scrolls beneath the fixed back/close toolbar. Controls are at least 44px; reduced motion disables drawer movement.

Hover previews require a fine mouse pointer with hover support. Touch uses explicit activation; the mobile modal has no pin control. Moving a desktop preview into the narrow breakpoint dismisses it instead of opening a mobile modal unexpectedly. An explicitly opened/pinned tool retains the existing modal behavior across that breakpoint.

- **Selected visit:** in Appointments, open appointment details and choose **View in side panel**. The details dialog closes and the chosen visit appears beside the diary. The card shows customer/service, date and SAST time, team member and status. **Booking reference** pushes a second card; Back returns to the visit. Owners/receptionists can follow **Open checkout**; stylists do not receive that action. With no selected visit, the tool explains how to select one.
- **Checkout:** the page automatically publishes its current loaded visit to the panel, without opening the panel. The selection updates with the loaded visit and clears when the publishing page unmounts. Appointments likewise clears its selection when leaving the page; its selected record follows refreshed diary data when available.
- **Workspace:** shows the signed-in name, role and salon, page shortcuts and an **Account & access** subcard. Everyone receives Appointments and Calendar; stylists also receive My earnings, while owners/receptionists receive Customers and Cash-up. **Open selected page** navigates and closes the panel. Account/access explains the current role and existing account actions.

Both default plugins are available to salon roles. Visibility and shortcut filtering complement the existing route/server authorization; plugins are not an authorization boundary. The panel reuses information already loaded by the profile and pages. Opening it does not send email, write bookings or record payments; linked pages retain their existing actions.

## Architecture and public API

Import the provider, host, hooks, widgets and types from `src/components/workspace-panel/index.ts` (the directory barrel). The default `workspacePlugins` registry lives separately in `src/components/workspace-panel/plugins.ts`. `Layout.tsx` supplies the registry and a live profile/path context to `WorkspacePanelProvider`; `WorkspacePanel` renders the responsive host and `WorkspacePanelTrigger` supplies the narrow-screen launcher. Hooks must run under the provider or they throw.

`WorkspacePlugin` requires `id`, `label`, a Lucide `icon`, a `rootCard` ID and `cards: Readonly<Record<string, ComponentType<PanelCardProps>>>`. Optional `isAvailable(context)` filters the registry as application context changes. Use stable, unique plugin IDs and register every root and pushed card ID. A card receives `{ card, context }`; `PanelCard` is `{ id: string; params?: Readonly<Record<string, string>> }`. Params hold string navigation data; there is no built-in data loader.

`useWorkspacePanel()` returns the following controller. `useApplicationContext()` returns the same live `applicationContext` directly.

| Member | Behavior |
| --- | --- |
| `open`, `activePluginId` | Effective visible state and available active plugin; initially `false` and `null`. |
| `preview`, `pinned` | Effective temporary versus explicitly opened state; both initially `false`. Only `pinned` reserves the extra desktop layout space. |
| `plugins` | Currently available plugin definitions. |
| `card`, `canGoBack` | Top card of the active stack, or `null`; Back is available only above the root. |
| `applicationContext` | Current profile, pathname and selected-item subset. |
| `openPlugin(id: string)` | Opens and pins an available plugin, retaining its stack or initializing its root. Unknown/unavailable plugin IDs do nothing. |
| `previewPlugin(id: string)` | Opens/switches a temporary preview unless a tool is pinned. It preserves plugin history. |
| `dismissPreview()` | Closes a temporary preview; a pinned tool is unchanged. |
| `pin()`, `unpin()` | Promote an open preview to a pinned tool, or return an open tool to preview mode. Closed tools are unchanged. |
| `close()` | Closes the host while retaining the active plugin and histories. UI close controls handle focus restoration. |
| `toggle(id?: string)` | Targets the supplied, active or first available plugin. A preview is promoted to pinned; toggling the already-pinned active plugin closes it. |
| `pushCard(card: PanelCard)` | Pushes onto the active available plugin's stack; does nothing without one. Throws if that plugin has no matching card ID. |
| `popCard()` | Pops one card; preserves the root. |
| `resetCards()` | Replaces the active available plugin's stack with its root. Other plugin stacks remain. |
| `publishSelection(source: string, item: SelectedItem \| null)` | Low-level owned selection publication; clearing only succeeds for the current source. Prefer `useWorkspaceSelection`. |

Opening a plugin validates its root card and throws if it is unregistered. If `isAvailable` excludes the active plugin, the effective host closes and the active plugin is exposed as `null`; its history remains in provider memory.

## Registering a plugin and cards

This complete TSX module can live at `src/components/ExampleWorkspacePlugin.tsx`. It extends the existing registry, uses the context hook and all six widgets, and demonstrates push/pop/reset. In `Layout.tsx`, import `examplePlugins` and pass it to the existing provider's `plugins` prop to register it; retain the existing provider, shell and responsive host.

```tsx
import { useState } from 'react'
import { Compass, UserRound } from 'lucide-react'
import {
  Button, CardHeader, CardSection, DecoratedText, SelectionInput,
  TextParagraph, useApplicationContext, useWorkspacePanel,
} from './workspace-panel'
import type { PanelCardProps, WorkspacePlugin } from './workspace-panel'
import { workspacePlugins } from './workspace-panel/plugins'

function ExampleRoot() {
  const context = useApplicationContext()
  const { pushCard } = useWorkspacePanel()
  const [topic, setTopic] = useState('visit')
  return <>
    <CardHeader title="Desk tools" subtitle={context.userProfile.salonName}/>
    <CardSection title="Choose a topic">
      <DecoratedText icon={UserRound} label="Signed in as"
        text={context.userProfile.name} bottomLabel={context.userProfile.role}/>
      <TextParagraph>Keep useful context beside the current page.</TextParagraph>
      <SelectionInput label="Topic" value={topic} onChange={setTopic}
        options={[{ value: 'visit', label: 'Visit' },
          { value: 'workspace', label: 'Workspace' }]}/>
      <Button onClick={() => pushCard({ id: 'detail', params: { topic } })}>
        Open topic
      </Button>
    </CardSection>
  </>
}

function ExampleDetail({ card, context }: PanelCardProps) {
  const { popCard, resetCards } = useWorkspacePanel()
  return <>
    <CardHeader title="Topic details" subtitle={card.params?.topic}/>
    <CardSection>
      <TextParagraph>Current page: {context.pathname}</TextParagraph>
      <Button variant="secondary" onClick={popCard}>Previous card</Button>
      <Button variant="ghost" onClick={resetCards}>Return to start</Button>
    </CardSection>
  </>
}

export const deskToolsPlugin: WorkspacePlugin = {
  id: 'desk-tools', label: 'Desk tools', icon: Compass,
  rootCard: 'home', cards: { home: ExampleRoot, detail: ExampleDetail },
  isAvailable: context => context.userProfile.role !== 'Stylist',
}

export const examplePlugins: readonly WorkspacePlugin[] = [
  ...workspacePlugins, deskToolsPlugin,
]
```

The host already supplies Back and Close; the detail buttons above illustrate the controller methods. Use `CardHeader` so the host can focus its heading after navigation. Use `isAvailable` for role-appropriate presentation and preserve route/server checks for protected data and operations. Navigation actions can use React Router and `close()`, as the shipped Workspace card does.

## Widgets

| Widget | Props |
| --- | --- |
| `CardHeader` | `title: string`, optional `subtitle: string`; renders the focusable card heading. |
| `CardSection` | Required `children: ReactNode`, optional `title: string`; renders a ruled section with a labelled heading when supplied. |
| `TextParagraph` | `children: ReactNode`; wrapping supporting copy. |
| `Button` | Shared UI Button props: native button props, `variant` (`default`, `secondary`, `ghost`, `destructive`), `size` (`default`, `sm`, `icon`) and `asChild`. |
| `SelectionInput` | `label`, `value`, `options: readonly { value: string; label: string }[]`, `onChange(value: string)`, optional `disabled` (defaults to `false`); controlled labelled select. |
| `DecoratedText` | Required `text: string`; optional Lucide `icon`, `label`, `bottomLabel` and `action: ReactNode`. |

Keep sections in a continuous white drawer with fine rules, readable wrapped text and existing focus/control styles. Use CSS and Lucide rather than adding decorative assets.

## Publishing application context

The provider takes `applicationContext: Omit<ApplicationContext, 'selectedItem'>`; it owns the selected item. `Layout.tsx` constructs `userProfile` explicitly from `name`, `role`, `salonName`, `salonSlug` and `staffId`, plus `pathname`. It does not spread the session or expose access tokens. A selected item is currently only `{ kind: 'appointment', appointment }`, with these appointment fields: `id`, `reference`, `customerName`, `serviceName`, `staffName`, `start`, `end`, `status`. Customer contact details, notes, prices, payment records and credentials are excluded.

The subset still contains identifying visit information. Publish only records loaded by an already authorized page; do not use the panel as a cross-role data source. The selection hook copies only the allowed appointment fields, even if its input has additional fields.

For a page with an already loaded visit, this complete TSX helper can live at `src/components/SelectedVisitPublisher.tsx`:

```tsx
import { useWorkspaceSelection } from './workspace-panel'
import type { SelectedAppointment } from './workspace-panel'

export function SelectedVisitPublisher({ visit }: {
  visit: SelectedAppointment | null | undefined
}) {
  useWorkspaceSelection(visit)
  return null
}
```

Mount it under the existing provider or call the hook directly inside the page. Keep constructed visit objects stable with `useMemo`, as Checkout does. The hook publishes on input change and clears its own selection on cleanup. The most recent publisher owns the one shared selection; a stale publisher's cleanup cannot clear a newer publisher's selection. Passing `null`/`undefined` clears only that publisher's current selection. Publishing does not itself open a tool; use `openPlugin('visit')` for an explicit selection action.

## State and current limits

The provider stores open state, active plugin, an independent card stack per plugin and the current owned selection. Switching plugins or closing/reopening preserves card IDs/params while the provider remains mounted. `resetCards()` resets only the active stack. Histories are internal; the public controller exposes the current card and Back availability rather than mutable stacks.

This is navigation memory, not mounted-card preservation. Only the active top card renders. Changing card/plugin, closing the host or crossing the responsive host breakpoint can unmount a card; widget `useState` values such as Workspace's page select return to defaults when remounted. Card-local draft state and scroll position are not retained by the history stack. If a future tool needs drafts, place that state in an appropriate owner explicitly rather than assuming the stack saves it.

There is no panel persistence, URL/deep-link restoration, browser-storage preference or Google synchronization. Refreshing or remounting the provider resets everything to closed with no active plugin, histories or selection. Layout remounts it when salon slug, user name or role changes. There is no extension sandbox or external plugin installation: registry entries are trusted application code. The panel adds no network/data cache layer; further integrations require separate implementation and authorization.

## Verification record

The recorded implementation checks passed: 28 browser tests (5 panel, 4 navigation, 7 checkout, 6 cash-up and 6 commissions), a final focused repeat of all 5 panel tests after token alignment, 16 unit tests including 4 new provider/selection cases, production build and lint. The final focused pass adds demo-header stress and long-card scroll reachability. Browser API calls were intercepted with synthetic fixtures; no live email, booking, payment or financial records were changed.

The finish reviewer returned **ship**, with no material fixes and all 10 required captures valid. See [the surface record](WORKSPACE_PANEL_SURFACE.md) for capture names and detector limits. Existing root/frontend design-system records were preserved; this ordinary extension does not establish a new visual world.
