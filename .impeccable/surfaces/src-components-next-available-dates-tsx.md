# Next available dates

Mode **Operate**.

## Direction contract

- **Thesis.** Help clients move from a full booking day to an open day in one tap.
- **Own world.** Inherit the public booking page's warm ground, forest controls, Manrope headings and fine rules.
- **Story.** When the chosen day has no times, show up to three dates within the following week for the same service and specialist preference. A choice opens that day's live times.
- **First viewport.** Keep the date picker and the Available times heading in place. Replace the public empty state's excess space with a short message and a vertical list of dates. Put the waitlist action beneath the dates when eligible.
- **Form.** Local code-led booking extension. Use date buttons with a visible action cue, clear loading and retry feedback, and focus that returns to the time picker after choosing. No concept seed.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Public booking behavior

When the selected day returns zero times for a service with eligible stylists, **Next available dates** automatically checks the following seven calendar days in the salon’s time zone, up to the 90-day booking horizon. The list shows up to three dates in chronological order for the same service and specialist preference, including **Any available specialist**. The date picker and **Available times** heading stay in place. **Join the waitlist** remains below the date search when the salon has enabled it, the service has eligible stylists and the selected date has no recorded all-day closure. [Booking wizard](../../src/pages/Booking.tsx) · [Date suggestions](../../src/components/NextAvailableDates.tsx)

Choosing a suggestion updates the date, clears the time selection and moves keyboard focus to **Available times** while the wizard checks that date’s live availability. The customer still selects a time before continuing. If the opening has since filled, the wizard shows the new day’s empty state. The date search announces progress and gives the last checked date when it finds no openings. If it fails, **Retry date search** moves focus to the **Next available dates** heading, which stays mounted while the check runs again. [Booking wizard](../../src/pages/Booking.tsx) · [Date suggestions](../../src/components/NextAvailableDates.tsx)

The rate-limited public endpoint resolves the salon first and uses the same salon-scoped slot calculation as single-day availability. It returns the last checked date and any matching dates. The feature uses the existing database schema. [Public endpoint](../../../backend/SmartSalon.Api/Endpoints/BookingEndpoints.cs) · [Availability calculation](../../../backend/SmartSalon.Application/Scheduling/BookingService.cs)

## Layout and accessibility

The section inherits the public booking page’s warm ground, Manrope headings and DM Sans controls. Full-width date buttons use forest text and line chevrons, with fine rules and a minimum height of 46px. The single-column list fits the existing booking layout at phone, tablet and desktop widths. Loading and retry use the shared status and alert components. The surface uses the existing forest token for keyboard focus on the date controls and **Available times** heading. [Local styles](../../src/components/NextAvailableDates.css) · [Shared controls](../../src/components/ui.tsx) · [Frontend design guide](../../DESIGN.md)

## Finish review

**Verdict.** Ship. The final review approved the keyboard focus fix for **Retry date search**. Its forest outline measures 7.26:1 against the alert background. [Local styles](../../src/components/NextAvailableDates.css) · [Browser cases](../../e2e/next-available-dates.spec.ts)

**Verification.** Chromium and WebKit each passed 17 booking and waitlist cases before the CSS-only focus fix. After the fix, Chromium passed all five date suggestion cases and WebKit passed the focused retry case. Seventeen frontend unit tests passed. The first backend run passed 28 SQL-backed cases and the final backend run passed five scheduling cases. EF found no pending model changes. [Browser cases](../../e2e/next-available-dates.spec.ts) · [SQL-backed date suggestion cases](../../../backend/SmartSalon.Tests/NextAvailableDatesTests.cs)

**Existing design drift.** The root guide records a 245px mobile navigation drawer. The frontend guide and runtime use a 300px cap that leaves at least 32px outside the drawer. [Root design guide](../../../DESIGN.md#layout) · [Frontend design guide](../../DESIGN.md#layout) · [Runtime styles](../../src/styles.css)

## Review captures

Playwright generated six full-page captures from the fictional Synthetic Studio fixture at a 900px viewport height. The captures are local review evidence. The feature ships as text and controls. [Capture source](../../e2e/next-available-dates.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Suggested dates | [Phone](../review/next-available-dates-suggestions-320.png) | [Tablet](../review/next-available-dates-suggestions-768.png) | [Desktop](../review/next-available-dates-suggestions-1440.png) |

- [Live times after choosing a date](../review/next-available-dates-times-320.png)
- [Retry with visible keyboard focus](../review/next-available-dates-retry-320.png)
- [No openings in the checked range](../review/next-available-dates-empty-320.png)
