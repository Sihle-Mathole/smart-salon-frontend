# Appointment checkout and collection reporting

Mode: Operate. A prescribed extension of the current appointment detail and owner report workflows.

THESIS: Reception can record a received payment against the saved appointment price, see the remaining balance and issue a receipt; owners can correct records and distinguish recorded collections from completed service value.

OWN-WORLD: Preserve Frontend/DESIGN.md, gallery ground, forest actions, Manrope headings, DM Sans working text, ruled details, existing fields, buttons, status badges and Lucide icons. No new artwork or tokens.

STORY: Appointment details opens checkout; an ended visit can be marked completed; staff record cash/card/EFT and partial amounts; the persisted balance and append-only history update; staff download or explicitly queue a receipt email; owner corrections require a reason and keep the original entry. Reports show payment-date collections, method totals and outstanding balances on completed visits, with links back to checkout.

FIRST VIEWPORT: Back to appointments, checkout heading, then a two-column saved-visit/balance and record-payment composition. On phones the balance precedes the form. Ruled payment history follows. Reports retain their incumbent layout and add a ruled collections section with definitions and checkout links.

FORM: Page-based checkout, not another modal inside appointment details. Native amount/method/reference fields, explicit submit, persistent request identity on retry, disabled controls while pending, clear saved/error feedback. Owner correction is inline with a required reason and explicit action. Cancelled/no-show visits cannot record payment. Amounts remain ZAR and times SAST.

FINISH: Validate mobile/desktop unpaid, partial, paid, correction/reversal and report captures plus phone completion, closed, read-error and payment-error states; test interaction and overflow; run one detector pass, fresh finish review and documentation comparison. Existing public booking and waitlist layouts remain the baseline.

## Shipped record — 9 November 2026

This records the authorized Operate extension, derived from the finished source and the evidence below. Product scope is recorded in [PRODUCT.md](../../PRODUCT.md); payment rules and verification remain authoritative in [Checkout](../../backend/docs/CHECKOUT.md) and [Checkout verification](../../backend/docs/CHECKOUT_VERIFICATION.md). The preserved direction contract above describes the intended surface; this record describes its implementation and the limits of its verification.

### Implementation and behavior

[Checkout.tsx](../src/pages/Checkout.tsx) implements `/app/appointments/:id/checkout`. [Appointments.tsx](../src/pages/Appointments.tsx) provides the appointment-details entry; [App.tsx](../src/App.tsx) restricts the route to Owner and Receptionist; [Layout.tsx](../src/components/Layout.tsx) labels the workspace breadcrumb Checkout. The first viewport places Back to appointments and the page heading above saved-visit/balance and payment-entry panels. The saved balance precedes the form on phones; payment history follows both panels.

The form records already received Cash, Card or EFT against the saved appointment price, including partial amounts. Completion and payment status stay separate: an ended eligible visit can be completed, while cancelled/no-show visits display checkout unavailable. Pending actions disable controls. A payment draft keeps its request identity for an unchanged retry, changes identity when edited, and resets after a successful payment/correction. Failed writes refetch checkout; the final error guidance tells staff to review history and explains that retrying the same payment avoids duplicate records. This is the shipped recovery behavior, rather than a requirement to manage a technical request ID.

History retains the recording time, actor, method, amount, note and receipt identity. Owner-only inline correction requires a reason and appends a full reversal; the original remains visible. Actual refunds use the salon's existing payment method. Receipt download creates a self-contained HTML file from the API response. Email is an explicit action to the booking's saved address, with queued/processed/failure feedback and a download alternative when no address exists. Processed does not establish inbox delivery.

[Collections.tsx](../src/components/Collections.tsx), mounted in owner Reports by [Dashboard.tsx](../src/pages/Dashboard.tsx), adds received payments, reversals, net collections, method totals, outstanding visit balances and history with checkout links. Its definitions distinguish payment/reversal recording dates from completed service visit dates. Outstanding is the current balance for the selected completed-visit cohort, including later payments. Existing dashboard figures, chart and team figures are labelled Completed service value.

### Comparison with the preserved visual system

Compared with both [root DESIGN.md](../../DESIGN.md) and [frontend DESIGN.md](../DESIGN.md), the extension retains gallery ground, forest actions, white flat panels, fine rules, Manrope headings, DM Sans working text, tabular ZAR figures, native labelled fields, explicit status words, Lucide icons and inherited focus/disabled treatments. It preserves the Semantic Colour, Tabular Figures and Flat Panel rules. No artwork, primitive tokens or additional motion vocabulary were introduced.

The appended checkout rules in [styles.css](../src/styles.css) establish a surface composition: two equal columns with a 24px gap, 28px panel padding, ruled balance/history rows and vertical receipt actions. At the incumbent 760px breakpoint, it becomes one column with 20px gaps, 20px/16px panel padding and stacked collection rows/actions. Local 22px section headings, 18px detail headings and 23px collection figures describe this task's hierarchy; they are not promoted into new global type tokens. The documenter also opened the unpaid 1440px and report 390px captures as source-to-render samples.

