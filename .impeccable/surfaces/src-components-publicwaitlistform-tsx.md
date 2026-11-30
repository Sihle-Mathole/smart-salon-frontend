# Public waitlist signup

Mode: Operate. A client who finds a full day can request an email offer for dates and times they can attend.

## Direction contract

- **Thesis** — Give clients a way to keep their preferred service when the diary is full.
- **Own-world** — Use the booking page's warm ground, forest controls, fine rules and existing type. The emailed link opens a page that follows the private offer layout.
- **Story** — Open the signup from the empty time picker. Review the service and specialist, set a date and time window, and agree to receive offers. Confirm through the emailed link and reuse it to leave.
- **First viewport** — Keep the salon header and booking context. In the booking step, group the two dates and the two time bounds above contact details. On the private page, put the request status and its dates before the available action.
- **Form** — Code-led extension of existing booking and private link surfaces. No concept seed.
- **Finish** — unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Finished behavior

**From the booking page.** When a public booking search finds an empty time picker for an eligible service and the salon has its waitlist enabled, **Join the waitlist** opens an inline form. It carries forward the chosen service, specialist and date. The two date fields and two SAST time fields appear before the required name, mobile number, email and consent. The date and time pairs stack at 320px and sit side by side at the other reviewed widths. **Back to available times** restores focus to the signup button. A submission error keeps the entered details for retry. [Booking page](../../src/pages/Booking.tsx) · [Signup form](../../src/components/PublicWaitlistForm.tsx)

**From the email.** **Check your email** tells the client to open the private link within 24 hours. The link page shows request status, service, specialist and requested dates and times above the action. **Confirm and join** adds the verified request to the staff waitlist. Reopening the original link lets the client **Leave waitlist**, which also withdraws any pending offer. The offer page points to both opt-out routes, through the original verification email or by contacting the salon. [Private request page](../../src/pages/WaitlistSignup.tsx) · [Offer page](../../src/pages/WaitlistOffer.tsx) · [Waitlist guide](../../../backend/docs/WAITLIST.md#join-from-the-public-booking-page)

**Design comparison.** The warm gallery ground, forest actions, outlined fields and fine rules carry the public booking style into the form and private link page. Manrope provides the headings, and DM Sans provides the labels, copy and controls. The private page uses the flatter booking-management layout with a ruled preference summary. The 44px waitlist actions and visible focus treatment support phone and keyboard use. The darker focus colour already appears in the app and is scoped here to the waitlist controls. [Frontend design](../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json) · [Styles](../../src/styles.css)

## Finish review

**Verdict.** Ship. The reviewer scored the single material copy fix resolved after the offer page was updated to show both opt-out routes. The scoped Impeccable detector returned `[]`.

**Verification.** Fifteen browser checks passed across signup, staff waitlist, offers and automation. Twenty-three SQL integration tests passed on disposable databases. Three targeted delivery cases passed after the wording fix, using captured email transport. Final frontend lint and production build passed. Migration `20261120090328_PublicWaitlistSignup` was applied to the local SmartSalon database. EF reported no pending model changes.

**Review captures.** Empty time picker at [390px](../review/public-waitlist-no-times-390.png) and [1440px](../review/public-waitlist-no-times-1440.png). Signup form at [320px](../review/public-waitlist-form-320.png), [390px](../review/public-waitlist-form-390.png), [768px](../review/public-waitlist-form-768.png) and [1440px](../review/public-waitlist-form-1440.png).

**Review captures from submission and email.** [Check your email](../review/public-waitlist-check-email-390.png), confirmation at [390px](../review/public-waitlist-confirm-390.png) and [1440px](../review/public-waitlist-confirm-1440.png), [joined](../review/public-waitlist-joined-390.png), [left](../review/public-waitlist-left-390.png), and [retry after a submission error](../review/public-waitlist-error-390.png). The refreshed offer at [390px](../review/waitlist-client-offer-390.png) and [1440px](../review/waitlist-client-offer-1440.png) shows both opt-out routes. These captures use synthetic salon and client details. The feature ships with the app's existing icons and adds zero raster assets.
