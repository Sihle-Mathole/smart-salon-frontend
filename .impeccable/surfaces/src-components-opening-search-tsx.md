# Find an opening

Mode **Operate**.

## Direction contract

- **Thesis.** Let the front desk answer a client's request for the earliest suitable appointment while staying in the diary.
- **Own world.** Use the diary's off-white dialog, forest actions, fine rules and tabular times. Keep availability grouped by date in a flat list.
- **Story.** Select a service, optionally a stylist, and a date range of up to seven days. Choose a result and enter client details in the booking wizard with the service, stylist and start already filled in.
- **First viewport.** The title and search inputs lead. The earliest date appears directly below the search action. On phones the labelled controls stack and the results stay in the same scrollable dialog.
- **Form.** Local diary extension. The same search opens from Booking capacity with the selected week and service. Each result names the stylist and start time.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Search and availability

Owners and receptionists open **Find an opening** from the diary. The search starts on the selected diary date if it falls within the booking horizon and on today otherwise. Choose an active service and either **Any stylist** or an active stylist who provides that service. The service field shows the appointment duration. [Diary](../../src/pages/Appointments.tsx) · [Opening finder](../../src/components/OpeningSearch.tsx)

In **Team → Weekly coverage → Booking capacity**, the finder carries over the selected service and the part of the selected week that falls between today and 90 days ahead, inclusive. If the week falls entirely outside that window, the link gives way to a booking horizon message. The **From** and **Through** fields allow up to seven calendar days, inclusive, within the same horizon. Inline feedback identifies the field to correct when a date is missing, outside the horizon, out of order or makes the range too long. Dates and times use South Africa Standard Time (SAST). [Booking capacity](../../src/components/WeeklyCoverage.tsx) · [Opening finder](../../src/components/OpeningSearch.tsx)

The finder and single-day booking availability share the server slot calculation. It checks future starts on 15-minute boundaries, service duration, active and eligible stylists, salon hours and dated exceptions, stylist shifts and dated overrides, breaks, time off and overlapping appointments. Results start with the earliest date and start time, with a row for each available stylist at a given time. Each date shows up to four rows initially. **Show more times** expands that date in place. An empty result suggests different dates and, when a stylist was selected, **Any stylist**. [Slot calculation](../../../backend/SmartSalon.Application/Scheduling/BookingService.cs) · [Scheduling rules](../../../backend/SmartSalon.Domain/Scheduling/ScheduleRules.cs) · [Opening finder](../../src/components/OpeningSearch.tsx)

## Booking handoff and layout

Choosing a row opens **Client details** in **New appointment**. The wizard preselects the service, stylist, date and time, displays them in the summary and moves keyboard focus to the **Client details** heading. The server rechecks availability when the appointment is submitted. If the slot has been taken, the wizard clears the stale time, shows the conflict and returns focus to the time step while it refreshes availability. If the selected service or stylist is no longer available when the wizard loads, **Choose a service** restarts the choice. After a successful booking, the diary moves to the appointment date. Closing the flow returns focus to **Find an opening** in the diary. [Booking wizard](../../src/pages/Booking.tsx) · [Diary](../../src/pages/Appointments.tsx)

The finder uses the diary's off-white dialog, forest search action, fine dividers and tabular start times. The dialog caps at 640px and scrolls with the controls and results in one surface. Filters sit in two columns above 540px and stack at 540px or narrower. Fields, buttons, result rows and date expansion controls have a minimum height of 44px and visible keyboard focus. [Local styles](../../src/components/OpeningSearch.css) · [Frontend design guide](../../DESIGN.md)

## Finish review

**Verdict.** Ship. The initial review found the typography, material treatment and handoff from search to booking matched the direction contract. The final review approved the date-field feedback and booking horizon fixes.

**Verification.** The Impeccable detector returned `[]` for the finder TSX and CSS before review. All 26 targeted SQL-backed tests passed after correcting the test fixture date. The EF model check found no pending changes. Frontend lint and the production build passed. Chromium passed 21 mock cases. WebKit passed 20 related cases before the fixes and all seven focused cases in the final rerun. An isolated live public-booking smoke test and a live check of the owner openings endpoint also passed. [Browser cases](../../e2e/opening-search.spec.ts) · [SQL-backed scheduling cases](../../../backend/SmartSalon.Tests/StaffShiftAdjustmentTests.cs)

## Review captures

Playwright generated these 11 full-page captures from the fictional Example Studio fixture. Each viewport was 900px tall. [Capture source](../../e2e/opening-search.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Search results | [Phone](../review/opening-search-results-320.png) | [Tablet](../review/opening-search-results-768.png) | [Desktop](../review/opening-search-results-1440.png) |
| Prefilled client details | [Phone](../review/opening-search-booking-320.png) | [Tablet](../review/opening-search-booking-768.png) | [Desktop](../review/opening-search-booking-1440.png) |

- [No matching openings](../review/opening-search-empty-320.png)
- [Stale opening conflict](../review/opening-search-conflict-320.png)
- [Booking capacity entry](../review/opening-search-capacity-entry-320.png)
- [Invalid date range](../review/opening-search-invalid-range-320.png)
- [Booking horizon message](../review/opening-search-capacity-limit-320.png)
