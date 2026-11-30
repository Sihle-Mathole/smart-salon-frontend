---
version: 1
slug: "src-pages-inventory-tsx"
primary_target: "src/pages/Inventory.tsx"
related_targets: ["src/pages/Checkout.tsx","src/components/RetailCheckout.tsx","src/components/Collections.tsx","src/components/Layout.tsx"]
---

# Inventory and retail checkout

Mode: Operate. A prescribed local extension of catalogue, checkout and collections. Inherit the established composition and design system; no visual-world or concept round is needed.

## Direction contract

THESIS: Keep stock decisions beside a searchable product register and sell products on the existing visit bill. The register owns quantities, not decorative metrics.

OWN-WORLD: Existing forest actions, warm ground, white ruled panels, Manrope headings, DM Sans controls and Lucide icons. Reuse responsive tables, fields and protected-focus edit forms.

STORY: Owners create products, record deliveries or usage, and review a chronological stock ledger. Receptionists inspect availability and add a basket before the visit's first payment. Full settlement deducts stock atomically; owners explicitly return products after reversing all payments.

FIRST VIEWPORT: Existing page heading with Add product at the right, search and stock/status filters, then product rows with SKU, price, available stock, explicit low-stock state and owner actions. On phones rows become labelled records. Checkout adds a ruled product section before payment history; collections adds service/product allocation figures.

FORM: Precisely specified local catalogue/checkout extension, inherited visual world; seed: not applicable. Code-led; incumbent checkout and catalogue are visual references.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Quality bar: no horizontal page overflow at 320/390/768/1440px, 44px phone targets, labelled inputs, recoverable failures, stable retry request IDs, explicit unreserved stock and service-first allocation, role protection, immutable receipts and stock history. No shipping raster assets.

## Shipped disposition — 10 November 2026

**Ship.** All sixteen required inventory captures plus the incumbent checkout capture were opened by the finish reviewer; no material fixes remain. The register uses its own 700px container breakpoint for labelled records, preserving the inherited forest actions, warm ground, white ruled panels, Manrope/DM Sans type and Lucide controls. Product forms, draft confirmation, sold/removed history and owner-only stock actions follow the existing operational components.

The [surface record](../../docs/INVENTORY_SURFACE.md) records shipped behavior and finish evidence; the [owner and desk guide](../../docs/INVENTORY.md) explains the workflow. Backend rules and separate-run results are in `backend/docs/INVENTORY.md` and `backend/docs/INVENTORY_VERIFICATION.md` at the workspace root. Frontend build/lint, 17 unit tests, ten final focused inventory backend tests, 38 existing financial/architecture tests and 39 distinct browser cases have passing evidence across the recorded runs; no full combined all-green run is claimed.

No approved comp, new visual world or shipping raster applies. The single detector reports zero primary and 250 advisory findings; inherited palette/type documentation drift is preserved. Root/frontend `DESIGN.md` and root `.impeccable/design.json` remain unchanged against `.local/workspace-panel-preserved-design.json`. Full five-section review: `.local/inventory-finish-review.md`.
