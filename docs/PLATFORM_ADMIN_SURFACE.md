# Platform administration

Mode: Operate. Audience: the Smart Salon operator reviewing salons, queue problems and service readiness. This is a read-only extension of the established workspace, using its existing typography, palette and controls. The user approved the proposed scope by asking to start implementation.

## Direction contract

THESIS: Help the operator find a service problem and its affected queue quickly. Use operational records and explicit status words rather than decorative charts.

OWN-WORLD: Inherit the forest, gallery ground, Manrope headings, DM Sans controls, fine rules, flat panels and labelled mobile records from Frontend/DESIGN.md.

STORY: Sign in with password and authenticator, review platform totals, inspect salons, find automation issues and check worker freshness. Refresh explicitly; every snapshot carries a timestamp.

FIRST VIEWPORT: A compact brand header with operator identity and sign-out, wrapping section navigation, then the page heading and refresh action. Overview uses a single ruled statistics list and direct links to monitoring sections. Salons and queue issues use responsive records with pagination or explicit limits.

FORM: Extend the approved operational workspace with a dedicated platform shell and five focused sections. The precise scope and incumbent world settle the structure; no concept round applies.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Constraints: server-granted access, required MFA, memory-only ten-minute sessions, no business mutations, no customer content, bounded queries, honest single-process monitoring and SMTP acceptance labels.

## Extension verification — 3 November 2026

Ship disposition after the snapshot timestamp fix. Source and all twelve platform review captures were compared with the incumbent design: five sections at 390px and 1440px, the 390px MFA sign-in error, and the 1440px service error. The platform shell retains the gallery ground, forest accent, flat ruled panels, shared controls, Manrope headings/figures and DM Sans working text. Wrapping top navigation, explicit Refresh actions, SAST As-of labels and labelled mobile records implement this surface's contract. Browser verification passed at 320px, 390px, 768px and 1440px; the detector reported zero primary findings and 221 inherited palette/type advisories.

Captures are local screenshot fixtures under `Frontend/.impeccable/review/platform-*.png`; no shipping raster assets were introduced. No approved durable system change was identified, so `Frontend/DESIGN.md` and the existing root `.impeccable/design.json` are preserved. Pre-existing context drift remains reported only: PRODUCT.md still describes platform administration as a later milestone, and the sidecar's component examples predate the documented mobile control/record refinements.
