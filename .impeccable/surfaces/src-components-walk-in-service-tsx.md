# Walk-in service check-in

Mode is Operate. The dialog extends the appointment diary for owners and receptionists.

## Direction contract

**Thesis.** Confirm the service, client and earliest suitable time in one short reception workflow.

**Own-world.** Use the diary’s neutral dialog, forest action, visible selection and ruled list. Use the existing time and currency formats.

**Story.** Choose a service and a client. Compare the earliest slot for each team member, confirm the selected time and land on Waiting now.

**First viewport.** Keep the form in one column. Lead with service and client fields, followed by the time choices and a single confirm action. Wrap long labels and keep controls usable on narrow phones.

**Interaction.** Make the selected stylist and time explicit. Keep the form open when a slot goes stale and refresh the choices. Move focus to the queue heading after a successful check-in.

**Form.** Local extension using the existing diary and dialog. No concept seed or comp applies.

## Implementation

Owners and receptionists use **Add walk-in** from the diary. The single-column form uses the shared dialog, fields and buttons, with ruled radio rows for each available team member’s earliest time today in SAST. The service field shows duration and ZAR price. The phone layout wraps the selected client’s full name and mobile below the field so receptionists can distinguish clients with the same name. New client details require explicit consent. [Dialog](../../src/components/WalkInService.tsx) · [Styles](../../src/components/WalkInService.css) · [Design system](../../DESIGN.md) · [Product context](../../../PRODUCT.md)

Success shows the booking reference and moves focus to the **Waiting now** heading. A stale slot refreshes the choices while preserving the form. After an uncertain response, **Retry check-in** submits the original details and request ID. If that ID already belongs to a booking with different details, the server returns a conflict that names the saved booking reference. [Diary](../../src/pages/Appointments.tsx) · [Booking service](../../../backend/SmartSalon.Application/Scheduling/BookingService.WalkIn.cs)

## Scoped verification

The review moved from **fix** to **ship** for the two reviewed corrections. It scored the selected client details at 320px and the handling of a mismatched replay as resolved. The detector returned no findings before the fix batch.

Six walk-in browser cases passed in Chromium and six in WebKit. Five SQL Server integration cases and nine Chromium diary and report regression cases also passed. [Browser scenarios](../../e2e/walk-in-service.spec.ts) · [SQL Server scenarios](../../../backend/SmartSalon.Tests/WalkInServiceTests.cs)

| Width | Review captures |
| --- | --- |
| 320px | [Confirmation](../review/walk-in-service-confirm-320.png) · [Waiting now](../review/walk-in-service-queue-320.png) |
| 390px | [Slot conflict](../review/walk-in-service-conflict-390.png) · [No times today](../review/walk-in-service-empty-390.png) · [Retry](../review/walk-in-service-retry-390.png) |
| 768px | [Confirmation](../review/walk-in-service-confirm-768.png) · [Waiting now](../review/walk-in-service-queue-768.png) |
| 1440px | [Confirmation](../review/walk-in-service-confirm-1440.png) · [Waiting now](../review/walk-in-service-queue-1440.png) |
