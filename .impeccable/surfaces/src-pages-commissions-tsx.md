---
version: 1
slug: "src-pages-commissions-tsx"
primary_target: "src/pages/Commissions.tsx"
related_targets: ["src/components/Layout.tsx"]
---

# Staff commissions and payouts

Mode: Operate. Prescribed extension of the existing team and checkout workflows. User approved the proposed first version: one percentage per stylist, owner-managed payouts and a personal earnings page. No service-specific rates in this version.

## Direction contract

THESIS: Make payment-based earnings and payout balances understandable, with a saved rate on each payment and traceable corrections.

OWN-WORLD: Inherit team/checkout gallery ground, forest actions, flat white panels, ruled rows, Manrope headings, DM Sans, labelled native fields and Lucide icons. Preserve DESIGN.md and tokens.

STORY: Owner selects a team member, reviews earned/adjusted/paid/balance totals, changes the rate for future payments and records an actual payout. Stylists see only their own earnings and payout history. Reversals retain history and can produce a balance to carry forward.

FIRST VIEWPORT: Heading, owner team selector and View selected earnings jump, then the team lifetime balance report and per-member current rates. Selected individual details follow with current rate, Refresh earnings and ruled lifetime totals. Owner rate and payout forms follow; earnings, payouts and rate history follow in the document. Stylists start with their own detail and histories. Phone order remains consistent with stacked forms and wrapped rows; the top jump reaches selected details below the team report.

FORM: Code-led prescribed extension, no concept tournament/seed required. Rate defaults to zero until configured. Explicit submit, pending controls, preserved drafts and request identity on unchanged retry, visible errors and signed adjustments. Owner-only inline payout correction requires a reason. ZAR and SAST; recent histories labelled while totals include all entries.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. No new assets/tokens; inspect phone/desktop owner, stylist, zero, negative, correction, failure and long-content states; run one detector, independent review and documentation comparison.

## Shipped record — 9 November 2026

Disposition: **ship**, with no material fixes in the [independent finish review](../../../.local/commissions-ui-review.md). The parent and independent reviewer opened all 14 final captures. The documenter sampled owner desktop, correction phone, negative phone and stylist desktop against the shipped source and incumbent system. This is an ordinary Operate extension; no concept seed, tournament, comp, new visual world, design tokens or application raster assets were required. The PNGs below are synthetic review evidence.

[Commissions.tsx](../../src/pages/Commissions.tsx) implements the owner team report, selected lifetime figures, future-payment rate form, manual payout record, inline reasoned correction and signed histories. The top **View selected earnings** link reaches the focusable selected-detail section; each team row also offers **View earnings**. The team report includes inactive profiles and separates positive outstanding balances from negative adjustments. Selected-detail refresh reloads individual and team figures. The updated FIRST VIEWPORT records this reviewed arrangement rather than implying that selected details precede the team report.

[App.tsx](../../src/App.tsx) protects the route for Owner/Stylist. [Layout.tsx](../../src/components/Layout.tsx) labels it **Commissions** for the owner and **My earnings** for the stylist; receptionists have no entry or access. Personal earnings request the server-resolved `/mine` endpoint and omit the team report, rate form, payout form, correction controls and rate audit.

Behaviour and persistence authority: [Staff commissions and payout tracking](../../../backend/docs/COMMISSIONS.md). Operational and automated evidence: [Commission verification](../../../backend/docs/COMMISSIONS_VERIFICATION.md). One percentage per stylist defaults to 0%; each new payment snapshots its percentage and rounded earning, including partial payments and zero-rate entries. Reversal adds the exact negative saved earning. Existing payments are not backfilled. Totals cover the lifetime; individual earnings/payout histories show the latest 100 entries with a truncation notice, and rate history shows the latest 50 changes.

Cash/EFT payouts record payments the owner has already made. Recording or correcting a payout does not transfer money, run payroll, change appointment balances or alter cash-up totals. A cash withdrawal must separately be recorded in [Cash-up](../../../backend/docs/CASH_UP.md). Corrections preserve the original and signed reversal with a reason; actual recovery or a corrected transfer remains separate. A negative balance is labelled **Adjustment to carry forward**, future earnings offset it and another payout is unavailable until the balance is positive.

## Final visual evidence

All captures derive from the fictional, intercepted API responses in the [commission browser fixture](../../e2e/commissions.spec.ts). Captures start at document top and include the full available document; the short read-error state fits its 390×900 viewport. Widths are CSS pixels. All 14 were opened by the parent and independent reviewer.

