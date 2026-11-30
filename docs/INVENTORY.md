# Inventory: owner and desk guide

Open **Inventory** in the salon menu. Owners manage products and stock; receptionists can inspect selling prices and availability and sell products from checkout. Stylists have no inventory access. New catalogues start empty; restart an already-running backend after applying the inventory migration, then refresh the frontend.

1. As owner, choose **Add product** and enter its name, unique SKU, selling price, cost and low-stock threshold. Stock starts at zero. Choose **Record stock → Delivery** to receive units with a reason or reference. **Usage** subtracts units; **Adjustment** accepts a positive or negative whole quantity. Edit Availability to archive a product while retaining its history.
2. Use search and **Show products** to find active, archived or low-stock items. The in-app notice counts active products at or below their threshold. **History** shows the latest 100 movements, including deliveries, usage, corrections, sales and returns. Receptionists do not see cost or stock-management actions.
3. On a completed visit, open **Checkout → Retail products on this visit** before recording any payment. Choose a product/quantity, **Add to basket**, then **Add products to bill** to save it. Draft lines block payment until saved or cleared. Saving snapshots product names, SKUs and prices; it does not reserve stock.
4. Record salon-received Cash/Card/EFT payments as usual. Payments cover services first, then products. Partial payments leave stock unchanged. Final payment rechecks every product and deducts stock together; a shortage rejects the payment and all stock deductions. Ask an owner to restock, or reverse partial payments before removing the basket. Refresh products clears an unsaved basket.
5. For a return, the owner first reverses all payments using checkout corrections. Reversing a payment leaves stock deducted. After checking the physical return, choose **Return products to stock**, enter a reason and confirm removal. This returns the whole basket exactly once. An unpaid basket can instead be removed without changing stock. Removed lines and original receipts remain visible history.

Payment collections separate service/product amounts by payment date. Stylist commissions use only the service portion; cash-up includes the whole payment once. Product edits leave saved bills and receipts unchanged.

For product creation, stock recording and basket confirmation/removal, an uncertain response can be retried without changing the form or basket; unchanged submissions retain their request ID. If another staff member changed a product, close the form and reopen it from the refreshed register before trying again.

This release supports appointment-linked retail and whole-basket returns, with separate guides for [walk-in retail-only sales](WALK_IN_RETAIL.md) and owner-managed [suppliers and purchase orders](PURCHASING.md). For appointment checkout, after any payment history exists, a removed basket cannot be replaced. Partial returns and stock reservations remain unsupported. See [server behavior and exact limits](../../backend/docs/INVENTORY.md), [surface and finish record](INVENTORY_SURFACE.md) and [verification](../../backend/docs/INVENTORY_VERIFICATION.md).

## Record products used during a service

1. As owner, open **Services → Edit service → Products used**. Add up to 30 active inventory products, enter the suggested whole units for each and choose **Save service products**.
2. When completing an ended appointment in the diary or Checkout, review the active suggestions and current stock under **Products used during the service**. Confirm or adjust the whole units, enter **0** for every unused product and choose **Complete appointment**. Completion deducts the positive quantities and keeps the booked charge. If stock is insufficient, the appointment stays open and no stock is deducted. Review the quantities or ask the owner to correct stock before retrying.
3. As owner, open a product’s **Inventory → History** to see the **Service usage** entry, including the quantity, balance, appointment reference and who recorded it. Choose **Open appointment checkout** to see the visit.

## Review low stock from the dashboard

As owner, go to **Overview → Needs reorder** below the dashboard metrics. The panel shows active products at or below their reorder threshold, five per page, and refreshes every minute while you are viewing the dashboard. **Units due** adds up the quantities still to receive across placed and partially received purchase orders. Once stock rises above the threshold, the product drops off the list on refresh.

Choose **Open order** to review the latest outstanding order for the product, or **Open draft** if there is a saved draft and no outstanding order. If neither exists, **Draft purchase order** opens a prefilled draft for review when an active supplier supplies the product. **Manage suppliers** opens the supplier list when a supplier needs to be linked.

When **Settings → Owner daily summary** is enabled, the email lists up to ten low-stock products with quantities in stock, thresholds, units due and a link to the dashboard. The figures reflect the stock available when the email is sent.
