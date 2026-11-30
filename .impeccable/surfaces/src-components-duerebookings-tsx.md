# Due for rebooking

Mode is Operate. This extends Clients and the service editor.

## Direction contract

**Thesis.** Reception sees which clients are due for each service and can book the return visit from that list.

**Own-world.** Reuse the Clients table, fine leaf rules, white panels, Manrope page title and forest actions. Keep the due date legible as words even without colour.

**Story.** Owners set the number of days in the service editor. Front desk opens the second Clients view, checks the last visit and overdue duration, then selects an available time for the same service. The saved booking links to the diary.

**First viewport.** The Clients navigation sits between the page heading and the list. Overdue entries lead with the client and service. On a phone the cells stack inside the same list panel, with a full-width row for the booking action.

**Form.** Code-led extension. The worklist opens the shared booking form inline with the original service fixed and today's date selected. Closing returns focus to the worklist. After confirmation the appointment summary holds focus.

### Rebooking contact history

**Thesis.** A receptionist can pick up a client’s callback from the last shift with the outcome, date and team member in view.

**Own-world.** Extend the existing worklist, white panel, forest actions and outlined fields. Use words for callback status.

**Story.** Scan the most recent contact beside the return date. Open contact history to record a contact or pick a callback date. Future callbacks stay visible in Scheduled callbacks and return to Clients due on their date.

**First viewport.** Keep the booking action beside Contact history. Add a compact list switch and put contact status within the existing return-date column. Stack row actions on narrow screens.

**Form.** Open a single inline panel with the client and service in context. Keep the form and recent history together. Return focus to the contact action or worklist heading after closing.

## Finish review

**Verdict.** Ship. The reviewer cleared both fixes after recapture. The original service appears as text with its price, and opening the form moves keyboard focus to the client-specific heading. Closing the form returns focus to the row action. Confirmation moves focus to **Next visit confirmed** and provides a link to the appointment in the diary. The scoped Impeccable detector returned `[]`.

**Layout and controls.** At 768px and 1440px the list uses the Clients table layout. At 320px and 390px each record puts client and service first, keeps last visit and return due side by side, and gives **Book next visit** the full action row. The four review widths fit the workspace. The booking form reuses outlined native fields, sage focus and wrapping controls. Phone fields use 16px text and a 44px minimum height, and the list and booking actions are at least 44px high. The owner’s optional return interval uses the existing Services dialog and a labelled number field with a hint explaining how to clear it. [Worklist source](../../src/components/DueRebookings.tsx) · [Shared booking form](../../src/components/NextVisitBooking.tsx) · [Clients navigation](../../src/pages/Customers.tsx) · [Services editor](../../src/pages/Services.tsx)

**Design comparison.** The warm gallery ground (`#f6f7f3`), flat white panels and fine leaf rules (`#e5e9e1`) follow the Flat Panel Rule. Forest (`#245849`) carries the active Clients view and primary action. Under the Semantic Colour Rule, **Due today** and the overdue count are expressed in words. The worklist inherits tabular figures for dates and overdue counts, and the booking flow uses the shared ZAR and SAST formatters. The Manrope page heading is 25px at 1440px, with DM Sans for the compact 13px list title, 19px inline booking heading, fields and supporting copy. The editor uses the shared labelled field error, and the worklist and form use the shared alert with recovery controls where available. These patterns fit the incumbent palette, type roles and product accessibility commitments. [Product](../../../PRODUCT.md) · [Root design](../../../DESIGN.md) · [Frontend design](../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json)

**Existing documentation drift.** The root design’s 245px mobile drawer description predates the shared shell documented by the frontend design. The implemented drawer caps at 300px and leaves at least 32px outside. The root sidecar’s navigation and field previews show the earlier desktop defaults. These inherited differences are outside the scope of this extension.

**Implementation verification.** The final Playwright run passed 18 cases after the review fixes. Browser coverage included booking at all four widths, fixed-service and focus assertions, service interval save and clear, checkout booking and payment regressions. Two SQL integration checks, lint and build passed. The EF model check passed, and migration `20261119115834_DueForRebooking` was applied locally. [Checkout guide](../../../backend/docs/CHECKOUT.md)

**Review captures.** Worklist at [320px](../review/due-rebooking-320.png), [390px](../review/due-rebooking-390.png), [768px](../review/due-rebooking-768.png) and [1440px](../review/due-rebooking-1440.png). Other 390px states show the [booking form](../review/due-rebooking-form-390.png), [saved visit](../review/due-rebooking-saved-390.png) and [service return interval](../review/due-rebooking-interval-390.png).

### Contact history finish

**Verdict.** Ship. The reviewer cleared the wide worklist action layout after recapture.

**Worklist and form.** **Due now** and **Scheduled callbacks** retain the shared table at 768px and 1440px. Review moved the 44px row actions side by side in worklists at least 840px wide. They stack at the 320px, 390px and 768px review widths. The date column shows **Contacted** or the callback date, with the staff member and recording date. **Contact history** opens an inline panel and focuses the client heading. Saving announces the outcome and refreshes **Previous contacts**. **Back to worklist** restores focus to the row action when available or the worklist heading when the row has moved. [Worklist source](../../src/components/DueRebookings.tsx) · [Contact panel](../../src/components/RebookingContactPanel.tsx)

**Design comparison.** The Manrope page heading and DM Sans controls sit on the existing warm ground, white panels and fine leaf rules. Outlined fields keep their sage focus, and the selected view and save action use forest. Callback status is written out, and worklist dates inherit tabular figures. The surface follows the Flat Panel, Semantic Colour and Tabular Figures rules and the product's keyboard and responsive commitments. [Product](../../../PRODUCT.md) · [Root design](../../../DESIGN.md) · [Frontend design](../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json)

**Verification.** The scoped Impeccable detector returned `[]`. All 16 Playwright cases passed, including row action layout at all four widths. Three SQL integration checks, build, lint and the EF model check passed. Migration `20261119123844_RebookingContactHistory` was applied locally.

**Review captures.** Scheduled callbacks at [320px](../review/due-rebooking-contact-scheduled-320.png), [390px](../review/due-rebooking-contact-scheduled-390.png), [768px](../review/due-rebooking-contact-scheduled-768.png) and [1440px](../review/due-rebooking-contact-scheduled-1440.png). The 390px captures also show the [callback form](../review/due-rebooking-contact-form-390.png) and [saved contact](../review/due-rebooking-contact-saved-390.png).
