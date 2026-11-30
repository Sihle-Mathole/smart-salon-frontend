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

## Shipped surface

Owners and receptionists open **Inventory** at `/app/inventory`; stylists have no access. The register searches product names/SKUs and filters active, low-stock, archived or all products. Owners see cost and create/edit, stock and history actions; receptionists see availability and selling prices. Product forms reuse the protected-focus, scrollable dialog. Failures leave entered values available for correction or an unchanged retry; a stale product must be reopened from the refreshed register.

The white ruled register uses its own available width: at 700px or less, rows become labelled two-column records even when the desktop navigation or workspace panel narrows the page. Names and SKUs wrap, owner actions remain in view, and phone controls retain the incumbent 44px targets. The retail picker stacks at the existing tablet/phone breakpoints; saved and removed baskets keep their product lines visible.

Checkout adds **Products on this visit** before payment history. Draft lines require **Add products to bill** or clearing before recording a payment. The saved basket explicitly says that stock is unreserved; final settlement rechecks and deducts stock atomically. Payment reversals retain sold status until an owner confirms a whole-basket return after net payments reach zero. Collections reports service/product allocations separately and explains the service-first payment allocation. Existing bill and receipt snapshots remain historical records.

See the [owner and desk guide](INVENTORY.md), [server rules and limits](../../backend/docs/INVENTORY.md) and [verification record](../../backend/docs/INVENTORY_VERIFICATION.md).

## Finish record — 10 November 2026

**Disposition: ship.** The finish reviewer opened all sixteen required inventory captures and the incumbent checkout capture. The five review sections (persistence, fidelity, ceiling, material_fixes and keep) report no material fixes. Reviewed states include the register at 1440/768/390/320px, create dialog, stock error/history, empty register, draft basket, sold basket and returned basket. Evidence is under `frontend/.impeccable/review/inventory-*.png`; the full review is `.local/inventory-finish-review.md` at the workspace root. Review conclusions about backend behavior use the supplied test evidence rather than an independent backend audit.

Final frontend build/lint and 17 unit tests pass. Ten new backend inventory tests pass in the final focused run; 38 existing financial/architecture tests passed in an earlier run whose inventory currency-format assertion was subsequently corrected. Browser evidence records 39 distinct passing cases across several runs, including the final 12 inventory/checkout passes. This is combined scoped evidence, not one full all-green suite run; the verification record retains intermediate assertion failures and their resolutions.

The single scoped detector reports zero primary and 250 advisory findings. Existing palette/type documentation drift remains unmodified and is not canonized as a new rule. Root/frontend `DESIGN.md` and root `.impeccable/design.json` match `.local/workspace-panel-preserved-design.json`; this ordinary extension establishes no new visual system. No shipping rasters or dependencies were introduced.
