# Walk-in retail: owner and desk guide

Owners and receptionists sell products without an appointment from **Inventory**. Stylists and public users do not have access to this workflow.

## Save a sale

1. Choose **New sale** in Inventory.
2. Select an **Existing client (optional)** or leave **Walk-in customer** selected. The sale keeps the selected client's current name and email address for receipts.
3. Choose an available product, enter a whole quantity and select **Add to basket**. Repeat as needed, then save the sale to open checkout.

The saved basket keeps its prices and cannot be edited. Saving does not reserve stock. Use **Sales history** in Inventory to search by sale reference or client name and reopen checkout; history shows 50 sales per page, including cancelled and returned sales.

## Record money and issue receipts

Record Cash, Card or EFT already received by the salon. Partial payments leave a balance for a later payment. Full settlement checks stock again and deducts every product together with the final payment. If stock is insufficient, that final payment and stock deduction are rolled back; earlier partial payments remain recorded for an owner to correct.

Open **Payment history** to download an HTML receipt for viewing or printing. **Email receipt** explicitly requests delivery to the email address saved with the sale. Guest sales support downloads. Saving a sale and recording a payment do not automatically email a receipt. An email marked processed has been handled by the email service; inbox delivery is not confirmed.

If a request fails, review the current balance and payment history before retrying. An unchanged retry keeps its request identity. After an interrupted connection, check Sales history before starting a replacement sale.

## Owner corrections and returns

Only owners can choose **Correct this record**, reverse a payment with a reason, or remove a basket. A reversal corrects the recorded amount and tender; arrange the actual refund separately. It does not restore stock.

After net payments reach zero, remove the whole basket with a reason. For sold products, choose **Return products to stock** and explicitly confirm that every product is back in the salon; stock is restored once. An unpaid basket can be cancelled without a stock movement. Closed sales keep their original products and payment history and cannot receive further payments. Start a new sale for a replacement basket.

## Collections and daily cash-up

Walk-in payments and reversals appear in shared collections and cash-up on their recording date in Africa/Johannesburg, including tender totals, product collections and cash-up CSV reports. They create no stylist commission. Completed service value and appointment outstanding balances keep their appointment meaning; find unpaid product sales in Sales history.

Today's closed cash-up blocks new payments and reversals until an owner reopens it with a reason.

Stock reservations, partial returns, supplier integration, online payment capture, discounts, VAT invoices and retail commissions are outside this feature. See [backend behavior and API](../../backend/docs/WALK_IN_RETAIL.md) and the [surface direction](WALK_IN_SURFACE.md).
