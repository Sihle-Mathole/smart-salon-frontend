# Automatic waitlist offers

Mode: Operate. A narrow extension of the existing waitlist page and its owner settings.

THESIS: An owner can let newly freed appointment times reach waiting clients in order, while receptionists can identify and stop an automatic offer.

OWN-WORLD: Preserve Frontend/DESIGN.md and the current waitlist layout, fields, forest actions, typography and responsive behavior. No new world, assets or tokens.

STORY: Owner opens Waitlist settings, enables automatic offers and saves; the system records later cancellations/reschedules, offers a fitting slot to the oldest eligible request, and advances after expiry. Staff see Automatic offer, delivery state, deadline and withdrawal consequences. Turning automation off warns that open automatic offers close and manual offers remain.

FIRST VIEWPORT: Existing heading and add action; settings disclosure contains the automatic-offers checkbox beside the existing enable control and expiry field. The request review uses its existing offer summary for source and progression explanation.

FORM: Existing inline form and save/retry interaction. Automatic offers default off, are disabled when the whole waitlist is off, and require an explicit save. No modal or extra navigation. The existing client acceptance page is unchanged.

FINISH: Capture enabled settings, pending pause and automatic-offer review at 390px and 1440px, inspect all six, run one detector pass, independent review and documentation comparison.

Backend behavior and limitations are recorded in [WAITLIST_AUTOMATION.md](../../backend/docs/WAITLIST_AUTOMATION.md).

## Shipped surface and provenance

Recorded 9 November 2026 from [Waitlist.tsx](../src/pages/Waitlist.tsx), its existing [stylesheet](../src/styles.css), and [automation browser tests](../e2e/waitlist-automation.spec.ts). This extends the [6 November waitlist surface](WAITLIST_SURFACE.md) within its established Operate world. Product scope is defined by [PRODUCT.md](../../PRODUCT.md); backend behavior and verification are recorded in [WAITLIST_AUTOMATION.md](../../backend/docs/WAITLIST_AUTOMATION.md) and [WAITLIST_AUTOMATION_VERIFICATION.md](../../backend/docs/WAITLIST_AUTOMATION_VERIFICATION.md).

The implementation reuses the owner-only settings disclosure, native checkboxes, expiry field, save actions, inline error state and status message. Receptionists receive the automatic-source label in the existing staff row and offer summary. Assets remain the bundled Manrope and DM Sans faces, Lucide line icons and existing HTML/CSS primitives. No new artwork, font, token or stylesheet rule was introduced for this extension.

## Behavior recorded from the implementation

Automatic offers default off. Owners explicitly check **Automatically offer cancelled and rescheduled times** and save. The helper text explains that only newly freed times qualify, the oldest eligible client receives the email first, expiry advances to the next eligible client, and an offer does not reserve an appointment. The existing expiry range remains 15–1440 minutes, capped at appointment start. A failed save leaves the choice available for retry without activating it on the server.

Unchecking automation after it was enabled displays the pending-save consequence: open automatic offers will be withdrawn and their sequences stopped, manual offers remain available, and re-enabling applies to newly freed times. The warning describes what saving will do. Editing either checkbox or the expiry value clears the previous saved-success message; a successful save restores it. Disabling the whole waitlist also clears and disables the automation checkbox, with the existing explanation that all open offers will be withdrawn. Receptionists cannot edit owner settings.

An automatic offer is labelled **Automatic offer** beside its delivery state in the staff list and as the request review heading. The existing summary retains appointment time, stylist, price, offer state, email delivery state and closing deadline. It adds the explanation that expiry offers the time to the next eligible client, while withdrawing or replacing the offer stops that sequence. Staff retain the existing withdrawal and manual replacement actions. This extension leaves the client acceptance flow in its existing layout; acceptance still creates an ordinary Pending appointment under the server's availability checks.

Dates and deadlines remain SAST, and prices remain ZAR. The source label does not imply inbox delivery: the evidence's fictional **SMTP accepted** value represents provider hand-off. Backend matching limits, worker timing, retries and persistence remain documented with the backend rather than becoming interface promises.

## Comparison with the incumbent system

