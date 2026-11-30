# Smart Salon frontend

Owners and receptionists use **Waitlist** at `/app/waitlist` to record client preferences and send expiring email offers. Clients accept at `/waitlist-offer` through a private email link. Owner settings live on the waitlist page. See [surface behavior and design](docs/WAITLIST_SURFACE.md).

Owners can enable automatic offers for newly cancelled/rescheduled times in Waitlist settings. See [automatic-offer controls](docs/WAITLIST_AUTOMATION_SURFACE.md).

Owners and receptionists open **Checkout** from appointment details to record received payments, download/email receipts and review balances. Owners can correct records and view Payment collections in Reports. See [checkout surface](docs/CHECKOUT_SURFACE.md) and [checkout behavior](../backend/docs/CHECKOUT.md).

The read-only platform dashboard starts at `/admin/login`, with overview, salons, automations, system health and audit history. Invited administrators can select **Set up admin access** to request a fresh email at `/admin/setup`, choose a password, scan an authenticator QR code and confirm their code in the browser. Access still requires a private server grant; see `Backend/docs/PLATFORM_ADMIN.md` in the shared workspace. Admin sessions stay in memory for ten minutes. Platform browser tests use synthetic fixtures and do not contact SMTP.

Account access includes owner email verification, password recovery and staff invitations. New registrations must verify their email before signing in. Owners invite stylists from Team and receptionists from Settings; pending invitations can be resent or revoked in Settings.

Clients use private links in new appointment emails to open `/manage-booking`, view their booking, reschedule, confirm cancellation and download a calendar file. The default notice period is 24 hours; owners configure it under Settings → Client changes. Reopen the email link after refreshing the page. See `Backend/docs/CLIENT_BOOKING_MANAGEMENT.md` in the shared workspace. The `e2e/manage-booking.spec.ts` browser checks intercept all API requests with synthetic fixtures.

