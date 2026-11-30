---
version: 1
slug: "src-components-workspace-panel-workspacepanel-tsx"
primary_target: "src/components/workspace-panel/WorkspacePanel.tsx"
related_targets: ["src/components/Layout.tsx"]
---

# Workspace side panel

## Hover flyout refinement

Desktop mouse hover over a tool icon reveals a temporary floating drawer after 120ms, without changing the page's width or focus. Mouse leave dismisses it after 180ms; re-entry cancels dismissal. Pin or icon click promotes the preview to the existing persistent-open layout; Unpin restores preview mode. Keyboard focus visibly inside the drawer keeps a preview available until focus leaves or Escape/Close dismisses it. Escape also dismisses a preview while focus remains in the page. Pinned tools ignore hover switching/dismissal. Touch remains explicitly activated; crossing to the narrow breakpoint dismisses a preview. Reduced motion keeps the existing instant transition path.

Motion intent: rail-to-drawer reveal explains a temporary spatial relationship; the existing 240ms eased width reveal stays bounded to the fixed panel during hover. Layout padding changes only for explicitly pinned tools. Existing forest shadow separates the floating drawer from underlying content. No new animation dependency or raster asset is used.

Verification: 30 synthetic browser checks passed across panel/navigation/checkout/cash-up/commissions, followed by a focused panel rerun for page-focus Escape and 1280px hover. The unit suite passed 17 tests, including preview promotion, history retention and late-event protection for pinned tools. Production build/lint pass. The single scoped detector pass recorded 0 primary findings and 248 advisories, largely inherited stylesheet documentation. Evidence: `.local/workspace-hover-{browser-final,focused-final,unit,build,lint}.log` and `.local/workspace-hover-detect.json`. Hover/pinned and narrow captures were opened for visual inspection; refinement preserves the incumbent design files. The original ship review below applies to the initial panel implementation; this follow-up used the scoped animate/polish workflow.

Mode: Operate. Extend the authenticated salon workspace with a right-hand plugin rail and a card drawer. Existing left navigation and role boundaries remain. The user's Gmail reference supplies the interaction model; the existing salon identity supplies the visual language. This is a prescribed, code-led extension; no concept tournament or generated assets apply.

## Direction contract

THESIS: Keep a selected visit or workspace shortcut beside the task in progress. A small right rail opens one focused card at a time, with a real back stack per plugin.

OWN-WORLD: Inherit the salon's forest ink, warm ground, Manrope headings, DM Sans text and Lucide icons. White, ruled sections form one continuous drawer without nested decorative cards.

STORY: A team member chooses a tool, reads contextual information, drills into a card, then returns without losing the other tool's place. All information comes from the signed-in profile or an explicitly selected visit.

FIRST VIEWPORT: Two named icon controls sit in a 56px right rail. The selected tool reveals a 320px drawer to its left; desktop content gives up that space smoothly. At narrow widths a protected-focus right drawer preserves the full page width. The close and back controls stay above independently scrolling card content.

FORM: User-prescribed Workspace side panel, inherited visual world; seed: not applicable (precisely specified local extension). No approved comp; the supplied screenshot and incumbent workspace are the references.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Quality bar: readable long names; 44px controls; keyboard back/close and focus restoration; reduced motion; isolated per-plugin histories; no credentials in application context; meaningful selection and navigation; no live email or financial writes during verification.

## Shipped behavior and finish evidence

Finish disposition: **ship**. The finish reviewer found no material requirement, interaction or visual defects; all 10 required captures were valid. This is an ordinary extension of the existing visual world. Root/frontend `DESIGN.md` and root `.impeccable/design.json` remain unchanged by the documentation pass; pre-existing design/sidecar drift is not repaired or canonized.

Above 1100px, the closed state reserves a 56px rail; the open state adds a 320px drawer and adjusts desktop content with a 240ms transition. At 1100px and below, a header launcher opens a protected-focus right modal, preserving page width. The modal totals `min(376px, 100vw)`, including the rail. Controls are at least 44px, headings receive focus after card navigation, close/Escape restore the launcher, long cards scroll independently and reduced motion removes drawer movement.

The initial plugins are Selected visit and Workspace, each with an independent card history. Appointments publishes an explicit **View in side panel** selection; Checkout publishes its current loaded visit automatically. Leaving a publishing page clears its owned selection. Context contains only the explicit profile/path/visit subset; existing route/server role checks still apply. Card stacks retain navigation IDs/params in provider memory, while unmounted card-local widget state is reset. The panel starts closed and adds no persistence, Google connection, requests or backend endpoints. See [usage and extension APIs](WORKSPACE_PANEL.md).

Recorded verification (not rerun during documentation):

- `.local/workspace-panel-browser-final.log`: **28 browser passes** (5 panel, 4 navigation, 7 checkout, 6 cash-up and 6 commissions).
- `.local/workspace-panel-browser-captures-final.log`: **5 final focused panel passes** after token alignment, including demo-header stress and long-content scroll reachability.
- `.local/workspace-panel-unit-final.log`: **16 unit passes**, including 4 new provider/selection cases.
- `.local/workspace-panel-build-final.log` and `.local/workspace-panel-lint-final.log`: production build and lint passed.
- Browser tests intercepted every API call with synthetic fixtures; no live emails, bookings, payments or financial records were changed.

All 10 reviewed full-page captures are in `frontend/.impeccable/review/`:

- `workspace-panel-rail-1440.png`
- `workspace-panel-workspace-1440.png`
- `workspace-panel-empty-1440.png`
- `workspace-panel-visit-1440.png`
- `workspace-panel-reference-1440.png`
- `workspace-panel-long-1280.png`
- `workspace-panel-drawer-320.png`
- `workspace-panel-drawer-390.png`
- `workspace-panel-drawer-768.png`
- `workspace-panel-long-320.png`

Narrow drawers are fixed to the actual viewport (844px high; 568px for long-320). Full-page captures include the underlying document below that viewport. Focus trapping/restoration, unchanged page width, long-card scroll reachability and live resizing at 1100/1440px are also covered by browser assertions.

Detector limits: the first invocation without targets scanned no files and returned an empty array. The single scoped scan, `.local/workspace-panel-detect-scoped.json`, recorded **0 primary and 251 advisory** findings; many advisories predate this extension (the previous task recorded 244). New color advisories were aligned to the documented palette / `var(--muted)`, and the heading to the existing 20px dialog step before the final captures. The existing forest scrim and 16px narrow select text are intentional (the latter prevents iOS zoom). There was no repeat scoped scan; these counts are not a final zero-advisory claim. Unrelated drift and inherited advisories remain outside this extension.

Visual assets: CSS and Lucide only. No new shipping raster assets require provenance; the review PNGs are browser evidence.
