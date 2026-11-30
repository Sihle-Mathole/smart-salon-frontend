# Purchasing: owner guide

Owners open **Inventory → Suppliers** to manage suppliers and **Inventory → Purchase orders** to plan restocking and record deliveries. Receptionists and stylists cannot open purchasing pages or read supplier contacts, purchase costs or purchasing history.

## Set up a supplier

1. Add the products to Inventory first.
2. Open **Suppliers → Add supplier**. Enter a supplier name and, optionally, a contact name, email and phone number. Supplier phone numbers can be landlines or international numbers.
3. Find and select the products this supplier supplies, then choose **Save supplier**.

Use **Edit supplier** to change contacts, supplied products or status. **Archived** stops new orders while retaining existing records. Existing ordered commitments can still receive deliveries after the supplier or product is archived.

## Save a draft

Choose **Purchase orders → New order**, or **Create order** beside an active supplier. Select a supplier, add supplied products and enter whole quantities and expected unit costs in ZAR. Expected delivery date and notes are optional. Changing the supplier clears the product lines, so choose the supplier before entering them.

An order supports 1–30 different active products, with 1–10,000 units per line. Unit costs allow two decimal places, from R0.00 to R999,999.99; the expected order total cannot exceed R99,999,999.99. Costs start from the catalogue cost and can be reviewed before saving. These are expected costs: saving does not update catalogue costs or selling prices, record a supplier payment or change stock.

Choose **Save draft**. Open the saved order and use **Edit draft** while its status is Draft. The order retains its creator, creation time and the actor/time history of each saved change.

For low stock, choose **Reorder** on the product's Inventory row. If an active supplier supplies that product, the draft selects the first matching supplier and suggests enough units to move above the low-stock threshold, capped at 10,000. Review the supplier, quantity and cost. If no matching supplier is available, choose a supplier and update its supplied products before adding the line. Reorder creates no automatic order or stock reservation; save the reviewed draft to retain it.

## Mark an arranged order as ordered

Arrange the order with the supplier yourself, then open the saved draft and choose **Mark as ordered**. This records the decision in Smart Salon; it does not email the supplier or place an order with an external service.

The supplier must be active and still supply every active product on the draft. If that has changed, edit the draft first. Once ordered, the saved supplier contacts, product names, SKUs, quantities and expected costs are fixed. Receiving progresses the order without changing those details.

## Receive each delivery

1. Open an Ordered or Partially received order. Compare **Ordered**, **Received** and **Outstanding** for each product with the delivery in front of you.
2. Under **Receive a delivery**, enter a unique delivery note or invoice reference for this delivery on this order. References ignore case and surrounding spaces. Add optional delivery notes.
3. Enter only the whole units that arrived. Leave a product at zero if none arrived. A quantity cannot exceed that line's outstanding units.
4. Choose **Record delivery and update stock**. A successful receipt adds the units to Inventory immediately and records who received them and when.

For example, receiving 12 of 20 ordered units leaves 8 outstanding and changes the status to Partially received. Receive the remaining 8 under a new delivery reference to reach Received. Fully received orders close to further deliveries. Each delivery also appears in **Delivery history**, and its stock movements carry the purchase-order and delivery references.

All products in one delivery are recorded together. If any quantity is invalid or would take a product above the 1,000,000-unit stock limit, the entire delivery is rejected and no stock changes.

Do not record the same physical delivery again through Inventory's separate **Record stock → Delivery** action: purchasing already adds its stock. If a receipt was entered incorrectly, an owner can use a reasoned stock adjustment to balance Inventory. That adjustment retains the original delivery history and does not revise the purchase order's received quantities.

## Record a supplier return

1. Open the purchase order and find the original delivery in **Delivery history**. Choose **Return items** on that delivery. Owners can record returns on deliveries from open, Received or Cancelled orders.
2. Enter the whole units to return for each product and leave the items you’re keeping at zero. The limit for each product is the lower of the **returnable** units from that delivery and the units currently **on hand**. Earlier returns reduce the returnable quantity. You can return part or all of the remaining delivery within these limits.
3. Enter a **Return reason** of up to 300 characters and choose **Record supplier return**. A successful return deducts every selected quantity from Inventory together. If any line fails a limit check, the entire return is rejected.

The entry under the original delivery shows the returned products and quantities, reason, recording owner and time in SAST. The order's received and outstanding quantities still track the original delivery commitment. In the product's Inventory **Stock history**, choose **Open supplier delivery** on the return entry to go back to the original delivery. Arrange the physical return and agree the credit amount directly with the supplier.

## Track supplier credit

1. Open the existing return under **Delivery history**. Choose **Set expected credit**, enter the amount agreed with the supplier in ZAR, then choose **Save expected credit**.
2. When the supplier issues a credit note, choose **Add credit note**. Enter its reference, issue date and amount in ZAR, then choose **Save credit note**. Record each partial note separately, up to the amount still outstanding. Each reference must be unique on that return.
3. Review **Expected**, **Credited** and **Outstanding** on the return. To change the agreed amount, choose **Edit expected credit** and enter an amount at least as high as the credit already recorded.

Open **Purchase orders → Supplier credits** to see returns with outstanding balances grouped by supplier. Choose **Open return** to jump to the original return and review its credit notes.

## Cancel or find an order

Open a Draft, Ordered or Partially received order and choose **Cancel order**. Enter a reason, then choose **Confirm order cancellation**. Cancellation closes the remaining commitment. Received stock and delivery history stay recorded; undelivered units are labelled as cancelled. Received and Cancelled orders accept no further deliveries.

In **Purchase orders**, search by order reference or saved supplier name, choose an order status, and use **Previous**/**Next** for 50 orders per page. Open an order to review delivery progress, delivery history and order history. **Refresh order** loads the latest saved state.

## Recover from an interrupted or conflicting action

An unchanged retry retains its request identity so that a successful save or delivery is not applied twice. After an uncertain response, review the current order and **Delivery history** before making a replacement submission. Reusing a delivery reference on the same order is blocked even with a new request. If another session changed an order, refresh it and review its current quantities before continuing. For a supplier edit conflict, cancel the edit, refresh and reopen the supplier.

If a supplier return is interrupted, keep the form open with the same quantities and reason and choose **Check return status**. **Refresh order** loads the latest delivery and stock figures while keeping this retry available. The check reuses the original request, so the return can deduct stock only once. If you receive a conflict, review the latest delivery history and stock before submitting again.

If a supplier credit save is interrupted, keep the form open and choose **Check credit status**. The check retries the original request and stays available after **Refresh order**, even if the note already appears in the credit history.

Purchasing records expected costs, deliveries, supplier returns and supplier credits. Supplier payments, VAT invoices, landed costs, emailing orders, external supplier integrations and automatic purchasing are outside this workflow. Existing appointment and walk-in checkout, collections, commissions and cash-up continue to use their own records.

See [server behavior and limits](../../backend/docs/PURCHASING.md), [surface and finish record](PURCHASING_SURFACE.md) and [verification](../../backend/docs/PURCHASING_VERIFICATION.md).
