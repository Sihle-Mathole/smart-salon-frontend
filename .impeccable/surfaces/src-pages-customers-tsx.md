# Client booking history

Mode: Operate. Owners and receptionists read rebooking contacts from a completed visit in the client profile.

## Direction contract

- **Thesis** — Open the conversation from the visit that prompted it.
- **Own-world** — Keep the existing warm dialog, fine leaf dividers, forest controls, Manrope headings, and DM Sans visit and contact details.
- **Story** — Find the client, select Booking history, and open one completed visit to read what the team recorded. Older contacts remain available in the same visit.
- **First viewport** — The profile title and tabs lead into visits with a service, time, stylist, price, and status. A text button below each completed visit reveals the contact notes directly underneath. The dialog scrolls when needed.
- **Form** — Code-led extension of the existing visit list. No concept seed or new visual system.
- **Finish** — Review the rendered client profile and its history states, verify keyboard recovery, and record the verdict here.

## Shipped behavior

In **Customers → All clients → Booking history**, owners and receptionists can open **View follow-ups** below a completed visit, including after the client rebooks. **Previous contacts** loads on demand and shows the outcome or callback date, recorder, recorded date and time in SAST, and any note. The history is read-only. **Older contacts** and **Latest contacts** page within the visit. Opening another visit closes the current one and starts at the latest contacts. [Staff guide](../../../backend/docs/CHECKOUT.md#due-for-rebooking)

The existing profile dialog keeps its Manrope title, DM Sans details, fine leaf dividers and explicit appointment statuses. The forest disclosure opens a flat inset using the existing warm ground. Notes and visit details wrap inside the scrollable dialog. Follow-up controls have a 44px minimum height and a visible focus outline. Focus stays on the disclosure when opening the visit and moves to **Previous contacts** when paging or activating **Try again**. [Design system](../../DESIGN.md) · [Visit history](../../src/components/CustomerBookingHistory.tsx) · [Contact history](../../src/components/RebookingContactHistory.tsx) · [Styles](../../src/styles.css)

## Review and verification

- **Finish verdict: ship.** The reviewer marked the keyboard retry finding resolved after the history heading received focus before the retry button unmounted. The scoped design detector returned an empty findings list (`[]`).
- Reviewed the expanded history in four viewports with synthetic records. The 320px capture shows the dialog’s internal scroll area and wrapped notes. [320px](../review/client-follow-ups-320.png) · [390px](../review/client-follow-ups-390.png) · [768px](../review/client-follow-ups-768.png) · [1440px](../review/client-follow-ups-1440.png)
- Reviewed the completed visit with no contacts, the request error, keyboard recovery, and the pre-change booking history. [Empty](../review/client-follow-ups-empty.png) · [Error](../review/client-follow-ups-error-390.png) · [Recovered with keyboard focus](../review/client-follow-ups-recovered-390.png) · [390px baseline](../review/client-follow-ups-baseline-390.png)
- Six feature checks and ten rebooking worklist checks passed. The 390px feature check passed in isolation after a browser navigation attempt returned `net::ERR_NO_BUFFER_SPACE`. The broader browser run passed 20 of 21 checks. Its live-data mobile table check could not find a row in the local Overview’s empty **Coming up today** section. [Feature checks](../../e2e/customer-follow-up-history.spec.ts) · [Worklist checks](../../e2e/due-rebooking.spec.ts) · [Mobile checks](../../e2e/mobile-responsive.spec.ts)
- Frontend lint, the final production build, and the disposable SQL integration check `RebookingContactHistoryDefersCallbacksAndPreservesTheShiftHandover` passed. [SQL integration check](../../../backend/SmartSalon.Tests/CheckoutTests.cs)
