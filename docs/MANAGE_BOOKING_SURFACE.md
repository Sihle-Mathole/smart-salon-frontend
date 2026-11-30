# Client booking management

Mode: Operate. Prescribed extension of the existing public booking flow: private email link → current appointment → reschedule or cancel → confirmation; calendar download remains available for upcoming active bookings.

THESIS: A client can make an eligible appointment change without an account or a call.

OWN-WORLD: Inherit Frontend/DESIGN.md, public header, gallery ground, Manrope headings, forest actions, shared fields and status badges. No new visual world or artwork.

STORY: Open the email link; see the appointment and notice deadline; choose a new available time or confirm cancellation; see the persisted result. Contact the salon when online changes are closed.

FIRST VIEWPORT: Public brand, salon return link, heading and status, then current appointment beside available actions and policy. Phone layout stacks the appointment before the controls. Reference, date, time, stylist and price stay readable.

FORM: Flat ruled appointment details, shared booking time controls and explicit confirmation before cancellation. Inline recovery, empty availability, errors, invalid/expired links, deadline closure and terminal statuses stay in the same composition. Owner configuration extends the existing Settings sections.

FINISH: Review rendered mobile and desktop states, run one detector pass and a fresh finish review, then compare documentation against the incumbent system without unrelated drift repair.

Confirmed policy: 24 hours before the appointment, configurable by the owner from 0 to 168 hours. New times must respect the same notice. Links expire 24 hours after scheduled end. Browser credentials stay in memory; reopen the email after refresh. Calendar copies are snapshots.

## Implementation comparison and provenance

Compared on 6 November 2026 against root PRODUCT.md, Frontend/DESIGN.md, root DESIGN.md and root .impeccable/design.json. This is an ordinary extension of the incumbent system. No durable visual-system change was approved, so both DESIGN.md files and the root sidecar are preserved.

The implementation reuses PublicHeader, shared buttons, fields, error/loading/empty states, semantic status badges and time-slot selection. The gallery ground, forest actions, Manrope headings, DM Sans content, fine rules and flat surfaces match the existing world. Appointment times retain SAST and prices retain ZAR formatting. The appointment summary precedes actions on phones; desktop places details beside controls. Phone buttons and fields inherit the existing accessible sizing. The new page composition, cancellation confirmation and owner policy section are surface-specific patterns rather than new global tokens.

Source: src/pages/ManageBooking.tsx, src/pages/ClientChangeSettings.tsx, the owner Settings integration in src/pages/Settings.tsx, public booking/email guidance in src/pages/Booking.tsx, the public route in src/App.tsx, and the appended Manage booking rules in src/styles.css. Paths in this paragraph are relative to Frontend. All interface visuals are rendered with HTML/CSS, bundled fonts and Lucide line icons. No generated or supplied raster artwork was introduced; the PNG files below are browser evidence.

The comparison also found pre-existing documentation drift: PRODUCT.md still describes platform administration as a later milestone, while root DESIGN.md and the root sidecar examples predate mobile behavior already documented in Frontend/DESIGN.md. These unrelated differences are reported here without rewriting product or design authority.

## Rendered evidence

The fresh finish review returned **ship**, with no material fixes across the original 18 named captures. A final correction now uses the existing dateKey formatter to initialize rescheduling with the SAST appointment date, including appointments before 02:00 SAST whose UTC date is the previous day. The reviewer inspected the two additional SAST-date captures and marked the correction resolved, with a **ship** disposition limited to that follow-up scope. There are 20 valid named captures in total; the original states retain the same composition and styles. All paths below are relative to this document. State captures and complete Settings pages are full-page evidence; the two Settings section captures are component close-ups.

| Surface/state | 390px | 1440px |
| --- | --- | --- |
| Current appointment | [View](../.impeccable/review/manage-view-390.png) | [View](../.impeccable/review/manage-view-1440.png) |
| Choose a new time | [Reschedule](../.impeccable/review/manage-reschedule-390.png) | [Reschedule](../.impeccable/review/manage-reschedule-1440.png) |
| Initial reschedule date across UTC/SAST midnight | [SAST date](../.impeccable/review/manage-sast-date-390.png) | [SAST date](../.impeccable/review/manage-sast-date-1440.png) |
| Persisted new time | [Rescheduled](../.impeccable/review/manage-rescheduled-390.png) | [Rescheduled](../.impeccable/review/manage-rescheduled-1440.png) |
| Confirm cancellation | [Cancel](../.impeccable/review/manage-cancel-390.png) | [Cancel](../.impeccable/review/manage-cancel-1440.png) |
| Persisted cancellation | [Cancelled](../.impeccable/review/manage-cancelled-390.png) | [Cancelled](../.impeccable/review/manage-cancelled-1440.png) |
| Online changes closed | [Closed](../.impeccable/review/manage-closed-390.png) | [Closed](../.impeccable/review/manage-closed-1440.png) |
| Invalid/missing private link | [Invalid link](../.impeccable/review/manage-invalid-390.png) | — |
| Network recovery | [Network error](../.impeccable/review/manage-network-error-390.png) | — |
| Complete owner Settings page | [Settings page](../.impeccable/review/manage-settings-page-390.png) | [Settings page](../.impeccable/review/manage-settings-page-1440.png) |
| Owner change-policy section | [Settings close-up](../.impeccable/review/manage-settings-390.png) | [Settings close-up](../.impeccable/review/manage-settings-1440.png) |

The detector recorded 0 primary and 228 advisory findings, mainly around the incumbent palette and typography. The fresh rendered review assessed these in context; the count does not establish a new visual defect or authorize unrelated system changes.

## Validation record

At this final documentation handoff, implementation validation reports 167 passing backend tests, 12 passing frontend unit tests, passing lint and production build, and all 6 client browser checks passing across 320px, 390px, 768px and 1440px coverage, including the SAST initial-date regression check. The earlier combined safe browser run had 19 of 20 passing checks. Its existing native touch-tap check subsequently passed a targeted 1-of-1 run after a bounded activation retry in test code. That targeted result does not establish a clean rerun of the complete combined suite. This documentation comparison did not rerun those suites or perform API writes, send real email, or handle real client credentials.
