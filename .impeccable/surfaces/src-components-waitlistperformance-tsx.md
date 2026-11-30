# Waitlist performance

Mode is Operate. Owners review how often tracked openings lead to completed visits and compare offer outcomes by source.

## Direction contract

- Join the existing Reports page and use its shared 7-, 30- and 90-day period control. Default Reports to 30 days.
- Use the incumbent white panel, fine rules, forest heading and tabular numbers. Match the neighboring report's hierarchy.
- Lead with tracked, booked and completed openings. Keep upcoming appointments, cancellations, no-shows and unresolved past appointments directly below.
- Place reception and automatic offer counts side by side in a compact table. Let the two parts of the report stack when the panel narrows.
- Use code for this extension of the Reports page.

## Finish review

**Disposition.** Ship. The review found no material issues. The scoped Impeccable detector returned `[]`.

**Implementation.** On the owner’s Reports page, the panel sits below the overview metrics and above Rebooking performance. The shared period uses SAST dates and opens at 30 days, with 7- and 90-day options. Tracked, booked and completed openings lead, followed by upcoming, cancelled, no-show and awaiting-outcome appointments. The offer table compares reception and automatic totals and current outcomes. The report distinguishes an entirely empty period from a period with activity on only one side. A failed read keeps the panel in place and offers a keyboard-accessible retry. [Report component](../../src/components/WaitlistPerformance.tsx) · [Reports page](../../src/pages/Dashboard.tsx) · [Waitlist automation guide](../../../backend/docs/WAITLIST_AUTOMATION.md#waitlist-performance)

**Design comparison.** The flat white Reports panel, fine leaf rules, forest heading and compact DM Sans text carry over from the surrounding reports. The three leading counts follow the hierarchy of Rebooking performance. The opening counts and right-aligned offer counts apply the Tabular Figures Rule. The panel stacks at a container width of 620px or less and keeps reception and automatic counts side by side within the table. The retry keeps a 44px minimum height and uses the same darker sage focus outline as Rebooking performance. These choices support the product commitments to usable front-desk and phone screens, keyboard navigation and figures derived from persisted records. The implementation adds no design tokens or shipping raster assets. [Product](../../../PRODUCT.md) · [Frontend design](../../DESIGN.md) · [Styles](../../src/styles.css)

**Inherited documentation drift.** The root design describes a 245px mobile drawer, and the root sidecar previews the earlier static navigation rail. The frontend design records the implemented modal drawer, which caps at 300px, and the collapsible desktop rail. [Root design](../../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json) · [Frontend design](../../DESIGN.md)

**Verification.** All 29 SQL tests and 26 browser regression checks passed. After the rendering refinements, all six feature checks passed again, covering populated layout at four viewport widths, error recovery, period changes and owner-only access. Frontend lint, the production build and EF’s `has-pending-model-changes` check passed. [SQL log](../../../.local/waitlist-performance-sql.log) · [Browser regression log](../../../.local/waitlist-performance-browser.log) · [Final browser log](../../../.local/waitlist-performance-browser-final.log) · [Production build log](../../../.local/waitlist-performance-build-final.log)

**Populated captures.** Panel at [320px](../review/waitlist-performance-populated-320.png), [390px](../review/waitlist-performance-populated-390.png), [768px](../review/waitlist-performance-populated-768.png) and [1440px](../review/waitlist-performance-populated-1440.png). Full Reports context at [320px](../review/waitlist-performance-populated-320-context.png), [390px](../review/waitlist-performance-populated-390-context.png), [768px](../review/waitlist-performance-populated-768-context.png) and [1440px](../review/waitlist-performance-populated-1440-context.png).

**Additional states.** The 390px captures use fictional data and show the [empty period](../review/waitlist-performance-empty-390.png) and [read error](../review/waitlist-performance-error-390.png).
