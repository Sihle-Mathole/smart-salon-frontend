---
version: 1
slug: "src-pages-walkinsales-tsx"
primary_target: "src/pages/WalkInSales.tsx"
related_targets: ["src/pages/Inventory.tsx","src/components/RetailCheckout.tsx","src/components/Collections.tsx","src/pages/CashUp.tsx"]
---

# Walk-in retail checkout

Mode: Operate. Prescribed local extension of Inventory, RetailCheckout, payment history, collections and cash-up. The user's implementation request approves the proposed workflow. Existing design and composition remain authoritative; no concept round or new visual world applies.

## Direction contract

THESIS: Sell products at the desk without creating a visit. A saved basket, its balance and its money history form one sale.

OWN-WORLD: Inherit forest actions, warm ground, white ruled panels, Manrope headings, DM Sans controls and Lucide icons from inventory and appointment checkout.

STORY: Owner or receptionist selects products and an optional existing client, saves the basket, records received payments, then downloads or explicitly emails a receipt. Full payment deducts stock. Owner corrections precede a whole-basket return.

FIRST VIEWPORT: Inventory offers New sale and Sales history. The new-sale screen places optional client above the incumbent product picker. Saved checkout pairs sale identity and balance with payment entry, followed by products and payment history. Phones stack panels and wrap actions. Sale history uses searchable labelled records with pagination.

FORM: Narrow prescribed extension of existing catalogue and checkout; code-led, seed: not applicable. Signature interaction is saving an unreserved basket into a persistent checkout, then seeing its status and stock change together on settlement.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Quality bar: 320/390/768/1440px without horizontal overflow; labelled fields, keyboard access, 44px phone controls, stable retry IDs, clear unreserved stock and refund explanations, owner correction boundaries. No shipping raster assets or design-system changes.

## Shipped disposition — 10 November 2026

Fresh reviewer: **ship** on the verdict pass, with all three listed fixes resolved. The mobile search correction is verified at 320/390/768/1440px; the outstanding-route concern was withdrawn after inspecting the actual backend contract; PRODUCT.md now records authorized walk-in sales. See [surface record](../../docs/WALK_IN_SURFACE.md), [desk guide](../../docs/WALK_IN_RETAIL.md) and `backend/docs/WALK_IN_RETAIL_VERIFICATION.md` at the workspace root. Incumbent DESIGN.md files and sidecar remain unchanged; no shipping raster assets or new visual world apply.
