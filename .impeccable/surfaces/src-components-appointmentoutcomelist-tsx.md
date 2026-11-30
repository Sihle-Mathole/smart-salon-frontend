# Appointments that need an outcome

Mode is Operate. Reception and owners review ended appointments as part of closing the diary.

## Direction contract

- Place **Needs outcome** beside **By date** in the Appointments list.
- Use the established diary panel and responsive table, with the scheduled end in SAST visible across dates.
- Put the oldest unresolved visits first and use one explicit **Review** action per row.
- Use the existing appointment details and checkout flow. Restore focus to the row or list when detail closes.
- Keep empty, loading and retry states in the worklist.

## Implementation

- Owners and receptionists switch between **By date** and **Needs outcome** in Appointments. The worklist shows ended Pending and Confirmed visits across dates, oldest first, and **Show more appointments** loads the next page.
- The worklist inherits the diary panel, table, status badges and secondary buttons. At a panel width of 660 px or less, rows become labelled two-column records with the client and service spanning both columns. Long content wraps, SAST times use tabular figures, and the view switch and worklist buttons have a 44 px minimum height.
- **Review** opens the existing appointment details with an explicit outcome choice. Closing details returns focus to **Review** when the row remains or to the worklist heading when it has been removed. Completed visits can continue to checkout. [Staff workflow](../../../backend/docs/CHECKOUT.md#review-ended-appointments)

## Review evidence

**Disposition** — Ship. The review identified zero material fixes, and the detector returned `[]`. The worklist uses existing interface assets and adds no shipping raster assets.

- Populated worklist at [320 px](../review/appointment-outcomes-worklist-320.png), [390 px](../review/appointment-outcomes-worklist-390.png), [768 px](../review/appointment-outcomes-worklist-768.png) and [1440 px](../review/appointment-outcomes-worklist-1440.png).
- Phone captures of the [completed appointment](../review/appointment-outcomes-completed-390.png), [empty worklist](../review/appointment-outcomes-empty-390.png) and [retry state](../review/appointment-outcomes-error-390.png).
- The browser regression run passed 20 checks. The final worklist run passed six checks covering the four widths, no-show and retry behavior, the empty state and stylist access. The frontend unit suite passed 17 tests. Lint and the production build passed.
- All 32 existing SQL regression tests passed. The new worklist test passed on rerun after its decoder was updated to read the API's string status values. EF reported no pending model changes.
