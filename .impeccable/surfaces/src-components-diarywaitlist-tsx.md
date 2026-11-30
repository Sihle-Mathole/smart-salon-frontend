# Fill from waitlist

Mode: Operate. Owners and receptionists fill an available interval from the diary.

## Direction contract

- **Thesis** — Start with open diary time and surface the clients who can use it.
- **Own-world** — Use the diary’s warm ground, forest action, outlined fields and fine row dividers. Keep the existing Manrope and DM Sans hierarchy.
- **Story** — Open the action for a day, select a stylist and opening, then choose a client and send the existing email offer. Keep the opening visible while choosing.
- **First viewport** — Put the secondary action beside the day in the calendar and in the dated list header. In the dialog, put the date above stylist and opening fields. Show matches in a single list with each service and its proposed time.
- **Form** — Code-led extension of the diary and its existing dialog pattern. No concept seed.
- **Finish** — unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Finished behavior

Owners and receptionists can open **Fill from waitlist** from a day or week in Calendar or from the dated Appointments list, for today through 90 days ahead in salon time. Each weekly button names its date for assistive technology. The dialog shows that date in SAST, then prompts for an active team member with assigned services and a free interval. Availability accounts for salon and team hours, breaks, time off and existing appointments. A paused waitlist or a day without openings has an explicit message. [Diary entry points](../../src/pages/Appointments.tsx) · [Waitlist guide](../../../backend/docs/WAITLIST.md#fill-an-opening-from-the-diary)

**Find matching clients** keeps the team member and opening above the results. Requests with a fitting appointment and no active offer appear oldest first. Each radio row shows the client, service, price and first fitting appointment time. **Send email offer** rechecks the selected appointment and queues one offer. The confirmation directs staff to Waitlist to track delivery, and **Done** returns focus to the diary button. The client accepts through the email. [Dialog](../../src/components/DiaryWaitlist.tsx) · [Waitlist guide](../../../backend/docs/WAITLIST.md#use-the-waitlist-page)

When an opening changes before the offer queues, **Refresh matches** clears the selection and returns focus to **Matching clients**. **Change opening** returns focus to **Team member** while the free intervals refresh. An empty match list prompts staff to try another time or team member. [Dialog](../../src/components/DiaryWaitlist.tsx) · [Browser checks](../../e2e/diary-waitlist.spec.ts)

## Design comparison

The warm diary ground, fine rules and outlined secondary entry action carry into the shared dialog. The modal keeps the existing scrim, Manrope title and DM Sans working text. Forest fills mark the primary action and native radio selection, and the selected row gets a pale tint. The 44px controls and darker focus outline use existing patterns. At widths up to 430px, each proposed time moves below the service and price, and the actions stack at full width. At wider widths, tabular times sit at the right of the rows. [Frontend design](../../DESIGN.md) · [Shared controls](../../src/components/ui.tsx) · [Styles](../../src/styles.css)

The root design document still lists a 245px mobile navigation drawer. The frontend design and current CSS describe the later 300px maximum with at least 32px of the viewport left outside the drawer. The root sidecar dates to the earlier design pass. [Root design](../../../DESIGN.md) · [Frontend design](../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json) · [Styles](../../src/styles.css)

## Finish review

**Verdict.** Ship. The reviewer marked three fixes resolved. Each weekly button names its own date, **Refresh matches** identifies the conflict action, and **Team member** regains focus during availability refresh. The scoped Impeccable detector returned `[]`.

**Verification.** The final targeted Playwright run passed 7 of 7 checks, including the offer flow at 320px, 390px, 768px and 1440px. The earlier waitlist browser regression passed 22 of 22 checks. SQL integration passed 24 of 24 tests, and the final targeted diary case passed on rerun. Frontend lint, production build and all 17 unit tests passed. [Browser checks](../../e2e/diary-waitlist.spec.ts) · [Waitlist integration tests](../../../backend/SmartSalon.Tests/WaitlistTests.cs)

**Final Playwright captures.** Calendar day at [390px](../review/diary-waitlist-calendar-390.png) and [1440px](../review/diary-waitlist-calendar-1440.png), and calendar week at [1440px](../review/diary-waitlist-week-1440.png). The captures use synthetic salon and client details. The feature adds zero raster assets to the application.

**Dialog captures.** Matching clients at [320px](../review/diary-waitlist-matches-320.png), [390px](../review/diary-waitlist-matches-390.png), [768px](../review/diary-waitlist-matches-768.png) and [1440px](../review/diary-waitlist-matches-1440.png). The 390px Appointments flow shows [conflict recovery](../review/diary-waitlist-conflict-390.png) and [focus restored to Team member](../review/diary-waitlist-opening-390.png). The 390px Calendar flow shows [offer queued](../review/diary-waitlist-queued-390.png).
