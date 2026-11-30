# Book next visit from checkout

Mode is Operate. This extends appointment checkout at `/app/appointments/:id/checkout`.

## Direction contract

**Thesis.** Reception can reserve the client's next visit before they leave, directly from the completed appointment.

**Own-world.** Reuse checkout's white panels, hairline rules, warm gallery ground, DM Sans fields, forest actions and appointment badges.

**Story.** Open the booking controls under the original visit, check the service and stylist, pick a date and available time, then confirm with the client. The saved slot replaces the form and links to the diary.

**First viewport.** Place the secondary action in the saved visit panel below its balance. Open a single ruled form inline. Preserve the right-side payment panel on desktop and stack the fields on phones.

**Form.** Code-led local extension. Use shared fields and native selects over the existing availability data. The linked appointment remains visible after reload. No seed, decision card or comp applies.

## Finish review

**Verdict.** Ship. The reviewer cleared the tablet layout and keyboard recovery after both fixes were verified. The scoped Impeccable detector returned `[]`.

**Responsive layout.** At 1440px the visit and payment panels sit side by side. At 768px the visit panel spans the workspace beside the rail, the booked price and balance fit, and payment sits below. Appointment checkout uses a 360px minimum column where space allows, and pairs of booking fields use a 180px minimum. At 320px and 390px the panels and fields stack, the shortcuts and actions wrap as needed, and booking actions and the consent target are at least 44px high. All four browser widths passed the page overflow check. The checkout grid follows the available workspace width and the shell retains its 760px mobile drawer breakpoint.

**Keyboard and recovery.** Opening focuses **Booking details**. Closing from the form returns focus to **Book next visit**. Reopening after a lost response restores the error and locked fields. **Retry booking request** resends the original request ID and payload. On success the linked visit replaces the form and focus moves to **Next visit**.

**Design comparison.** The warm gallery ground (`#f6f7f3`), flat white panel and fine leaf rule (`#e5e9e1`) follow the Flat Panel Rule. The flow reuses the forest action (`#245849`), outlined secondary controls, sage focus, labelled native fields, the shared error treatment and worded appointment badges. The Confirmed and Completed badges carry their existing tints and status words under the Semantic Colour Rule. The page uses the Manrope headline (25px at 1440px) and DM Sans for the checkout section heading (18px), form heading (14px), compact labels and help. Native controls use 16px text on phones. Checkout amounts stay tabular and use ZAR, and appointment times use the shared SAST formatter under the Tabular Figures Rule.

**Existing documentation drift.** The root design document still describes a 245px mobile drawer. The app design document reflects the implemented drawer, which caps at 300px and leaves at least 32px outside, and records the 76px compact desktop rail and phone control sizing. The root sidecar still previews the earlier navigation and desktop field defaults. These differences predate this checkout extension. [Root design](../../../DESIGN.md) · [App design](../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json)

**Implementation verification.** The build and lint passed. One browser run passed all 13 cases, comprising six rebooking cases and seven checkout regressions. Rebooking coverage included unpaid checkout, required consent, the saved visit after reload and its diary link, slot conflicts, empty availability and unchanged retry after a lost response. Six SQL integration checks passed, comprising four checkout and rebooking checks and two waitlist acceptance regressions. Migration `20261119094331` was applied locally. [Checkout guide](../../../backend/docs/CHECKOUT.md#book-the-next-visit)

**Review captures.** Playwright captured the open form at [320px](../review/checkout-rebook-320.png), [390px](../review/checkout-rebook-390.png), [768px](../review/checkout-rebook-768.png) and [1440px](../review/checkout-rebook-1440.png), plus the [saved visit](../review/checkout-rebook-saved-390.png) and [lost-response recovery](../review/checkout-rebook-error-390.png) at 390px. The PNGs are review evidence. The implementation ships zero raster assets.
