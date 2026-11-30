# One-off salon opening hours

Mode **Operate**.

## Direction contract

- **Thesis.** Record an opening or closure for one date in the existing Opening hours panel.
- **Own world.** Reuse the staff shift editor’s warm surface, fine dividers, compact labels and forest action.
- **Story.** Compare usual hours with any saved change. Choose adjusted hours or a full closure. Resolve affected appointments through direct links that preserve the draft.
- **First viewport.** Date, usual hours and opening choice come first. The action footer stays in reach while appointments or saved dates scroll above it.
- **Form.** Local extension of Settings using the shared schedule dialog pattern. The public page shows upcoming changes and the booking step explains the selected date.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Editing a date

In Settings, owners open **Adjust hours for a date** from **Opening hours**. The date defaults to today. **Usual hours** shows the weekly schedule, and **Saved for this date** appears when the date already has an adjustment. **Open with these hours** shows labelled **Opens** and **Closes** inputs and requires a closing time later than opening. **Closed all day** hides the time inputs. When opening a normally closed day, the editor points owners to Team to add staff shifts. All times are SAST. [Settings](../../src/pages/Settings.tsx) · [Salon hours editor](../../src/components/SalonHoursAdjustments.tsx)

**Save hours** confirms the selected date in a status message. **Upcoming changes** lists saved dates and their hours or closure. Selecting a row reopens that date. **Restore usual hours** removes the adjustment, confirms the restore and returns keyboard focus to the date field. Closing the dialog returns focus to the Settings trigger. [Salon hours editor](../../src/components/SalonHoursAdjustments.tsx) · [Browser cases](../../e2e/salon-hours-adjustments.spec.ts)

If a save or restore would put a pending or confirmed appointment outside the proposed hours, the editor displays an alert and shows the affected client, service, time and booking reference. Each appointment opens in a new tab so the owner can reschedule or cancel the visit and return to the draft. [Affected appointment links](../../src/components/AffectedAppointments.tsx) · [Scheduling rules](../../../backend/SmartSalon.Application/Management/ManagementSalonHours.cs)

## Layout and public booking

The shared schedule dialog uses a warm surface, fine dividers, compact labels, tabular times and a forest **Save hours** button. It caps at 610px. At 320px, the native opening and closing inputs stay side by side and the fields and action buttons keep 44px targets. Feedback scrolls into view within the dialog above the sticky footer. The selected upcoming date uses a pale fill and an accessible pressed state. [Shared schedule styles](../../src/components/StaffShiftAdjustments.css) · [Frontend design guide](../../DESIGN.md)

The public salon page lists **Upcoming changes** below **Regular opening hours** when dated changes exist. At 320px, dates wrap beside the hours or **Closed** label. The booking step shows special hours for the selected date or explains that the salon is closed and directs the customer to choose a different date. [Public booking](../../src/pages/Booking.tsx) · [Public hours styles](../../src/styles.css)

## Finish review

**Verdict.** Pass. Ship the reviewed salon hours fixes. At 320 × 640, the save and restore confirmations, conflict alert and first affected appointment link are visible above the sticky footer. The public **Upcoming changes** rows measure 5.02:1 contrast. [Short-viewport browser cases](../../e2e/salon-hours-adjustments.spec.ts) · [Public hours styles](../../src/styles.css)

**Verification.** Impeccable returned `[]` for the changed TSX. The run passed 61 targeted backend tests and 12 browser cases each in Chromium and WebKit. Frontend lint, the production build and the EF model check passed. The additive local migration `20261124082914_SalonHoursAdjustments` was verified with all 264 existing appointments preserved. [Browser cases](../../e2e/salon-hours-adjustments.spec.ts) · [Salon hours backend tests](../../../backend/SmartSalon.Tests/SalonHoursAdjustmentTests.cs) · [Migration source](../../../backend/SmartSalon.Infrastructure/Persistence/Migrations/20261124082914_SalonHoursAdjustments.cs)

**Existing design drift.** The root guide records a 245px mobile navigation drawer. The frontend guide and runtime describe a 300px cap that leaves at least 32px of the viewport outside the drawer. [Staff shift brief](src-components-staff-shift-adjustments-tsx.md#finish-review) · [Root design guide](../../../DESIGN.md#layout) · [Frontend design guide](../../DESIGN.md#layout)

## Review captures

Playwright fixtures supply fictional salon and appointment data. The detail captures show the dialog or the public hours block. Context captures show the full Settings or public page. Dimensions describe the browser viewport. [Capture source](../../e2e/salon-hours-adjustments.spec.ts)

| State | Detail | Page context |
| --- | --- | --- |
| Editor at 320 × 640 | [Dialog](../review/salon-hours-editor-320.png) | [Settings](../review/salon-hours-editor-320-context.png) |
| Editor at 768 × 900 | [Dialog](../review/salon-hours-editor-768.png) | [Settings](../review/salon-hours-editor-768-context.png) |
| Editor at 1440 × 900 | [Dialog](../review/salon-hours-editor-1440.png) | [Settings](../review/salon-hours-editor-1440-context.png) |
| Saved at 320 × 640 | [Dialog](../review/salon-hours-saved-320.png) | [Settings](../review/salon-hours-saved-320-context.png) |
| Saved at 768 × 900 | [Dialog](../review/salon-hours-saved-768.png) | [Settings](../review/salon-hours-saved-768-context.png) |
| Saved at 1440 × 900 | [Dialog](../review/salon-hours-saved-1440.png) | [Settings](../review/salon-hours-saved-1440-context.png) |
| Closure conflict at 390 × 900 | [Dialog](../review/salon-hours-conflict-390.png) | [Settings](../review/salon-hours-conflict-390-context.png) |
| Shortened hours conflict at 320 × 640 | [Dialog](../review/salon-hours-short-conflict-320.png) | [Settings](../review/salon-hours-short-conflict-320-context.png) |
| Public hours at 320 × 820 | [Hours](../review/salon-hours-public-320.png) | [Salon page](../review/salon-hours-public-320-context.png) |