Compared [frontend DESIGN.md](../DESIGN.md), [root DESIGN.md](../../DESIGN.md), [root design sidecar](../../.impeccable/design.json), PRODUCT, the final page and the existing stylesheet. The build follows the direction contract: settings stay inline under the existing disclosure, and source/progression copy stays inside the existing offer summary. The public acceptance page gains no new composition.

The warm gallery ground, forest actions, fine leaf rules and flat white panels remain intact. Manrope continues to supply application headings and DM Sans the working text. The disclosure retains its 44px summary target and settings form's 640px maximum width. Review retains its 1:1.5 contact/action grid with a 40px gap; at 760px and below it becomes one column with a 32px gap. These are existing surface measurements, not new system tokens. Explicit status words and existing visible focus preserve the Semantic Colour, Tabular Figures and Flat Panel rules.

Both DESIGN files and the root sidecar were preserved; no frontend sidecar was created. Unrelated pre-existing drift was not repaired or canonized: PRODUCT's Users paragraph still describes platform administration as a later milestone despite existing admin routes, and root DESIGN's drawer description plus sidecar examples/type-role references lag the richer responsive guidance and context-specific type/color ramps already present in the frontend. This extension requires no visual-system replacement.

## Rendered evidence

The six final full-page PNGs below come from intercepted fictional APIs in the automation browser tests, captured at the top of the page with animations disabled. The enabled state follows a failed save and successful retry; the pause state shows an unsaved change with its warning; the offer state uses a fictional receptionist session. The filenames identify actual viewport widths. These files live in the frontend's ignored `.impeccable/review` directory and must be preserved when sharing local evidence.

| State | 390px | 1440px |
| --- | --- | --- |
| Owner settings saved with automation enabled | [Enabled](../.impeccable/review/waitlist-automation-enabled-390.png) | [Enabled](../.impeccable/review/waitlist-automation-enabled-1440.png) |
| Owner preparing to pause automatic offers | [Pending pause](../.impeccable/review/waitlist-automation-pause-390.png) | [Pending pause](../.impeccable/review/waitlist-automation-pause-1440.png) |
| Receptionist reviewing an automatic offer | [Automatic offer](../.impeccable/review/waitlist-automation-offer-390.png) | [Automatic offer](../.impeccable/review/waitlist-automation-offer-1440.png) |

## Verification and finish record

- Final Chromium regression passed 14 tests after the save-feedback fix: 2 automation, 6 existing waitlist and 6 Manage booking tests. The automation cases exercise owner save failure/retry, activation/pause, the disabled control when the whole waitlist is off, receptionist source identification and horizontal-overflow assertions at 390px and 1440px. See [browser log](../../.local/automatic-waitlist-browser.log).
- Frontend unit tests passed 12 before the final save-feedback fix. Production build and lint passed again after that fix; see [final frontend log](../../.local/automatic-waitlist-frontend-final.log). The build emits existing Zod/Rollup annotation warnings without failing.
- The focused backend run passed 24 tests; the final serialized full backend suite passed 191 with no failures. See the [backend verification record](../../backend/docs/WAITLIST_AUTOMATION_VERIFICATION.md) and [full-suite log](../../.local/automatic-waitlist-full-tests.log).
- One detector pass targeted `frontend/src/pages/Waitlist.tsx` and returned `[]`, zero findings. Its [result file](../../.local/automatic-waitlist-detect.json) is UTF-16LE. The detector was not rerun after the save-feedback fix.
- The independent whole-surface review inspected all six captures and identified one fix: stale saved-success feedback while preferences had pending edits. The preference-edit handlers now clear that feedback, successful saving restores it, and all six captures were regenerated. The same reviewer scored that sole finding resolved and returned a ship disposition limited to that fix. The follow-up was not a new whole-surface review.
- Local migration `20261109065527_AutomaticWaitlistMatching` was applied. Read-only aggregate verification found 0 salons with automation enabled, 0 opening records and 0 automatic offers. The running API was not restarted; restart it to load the new implementation. No live emails were sent.

Browser evidence uses synthetic APIs and fictional records; backend tests use isolated databases and Preview mail. These checks do not establish a live SMTP inbox, physical-device, Safari or screen-reader result. Documentation comparison changed this surface record and added the dated link below to the historical waitlist record, without altering the established design-system files.