| State | Phone, 390px | Desktop, 1440px |
| --- | --- | --- |
| Owner / initial earnings | [Capture](../review/commissions-owner-390.png) | [Capture](../review/commissions-owner-1440.png) |
| Payout recorded | [Capture](../review/commissions-paid-390.png) | [Capture](../review/commissions-paid-1440.png) |
| Inline correction / reason entered | [Capture](../review/commissions-correction-390.png) | [Capture](../review/commissions-correction-1440.png) |
| Personal stylist earnings | [Capture](../review/commissions-stylist-390.png) | [Capture](../review/commissions-stylist-1440.png) |
| Negative carry / reconciled histories | [Capture](../review/commissions-negative-390.png) | [Capture](../review/commissions-negative-1440.png) |
| Read error / retry | [Capture](../review/commissions-read-error-390.png) | — |
| Lost committed response / retained payout draft | [Capture](../review/commissions-write-error-390.png) | — |
| Empty earnings and payouts | [Capture](../review/commissions-empty-390.png) | — |
| Long content | [Capture](../review/commissions-long-390.png) | — |

The correction captures show the inline form before submission; automated checks verify the resulting original-plus-reversal history. The final negative captures reconcile R50 earned, R50 payment adjustment and R20 prior payout to R20 carried forward, with the original earning, exact negative adjustment and prior payout visible together.

## Verification and system preservation

- [Final browser regression](../../../.local/commissions-browser-final.log): **19 passed** (6 commission, 7 checkout, 6 cash-up). The owner rate/payout/correction flow covers **320/390/768/1440px**; personal and negative states cover **390/1440px**; failure, empty, long-content and role cases use **390px**. Coverage includes team selection, keyboard activation/focus of the selected-earnings link, receptionist denial and an unchanged R40 payout retry after a lost committed response leaves only R10 available. Its draft and request identity persist, no duplicate payout is created and team/detail balances refresh.
- After that final regression, only the negative fixture was completed with histories matching its totals. Its [targeted check passed and both negative captures were regenerated](../../../.local/commissions-negative-captures.log). No production source changed after the 19-test regression.
- [Final frontend checks](../../../.local/commissions-frontend-final.log): production build, lint and **12 existing unit tests passed**. [Focused backend run](../../../.local/commissions-tests-final.log): **38 passed, 0 failed/skipped** (11 commission, 14 checkout, 9 cash-up, 4 architecture). The whole backend suite was not rerun. Backend tests use isolated LocalDB, Preview mail and disabled hosted mail workers; browser checks use synthetic APIs.
- [Single detector artifact](../../../.local/commissions-detect.json), UTF-16LE: **0 primary findings, 244 advisories**, largely inherited colour/type documentation. It was inspected without rerunning the detector. The independent finish review found no material fix; no detector advisory was converted into a new system rule.
- [Migration-only log](../../../.local/commissions-migration.log): **20261109130409_StaffCommissions** applied without starting hosted workers. [Read-only metadata](../../../.local/commissions-metadata.log) confirms the marker and **0 rates, 0 rate audits, 0 earning/adjustment entries and 0 payouts**. [EF model check](../../../.local/commissions-model.log): no pending model changes. No live financial writes, emails or actual stylist rates were seeded. The running API was not restarted; restart is required to load commission endpoints and atomic checkout accrual.

[styles.css](../../src/styles.css) continues gallery ground, forest actions, flat bordered white panels, fine rules, native fields, inherited focus and tabular money. Commission panels use the same operational padding (28px desktop; 20px 16px phone) as checkout/cash-up. Owner forms use two equal columns above 760px and stack below; team rows use four columns above 1000px, two below and one at phone widths. Histories wrap into one column on phones. The page title retains Manrope; working section headings and collection figures inherit DM Sans as on checkout/cash-up. These surface-specific sizes do not introduce a new type ramp. No imagery or added motion vocabulary was introduced.

Preserved without edits in this documentation pass: [PRODUCT.md](../../../PRODUCT.md), [root DESIGN.md](../../../DESIGN.md), [frontend DESIGN.md](../../DESIGN.md) and the incumbent [root design sidecar](../../../.impeccable/design.json). The Semantic Colour Rule, Tabular Figures Rule and Flat Panel Rule remain applicable. Pre-existing drift remains: root DESIGN.md describes the older 245px sliding mobile rail and omits later phone control/table rules; frontend DESIGN.md reflects the modal drawer, 44px controls and 16px phone fields implemented in Layout/styles. The older root sidecar retains earlier component examples; no frontend sidecar exists. This extension does not repair or canonize that drift, or promote inherited undocumented colour/type values into new tokens.

These checks do not establish physical-device, Safari, screen-reader, bank/terminal integration or a complete payroll/accounting audit. Service-specific rates, date-range reporting, commission export and payroll integration remain outside this version. The [frontend surface record](../../docs/COMMISSIONS_SURFACE.md) retains the same six direction blocks and shipped record.
