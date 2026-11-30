# Staff time-off requests

Mode **Operate**.

## Direction contract

- **Thesis.** Give staff and owners a shared record of each request, with scheduling impact visible at the point of decision.
- **Own world.** Use the Team workspace’s pale ground, flat panels, labelled fields, and forest actions. Keep status labels readable as text.
- **Story.** A stylist submits or withdraws their request. An owner checks affected bookings, assigns same-time cover where available, then approves or declines with coverage gaps in view.
- **First viewport.** The stylist sees the request form and its private note field. Owners see pending requests in Team with an inline review action on each row.
- **Form.** Local workspace extension. Find cover expands directly beneath one affected booking, with a labelled stylist selector and explicit confirmation. The appointment link stays available, and coverage gaps use the same local time labels as Weekly coverage.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Request and review

Stylists open **My time off** at `/app/time-off`, enter a future start and later end in SAST, and can add a private note visible to them and the salon owner. **Send request** adds a **Pending** record to **My requests**. The time stays bookable while the request is pending, and the stylist can withdraw it until the owner makes a decision. [Stylist navigation](../../src/components/Layout.tsx) · [Request and review](../../src/pages/TimeOffRequests.tsx)

Owners open **Team → Time-off requests** at `/app/staff?view=time-off` and select **Review request**. The inline review lists conflicting appointments and new coverage gaps by date and service or salon staffing. Conflicts block approval. New gaps are advisory and help owners arrange cover. Approval blocks the requested time, and approval or decline moves the request into **Resolved requests**. Submission, withdrawal and owner decisions show a status message and move focus to it. [Team navigation](../../src/pages/Staff.tsx) · [Weekly coverage](src-components-weekly-coverage-tsx.md)

## Find cover

**Find cover** opens a panel beneath the affected appointment. The owner selects an **Available stylist** and confirms with **Assign cover**. The reassignment keeps the client's booked time and price. Stylist-change emails follow the salon's notification settings. A successful assignment removes the conflict, refreshes the review and focuses the confirmation, which names the stylist and client and gives the appointment time. The owner approves time off separately once all conflicts are clear. [Owner review and cover controls](../../src/pages/TimeOffRequests.tsx) · [Appointment scheduling](../../../backend/SmartSalon.Application/Scheduling/BookingService.cs)

The server checks availability for the full booked interval, including any portion outside the requested leave. It checks service eligibility, opening hours, shifts and breaks, time off and overlapping appointments. On save, the server rechecks that the request can still be approved, the appointment still conflicts at the recorded start and end, and the replacement is still available. The reassignment runs in a salon transaction. [Request validation](../../../backend/SmartSalon.Application/Management/ManagementTimeOffRequests.cs) · [Availability rules](../../../backend/SmartSalon.Application/Scheduling/BookingService.cs)

If the selected stylist becomes unavailable, the panel shows the error and disables assignment. **Check cover again** clears the selection, moves focus to the cover panel and reloads the options. If no stylist can cover the time, the underlined appointment link opens the diary entry in a new tab so the owner can reschedule or cancel. **Refresh review** picks up those diary changes. [Cover recovery](../../src/pages/TimeOffRequests.tsx) · [Appointment links](../../src/components/AffectedAppointments.tsx)

## Layout and system fit

The surface uses the existing white panels, fine rules, forest focus outlines, 14px section headings and tabular times. Form fields, buttons and the history expander have a 44px minimum height. At 1440px, the stylist’s form and history sit side by side. At 768px, the panels stack beside the navigation rail, with the date fields still paired. At 320px, the date fields stack, the Team tabs wrap, and the review stays in the page flow. The width checks found no horizontal page overflow. [Frontend design guide](../../DESIGN.md) · [Surface styles](../../src/pages/TimeOffRequests.css)

The cover panel uses the workspace background and keeps the appointment and its action together. The selector and buttons have a 44px minimum height. The cover controls wrap at 320px and fit in one row at 768px and 1440px. The cover toggle exposes its expanded state, and the panel has a visible forest outline when it receives focus after a recheck. [Surface styles](../../src/pages/TimeOffRequests.css)

