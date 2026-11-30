# Appointment attendance

Mode **Operate**. An extension of the appointment diary and its details dialog.

## Direction contract

Use the diary's existing view switch to open **Waiting now**. A single list puts the earliest arrival first and keeps the client, service, stylist and elapsed wait together. The review button opens the existing appointment details.

In the diary and calendar, the status label shows when a booked client is waiting or in service. Appointment details show the arrival and actual service start time alongside the booking details. Place the next applicable action above the outcome and checkout controls. Keep tab order and focus predictable when an action removes a row from the list.

Use the existing warm workspace, forest actions and amber waiting badge. On a phone, wrap long names and place the action below the entry details.

## Implementation

- Owners and receptionists check in open visits scheduled for the current SAST date from Appointment details. Front desk staff or the assigned stylist can record the actual service start after arrival. The existing completion workflow then allows completion before the scheduled end. [Appointment details](../../src/pages/Appointments.tsx)
- **Waiting now** shows the salon queue to owners and receptionists and assigned visits to each stylist. It sorts by recorded arrival, refreshes every 15 seconds, and shows elapsed wait. Starting service removes the visit from the queue. Closing details returns focus to the Review button or to the queue heading when the row is gone. [Attendance components](../../src/components/VisitAttendance.tsx) · [Responsive styles](../../src/components/VisitAttendance.css)

## Finish verification

**Ship.** Both findings from the scoped review were resolved. The details dialog shows one active status, **In service**, with a clear **Complete appointment** action. Rescheduling is hidden once service starts.

Four Playwright scenarios passed in both Chromium and WebKit. The arrival-to-completion flow ran at 320, 768 and 1440 px. The retry and empty-state scenario ran at 390 px. The 11 prior front desk browser regressions, 17 frontend unit tests and 37 backend tests also passed. [Attendance scenarios](../../e2e/appointment-attendance.spec.ts)

- [Owner check-in at 1440 px](../review/attendance-check-in-1440.png) · [Arrival order at 320 px](../review/attendance-queue-320.png) · [Front desk completion at 768 px](../review/attendance-frontdesk-service-768.png)
- [Retry at 390 px](../review/attendance-error-390.png) · [Empty queue at 390 px](../review/attendance-empty-390.png)
