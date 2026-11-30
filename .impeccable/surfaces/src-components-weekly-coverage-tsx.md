# Weekly coverage

Mode **Operate**.

## Direction contract

- **Thesis.** Show where scheduled coverage falls short and how much working time the week can still take.
- **Own world.** Use the existing Team workspace, a flat panel, subtle row dividers, and warm gap markers with text labels.
- **Story.** Choose a week and optionally a service. Use staffing to open the shift editor from a gap. Use booking capacity to compare booked and free time by stylist and open the diary for a day.
- **First viewport.** The Team navigation leads to one panel with week controls, a service filter, a summary, and chronological day rows. On narrow screens each day stacks its hours, gap times, and staff.
- **Form.** Local extension of Team. A shared switch, week picker and service filter lead to one chronological list. Capacity uses text totals and a proportional bar for each stylist. The daily diary link stays alongside the numbers on wide screens and below them on phones.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Weekly view

Owners open **Team → Weekly coverage** at `/app/staff?view=coverage`. The panel starts with the current Monday–Sunday week. Week arrows, **This week** and the **Service** filter update the seven-day view in SAST. Each open day shows the opening hours, a timeline with labelled gaps, and scheduled staff with their working ranges after breaks and time off. The rows also identify special hours, closures and fully covered days. [Team page](../../src/pages/Staff.tsx) · [Coverage panel](../../src/components/WeeklyCoverage.tsx)

**Go to first gap** focuses the first affected day. A gap for today or a future date opens the labelled team member picker when an eligible team member is available. The service filter limits this picker to active staff assigned to the service. **Edit shift** opens the existing editor with the person and date filled in. Saving refreshes coverage. Closing the editor focuses the day heading, which remains available when the refreshed data removes the gap control. [Shift editor](../../src/components/StaffShiftAdjustments.tsx)

## Weekly booking capacity

The shared **Staffing** and **Booking capacity** switch keeps the week and service controls in the same place. Capacity lists today through Sunday for the current week in SAST and all seven days for future weeks. Today starts at the current time. Switching to capacity from a past week returns to the current week. [Coverage panel](../../src/components/WeeklyCoverage.tsx)

Bookable time comes from effective salon hours and staff shifts, including dated adjustments, with breaks and time off removed. Booked time is the portion of those working windows occupied by pending or confirmed appointments. The service filter limits the view to active stylists assigned to the selected service. Each included stylist’s appointments across all services count toward their booked time. [Capacity calculation](../../../backend/SmartSalon.Application/Management/ManagementStaffCoverage.cs)

The week summary and each stylist row show booked time, free time and percent booked. Days with multiple stylists who have bookable time also show a day total. Open days without eligible working time display **No bookable time**. Every listed date, including closed dates, provides an **Open diary** link that opens the appointment diary on that date. [Coverage panel](../../src/components/WeeklyCoverage.tsx) · [Appointment diary](../../src/pages/Appointments.tsx)

## Layout and system fit

The panel uses flat white, fine row rules, tabular times and the shared button radius. A pale sage track with amber segments shows the proportional duration of gaps, and the visible gap times carry the same information. Week arrows, buttons and selects use 44px targets. At panel widths up to 560px, the week and filter fill their rows and each day stacks. The scoped sage focus color (`#6a865c`) comes from the existing report controls. [Frontend design guide](../../DESIGN.md) · [Panel styles](../../src/components/WeeklyCoverage.css) · [Report styles](../../src/styles.css)

Capacity uses a green booked portion on a sand track with the panel’s 8px control radius. Text carries the same figures. At panel widths up to 560px, the stylist name and figures stack and the diary link moves below the readout. The view switch and diary links have a minimum height of 44px and use the panel’s existing sage focus outline. [Panel styles](../../src/components/WeeklyCoverage.css)

## Finish review

**Verdict.** Ship for the Team extension. The reviewer confirmed both fixes. The focus outline has 4.06:1 contrast against white and 3.77:1 against the workspace ground. At 320px, after closing the editor, focus stays on the day heading through a delayed refresh that removes the gap control.

**Verification.** The final run passed 11 browser cases in each of Chromium and WebKit and 18 backend tests, including SQL-backed coverage. Frontend lint and the production build passed. EF reported no pending model changes and the extension requires no migration. [Browser tests](../../e2e/weekly-coverage.spec.ts) · [Backend coverage tests](../../../backend/SmartSalon.Tests/StaffCoverageTests.cs)

**Existing design guide drift.** The root guide records a 245px mobile drawer. The frontend guide and runtime use a 300px cap with at least 32px of viewport outside the open drawer. [Root design guide](../../../DESIGN.md#layout) · [Frontend design guide](../../DESIGN.md#layout) · [Runtime styles](../../src/styles.css)

The review captures come from Playwright’s fictional Example Studio fixture. Each browser viewport is 900px high. The shift captures are cropped to the dialog. [Capture fixture](../../e2e/weekly-coverage.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Weekly overview | [320px](../review/weekly-coverage-week-320.png) | [768px](../review/weekly-coverage-week-768.png) | [1440px](../review/weekly-coverage-week-1440.png) |
| Gap and team member picker | [320px](../review/weekly-coverage-choice-320.png) | [768px](../review/weekly-coverage-choice-768.png) | [1440px](../review/weekly-coverage-choice-1440.png) |
| Dated shift editor | [320px](../review/weekly-coverage-shift-320.png) | [768px](../review/weekly-coverage-shift-768.png) | [1440px](../review/weekly-coverage-shift-1440.png) |
| Resolved gap and restored focus | [320px](../review/weekly-coverage-resolved-320.png) | [768px](../review/weekly-coverage-resolved-768.png) | [1440px](../review/weekly-coverage-resolved-1440.png) |

### Booking capacity finish review

**Verdict.** Ship for the closed-date diary link fix at 320px, 768px and 1440px. The initial review found the other capacity states matched the direction contract. The detector’s radius finding was resolved by using 8px on the capacity track. The panel retains its existing sage focus outline. [Panel styles](../../src/components/WeeklyCoverage.css)

**Verification.** Seven targeted backend tests passed, and EF reported no pending model changes. Frontend lint and the production build passed. The final Playwright runs passed eight cases each in Chromium and WebKit, including the closed-date link at all three widths. [Backend coverage tests](../../../backend/SmartSalon.Tests/StaffCoverageTests.cs) · [Browser tests](../../e2e/weekly-coverage.spec.ts)

Playwright captured the full capacity panel with the fictional Example Studio fixture using 900px-high viewports. [Capture fixture](../../e2e/weekly-coverage.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Booking capacity | [320px](../review/weekly-coverage-capacity-320.png) | [768px](../review/weekly-coverage-capacity-768.png) | [1440px](../review/weekly-coverage-capacity-1440.png) |
| Service filtered | [320px](../review/weekly-coverage-capacity-filtered-320.png) | | |
