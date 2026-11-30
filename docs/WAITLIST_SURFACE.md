# Waitlist and appointment offers

Mode: Operate. Prescribed extension of the established salon list, booking and private email-link screens.

THESIS: The front desk can turn a client's preferred dates into an explicit email offer, and the client can accept without an account.

OWN-WORLD: Preserve Frontend/DESIGN.md, gallery surfaces, forest actions, Manrope headings, DM Sans content, flat rules and existing fields, badges and Lucide icons.

STORY: Add the client's request and permission; review matching available slots; send an expiring offer; inspect delivery status or withdraw; client reviews date, price and deadline before accepting; persisted result includes a booking reference. Owner can pause the waitlist and choose expiry.

FIRST VIEWPORT: Staff heading and add action, optional settings disclosure, search/filter, then a chronological ruled list. Request details place contact and preferences before matching times. Client email page inherits Manage booking's two-column detail/action composition, stacked on phones.

FORM: Inline add and review views rather than modal workspaces. Explicit confirmation for removal; replacement email copy states old link closes. Empty, loading, retry, expired, withdrawn, conflict and accepted states remain in the same layout. Times are SAST and prices ZAR.

FINISH: Batched mobile/desktop rendered evidence, synthetic interaction tests, one detector pass, independent finish review and documentation comparison. No new artwork or global design tokens.

## Shipped surface and provenance

Recorded 6 November 2026 from the completed implementation, rather than promoting the direction contract into a new design system. This is an ordinary extension of the established Operate world.

- [Waitlist.tsx](../src/pages/Waitlist.tsx) implements the staff list, inline add/review forms, offer selection, withdrawal, removal confirmation and owner settings.
- [WaitlistOffer.tsx](../src/pages/WaitlistOffer.tsx) implements the private client offer, explicit acceptance and current booking result.
- [styles.css](../src/styles.css) supplies the incumbent primitives and appended waitlist rules. [App.tsx](../src/App.tsx) exposes `/app/waitlist` to Owner/Receptionist and `/waitlist-offer` without account sign-in. [Layout.tsx](../src/components/Layout.tsx) adds Waitlist to the front-desk navigation; stylists do not see it.
- The visual asset source is HTML/CSS, bundled Fontsource Manrope and DM Sans imports in [main.tsx](../src/main.tsx), and Lucide React line icons. No generated artwork, photographic assets or new font family was introduced.
- Operational truth and limits come from [backend waitlist documentation](../../backend/docs/WAITLIST.md) and [verification record](../../backend/docs/WAITLIST_VERIFICATION.md). Browser evidence comes from [waitlist.spec.ts](../e2e/waitlist.spec.ts), using intercepted synthetic APIs and fictional records.

## Behavior recorded from the implementation

The chronological staff list supports contact/service search and Active, Waiting, Offered, Booked, Removed and All filters. Adding requires a client name, mobile, email, active service, date/time preferences and explicit permission to store the request and email appointment offers. The stylist preference is optional. Permission does not imply feedback or marketing consent. Adding a request sends no email.

Review places contact and preference details before the matching-time action. The server matches service duration, eligible staff, hours, breaks, time off, appointments and preferences. Staff choose a date and an explicit time/stylist before sending; offers do not reserve appointments. Sending a replacement closes the previous link. The UI reports email queueing and the latest delivery state, rather than promising inbox delivery. Withdrawal leaves the request waiting. Removal requires an inline confirmation and does not cancel an existing diary appointment. Offer errors clear the selected time and refresh availability before another send.

Owners can pause requests/offers and set expiry from 15 to 1440 minutes; the default is 60 minutes and expiry is capped at appointment start. Saving a pause withdraws open offers; re-enabling requires new offers. Receptionists can use the waitlist but cannot edit these settings.

