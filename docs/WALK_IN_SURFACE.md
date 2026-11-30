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

## Finish — 10 November 2026

The fresh reviewer opened all thirteen captures and scored all three listed fixes resolved on the verdict pass: **disposition: ship**, scoped to those corrections. Search fields now use the register's container width and remain usable at every tested size. The hypothetical nullable outstanding-route issue was withdrawn after checking the appointment-only API contract; mixed money entries correctly link to walk-in sales. PRODUCT.md and the [owner and desk guide](WALK_IN_RETAIL.md) record the authorized extension.

See [verification evidence](../../backend/docs/WALK_IN_RETAIL_VERIFICATION.md) for 56 distinct selected backend cases, 17 frontend unit tests, 24 distinct browser cases across recorded runs, final build/lint, local migration and the single detector result. The documenter preserved the incumbent DESIGN.md files and sidecar; inherited drift remains outside this extension. No shipping raster assets, approved comp or concept seed apply.
