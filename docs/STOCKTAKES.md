# Stocktakes: owner guide

Owners open **Inventory → Stocktakes** to compare physical counts with saved stock and confirm a reviewed adjustment. Receptionists and stylists cannot manage stocktakes. Starting a count does not reserve stock or stop sales and deliveries; coordinate counting with the salon so products do not move unnoticed.

## Start and save a count

1. Choose **Start stocktake**, find products by name or SKU and select 1–100 different products. Archived products may be included.
2. Choose **Start count**. The draft captures each product's name, SKU, expected stock and product version.
3. Enter a whole **Physical count** from 0 to 1,000,000 for each product. **0** means none remain; a blank field means the product has not been counted.
4. Review **Difference**, which is the physical count minus expected stock. Enter a **Discrepancy reason** for every non-zero difference. Reasons support up to 300 single-line characters.
5. Choose **Save counts**. Draft saving retains counts and reasons without changing Inventory. You may save an incomplete draft and return later.

**Expected** is the stock captured when the session started, or when that changed product was last refreshed. **Current** is the latest stock read from Inventory. **Difference** always compares your count with Expected. Save edits before leaving the page: unsaved counts and reasons are not retained.

## Review and confirm adjustments

Save all edits, then choose **Check current stock** to load the latest product state. The check is unavailable while counts or reasons have unsaved edits. A check does not lock stock; the server checks every product again during confirmation.

**Confirm stock adjustments** becomes available only when every product is counted, every difference has a reason, all edits are saved and no changed product requires recounting. Review the quantities and reasons before choosing it. Confirmation applies all differences together and closes the stocktake. A non-zero difference creates an Adjustment in stock history with the stocktake reference and reason; matching counts create no zero-quantity movements. If any product fails the checks, no product is adjusted.

Confirmation does not change product prices or costs, purchase orders or payment records. A confirmed session retains its saved counts, reasons and dated actor history and cannot be edited. Current stock can change after confirmation as the salon continues trading.

## Handle changed products and conflicts

Sales, deliveries, stock movements and product edits can change a product's version during counting. Even a product edit that leaves its quantity unchanged requires a recount. If any selected product version changed, confirmation is blocked without applying any adjustments.

1. Save your edits, then choose **Check current stock** to identify products labelled **Changed — recount required**.
2. Choose **Refresh changed products**. This updates changed products' expected stock, name/SKU snapshot and version, and clears their saved counts and reasons. Unchanged products keep their saved counts and reasons. **All unsaved edits in the form are discarded**, including edits to unchanged products.
3. Physically recount the changed products, enter any discrepancy reasons and choose **Save counts**.
4. Check current stock and review the whole session again before confirming. If products change again, repeat the refresh and recount.

A stocktake-version conflict means another window or owner changed or closed the session. Reopen it from **Stocktakes** to review the latest saved state before continuing. This can discard unsaved form edits. A closed session accepts no further changes.

## Cancel or revisit a session

In a Draft, choose **Cancel stocktake**, enter a reason and choose **Confirm cancellation**. Cancellation leaves Inventory unchanged and retains the saved counts and action history. Save any edits you want retained before cancelling. Cancelled sessions cannot be edited or confirmed.

The register shows newest sessions first. Use **Previous** and **Next** for pages of 50, then **Open stocktake** to review its status, quantities and **Stocktake history**. History identifies who started, saved, refreshed, confirmed or cancelled the session and when; times are shown in SAST.

## Recover from an interrupted action

Retrying an unchanged action in the same form retains its request identity, so a successful action is not applied twice. Changing its inputs creates a new request. After an uncertain response, reopen the stocktake and review its status and history before submitting a replacement action. A confirmed session cannot apply a second adjustment through a separate confirmation request.

Stocktakes do not include scheduled counts, barcode scanning, valuation reports, supplier returns or approval by a second owner. The owner's confirmation is the approval step. Physical movement that was never recorded in the application still requires a physical recount.

See [server behavior and limits](../../backend/docs/STOCKTAKES.md) and the [surface direction contract](STOCKTAKES_SURFACE.md).