The client sees salon, service, stylist, appointment date/time, price, payment-at-salon text and deadline before choosing **Accept appointment**. This creates the ordinary Pending booking; the salon still confirms it. The persisted result includes a booking reference and current appointment status. Reopening an accepted offer reflects later cancellation without presenting acceptance again. A booking-management email is conditional on the salon's existing notification preferences.

The private credential arrives in a URL fragment, is stripped from the address bar and retained only in component memory. View and accept use POST bodies without account authorization; viewing never accepts. Refreshing the browser requires reopening the email. Missing/invalid links, closed offers, live expiry, failed reads and unavailable appointments retain clear headings and recovery/contact actions. A 404/409 acceptance failure disables the stale action before refreshing; a failed recovery read preserves the local unavailable state. Any newly acceptable state is presented for review before another attempt.

All dates/times use SAST and prices use ZAR. The capability link must remain private. Public offer payloads omit client names and contacts; server authorization and tenant isolation remain authoritative.

## Comparison with the incumbent system

Compared [PRODUCT.md](../../PRODUCT.md), [Frontend/DESIGN.md](../DESIGN.md), [root DESIGN.md](../../DESIGN.md) and [root design sidecar](../../.impeccable/design.json) against the final pages, stylesheet, routes and navigation. The authorized transactional-email waitlist is now represented accurately in PRODUCT's feature constraint. Public self-enrolment, automatic matching/promotion, other message channels, payments and exclusive slot holds remain outside this version.

The extension preserves gallery ground, forest actions, leaf rules, flat panels, explicit status words, visible focus and existing control shapes. Staff list rows use fine dividers; review uses a contact/action grid (1:1.5 columns with a 40px gap), and the client page reuses Manage booking's detail/action composition. At 760px and below, review and list rows stack; contact links have a 44px target, slot buttons a 56px minimum height, and the public actions fill the phone column. The selected time uses the existing pale confirmation fill and forest border/text with `aria-pressed`. Inline editing avoids adding a modal workspace.

Manrope remains the heading face and DM Sans the working face. Surface-specific heading sizes (18px list, 20px editor, 22px client action) describe this implementation; they are not new global tokens. Existing Semantic Colour, Tabular Figures and Flat Panel rules remain applicable. No system rule, palette or world replacement is needed, and no Frontend sidecar exists or is needed.

Pre-existing drift remains outside this extension: PRODUCT's Users paragraph still calls platform administration a later milestone despite existing admin routes. Root DESIGN's older drawer description and root sidecar examples/type-role references do not fully reflect the richer responsive guidance already in Frontend/DESIGN.md or the context-specific type/color ramps in the app. These files were preserved; this surface record does not canonize the drift or turn detector advisories into new tokens.

## Rendered evidence

All 28 files below are final full-page captures taken after scrolling to the top, with synthetic intercepted data. The captures live in the frontend's ignored `.impeccable/review` directory; preserve that directory when sharing this local evidence. A filename's width is its actual viewport width. A capture at one width is not evidence of visual inspection at every other width.