## Finish review

### Find cover

**Verdict.** Ship. The finish reviewer checked all 11 captures across 320px, 768px and 1440px and found no material fixes. The Impeccable detector returned `[]`.

**Verification.** All 11 time-off request cases passed in both Chromium and WebKit, covering assignment and approval gating at three widths, plus recovery when availability changes. Frontend build, lint and unit tests passed. All three targeted SQL-backed time-off tests passed. The cover case verifies the original booked duration and price after a service update, conflicts that overlap only part of the appointment, concurrent saves, role and salon access, and the stylist-change email. EF reported no schema changes. [Browser cases](../../e2e/time-off-requests.spec.ts) · [Backend coverage test](../../../backend/SmartSalon.Tests/TimeOffRequestTests.cs#L84)

The full-page captures use Playwright’s fictional Example Studio fixture at a viewport height of 900px. [Capture fixture](../../e2e/time-off-requests.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Conflict with cover options closed | [320px](../review/time-off-requests-cover-closed-320.png) | [768px](../review/time-off-requests-cover-closed-768.png) | [1440px](../review/time-off-requests-cover-closed-1440.png) |
| Available stylist selected | [320px](../review/time-off-requests-cover-ready-320.png) | [768px](../review/time-off-requests-cover-ready-768.png) | [1440px](../review/time-off-requests-cover-ready-1440.png) |
| Cover assigned | [320px](../review/time-off-requests-cover-assigned-320.png) | [768px](../review/time-off-requests-cover-assigned-768.png) | [1440px](../review/time-off-requests-cover-assigned-1440.png) |
| Selected stylist no longer available | [320px](../review/time-off-requests-cover-stale-320.png) | — | — |
| No stylists available | [320px](../review/time-off-requests-cover-empty-320.png) | — | — |

### Original request and review

**Verdict.** Ship. The reviewer confirmed the persistent underline on owner conflict links at rest at 320px, 768px and 1440px. The initial detector advisories were addressed with the documented 14px size and green token.

**Verification.** Sixteen targeted backend tests passed, including SQL-backed cases. Eighteen cases passed in each of Chromium and WebKit across time-off requests, Weekly coverage and shift adjustment regressions. The seven time-off request cases passed again in each browser after the link fix. Frontend lint and build passed. EF reported no pending model changes. Applying the additive migration `20261124115850_StaffTimeOffRequests` locally preserved all 264 appointments. [Browser cases](../../e2e/time-off-requests.spec.ts) · [Backend tests](../../../backend/SmartSalon.Tests/TimeOffRequestTests.cs) · [Migration](../../../backend/SmartSalon.Infrastructure/Persistence/Migrations/20261124115850_StaffTimeOffRequests.cs)

The full-page captures use Playwright’s fictional Example Studio fixture at a viewport height of 900px. [Capture fixture](../../e2e/time-off-requests.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Stylist request form | [320px](../review/time-off-requests-stylist-form-320.png) | [768px](../review/time-off-requests-stylist-form-768.png) | [1440px](../review/time-off-requests-stylist-form-1440.png) |
| Stylist pending request | [320px](../review/time-off-requests-stylist-pending-320.png) | [768px](../review/time-off-requests-stylist-pending-768.png) | [1440px](../review/time-off-requests-stylist-pending-1440.png) |
| Owner review with a conflict | [320px](../review/time-off-requests-owner-conflict-320.png) | [768px](../review/time-off-requests-owner-conflict-768.png) | [1440px](../review/time-off-requests-owner-conflict-1440.png) |
| Owner review ready for approval | [320px](../review/time-off-requests-owner-ready-320.png) | [768px](../review/time-off-requests-owner-ready-768.png) | [1440px](../review/time-off-requests-owner-ready-1440.png) |
| Owner approval and resolved history | [320px](../review/time-off-requests-owner-approved-320.png) | [768px](../review/time-off-requests-owner-approved-768.png) | [1440px](../review/time-off-requests-owner-approved-1440.png) |
