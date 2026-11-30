# Recurring appointments

Mode **Operate**. An extension of the existing salon booking dialog.

## Direction contract

**Thesis**  
Review the real dates and resolve conflicts before confirming a group of visits.

**Owner**  
Owners and receptionists work in the existing Appointments and Calendar booking dialog.

**First viewport**  
The time step adds an opt-in repeat control. The review step opens with service, specialist, SAST, and a status count above the visit list.

**Interaction**  
Change a visit in place. Keep the other dates in view while selecting a new date and time. Recheck before proceeding and return to review if the diary changes during save.

**Materials**  
Keep existing type, spacing, ruled lists, native date and select fields, and primary and secondary buttons. Use explicit text to mark unavailable visits.

**Responsive behavior**  
Use the full dialog width for review and wrap the stepper on small phones. Stack the repeat controls on narrow screens and retain 44px touch targets for date changes.

## Implementation and finish review

Owners and receptionists opt in from **New appointment** in Appointments or Calendar. The wizard requires a specialist and a first slot, then offers weekly, two-weekly or four-weekly repeats for 2–12 visits within the 90-day diary window. The full-width review shows the service, specialist, SAST, availability count and a numbered list of dates. It uses the existing Manrope headings, DM Sans controls, forest primary action, native fields and fine dividers. Conflict text names unavailable visits, and repeat controls stack at 430px and below. [Repeat controls and review](../../src/components/RecurringBooking.tsx) · [Booking wizard](../../src/pages/Booking.tsx) · [Scoped styles](../../src/styles.css)

Any visit can be changed in place. The finish review confirmed that replacing visit 1 keeps the other reviewed dates and times intact, rechecks availability and returns focus to the row action. The expanded button shows **Close** and is announced as **Close editor for visit 1** or the corresponding visit number. Client details become available once all visits pass the diary check. If availability changes during confirmation, the wizard returns to review with the entered client details. A successful save announces the count and opens the diary on the first booked date. [Diary integration](../../src/pages/Appointments.tsx) · [Recurring appointments guide](../../../backend/docs/RECURRING_APPOINTMENTS.md)

The finish reviewer marked both findings resolved and approved shipping. Chromium and WebKit each passed the recurring booking flow at 320, 390, 768 and 1440px. Six Chromium appointment outcome regression cases and 17 unit tests also passed, along with lint, the production build and the targeted Impeccable detector. [Browser regression](../../e2e/recurring-booking.spec.ts)

Representative captures span the four tested widths and show the flow before and after replacement. [Repeat options at 390px](../review/recurring-options-390.png) · [Conflict review at 1440px](../review/recurring-conflict-1440.png) · [Inline replacement at 320px](../review/recurring-replacement-320.png) · [Client details at 768px](../review/recurring-details-768.png) · [First visit replaced at 390px](../review/recurring-first-replaced-390.png)
