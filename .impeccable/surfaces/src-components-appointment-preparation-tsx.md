# Appointment preparation instructions

Mode **Operate**.

## Direction contract

- **Thesis.** Let the salon write its preparation instructions once and give clients a chance to act on them before the visit.
- **Own world.** Use the incumbent service editor, warm public booking ground, forest text, Manrope labels, and fine dividers.
- **Story.** An owner writes an optional preparation note below the service description. A client reads it in the details step before requesting a booking, then sees the booked text in the confirmation and appointment emails.
- **First viewport.** Keep the editor field and helper together. Place the preparation message before contact fields and after the appointment facts on the confirmation page.
- **Form.** Local code-led extension of existing forms and booking. Use a multiline field and compact text with line breaks preserved. Empty notes take up zero space. No concept seed.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Shipped behavior

Owners can save or clear **Preparation instructions (optional)** below **Description** in the service editor. The multiline field accepts up to 500 characters. Its helper reads “Clients see this when booking and in appointment emails. Changes apply to new bookings.” The shared form field associates the label, helper and validation feedback with the textarea. [Service editor](../../src/pages/Services.tsx) · [Shared form field](../../src/components/ui.tsx)

**Before your appointment** appears before the contact fields in booking and after the appointment facts on the request confirmation page. The section displays the note as plain text, preserves line breaks and wraps long words. With an empty note, the section and its dividers are omitted. The confirmation page places **Awaiting the salon's confirmation.** above the booking reference so the client sees the status before the appointment facts. [Booking flow](../../src/pages/Booking.tsx) · [Preparation section](../../src/components/AppointmentPreparation.tsx) · [Preparation styles](../../src/components/AppointmentPreparation.css)

Each new booking saves a copy of the service instructions. Editing or clearing the service applies to future bookings, and existing bookings keep their saved copy. Public service data is scoped to the salon. Under the salon’s existing notification settings, request, confirmation, reminder, reschedule and stylist-change emails include the saved instructions when present. Cancellation emails omit them. The SQL-backed notification test covers cross-salon isolation, the saved copy after clearing the service, legacy service updates that omit the field, and escaped text in HTML email. [Booking service](../../../backend/SmartSalon.Application/Scheduling/BookingService.cs) · [Public service data](../../../backend/SmartSalon.Infrastructure/Persistence/SalonRepository.cs) · [Appointment emails](../../../backend/SmartSalon.Application/Notifications/AppointmentNotifications.cs) · [SQL-backed notification tests](../../../backend/SmartSalon.Tests/AppointmentNotificationTests.cs)

## Design and finish review

The editor uses the incumbent modal and outlined textarea. The booking section uses the existing warm ground, fine leaf rules and a forest Manrope heading with DM Sans body text. It follows the booking page’s existing responsive layout. [Service editor](../../src/pages/Services.tsx) · [Preparation styles](../../src/components/AppointmentPreparation.css) · [Frontend design guide](../../DESIGN.md)

**Verdict.** Ship. The final review approved moving the pending status above the booking reference. Chromium and WebKit each passed all three final preparation cases at 320px, 768px and 1440px. The browser cases cover save, placement, preserved line breaks, and clearing with omission at 320px. Earlier runs passed eight Chromium cases including next available dates, and seven WebKit cases including the service product editor. Seventeen Vitest tests and seven SQL-backed tests passed. Frontend lint and the production build passed. [Browser cases](../../e2e/appointment-preparation.spec.ts) · [SQL-backed notification tests](../../../backend/SmartSalon.Tests/AppointmentNotificationTests.cs)

Migration `20261125124210_AppointmentPreparationInstructions` was applied to the local `SmartSalon` database. All 265 appointments and seven services were preserved. EF Core reported no pending model changes. [Migration](../../../backend/SmartSalon.Infrastructure/Persistence/Migrations/20261125124210_AppointmentPreparationInstructions.cs)

**Existing design guide discrepancy.** The root guide describes a 245px mobile navigation drawer. The frontend guide and active drawer styles use a 300px cap that leaves at least 32px outside the drawer. [Root design guide](../../../DESIGN.md#layout) · [Frontend design guide](../../DESIGN.md#layout) · [Runtime styles](../../src/styles.css)

## Review captures

Playwright produced nine full-page captures from the fictional Synthetic Studio fixture at a 900px viewport height. The feature ships as text and controls. [Capture source](../../e2e/appointment-preparation.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Service editor | [Phone](../review/appointment-preparation-editor-320.png) | [Tablet](../review/appointment-preparation-editor-768.png) | [Desktop](../review/appointment-preparation-editor-1440.png) |
| Booking details | [Phone](../review/appointment-preparation-details-320.png) | [Tablet](../review/appointment-preparation-details-768.png) | [Desktop](../review/appointment-preparation-details-1440.png) |
| Request confirmation | [Phone](../review/appointment-preparation-confirmation-320.png) | [Tablet](../review/appointment-preparation-confirmation-768.png) | [Desktop](../review/appointment-preparation-confirmation-1440.png) |