| State | 390px | 1440px |
| --- | --- | --- |
| Staff list | [List](../.impeccable/review/waitlist-list-390.png) | [List](../.impeccable/review/waitlist-list-1440.png) |
| Review with selected matching time | [Review](../.impeccable/review/waitlist-review-390.png) | [Review](../.impeccable/review/waitlist-review-1440.png) |
| Latest queued offer | [Offered](../.impeccable/review/waitlist-offered-390.png) | [Offered](../.impeccable/review/waitlist-offered-1440.png) |
| Populated add form and consent | [Add](../.impeccable/review/waitlist-add-390.png) | [Add](../.impeccable/review/waitlist-add-1440.png) |
| Owner settings after save/retry | [Settings](../.impeccable/review/waitlist-settings-390.png) | [Settings](../.impeccable/review/waitlist-settings-1440.png) |
| Removal confirmation | [Remove](../.impeccable/review/waitlist-remove-390.png) | [Remove](../.impeccable/review/waitlist-remove-1440.png) |
| Client appointment offer | [Client offer](../.impeccable/review/waitlist-client-offer-390.png) | [Client offer](../.impeccable/review/waitlist-client-offer-1440.png) |
| Accepted booking and reference | [Accepted](../.impeccable/review/waitlist-accepted-390.png) | [Accepted](../.impeccable/review/waitlist-accepted-1440.png) |
| Closed offer with long content | [Closed](../.impeccable/review/waitlist-closed-390.png) | [Closed](../.impeccable/review/waitlist-closed-1440.png) |
| Empty list | [Empty](../.impeccable/review/waitlist-empty-390.png) | [Empty](../.impeccable/review/waitlist-empty-1440.png) |
| Staff send conflict | [Conflict](../.impeccable/review/waitlist-conflict-390.png) | [Conflict](../.impeccable/review/waitlist-conflict-1440.png) |
| Later cancelled booking | [Cancelled booking](../.impeccable/review/waitlist-cancelled-booking-390.png) | [Cancelled booking](../.impeccable/review/waitlist-cancelled-booking-1440.png) |

Additional states captured only at 390px: [invalid private link](../.impeccable/review/waitlist-invalid-390.png), [network failure](../.impeccable/review/waitlist-network-390.png), [client acceptance conflict](../.impeccable/review/waitlist-client-conflict-390.png), and [no matching times](../.impeccable/review/waitlist-no-times-390.png).

## Verification and finish record

- Browser interaction and horizontal-overflow assertions cover the main staff review/send/withdraw/remove journey and client review/accept journey at 320, 390, 768 and 1440px. Add/configuration/staff-send-conflict, closed long-content and later-cancelled-booking cases run at 390 and 1440px. Invalid-link, network/retry, client-conflict, live-deadline and no-times/role-denial cases run at 390px. These widths describe actual test coverage, not inferred device coverage.
- The broader Chromium regression passed 22 tests across waitlist, Manage booking, mobile, platform admin and salon flows. All six waitlist browser tests passed again after the review fixes. Frontend unit tests passed 12; production build and lint passed, including a final rerun after the fixes.
- The full serialized backend suite passed 179 before two final guards were added. After those guards, the final focused waitlist/architecture run passed 13; the earlier focused waitlist/platform/architecture run passed 20. These are separate runs, not a claim that the final full suite was rerun. See the backend verification record for coverage and log paths.
- One detector pass returned 0 primary findings and 232 advisories, mostly incumbent type/color ramps. There was no second detector pass. Advisories were not adopted as system rules or used to rewrite the preserved design documents.
- A fresh independent whole-surface finish review opened all 28 captures and requested fixes to state headings, client acceptance-conflict recovery and PRODUCT's email constraint. All three were corrected. The five affected captures were reopened; the follow-up reviewer scored all three findings resolved and returned a ship disposition limited to those fixes. This follow-up was not a new whole-surface review.
- Local migrations were applied. Read-only verification found 0 waitlist requests, 0 offers and 15 salon settings with enabled/60-minute defaults. No real waitlist entries, offers or emails were created. Restart the running API to load the new endpoints and worker.

The evidence uses Chromium, intercepted fictional browser APIs, isolated backend databases and captured/local-preview mail transport. It does not establish a live SMTP inbox journey, physical-device, Safari or screen-reader result. SMTP accepted means provider hand-off; it does not prove inbox delivery. Operational limits remain in the backend documentation.

Documentation comparison changed only this surface record. Both DESIGN files, root `.impeccable/design.json` and PRODUCT were preserved during this pass; no Frontend sidecar was created.

## 9 November 2026 addendum

The statements above excluding automatic matching/promotion describe the manual-offer version shipped on 6 November. Owner opt-in for cancellation/reschedule matching and staff identification of automatic offers are now recorded in [Automatic waitlist offers](WAITLIST_AUTOMATION_SURFACE.md), including current behavior, final captures, verification and comparison with the preserved design system.
