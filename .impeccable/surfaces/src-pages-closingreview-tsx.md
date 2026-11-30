# End-of-day checklist

Mode **Operate**. The checklist extends the owner dashboard and the reception diary.

## Direction contract

**Review today** opens the current South African business date. A single worklist follows the order of closing a salon. Finish appointment outcomes, review payments that can carry forward and open the existing cash-up form. Each row has a named action that opens the existing record. Returning refreshes the checklist from the saved records. The three sections give a clear state even when there are no actions to take.

Use the existing warm workspace, forest actions, Manrope headings, DM Sans and fine dividing lines. Keep names and references near their actions. At narrow content widths, place status and actions under the text and allow long names to wrap. Cash-up and completion checks use the established controls from those workflows.

## Implementation

**Review today** opens the current SAST business date from the owner Dashboard and the Appointments page for owners and receptionists. The checklist opens the selected appointment record, appointment or walk-in checkout, and Daily cash-up for the same date. Returning refreshes the worklist. Open balances can carry forward and remain available in **Outstanding balances**. The cash-up action reflects whether cash-up is ready to start, open or closed.

The worklist uses a single flat panel with fine dividers, Manrope headings, shared buttons and badges, and tabular ZAR figures. At a content width of 480px or less, status and actions stack below the record text, and long names wrap. [Page](../../src/pages/ClosingReview.tsx) · [Styles](../../src/pages/ClosingReview.css)

## Finish verification

**Ship.** The independent finish review found no material fixes. Chromium and WebKit each passed five cases, covering the checklist at 320px, 768px and 1440px and settlement and retry at 390px. The keyboard check verified tab order in Chromium and link activation in both browsers. Twelve SQL integration tests and 17 frontend unit tests passed, along with frontend lint and build.

Local review captures. [320px worklist](../review/closing-pending-320.png) · [1440px worklist](../review/closing-pending-1440.png) · [320px keyboard focus](../review/closing-focus-320.png) · [768px closed cash-up](../review/closing-closed-768.png)
