# Wait times & punctuality

Mode is Operate. This section extends the owner’s Reports page at `/app/reports`.

## Direction contract

**Thesis.** Give owners two timing measures and the count behind them so they can spot recurring delays.

**Own-world.** Inherit the dashboard’s white ruled panels, Manrope figures, DM Sans labels, and forest focus treatments.

**Story.** Choose a report period, read the two medians, and compare weekdays for a booked time band.

**First viewport.** Add one full-width panel under the existing overview metrics. Place both figures on a shared ruled band, followed by a compact weekday table. Keep numeric comparisons visible at phone widths.

**Interaction.** The existing period control scopes both figures and the breakdown. The labelled booked-time selector changes only the breakdown. A measured count accompanies every comparison.

**Form.** Local extension using established dashboard patterns. No seed or comp applies.

## Finish review

**Verdict.** Ship the Wait times & punctuality addition. The reviewer found no material fixes for this panel.

**Design comparison.** The panel sits immediately below the owner’s Reports metrics on the existing warm ground. The flat white surface, fine leaf rules, Manrope tabular figures, and DM Sans labels follow the dashboard system. A ruled band gives the two medians equal weight and shows their shared sample directly below. Aligned figures keep all four weekday columns in view at 320px. The labelled Booked time selector reuses the outlined field and focus treatment and has a 44px minimum height. [Product](../../../PRODUCT.md) · [Frontend design](../../DESIGN.md) · [Reports page](../../src/pages/Dashboard.tsx) · [Component](../../src/components/VisitTimingReport.tsx) · [Styles](../../src/components/VisitTimingReport.css)

**Verification.** Chromium and WebKit covered populated comparisons at 320px, 768px and 1440px, plus read error and empty-period states at 390px. Booked time filters weekday rows in SAST and preserves the period medians and overall sample. The shared period updates the full panel. Coverage includes a booked time with no measured visits, keyboard retry after a read error and reception access restriction. The empty-period message explains how to collect timing data in Appointments. Backend integration tests for timing and appointment attendance passed. [Browser tests](../../e2e/visit-timing.spec.ts) · [Timing API test](../../../backend/SmartSalon.Tests/VisitTimingReportTests.cs) · [Attendance tests](../../../backend/SmartSalon.Tests/AppointmentAttendanceTests.cs)

**Existing findings.** The detector reported the existing Dashboard Recharts colors `#73786f`, `#5a635b` and `#356b56`. The root design still describes a 245px mobile drawer. The frontend design records the current drawer at up to 300px. [Root design](../../../DESIGN.md) · [Frontend design](../../DESIGN.md)

**Review captures.** Playwright used fictional records for all captures.

| State | Reports context | Panel |
| --- | --- | --- |
| Populated, 320px | [Page](../review/visit-timing-populated-320-context.png) | [Crop](../review/visit-timing-populated-320.png) |
| Populated, 768px | [Page](../review/visit-timing-populated-768-context.png) | [Crop](../review/visit-timing-populated-768.png) |
| Populated, 1440px | [Page](../review/visit-timing-populated-1440-context.png) | [Crop](../review/visit-timing-populated-1440.png) |
| Read error, 390px | [Page](../review/visit-timing-error-390-context.png) | [Crop](../review/visit-timing-error-390.png) |
| Empty period, 390px | [Page](../review/visit-timing-empty-390-context.png) | [Crop](../review/visit-timing-empty-390.png) |
