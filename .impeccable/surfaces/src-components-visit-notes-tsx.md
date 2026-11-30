# Private visit notes

Mode **Operate**.

## Direction contract

- **Thesis.** Record what matters about this appointment and recover it at a later visit.
- **Own world.** Use the existing diary dialog, booking history rows, forest actions, neutral ground and fine dividers.
- **Story.** An owner or the assigned stylist opens Visit notes for the appointment, records one note and saves it. In the diary they can open earlier notes they have permission to read. Owners can also open the editor from Booking history.
- **First viewport.** Keep visit identity and the diary's operational controls in place. A single disclosure below the visit facts opens the note editor. On narrow screens the field, save action and previous notes stack.
- **Form.** Local code-led extension reusing the existing field, button, error and status styles. Plain text retains line breaks. No concept seed.
- **Finish.** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Shipped behavior

Owners and the assigned stylist can open **Visit notes** below the appointment facts in the diary. Owners can also open the editor beneath a visit in the client's **Booking history**. Each appointment holds one plain-text note of up to 2,000 characters with line breaks preserved. To remove the note, clear the field and choose **Save visit note**. Collapsing and reopening the disclosure keeps the draft in memory while the editor is mounted. In the diary, **Previous visit notes** lists up to five earlier completed visits for the same client with notes the signed-in staff member can read. [Editor](../../src/components/VisitNotes.tsx) · [Diary](../../src/pages/Appointments.tsx) · [Booking history](../../src/components/CustomerBookingHistory.tsx)

The private appointment endpoint scopes reads and writes to the salon and enforces the stylist assignment. It uses `Cache-Control: no-store` and saves against the version the editor loaded. On conflict, the editor preserves **Your draft** and shows the **Latest saved note** in a labelled, keyboard-scrollable region capped at 128px. **Keep my draft** and **Use saved note** follow both texts. Keeping the draft requires a separate **Save visit note** to replace the saved text. [Endpoint](../../../backend/SmartSalon.Api/Endpoints/ManagementEndpoints.cs) · [Save logic](../../../backend/SmartSalon.Application/Management/ManagementVisitNotes.cs) · [Previous-note query](../../../backend/SmartSalon.Infrastructure/Persistence/SalonRepository.cs)

## Design and finish review

The editor extends the existing diary dialog and history rows with the outlined field, forest action, fine leaf rules, inline feedback and visible focus. The disclosure and action buttons retain 44px targets. At 430px and below, the standard diary detail header gives the client name and phone a flexible column, with the status below them beside the avatar. [Frontend design guide](../../DESIGN.md) · [Editor styles](../../src/components/VisitNotes.css) · [Diary header styles](../../src/styles.css)

**Verdict.** Ship. The reviewer approved the conflict correction after recapture. Chromium and WebKit each passed all five final visit-note cases, including keyboard scrolling through a 1,996-character multiline saved note and the separate save after keeping the draft. Eight SQL-backed tests, 17 Vitest tests, nine earlier WebKit cases, frontend lint and the production build also passed. [Browser cases](../../e2e/visit-notes.spec.ts) · [SQL-backed tests](../../../backend/SmartSalon.Tests/VisitNoteTests.cs)

Migration `20261125131225_PrivateVisitNotes` was applied to the local `SmartSalon` database. It preserved 265 appointments and seven services. EF Core reported no pending model changes. [Migration](../../../backend/SmartSalon.Infrastructure/Persistence/Migrations/20261125131225_PrivateVisitNotes.cs)

**Existing design guide discrepancy.** The root guide records a 245px mobile navigation drawer. The frontend guide and active styles use a 300px cap and leave at least 32px outside the drawer. [Root design guide](../../../DESIGN.md#layout) · [Frontend design guide](../../DESIGN.md#layout) · [Runtime styles](../../src/styles.css)

## Review captures

Playwright captured eight views from the fictional Synthetic Studio fixture. The feature ships as text and controls. [Capture source](../../e2e/visit-notes.spec.ts)

| State | 320px | 768px | 1440px |
| --- | --- | --- | --- |
| Diary editor | [Phone](../review/visit-notes-editor-320.png) | [Tablet](../review/visit-notes-editor-768.png) | [Desktop](../review/visit-notes-editor-1440.png) |
| Booking history editor | [Phone](../review/visit-notes-history-320.png) | [Tablet](../review/visit-notes-history-768.png) | [Desktop](../review/visit-notes-history-1440.png) |
| Conflict review | [Phone](../review/visit-notes-conflict-320.png) | | |
| Previous visit notes | [Phone](../review/visit-notes-previous-320.png) | | |
