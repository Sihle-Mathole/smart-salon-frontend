---
version: 1
slug: "src-pages-cashup-tsx"
primary_target: "src/pages/CashUp.tsx"
related_targets: ["src/components/Layout.tsx"]
---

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

Disposition: **ship**; [independent review](../../../.local/cash-up-ui-review.md) found no material fixes and examined all 16 final captures. The parent inspected all 16; the documenter sampled phone start, desktop variance and phone checkout for system comparison. The [full surface record](../../docs/CASH_UP_SURFACE.md) links every capture, source, check and operational limitation. Captures use synthetic fixtures with fake APIs, not live salon data; no new application artwork, raster assets, tokens or visual world were introduced.

The final [CashUp.tsx](../../src/pages/CashUp.tsx), [Checkout.tsx](../../src/pages/Checkout.tsx), [Layout.tsx](../../src/components/Layout.tsx) and [styles.css](../../src/styles.css) preserve checkout's gallery/forest system. Comparisons stack below 1000px; close/movement forms stack at 760px. Top Start cash-up / Count and close links reach the later form. Open comparisons omit unentered counted/difference rows; saved reports retain them and history survives owner reopening.

Evidence: [browser](../../../.local/cash-up-browser-final.log) **13 passed** (6 cash-up, 7 checkout), lifecycle at 320/390/768/1440px; [frontend](../../../.local/cash-up-frontend-final.log) build/lint/**12 unit tests passed**; [backend](../../../.local/cash-up-tests-final.log) **27 passed** (9 cash-up, 14 checkout, 4 architecture). The [single detector](../../../.local/cash-up-detect.json), UTF-16LE, reported 0 primary findings and 241 advisories; it was not rerun. Backend tests used isolated LocalDB, Preview mail and disabled workers; browser APIs were intercepted. The whole backend suite was not rerun.

[Behaviour authority](../../../backend/docs/CASH_UP.md) and [verification provenance](../../../backend/docs/CASH_UP_VERIFICATION.md) record manual card/EFT confirmation and CSV reconciliation, the applied migration, no pending EF model changes and read-only local counts of 0 cash-up days/events and 1 existing payment. No live cash-up/payment writes were made by verification. The running API still needs a restart for the new endpoints and closed-day guard. Browser evidence does not establish physical-device, Safari, screen-reader or bank/terminal integration behaviour.

Preserved in this pass: [PRODUCT.md](../../../PRODUCT.md), [root DESIGN.md](../../../DESIGN.md), [frontend DESIGN.md](../../DESIGN.md) and [root sidecar](../../../.impeccable/design.json). Pre-existing root documentation/sidecar examples lag frontend's modal drawer and phone control rules; no frontend sidecar exists. The full record reports this drift without repair or promotion into a new rule.
