# Saved client booking

Mode **Operate**.

## Direction contract

- **Thesis.** Let the front desk recognize a returning client and confirm their contact details without retyping them.
- **Own world.** Keep the diary's warm off-white dialog, forest buttons, fine rules and existing booking summary.
- **Story.** Open Find a saved client from Client details. Search by name or mobile, pick a match, confirm the saved name and mobile, and review the email for the booking.
- **First viewport.** The booking summary and client step retain their established placement. The lookup action sits ahead of manual fields. Search results replace the manual fields while the lookup is open.
- **Form.** Local booking extension. Search and contact confirmation share one dialog. On phones, results and selection stack with the email and consent below.
- **Finish.** The finish reviewer approved the revised email hint for shipping. This brief records the local extension to the booking dialog and its review evidence.

## Client details

Owners and receptionists can use **Find a saved client** in **New appointment** or after choosing a time in **Find an opening**. Repeat bookings use the same picker after the visit review. The appointment summary remains in view while the front desk confirms the client. [Diary](../../src/pages/Appointments.tsx) · [Booking wizard](../../src/pages/Booking.tsx)

Opening the lookup focuses **Name or mobile number**. Enter two or more characters and press Enter or choose **Search**. Results show the name and mobile together, with instructions to narrow the search when it reaches 12 matches. The lookup announces loading, result counts and empty results. A failed search offers **Try again**. **Cancel search** returns to the details form, where manual entry is available. [Client picker](../../src/components/BookingClientPicker.tsx)

Choosing a match shows the saved name and mobile and moves focus to **Booking email (optional)**. Edit or clear the email for this appointment or these repeat visits. The customer record keeps its saved email. Booking consent and optional follow-up consent remain explicit. **Change client** reopens the lookup. **Enter a new client** clears the selection and focuses **Full name**. Requests use authenticated, salon-scoped lookup and booking APIs under the FrontDesk policy. The database schema requires no migration. [Booking wizard](../../src/pages/Booking.tsx) · [Management endpoints](../../../backend/SmartSalon.Api/Endpoints/ManagementEndpoints.cs)

## Design and finish review

The picker uses the existing booking dialog, Manrope heading, DM Sans fields and forest actions. Fine rules group the result rows and selected identity, and tabular mobile numbers make matches easier to compare. Rows, buttons and the search field retain 44px targets and visible focus. On phones the results and selected details stay in the dialog's single column. [Picker styles](../../src/components/BookingClientPicker.css) · [Frontend design guide](../../DESIGN.md)

**Verdict.** Ship. The finish reviewer approved the email hint that clarifies where an edit applies. At 320px, scrolling the dialog reveals the rest of the hint below the initial view.

**Verification.** Chromium and WebKit each passed all 15 opening and recurring booking cases, including the saved-client flow at 320px, 768px and 1440px. All 26 SQL-backed cases and 17 frontend unit cases passed. [Opening search cases](../../e2e/opening-search.spec.ts) · [Recurring booking cases](../../e2e/recurring-booking.spec.ts) · [SQL-backed client cases](../../../backend/SmartSalon.Tests/BookingClientTests.cs)

## Review captures

Playwright generated seven local review captures. The picker adds zero shipping raster assets.

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Search matches | [Phone](../review/booking-client-matches-320.png) | [Tablet](../review/booking-client-matches-768.png) | [Desktop](../review/booking-client-matches-1440.png) |
| Selected client | [Phone](../review/booking-client-selected-320.png) | [Tablet](../review/booking-client-selected-768.png) | [Desktop](../review/booking-client-selected-1440.png) |
| No matches | [Phone](../review/booking-client-empty-320.png) | | |
