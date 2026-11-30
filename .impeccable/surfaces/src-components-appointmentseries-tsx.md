# Appointment series

Mode **Operate**. An extension of the existing appointment details dialog.

## Direction contract

Owners and receptionists open the series from an appointment and see its visits in date order. Each row gives the date, time, specialist, service, reference and status. The two series actions sit above the history so they are reachable on a phone with a long series.

Rescheduling pairs the current and proposed visit times. A shared time sets the proposal for selected visits. Staff can adjust an individual date or time and recheck a conflict before saving. On narrow screens, the proposed time sits below the current time.

Cancellation shows only the selected dates in its final confirmation step. Native inputs, shared buttons, fine dividers and the existing appointment status badges carry through from the diary.

## Implementation and finish review

From an appointment in Appointments or Calendar, owners and receptionists select **View series** to see the full visit history in SAST. Rescheduling starts with all eligible upcoming visits selected. Staff set a shared time and can adjust individual dates and times. Conflicts appear beside the proposed visit, which stacks below the current visit at widths up to 560px. A successful availability check is required before saving. Cancellation confirms the exact dates and times selected. Returning to appointment details restores focus to **View series**. [Series component](../../src/components/AppointmentSeries.tsx) · [Diary integration](../../src/pages/Appointments.tsx) · [Manage a series](../../../backend/docs/RECURRING_APPOINTMENTS.md#manage-a-series)

**Verdict.** Ship. The finish reviewer marked all three scored fixes resolved.

- A separate footer keeps actions visible below the scrolling visit list and its conflict messages.
- **Review current visits** refreshes the selected visits after a version change, preserves individual overrides for visits still eligible and requires another availability check before rescheduling.
- The series controls reuse the existing darker green outline (`#6a865c`) for visible keyboard focus. [Scoped styles](../../src/styles.css)

**Verification.** Chromium and WebKit each passed the browser flow at 320, 768 and 1440px. All 31 backend tests and 17 frontend unit tests passed, along with frontend lint and the production build. The scoped Impeccable detector returned `[]`. [Browser regression](../../e2e/appointment-series.spec.ts)

**Review captures.** [Visit history at 1440px](../../../.local/appointment-series-review/visits-1440.png) · [Conflict at 320px](../../../.local/appointment-series-review/conflict-320.png) · [Cancellation at 768px](../../../.local/appointment-series-review/cancel-768.png) · [Version recovery at 320px](../../../.local/appointment-series-review/stale-320.png) · [Keyboard focus at 1440px](../../../.local/appointment-series-review/focus-1440.png) · [All widths and states](../../../.local/appointment-series-review/)
