---
version: 1
slug: "src-pages-outstandingbalances-tsx"
primary_target: "src/pages/OutstandingBalances.tsx"
related_targets: ["src/components/Layout.tsx", "src/components/CheckoutBack.tsx", "src/components/PaymentReminderPanel.tsx", "src/styles.css"]
---

# Outstanding balances

Mode: Operate. Checkout extension for salon owners and receptionists at `/app/outstanding-balances`. The [checkout guide](../../../backend/docs/CHECKOUT.md#outstanding-balances) covers eligibility, payment and API behavior.

## Direction contract

THESIS: Collect the oldest balances by going directly to the checkout for each appointment or walk-in sale.

OWN-WORLD: Manrope page heading, DM Sans controls and details, forest actions and balance amounts, warm ground and one flat white panel with fine row rules. Search and sale type use native controls.

STORY: Find a sale by client or reference and narrow by sale type. Compare Total, Paid and Balance due, open the appropriate checkout, record the payment and return to the same filters and page.

FIRST VIEWPORT: Page heading, compact filters and Apply filters, filtered count and total due, then “Oldest first · SAST” and the first rows. Each row presents client, sale type, reference and date with the three amounts and an Open checkout action.

FORM: Code-led checkout extension with tabular ZAR figures. Rows place the identity above the amounts at intermediate widths and move the checkout action below the amounts on narrow screens. Seed and comp are inapplicable.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Finish review

**Ship.** Independent review found no material fixes across list captures at [320px](../review/outstanding-balances-list-320.png), [390px](../review/outstanding-balances-list-390.png), [768px](../review/outstanding-balances-list-768.png) and [1440px](../review/outstanding-balances-list-1440.png), and [error recovery at 390px](../review/outstanding-balances-error-390.png). Verification passed 20 browser cases across the balances, appointment checkout and walk-in suites, three disposable LocalDB tests, and frontend build and lint. The design detector returned no findings.

The surface uses the existing design system and requires no migration or shipping artwork. Existing documentation drift is in the root DESIGN.md and sidecar navigation example. The frontend system documents the modal phone drawer, persisted desktop collapse and 44px navigation targets. The root description and example predate those details.

## Payment reminders

This code-led Operate extension opens an inline preview on the selected sale so the team can confirm the saved recipient and review the message for the current balance before choosing **Send email**. Native controls, a warm gallery preview, a forest confirmation button and ruled history follow the checkout system. See the [checkout guide](../../../backend/docs/CHECKOUT.md#payment-reminders) for delivery behavior and status meanings.

**Ship.** The reviewer cleared two fixes. An interrupted confirmation retains its request ID by salon, sale type and sale when the panel reopens. **Retry reminder request** describes the recovery action. Review captures show the preview at [320px](../review/outstanding-balances-reminder-320.png), [390px](../review/outstanding-balances-reminder-390.png), [768px](../review/outstanding-balances-reminder-768.png) and [1440px](../review/outstanding-balances-reminder-1440.png), plus [error recovery](../review/outstanding-balances-reminder-error-390.png) and [history](../review/outstanding-balances-reminder-history-390.png) at 390px.

Verification passed eight browser tests, including reopening after the server accepted a request whose response was lost, eight disposable LocalDB integration checks, and frontend production build and lint. The design detector reported zero findings. The local database has migration `20261119073515_PaymentReminders` applied, and EF reported zero pending model changes.
