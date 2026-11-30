# Suppliers and purchase orders

Mode: Operate. Prescribed extension of Inventory and its ruled product register. The user approved the proposed suppliers, purchase orders, partial receiving and low-stock restocking workflow. Code-led; no identity or composition tournament applies.

## Direction contract

THESIS: Close the loop between low stock and a recorded delivery. Order quantities, received quantities and outstanding quantities remain visible together.

OWN-WORLD: Inherit forest actions, warm ground, white ruled panels, Manrope headings, DM Sans fields and Lucide icons. Preserve the existing shell, responsive records and buttons.

STORY: An owner adds a supplier and supplied products, saves a draft with expected costs, marks an externally arranged order as ordered, then records full or partial deliveries. Each receipt changes stock once. Cancellation retains received stock and history.

FIRST VIEWPORT: Inventory links to Purchase orders and Suppliers; each low-stock row offers Reorder. Registers lead with search and status, then labelled records. Draft editing uses supplier details above product lines and a visible total. Order detail leads with supplier and status, followed by ordered/received/outstanding columns and a receiving form. Phone layouts stack controls and labelled rows.

FORM: Prescribed local extension, code-led, seed: not applicable. Signature interaction is entering only delivered quantities and seeing the order's outstanding quantities and stock update together. Motion inherits existing controls and reduced-motion behavior.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Quality bar: 320/390/768/1440px; no page overflow, readable long supplier/product names, labelled keyboard controls and 44px phone actions. Stable retry identities, unique delivery references, explicit manual ordering, cancellation reasons, errors and empty states. No new visual tokens or shipping raster assets.

## Finish — 10 November 2026

The fresh finish reviewer individually inspected all 22 final purchasing captures and the incumbent Inventory reference and returned **disposition: ship**, with no material fixes. The full review is `.local/purchasing-finish-review.md`. Mobile ordered/received/outstanding rows retain clear associations; supplier and draft forms use existing controls; errors, partial/final deliveries and cancellation retain their documented meaning.

Validation: 29 distinct selected backend cases, 17 frontend unit tests, 18 distinct selected browser cases across successful runs, final production build and lint. One detector returned 0 primary findings and 253 advisories from scoped files, predominantly inherited stylesheet values. No second scan ran. The local purchasing migration was applied in migration-only mode. See [verification](../../backend/docs/PURCHASING_VERIFICATION.md) for exact scope and logs. The new [owner guide](PURCHASING.md) records the workflow and limitations. Existing DESIGN.md files and sidecar remain preserved; inherited documentation drift is outside scope.
