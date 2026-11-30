# Guided administrator setup

Mode: Operate. Scope: extend existing account and platform sign-in screens with the explicitly approved sequence: choose password, scan authenticator QR, confirm six-digit code, open dashboard. This is a prescribed flow in the existing visual world; no open composition or identity decision remains.

## Direction contract

THESIS: An invited administrator can finish setup in the browser without terminal access. One task leads each step; errors explain how to continue.

OWN-WORLD: Preserve Frontend/DESIGN.md, the existing account-page width, forest actions, Manrope headings, DM Sans forms, visible focus and mobile control sizes.

STORY: Request or open a private setup email, choose a password, scan the locally generated QR, enter a current code and open the platform dashboard. Setup credentials never grant dashboard access before MFA confirmation.

FIRST VIEWPORT: Brand and back link, three ordered progress labels, one heading and description, then the current form. The authenticator step pairs a white QR surface with short instructions and a collapsed manual-key alternative. Phones stack these vertically.

FORM: Extend the existing account-access form composition with a three-step wizard; retain existing primary/secondary button patterns. Recovery reuses a generic email request form. The user approved this exact sequence before implementation.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Constraints: server-granted invitation only; purpose-bound one-time email link; ten-minute HttpOnly setup cookie; existing MFA cannot be reset here; usable loading, invalid/expired link, network and invalid-code states; scan/manual fallback; no external QR services or persistent client credential storage.

## Extension verification — 5 November 2026

Fresh finish review returned **ship**, with no material fixes. All twelve supplied captures were checked against their named states: password, QR, manual fallback, code error and completion at 390px and 1440px, plus requested-link and network-error states at 390px. The implementation retains the gallery ground, forest actions, Manrope headings, DM Sans forms, shared controls and visible focus. The wider setup container and stacked phone QR layout are local responses to this prescribed flow; they establish no new durable design tokens.

Verification recorded 154 backend tests, 12 frontend unit tests and 15 safe browser tests passing, together with lint and the production build. Fixture browser checks cover 320px, 390px, 768px and 1440px, recovery and expiry states, manual fallback, long email addresses and absent persisted client credentials. The detector reported zero primary findings and 222 inherited palette/type advisories. See `backend/docs/PLATFORM_ADMIN_VERIFICATION.md` for scope and limitations; physical camera scanning and real mailbox completion remain unverified.

Raster provenance: the runtime QR PNG is generated algorithmically on the server with QRCoder by `backend/SmartSalon.Infrastructure/Platform/AuthenticatorQr.cs`; no sourced or AI-generated artwork is used. `Frontend/e2e/fixtures/platform-setup-qr.json` contains a known public synthetic key and QR generated with the same helper. Local captures under `Frontend/.impeccable/review/setup-*.png` use that fixture and are verification artifacts, not shipping image assets. No real account credentials or authenticator keys were used in browser verification.

No approved durable system change was identified. `Frontend/DESIGN.md`, root `DESIGN.md` and the existing root `.impeccable/design.json` are preserved; no frontend sidecar exists. Pre-existing context drift remains reported only: `PRODUCT.md` still calls platform administration a later milestone, and the sidecar component examples predate the documented mobile control and record refinements.
