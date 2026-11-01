# Smart Salon frontend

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

The five component tests cover booking success, contact/consent validation, stale slots, no availability and retryable errors.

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

Availability, financial calculations and authorization are enforced by the backend. The UI does not emulate a production database. Password recovery, automated reminders, online payments and subscription billing are explicitly deferred.
