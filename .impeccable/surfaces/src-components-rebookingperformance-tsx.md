# Rebooking performance

Mode is Operate. This extends the owner’s Reports page.

## Direction contract

**Thesis.** An owner can trace each service’s follow-ups to booked and completed returns.

**Own-world.** Use the Reports panel, ruled service rows, tabular counts, outlined controls and appointment status badges.

**Story.** Pick the report period, read each service’s three counts, then open the appointments behind the rebooked count. Contacts still within their 14 days have their own view.

**First viewport.** Place the report after the overview metrics. Start with a short description of the 14-day rule, then the window controls and service counts. Keep the counts in reading order on phones.

**Form.** Code-led extension. Expand bookings below the selected service. Show the client, booking date, current appointment date and status. Keep an ordinary link to the diary.

## Finish review

**Verdict.** Ship. The reviewer cleared the report after checking the stronger focus and selection contrast and the refreshed captures, including the full Reports page at 390px.

**Layout and controls.** The report sits below the overview metrics and uses the shared Reports period. Each ruled service row keeps **Contacted**, **Rebooked** and **Returned** in reading order across the four review widths. The window buttons expose their pressed state. **View bookings** opens return appointments inline with dates, status and diary links. On narrow panels the row headings and appointment actions wrap. All report buttons have 44px minimum targets. The shared disclosure chevron respects reduced motion, and pagination moves focus to **Return appointments**. [Report component](../../src/components/RebookingPerformance.tsx) · [Reports page](../../src/pages/Dashboard.tsx) · [Styles](../../src/styles.css)

**Design comparison.** The Flat Panel Rule is visible in the white panel, fine leaf rules and warm inset for return appointments. The Reports heading uses Manrope, with DM Sans for panel headings, controls and counts. The Tabular Figures Rule applies to the aligned service counts. Forest ink and a pale fill identify the selected window, with its pressed state available to assistive technology. Under the Semantic Colour Rule, the shared status badges show the appointment status in words. The review strengthened the selected window border and keyboard focus with a darker sage (`#6a865c`) scoped to the report. The focus outline keeps the shared 3px width and 3px offset, and **Return appointments** shows the outline when pagination moves focus there. These choices fit the product's responsive and keyboard commitments and the established design system. [Product](../../../PRODUCT.md) · [Root design](../../../DESIGN.md) · [Frontend design](../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json)

**Existing documentation drift.** The root design describes a 245px mobile drawer. The frontend design and implementation use a modal drawer up to 300px and a collapsible desktop rail. The sidecar's navigation preview shows the earlier static rail. This predates the report.

**Verification.** Twenty-nine distinct browser cases passed, including 13 for Rebooking performance and Service margins and 16 worklist and checkout regressions. Four SQL integration tests, the frontend production build, lint and the EF model check passed. The scoped Impeccable detector returned `[]`. Index migration `20261120061740_RebookingPerformance` was applied locally. [Browser fixture](../../e2e/rebooking-performance.spec.ts) · [Checkout guide](../../../backend/docs/CHECKOUT.md#rebooking-performance)

**Review captures.** Reports context at [390px](../review/rebooking-performance-context-390.png) and [1440px](../review/rebooking-performance-context-1440.png). Expanded report at [320px](../review/rebooking-performance-320.png), [390px](../review/rebooking-performance-390.png), [768px](../review/rebooking-performance-768.png) and [1440px](../review/rebooking-performance-1440.png). The 390px captures also show the [open window](../review/rebooking-performance-open-390.png) and [read error](../review/rebooking-performance-error-390.png) states. Playwright captured these states with fictional records for review. The report uses the existing Lucide disclosure icon.
