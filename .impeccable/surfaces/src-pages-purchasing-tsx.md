# Purchasing surface

Mode: Operate. Artifact: src/pages/Purchasing.tsx; routes /app/suppliers and /app/purchase-orders including new, detail and edit states.

Prescribed local extension of Inventory. Follow the six-block direction contract and quality bar in [docs/PURCHASING_SURFACE.md](../../docs/PURCHASING_SURFACE.md). Inherit the existing visual system; no new visual world, concept seed, comp or raster assets apply. Owner-only contacts and expected costs; manual ordering and atomic partial receiving. Preserve existing sidebar, tokens, checkout and stock history.

Fresh finish review: **ship**, no material fixes, all 22 final captures inspected. Owner guide and verification are linked from the canonical surface contract. The documentation handoff preserves the existing DESIGN.md files and sidecar; inherited drift is outside this extension.

## Supplier returns finish — 18 November 2026

This code-led Operate extension puts the owner’s return form and audit entries under the source delivery. It shows returnable and on-hand limits for partial or full returns, records the actor, time and reason, and links the Inventory stock movement back to the delivery. **Check return status** keeps the original request available after **Refresh order**. [Owner guide](../../docs/PURCHASING.md#record-a-supplier-return)

The re-review cleared all three fixes and returned **ship**. The interruption flow reuses the request and deducts stock once, the reason wraps on a 320 px screen, and `PRODUCT.md` reflects the shipped capability. The scoped detector returned `[]`. Verification passed 42 selected backend cases, 17 frontend unit tests, 16 Playwright cases, the production build and lint. The local `20261118120336_SupplierReturns` migration was applied and verified. [Finish review](../../../.local/supplier-returns-finish-review.md)

Reviewed captures in `frontend/.impeccable/review` cover the return form and saved return at 320, 390, 768 and 1440 px, plus the [interrupted return](../review/purchasing-return-error-390.png) and [stock history link](../review/purchasing-return-ledger-390.png) at 390 px.

The form reuses forest actions, ruled white panels, labelled fields and the existing type ramp. This extension adds zero system tokens and ships zero raster assets. Inherited documentation drift stays outside this pass. The root navigation description and sidecar examples predate the frontend’s modal mobile drawer, and existing purchasing headings use a larger size than the general panel title role.

## Supplier credits finish — 18 November 2026

This code-led Operate extension puts expected credit, partial credit notes and tabular ZAR balances on the original return. The follow-up list uses the existing ruled panels to group outstanding returns by supplier and links directly to each return. [Owner guide](../../docs/PURCHASING.md#track-supplier-credit)

The re-review returned **ship** after the list added return reasons and times, the interrupted-save message clarified how to confirm the original request, and keyboard focus returned to a credit action when the form closed. Captures cover the expected-credit form, credit-note form and supplier list at 320, 390, 768 and 1440 px, plus interrupted-save recovery at 390 px. [Expected credit](../review/purchasing-credit-expected-320.png) · [Credit note](../review/purchasing-credit-note-768.png) · [Supplier credits](../review/purchasing-credit-queue-1440.png) · [Recovery](../review/purchasing-credit-retry-390.png)

The scoped detector returned `[]`. Verification passed 10 backend purchasing cases, an isolated credit API recheck, 15 Playwright purchasing cases, a four-case credit recheck, the production build and lint. The local `20261118130837_SupplierCredits` migration was applied and verified.