For local testing, the backend writes email previews under `SmartSalon.Api/.local/mail/`. Open the latest `.eml` and use its full link. SMTP delivery and production key storage are documented in `docs/ACCOUNT_ACCESS.md` in the [backend repository](https://github.com/Sihle-Mathole/smart-salon-backend).

The account browser tests (`e2e/account-access.spec.ts`) require the backend in Development with `Email__Mode=Preview`. They create uniquely named fictional test salons/accounts and leave that history in the selected development database. `SMARTSALON_PREVIEW_DIR` can point to the backend preview directory when the repositories are checked out elsewhere. These previews and browser traces contain working test credentials and are ignored by Git.

React, strict TypeScript and Vite salon dashboard and public booking interface. Uses Tailwind, Radix/shadcn-style UI components, React Router, TanStack Query, React Hook Form, Zod, Recharts and Lucide.

Companion repository: [smart-salon-backend](https://github.com/Sihle-Mathole/smart-salon-backend).

## Run

Requirements: Node.js 22.12+ and npm. Run commands from this repository's root (the `frontend` folder in the shared VS Code workspace).

```powershell
npm.cmd ci
npm.cmd run dev
```

Open <http://127.0.0.1:5173>. Start the backend separately on <http://localhost:5080>. Vite proxies `/api` to that backend. Leave `VITE_API_URL` blank for the development proxy; `.env.example` documents the setting. Never put credentials or private signing keys in Vite variables.

The public demo is <http://127.0.0.1:5173/s/lumiere-studio> after seeding the backend. Demo logins are `owner@lumiere.example`, `desk@lumiere.example` and `stylist@lumiere.example`, with the password chosen during backend seeding. All demo records are fictional.

## Checks

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd test
```

Booking component tests cover booking success, contact/consent validation, the separate feedback opt-in and its email requirement, stale slots, no availability and retryable errors.

With the backend and demo data available, run the real browser tests:

```powershell
npx.cmd playwright install chromium
$env:SMARTSALON_DEMO_PASSWORD = 'YOUR_LOCAL_DEMO_PASSWORD'
npm.cmd run test:e2e
```

Browser tests navigate the dashboard at desktop/phone sizes and submit, confirm, reschedule and cancel a real fictional booking. They retain cancelled QA history in the local demo database. Screenshots are written to `docs/screenshots` in this repository.

## Structure

- `src/components`: shared UI and the salon workspace shell.
- `src/lib`: API contracts/client, auth state and ZAR/SAST formatting.
- `src/pages`: landing, identity, public booking, dashboard, diary, clients, services, team and settings.
- `e2e`: Playwright browser tests.
- `DESIGN.md`: design tokens and interface guidance.

## Deployment and scope

`npm run build` outputs `dist`. Configure SPA history fallback and route `/api` to the backend on the same origin, or use explicitly configured same-site origins with credentials. Production refresh cookies are Secure and SameSite=Strict; HTTPS and backend `AllowedOrigins` must agree with the deployed frontend.

Availability, financial calculations and authorization are enforced by the backend. The UI does not emulate a production database. Account recovery and invitations use the backend's email delivery queue. Owners configure booking emails, appointment reminders, staff daily schedules, owner daily summaries and follow-up messages in Settings, including timing and recent email activity. Daily schedules require active verified stylist accounts linked to team profiles. Owner summaries go only to active verified owners and report completed-service revenue separately from received booking requests. Follow-ups require a separate booking opt-in and default to 24 hours after staff mark the visit completed. Client profiles let owners/receptionists stop follow-ups; existing appointments are not enrolled automatically. Local preview delivery is identified explicitly; SMTP acceptance is not a receipt confirmation. Online payments and subscription billing remain deferred.

**Cash-up** is available to owners and receptionists in the menu and from checkout. It supports counted totals, explanations, daily closing, owner reopening and CSV reports. See [cash-up behavior](../backend/docs/CASH_UP.md) and [surface record](docs/CASH_UP_SURFACE.md).

Owners open **Commissions** to manage stylist rates and recorded payouts; stylists open **My earnings** for their own read-only balances and history. See [behavior](../backend/docs/COMMISSIONS.md) and [surface record](docs/COMMISSIONS_SURFACE.md).

The right-hand **Workspace tools** panel keeps a selected visit or role-aware shortcuts beside the current page. See [usage and plugin extension APIs](docs/WORKSPACE_PANEL.md) and [surface evidence](docs/WORKSPACE_PANEL_SURFACE.md).

Owners manage products, stock movements and low-stock thresholds in **Inventory**; receptionists can add products to completed-visit checkout before its first payment. Stock is deducted at full settlement. See the [owner and desk guide](docs/INVENTORY.md), [surface record](docs/INVENTORY_SURFACE.md) and [verification](../backend/docs/INVENTORY_VERIFICATION.md).

Owners and receptionists use **Inventory → New sale** for walk-in product sales and **Sales history** to reopen saved baskets. See the [walk-in owner and desk guide](docs/WALK_IN_RETAIL.md), [backend behavior](../backend/docs/WALK_IN_RETAIL.md) and [surface direction](docs/WALK_IN_SURFACE.md).

Owners use **Inventory → Suppliers** and **Purchase orders** to save supplier contacts, draft restocking orders and receive partial or full deliveries into stock. **Reorder** starts a reviewed draft from a low-stock product; ordering is arranged with the supplier externally. See the [purchasing owner guide](docs/PURCHASING.md), [backend behavior](../backend/docs/PURCHASING.md), [surface record](docs/PURCHASING_SURFACE.md) and [verification](../backend/docs/PURCHASING_VERIFICATION.md).

Owners use **Inventory → Stocktakes** to save physical counts, explain differences and confirm stock adjustments together. Changed products require refresh and recount before confirmation. See the [stocktake owner guide](docs/STOCKTAKES.md), [server behavior](../backend/docs/STOCKTAKES.md) and [surface direction](docs/STOCKTAKES_SURFACE.md).
