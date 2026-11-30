# Walk-in queue outcomes

Mode is Operate. The panel sits below **Wait times & punctuality** on the owner’s Reports page at `/app/reports`. [Reports page](../../src/pages/Dashboard.tsx)

## Implementation

The shared 7-, 30-, and 90-day control selects entries by SAST arrival date. The panel shows **Joined queue**, **Booked**, **Left without service**, and **No recorded outcome**. It pairs each median with the measured sample size. The wait to start uses same-day service starts, and the wait before leaving uses recorded departures. A dash and a count of zero indicate that a median has no measured samples. [Component](../../src/components/WalkInQueueOutcomes.tsx) · [Report calculation](../../../backend/SmartSalon.Application/Management/ManagementWalkInQueueOutcomes.cs)

The **Arrivals and departures** table groups by weekday, service, or time of day. The service and arrival-time filters can be combined to compare one service on Saturday mornings. These controls update the table while the period totals and medians stay in view. The panel explains an empty period and unmatched filters and offers **Try again** after a read error.

The panel follows the existing Reports treatment with a flat white surface, muted green heading, fine rules, Manrope tabular figures, and labelled native selects with visible focus and a 44 px minimum height. At phone widths, the four counts form two columns, the filters stack, and all three table columns fit the panel. [Styles](../../src/components/WalkInQueueOutcomes.css) · [Frontend design](../../DESIGN.md) · [Product](../../../PRODUCT.md)

## Scoped verification

**Ship.** The reviewer confirmed the phone layout fix. The **Left without service** column heading and long service row headings wrap within their own cells. The scoped design detector returned no findings.

Five browser cases passed in Chromium and WebKit, covering periods, grouping, combined filters, keyboard retry, access restriction, and narrow table layout. A further 31 Reports and checkout regression cases passed in Chromium. Three SQL integration tests passed, along with frontend lint and build. [Browser tests](../../e2e/walk-in-queue-outcomes.spec.ts) · [Report API tests](../../../backend/SmartSalon.Tests/WalkInQueueOutcomeReportTests.cs)

The existing mobile drawer documentation differs between the root design (245 px) and frontend design (up to 300 px). [Root design](../../../DESIGN.md) · [Frontend design](../../DESIGN.md)

The review captures use fictional records.

| State | Reports context | Panel |
| --- | --- | --- |
| Saturday morning, 320 px | [Page](../review/walk-in-outcomes-filtered-320-context.png) | [Panel](../review/walk-in-outcomes-filtered-320.png) |
| Saturday morning, 768 px | [Page](../review/walk-in-outcomes-filtered-768-context.png) | [Panel](../review/walk-in-outcomes-filtered-768.png) |
| Saturday morning, 1440 px | [Page](../review/walk-in-outcomes-filtered-1440-context.png) | [Panel](../review/walk-in-outcomes-filtered-1440.png) |
| Grouped by service, 320 px | [Page](../review/walk-in-outcomes-services-320-context.png) | [Panel](../review/walk-in-outcomes-services-320.png) |
| Grouped by service, 768 px | [Page](../review/walk-in-outcomes-services-768-context.png) | [Panel](../review/walk-in-outcomes-services-768.png) |
| Grouped by service, 1440 px | [Page](../review/walk-in-outcomes-services-1440-context.png) | [Panel](../review/walk-in-outcomes-services-1440.png) |
| Read error, 390 px | [Page](../review/walk-in-outcomes-error-390-context.png) | [Panel](../review/walk-in-outcomes-error-390.png) |
| Empty period, 390 px | [Page](../review/walk-in-outcomes-empty-390-context.png) | [Panel](../review/walk-in-outcomes-empty-390.png) |
| No measured waits, 390 px | [Page](../review/walk-in-outcomes-no-samples-390-context.png) | [Panel](../review/walk-in-outcomes-no-samples-390.png) |