Pre-existing drift remains: root DESIGN.md describes a 245px sliding phone drawer and lacks the phone control sizing, responsive-record tables and Radix modal behavior already documented in frontend DESIGN.md and implemented in the shared interface. The root [design sidecar](../../.impeccable/design.json) predates these frontend refinements. These preserved artifacts were compared, not synchronized or rewritten; no frontend sidecar was created. The detector's incumbent color/type advisories are recorded below rather than canonized as additional rules.

### Final visual evidence and review scope

All captures use fictional intercepted API data. The parent and a fresh independent full reviewer each opened all 16 final captures. Links point to the retained evidence, with viewport width in CSS pixels:

| State | Phone | Desktop |
| --- | --- | --- |
| Unpaid | [390](../.impeccable/review/checkout-unpaid-390.png) | [1440](../.impeccable/review/checkout-unpaid-1440.png) |
| Partial | [390](../.impeccable/review/checkout-partial-390.png) | [1440](../.impeccable/review/checkout-partial-1440.png) |
| Paid | [390](../.impeccable/review/checkout-paid-390.png) | [1440](../.impeccable/review/checkout-paid-1440.png) |
| Owner correction | [390](../.impeccable/review/checkout-correction-390.png) | [1440](../.impeccable/review/checkout-correction-1440.png) |
| Reversed record | [390](../.impeccable/review/checkout-reversed-390.png) | [1440](../.impeccable/review/checkout-reversed-1440.png) |
| Collections report | [390](../.impeccable/review/checkout-report-390.png) | [1440](../.impeccable/review/checkout-report-1440.png) |

Additional phone evidence: [completion](../.impeccable/review/checkout-complete-390.png), [closed visit](../.impeccable/review/checkout-closed-390.png), [read failure](../.impeccable/review/checkout-read-error-390.png) and [payment failure](../.impeccable/review/checkout-payment-error-390.png).

The full independent review found one issue: error guidance exposed technical request-ID language. That copy was replaced with history-review and duplicate-prevention guidance. The affected payment-failure capture was regenerated and reopened; the same reviewer scored that sole fix resolved and returned `ship` limited to the scored finding. That disposition is not a second full review. Neither the downloaded receipt HTML's appearance nor live SMTP/inbox delivery was visually verified.

### Verification provenance and limits

- Backend Release build passed without warnings/errors. The initial focused checkout/architecture run passed 16 tests; two later cases for payment-date reporting and exhausted email delivery were included in the final serialized full suite: **205 passed, 0 failed/skipped, 14m50s**. Evidence: [full suite](../../.local/checkout-full-tests.log) and [initial focused run](../../.local/checkout-targeted-tests.log).
- The combined browser regression passed **19** tests (checkout 5, Manage booking 6, manual waitlist 6, automatic waitlist 2) before the final draft-identity improvement. The final **7 checkout tests** then passed, including saved-payment/lost-response retry and appointment-details entry. After the copy-only review fix, the targeted read/payment-failure test passed again. Evidence: [combined run](../../.local/checkout-browser-final.log), [final checkout run](../../.local/checkout-browser-final-fixes.log), [review-fix check](../../.local/checkout-review-fix.log).
- Payment/receipt interactions and document-overflow assertions cover **320, 390, 768 and 1440px**. Correction/reversal and reporting cover **390 and 1440px**. Failure recovery, long content, completion, cancelled visits, missing email, stylist denial and entry-point checks cover **390px**. These are browser widths, not physical-device, Safari or screen-reader results. Browser receipt responses are synthetic, so successful download interaction does not prove actual receipt-document layout.
- Frontend unit tests passed **12** before the last draft-identity/copy refinements. The final production build and lint passed after the copy fix, with exit 0 confirmed in the parent run. Evidence: [earlier frontend checks](../../.local/checkout-frontend-final.log) and [final build/lint](../../.local/checkout-frontend-review-final.log). The earlier unit result is not represented as a rerun against the final copy.
- The single [detector result](../../.local/checkout-detect.json) is UTF-16LE: **0 primary findings, 241 advisories**, largely incumbent color/type ramps. It was not rerun after the copy correction; advisories are not a claim of zero technical or design debt.
- Migration **20261109091015_AppointmentCheckout** was applied using the migration-only command. Read-only checks found **0 payment records and 0 recorded amount**, with no pending EF model changes. Evidence: [migration log](../../.local/checkout-migration.log). No actual salon payments or receipt emails were created and the user's API was not restarted; it must restart to expose the new endpoints.

Backend tests use isolated SQL databases, Preview mail and disabled hosted delivery. Browser tests intercept fictional APIs. This evidence does not establish live SMTP hand-off/inbox delivery, bank/card processing, or an end-to-end checkout against the running salon API. Existing completed visits receive no inferred payment backfill. The implementation remains limited to received-payment records, partial balances, full owner reversals, HTML/explicit-email receipts and separate collection reporting; payment gateways, deposits, tax invoices, discounts/tips and reconciliation remain outside this extension.
