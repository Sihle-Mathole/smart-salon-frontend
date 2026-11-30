# Daily cash-up

Mode: Operate. Prescribed extension of the existing checkout and collection workflow. Owner and receptionist access; owner-only reopening. User approved the proposed opening-float, movements, counted totals, discrepancy explanations, closing, audit and export scope by asking to implement it.

## Direction contract

THESIS: Compare the day's recorded money with the drawer and manually confirmed card/EFT totals; preserve each closing and its explanation.

OWN-WORLD: Inherit the current checkout surface: gallery ground, forest actions, flat white panels, ruled rows, Manrope headings, DM Sans, native labelled fields and Lucide icons. Preserve DESIGN.md and tokens.

STORY: Choose the SAST date; start with a float; record cash movements; compare the three methods; close with counted/confirmed totals; inspect history/export; an owner can reopen with a reason.

FIRST VIEWPORT: Heading and date, state, refresh/export actions and a top Start cash-up or Count and close jump action, followed by a ruled method comparison. Open totals omit empty counted/confirmed and difference rows; saved closing totals include them. Opening or closing fields follow the comparison; cash movements and chronological audit follow in the document. Phone order stays the same with vertically labelled method rows.

FORM: Code-led prescribed extension, no concept tournament or seed required. Explicit submissions, persistent request identity on unchanged retry, disabled pending controls, visible differences before close, required discrepancy reason. ZAR and SAST throughout.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. Preserve incumbent system files; no new raster assets. Verify phone/desktop states, keyboard interactions, errors, empty/history/long content, role controls and overflow with synthetic data; run detector once and independent finish review.

## Shipped record — 9 November 2026

Disposition: **ship**, with no material fixes in the [independent finish review](../../.local/cash-up-ui-review.md). The parent inspected all 16 final captures. The documenter sampled the phone start, desktop variance and phone checkout captures against the shipped source and incumbent system. This is an ordinary Operate extension, with no new visual world, artwork, production raster assets or design tokens. Captures below are review evidence, not application assets.

[CashUp.tsx](../src/pages/CashUp.tsx) implements the expected/saved comparisons, float, reasoned cash movements, counted/confirmed totals, discrepancy explanation, preserved closing disclosures, export, recovery and owner reopening. [Checkout.tsx](../src/pages/Checkout.tsx) supplies the Daily cash-up entry; [Layout.tsx](../src/components/Layout.tsx) supplies the front-desk navigation entry. [styles.css](../src/styles.css) retains the gallery ground, forest actions, white panels, fine rules and existing fields. Cash/Card/EFT comparisons use three columns above 1000px and stack below; close/movement forms stack at 760px. The top jump action reaches the labelled form without moving it ahead of the comparison.

Behaviour and persistence authority: [Daily cash-up](../../backend/docs/CASH_UP.md). Test scope, migration and operational provenance: [verification](../../backend/docs/CASH_UP_VERIFICATION.md). CSV reports support manual reconciliation; card/EFT confirmation is manual and record reversals do not perform refunds or bank settlement.

## Final visual evidence

All captures use fictional fixture data with intercepted browser APIs. Widths are CSS pixels; captures include the full document. The [browser fixture](../e2e/cash-up.spec.ts) and [checkout regression fixture](../e2e/checkout.spec.ts) are their source. All 16 were inspected by the parent and independent reviewer.

| State | Phone, 390px | Desktop, 1440px |
| --- | --- | --- |
| Start / opening float | [Capture](../.impeccable/review/cash-up-start-390.png) | [Capture](../.impeccable/review/cash-up-start-1440.png) |
| Open / entered variance | [Capture](../.impeccable/review/cash-up-variance-390.png) | [Capture](../.impeccable/review/cash-up-variance-1440.png) |
| Closed / saved totals | [Capture](../.impeccable/review/cash-up-closed-390.png) | [Capture](../.impeccable/review/cash-up-closed-1440.png) |
| Reopened / retained closing | [Capture](../.impeccable/review/cash-up-reopened-390.png) | [Capture](../.impeccable/review/cash-up-reopened-1440.png) |
| Read error / retry | [Capture](../.impeccable/review/cash-up-read-error-390.png) | — |
| Write error / retained draft | [Capture](../.impeccable/review/cash-up-write-error-390.png) | — |
| Lost committed response / retry | [Capture](../.impeccable/review/cash-up-lost-response-390.png) | — |
| Empty date | [Capture](../.impeccable/review/cash-up-empty-390.png) | — |
| Long content | [Capture](../.impeccable/review/cash-up-long-390.png) | — |
| Receptionist / closed day | [Capture](../.impeccable/review/cash-up-receptionist-closed-390.png) | — |
| Checkout / cash-up entry | [Capture](../.impeccable/review/checkout-unpaid-390.png) | [Capture](../.impeccable/review/checkout-unpaid-1440.png) |

## Verification and system preservation

- [Final browser run](../../.local/cash-up-browser-final.log): **13 passed** (6 cash-up, 7 checkout). Cash-up lifecycle exercised 320/390/768/1440px; recovery, empty/long content and role cases used 390px. Required amounts, discrepancy explanation, unchanged retry identity, history, export, date/menu discovery and role denial are covered.
- [Final frontend checks](../../.local/cash-up-frontend-final.log): production build, lint and **12 unit tests passed**. [Focused backend run](../../.local/cash-up-tests-final.log): **27 passed** (9 cash-up, 14 checkout, 4 architecture). The whole backend suite was not rerun. Backend tests used isolated LocalDB, Preview mail and disabled delivery workers; browser tests used fake APIs.
- [Single detector report](../../.local/cash-up-detect.json), UTF-16LE: **0 primary findings, 241 advisories**, largely existing colour/type ramp documentation. It was not rerun. The independent review found no new cash-up CSS findings or visible craft-floor refusal.
- [Migration log](../../.local/cash-up-migration.log): `20261109120941_DailyCashUp` applied. [EF model check](../../.local/cash-up-model.log): no pending changes. Read-only local metadata found 0 cash-up days, 0 events and 1 existing payment; no pre-task live payment count comparison was made. Verification made no live cash-up or payment writes. The running API was not restarted; restart is required to load the endpoints and closed-day checkout guard.

Preserved without edits in this documentation pass: [PRODUCT.md](../../PRODUCT.md), [root DESIGN.md](../../DESIGN.md), [frontend DESIGN.md](../DESIGN.md) and the incumbent [design sidecar](../../.impeccable/design.json). Palette, Manrope/DM Sans roles, tabular money, the Semantic Colour Rule and Flat Panel Rule remain applicable. Pre-existing documentation drift remains: root DESIGN.md describes the older 245px sliding mobile rail and omits later phone control rules; frontend DESIGN.md reflects the modal drawer and 44px controls implemented in Layout/styles. The older root sidecar also retains earlier component examples. No frontend sidecar exists. This ordinary extension does not authorize repairing or canonizing that drift.

These checks do not establish physical-device, Safari, screen-reader or bank/terminal integration behaviour. No comp, concept tournament or new identity was required for this prescribed extension. The [registered surface copy](../.impeccable/surfaces/src-pages-cashup-tsx.md) preserves the same six direction blocks.
