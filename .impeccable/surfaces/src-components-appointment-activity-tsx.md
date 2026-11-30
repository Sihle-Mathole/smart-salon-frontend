# Appointment activity timeline

Mode **Operate**.

## Direction contract

- **Thesis.** Let the front desk answer who changed a booking and what moved from the visit itself.
- **Own world.** Keep the existing warm appointment dialog, forest actions, restrained type and fine rules.
- **Story.** Open Activity timeline from the appointment facts. Scan the latest change, its actor and time. Compare the previous and new appointment details when a booking moves. Load older entries as needed.
- **First viewport.** Keep the visit facts and diary actions in place while activity is closed. Open the timeline inline. On phones, place the previous and new details in short stacked rows.
- **Form.** Code-led extension with a compact ruled list, readable local timestamps, and clear retry and historical empty states. No concept seed.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Shipped behavior

Owners and receptionists open **Activity timeline** inside **Appointment details**, between the visit facts and visit progress. For owners it follows the **Visit notes** disclosure. The timeline starts closed and loads on demand. Entries appear newest first. **Load older activity** appends up to 20 entries using the last entry’s sequence as the cursor. If an older page fails, the visible entries stay in place and the same action can retry the request. [Appointment details](../../src/pages/Appointments.tsx) · [Activity timeline](../../src/components/AppointmentActivity.tsx) · [Activity service](../../../backend/SmartSalon.Application/Scheduling/BookingService.Activity.cs)

Each entry gives the change and recording time. Staff events show the display name saved at the time of the change, with **Salon staff** as a fallback. Client events show the channel used, such as online booking, a booking link or a waitlist offer. Booking entries show the scheduled start and stylist. Moves and stylist changes show **Previous** and **New** start slots and stylist names. The recording time and slot times use the salon’s SAST clock. [Activity timeline](../../src/components/AppointmentActivity.tsx) · [Date and time formatters](../../src/lib/format.ts)

Bookings, moves and status changes such as confirmation, cancellation, completion and no-show write append-only history in the same transaction as the appointment update. Legacy appointments start with an empty timeline and accumulate entries for changes from rollout onward. The salon-scoped activity endpoint is restricted to owners and receptionists and returns an explicit projection of event fields that excludes client identity, contact details and private visit notes. [Booking writes](../../../backend/SmartSalon.Application/Scheduling/BookingService.cs) · [Activity service](../../../backend/SmartSalon.Application/Scheduling/BookingService.Activity.cs) · [Activity endpoint](../../../backend/SmartSalon.Api/Endpoints/ManagementEndpoints.cs) · [Activity projection](../../../backend/SmartSalon.Infrastructure/Persistence/SalonRepository.cs)

## Design and finish review

The inline timeline uses the incumbent appointment dialog, shared button and error states, DM Sans body text, forest controls and focus outlines, warm ground and fine rules. The slot comparison uses two columns above 430px and stacks at 430px and below. At 320px each slot uses matching lines for the date, tabular SAST clock and stylist. The timeline region takes focus when retry or pagination starts. If focus stays there, success moves it to the first returned entry or the empty message, and failure returns it to the retry control. [Appointment details](../../src/pages/Appointments.tsx) · [Timeline styles](../../src/components/AppointmentActivity.css) · [Shared controls](../../src/components/ui.tsx) · [Frontend design guide](../../DESIGN.md)

**Verdict.** Ship. The final reviewer approved the matching slot lines and keyboard focus handoff. Chromium and WebKit each passed all five final timeline cases. Four targeted SQL cases passed, covering timeline access and history, checkout actor and idempotence, and the waitlist acceptance source on retry. Earlier runs passed ten cases per browser including private visit notes, 14 SQL cases and 17 Vitest tests. Frontend lint and the production build passed. [Browser cases](../../e2e/appointment-activity.spec.ts) · [Timeline SQL cases](../../../backend/SmartSalon.Tests/AppointmentActivityTests.cs) · [Checkout SQL cases](../../../backend/SmartSalon.Tests/CheckoutTests.cs) · [Waitlist SQL cases](../../../backend/SmartSalon.Tests/WaitlistTests.cs)

Migration `20261126061707_AppointmentActivity` was applied to the local `SmartSalon` database and preserved all 265 appointments. EF Core reported no pending model changes. [Migration](../../../backend/SmartSalon.Infrastructure/Persistence/Migrations/20261126061707_AppointmentActivity.cs)

## Review captures

Playwright produced six full-page captures of the fictional Synthetic Studio fixture at a 900px viewport height with animations disabled. The shipped timeline uses text and controls. [Capture source](../../e2e/appointment-activity.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Open timeline | [Phone](../review/appointment-activity-timeline-320.png) | [Tablet](../review/appointment-activity-timeline-768.png) | [Desktop](../review/appointment-activity-timeline-1440.png) |
| First request failed | [Phone](../review/appointment-activity-retry-320.png) | | |
| Empty history after retry | [Phone](../review/appointment-activity-empty-320.png) | | |
| Older activity appended | [Phone](../review/appointment-activity-older-320.png) | | |
