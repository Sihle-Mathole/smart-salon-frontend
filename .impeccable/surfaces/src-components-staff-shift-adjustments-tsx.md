# One-off staff shifts

Mode **Operate**. Owners open **Adjust hours for a date** from a team member's card to set a shift for today or a future date. The dialog identifies the team member and uses SAST. [Team integration](../../src/pages/Staff.tsx) · [Shift editor](../../src/components/StaffShiftAdjustments.tsx)

## Editing a date

The date comes first, followed by usual hours, salon hours and any saved hours for that date. For a new adjustment on a usual day off, the editor defaults to the salon's opening and closing times. On a closed day, the dialog shows **Closed**. Shift and optional break times each have a labelled pair of native inputs. The shift must fit within salon hours, and a break requires both times within the shift.

After **Save shift**, the date appears in **Upcoming adjustments**, where owners can reopen it by date and time. **Restore usual hours** removes the saved adjustment for the selected date and returns focus to the date field. A status message confirms either action. Closing the dialog returns focus to the Team card action.

If a save or restore would put an existing pending or confirmed appointment outside the effective hours, the dialog lists the affected client, service, time and booking reference. Each link opens the affected appointment in a new tab and leaves the draft in place. [Scheduling rules for adjustments](../../../backend/SmartSalon.Application/Management/ManagementShiftAdjustments.cs)

## Layout and system fit

The editor uses the shared Radix dialog, labelled fields and buttons. A Manrope heading, DM Sans control text, fine rules, tabular ranges and a forest primary button carry the existing visual system into the editor. The selected upcoming date has a pale fill and an accessible pressed state. Both pairs of time fields stay side by side at 320px, with 44px targets. The dialog caps its width at 610px and scrolls its content above a pinned action footer. [Shared components](../../src/components/ui.tsx) · [Shift editor styles](../../src/components/StaffShiftAdjustments.css) · [Shared styles](../../src/styles.css)

## Finish review

**Verdict.** Ship for the Team extension. The reviewer confirmed both fixes. The footer fully exposes **Save shift** and **Restore usual hours** at 320 × 640, and the first upcoming date is visible at 320 × 900. While a restore is pending, its button reads **Restoring…** and the disabled save button retains **Save shift**.

**Verification.** Six browser cases passed in each of Chromium and WebKit. Coverage includes a regular day off, saving and reopening, restoring, short-viewport actions, conflicts, invalid breaks, closed days, role visibility and focus restoration. The SQL-backed run passed 37 tests. Frontend lint and the production build passed. [Browser cases](../../e2e/staff-shift-adjustments.spec.ts) · [Shift adjustment tests](../../../backend/SmartSalon.Tests/StaffShiftAdjustmentTests.cs)

**Scope evidence.** The root design guide still records a 245px mobile navigation drawer. The frontend guide and runtime stylesheet describe the current 300px cap with at least 32px of viewport left outside the drawer. [Root design guide](../../../DESIGN.md#layout) · [Frontend design guide](../../DESIGN.md#layout) · [Runtime styles](../../src/styles.css)

The captures use fictional salon and client data. Sizes below refer to the browser viewport.

| State | Dialog | Team page context |
| --- | --- | --- |
| Editor at 320 × 900 | [Dialog](../review/one-off-shifts-editor-320.png) | [Context](../review/one-off-shifts-editor-320-context.png) |
| Editor at 768 × 900 | [Dialog](../review/one-off-shifts-editor-768.png) | [Context](../review/one-off-shifts-editor-768-context.png) |
| Editor at 1440 × 900 | [Dialog](../review/one-off-shifts-editor-1440.png) | [Context](../review/one-off-shifts-editor-1440-context.png) |
| Saved at 320 × 900 | [Dialog](../review/one-off-shifts-saved-320.png) | [Context](../review/one-off-shifts-saved-320-context.png) |
| Saved at 768 × 900 | [Dialog](../review/one-off-shifts-saved-768.png) | [Context](../review/one-off-shifts-saved-768-context.png) |
| Saved at 1440 × 900 | [Dialog](../review/one-off-shifts-saved-1440.png) | [Context](../review/one-off-shifts-saved-1440-context.png) |
| Booking conflict at 390 × 900 | [Dialog](../review/one-off-shifts-conflict-390.png) | [Context](../review/one-off-shifts-conflict-390-context.png) |
| Saved at 320 × 640 | [Dialog](../review/one-off-shifts-saved-short-320.png) | [Context](../review/one-off-shifts-saved-short-320-context.png) |
| Restore pending at 320 × 900 | [Dialog](../review/one-off-shifts-restoring-320.png) | [Context](../review/one-off-shifts-restoring-320-context.png) |
