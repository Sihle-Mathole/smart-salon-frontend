# Same-day walk-in queue

Mode: Operate

Reception records walk-ins who are willing to wait, checks how long they have been here, and confirms a compatible opening. This extends the appointments diary and follows the existing attendance panel, booking dialog, typography, and color tokens.

## Direction contract

Show today's walk-ins in arrival order. Put the client, service, stylist preference, arrival, and elapsed wait together. Give the first compatible client in line a clear booking action. Reuse the walk-in form, prompt for the stylist preference when joining, and confirm a concrete opening before moving the client into the checked-in list. Keep the original arrival visible there.

Verify join, matching, booking, departure, and stale openings. At narrow widths, let the rows and their actions wrap without horizontal scrolling. Restore focus to the relevant queue heading or surviving trigger after a dialog closes.

## Implementation

Owners and receptionists find **Walk-ins waiting for a slot** below **Clients waiting now** in **Appointments → Waiting now**. The panels use the same white surface and fine row dividers. The queue groups client, service, preferred stylist, SAST arrival and elapsed wait in arrival order and refreshes every 15 seconds. The first compatible arrival has a **First match** label and a forest **Book opening** button. Phone layouts wrap the action group below the row details. [Appointments](../../src/pages/Appointments.tsx) · [Queue](../../src/components/WalkInQueue.tsx) · [Queue styles](../../src/components/WalkInQueue.css) · [Attendance styles](../../src/components/VisitAttendance.css)

**Join queue** uses the single-column **Add walk-in** dialog. Select an existing client or enter a new client's details and record their consent for the walk-in. The stylist choice defaults to **Any qualified stylist**. If the preferred stylist becomes unavailable, the form keeps the client details and asks reception to choose another stylist or **Any qualified stylist**. Saving moves focus to the queue heading. [Walk-in form](../../src/components/WalkInService.tsx) · [Walk-in dialog styles](../../src/components/WalkInService.css)

**Book opening** shows the client, service, stylist and SAST start in the shared 520 px dialog, which narrows to fit phones. **Book and check in** moves the client to **Clients waiting now**, preserves the original arrival, shows the booking reference and focuses that panel's heading. If the opening changes, the queue refreshes and the dialog offers **Back to queue**. **Left without service** asks for confirmation before removing the entry and focusing the queue heading. On cancellation or after a stale opening, focus returns to the surviving trigger or the queue heading. [Queue actions](../../src/components/WalkInQueue.tsx) · [Checked-in list](../../src/components/VisitAttendance.tsx) · [Queue booking service](../../../backend/SmartSalon.Application/Scheduling/BookingService.WalkInQueue.cs)

## Scoped verification

**Ship.** The reviewer marked all three corrections resolved. The new-client form uses consent copy specific to the walk-in. The unavailable-stylist state preserves entered details and explains how to proceed. The book and departure confirmations share the 520 px walk-in dialog at tablet and desktop widths. The queue and dialog follow the existing forest actions, fine rules and visible focus styles. [Frontend design system](../../DESIGN.md) · [Root design system](../../../DESIGN.md) · [Product context](../../../PRODUCT.md)

Sixteen Chromium cases passed across the queue, attendance and immediate walk-in flows. All six queue cases passed in WebKit. [Queue browser scenarios](../../e2e/walk-in-queue.spec.ts)

| Width | Review captures |
| --- | --- |
| 320 px | [Join](../review/walk-in-queue-join-320.png) · [First match](../review/walk-in-queue-match-320.png) · [Confirm booking](../review/walk-in-queue-confirm-320.png) |
| 390 px | [Unavailable stylist](../review/walk-in-queue-staff-conflict-390.png) · [Stale opening](../review/walk-in-queue-conflict-390.png) · [Confirm departure](../review/walk-in-queue-leave-390.png) |
| 768 px | [Join](../review/walk-in-queue-join-768.png) · [First match](../review/walk-in-queue-match-768.png) · [Confirm booking](../review/walk-in-queue-confirm-768.png) |
| 1440 px | [Join](../review/walk-in-queue-join-1440.png) · [First match](../review/walk-in-queue-match-1440.png) · [Confirm booking](../review/walk-in-queue-confirm-1440.png) |
