# Mobile responsiveness audit

## Full-system follow-up · 23 November 2026

The review covered public booking and account access, the salon workspace and platform administration. The public and salon layout sweep measured 38 route states in Chromium and WebKit at widths of 320, 390, 768 and 1024 CSS pixels, plus an 844 × 390 landscape viewport. The workflow tests also exercised platform screens, populated detail views and desktop layouts at 1440 pixels.

- Appointment, client and service tables now turn rows into labelled records when the table has 740 pixels of available space or less. Row actions stay visible on tablets and when the side panel narrows the workspace.
- The workspace header fits at 320 pixels by letting the breadcrumb shorten while keeping navigation and workspace tools accessible. Landscape and tablet touch layouts use larger form controls and action targets.
- When a client saves or leaves the waitlist preference editor, focus returns after the page renders the **Edit preferences** button.

The two layout sweeps recorded no document overflow, scrolling table wrappers or browser errors in the measured states. The five affected workspace routes passed another layout check in both engines after the final header and diary changes. The weekly calendar retains native horizontal swipe, which passed a Chromium touch check.

The full Chromium suite passed 187 tests. After the final refinements, all 17 Chromium mobile and waitlist checks and all 12 WebKit public waitlist tests passed. The 320-pixel WebKit appointment-to-checkout transition passed three consecutive reruns after one intermittent failure. ESLint, all 17 frontend unit tests and the production build passed on the final code. Tests used an isolated fictional salon and local email previews. Physical iPhone and Android devices remain untested.

Local evidence lives in `.local/system-mobile-layout-final/`, `.local/system-mobile-layout-recheck/` and the `.local/system-mobile-*.log` files at the workspace root.

## Initial audit · 2 November 2026

The initial audit found six groups of mobile issues. All six were addressed in the implementation follow-up below. The original findings are retained as the baseline evidence.

## Implementation follow-up

- Public salon grid children now shrink correctly. The category strip scrolls internally; prices and Book controls stay within 320px and 390px viewports. Category buttons use `touch-action: manipulation` so taps activate promptly while retaining native scrolling and pinch zoom; swipe-then-select passed three consecutive checks.
- Mobile navigation uses Radix Dialog: hidden navigation is unmounted, focus is contained while open, Escape/outside clicks dismiss it, and focus returns to the toggle. Resizing restores desktop navigation.
- Salon and staff hours have labelled start/end pairs; all four staff time fields measure 121px wide at 320px, replacing inconsistent/clipped fields.
- The final booking step retains date, time, specialist, service and price in both public and front-desk flows.
- Tables become labelled records on phones, including appointments, clients, services, diary, reports, automation histories and account/invitation management. Existing table semantics and role-dependent columns are retained. Week calendar remains horizontally scrollable with a visible hint and keyboard focus.
- Mobile buttons, icon controls, segments, time slots and inputs have 44px minimum heights. Form controls use 16px text. Settings has section links and histories initially show five records, with Show more / Show fewer controls.

Validation: production build and ESLint pass; 12 unit tests and six Chromium browser tests pass. The five new mobile tests cover 320/390/768/1440px layouts, a short landscape viewport, navigation focus/dismissal/resizing, time-field widths, public/front-desk booking recaps, long fixture history content, pagination, category/calendar horizontal touch swipes, and vertical page scrolling across the category strip. The existing salon browser smoke test also passes. Full-route capture scripts report no document overflow. No business writes or outbound emails were made by these checks.

Source detector: zero primary findings; 221 design-system advisories, principally existing literal palette/scale values. They are not counted as responsive failures. The updated design guide records the new reusable mobile patterns.

Remaining verification limits: Chromium emulation and synthesized touch input were used; physical Android/iPhone hardware, Safari/Firefox, screen-reader testing and 200% text enlargement remain unverified. The initial 2/4 score described the baseline, not the remediated implementation.

## Evidence and scope

Reviewed every route in `src/App.tsx`, the four automation sections embedded in Settings, and representative dialogs. Chromium browser measurements at 320, 390 and 768 CSS px; workspace pages also at 1440px. Captured 107 screenshots and inspected representative problem and working states. Local artifacts: `.local/mobile-audit/`, including `results.json` and `extra-results.json`; reproducible scripts: `.local/mobile-audit.mjs` and `.local/mobile-audit-extra.mjs`.

Used fictional Lumière demo records. No bookings, invitations, account changes or email requests were submitted to the backend. Invitation-form details and populated booking confirmation used browser fixtures. Booking validation was exercised with invalid empty fields. Touch-emulated taps opened and closed navigation. Actual phone hardware, Safari/iOS keyboard behaviour, synthesized horizontal swipe gestures, 200% text enlargement, every role variant and every error state remain untested. This is not a WCAG conformance or performance certification.

## Original findings in priority order (resolved)

### P1 — Public salon menu extends beyond phone viewport

- **Location:** `src/pages/Booking.tsx`, salon profile; `src/styles.css:303`, `.public-columns`, and `:306`, `.category-tabs`.
- **Evidence:** `/s/lumiere-studio` document width is 407px at both 320px and 390px viewports. Category tabs determine the grid item's minimum width; service prices and Book controls move outside the viewport. See `salon-320.png` and `salon-390.png`.
- **Impact:** Customers need horizontal page movement to read prices and reach the booking action.
- **Recommendation:** Allow grid children to shrink (`minmax(0,1fr)` / `min-width:0`), constrain category scrolling to its own strip, and preserve the service price/action within each row. Do not conceal the issue with body overflow clipping.

### P1 — Closed mobile navigation remains keyboard-focusable

- **Location:** `src/components/Layout.tsx:20`, `src/styles.css:461`.
- **Evidence:** After focusing the skip link and pressing Tab, focus enters Smart Salon home, Close navigation, Overview and Appointments inside the offscreen drawer (right edges -79.5, -22, -12, -12px). Escape leaves an open drawer open. The menu toggle has no `aria-expanded` or `aria-controls`.
- **Impact:** Keyboard users can lose visible focus. The open drawer lacks focus containment and restoration.
- **Recommendation:** Use an accessible modal drawer with background inertness, Escape dismissal, focus management and expanded-state semantics. Ensure desktop navigation remains available after resizing.

### P2 — Working-hours fields are too narrow

- **Location:** `src/pages/Settings.tsx`, `src/pages/Staff.tsx`; `src/styles.css:268–270` and mobile `.shift-inputs` rules.
- **Evidence:** At 320px, salon opening fields visibly clip `09:00` (`salon-hours-320.png`). In the staff editor, shift/break fields wrap into inconsistent widths of approximately 77, 77, 128 and 181px (`staff-hours-320.png`).
- **Impact:** Times are harder to read and start/end relationships become unclear.
- **Recommendation:** Stack each day's controls into explicitly labelled Shift and Break pairs with enough width for native time controls.

### P2 — Important booking details disappear on phones

- **Location:** `src/styles.css:461`, mobile `.booking-summary` rules; `src/pages/Booking.tsx`, booking summary.
- **Evidence:** On the final public booking step, the summary displays service and price but hides the selected date, time and specialist. In the front-desk dialog the whole summary is hidden.
- **Impact:** Users cannot review those choices immediately before submitting; returning to the previous step is required.
- **Recommendation:** Keep a compact service/date/time/specialist/price recap visible on the final step in both flows.

### P2 — Operational tables fit their containers but are cumbersome on phones

- **Location:** Appointments, Customers, Services, Dashboard and Settings table sections; `src/styles.css:158`.
- **Evidence at 320px:** Available table width 282px; appointments content 743px, customers 731px, services 559px, overview diary 481px, notification activity 535px, accounts 483px. Week calendar is 945px inside 282px. This is intentional internal scrolling, **not document overflow**.
- **Impact:** Status, price and edit controls often sit offscreen. Services wrap into very narrow text columns. Settings also becomes a long page when activity history is populated.
- **Recommendation:** Use compact appointment/customer/service cards or prioritised mobile columns with visible primary actions. Keep legitimate calendar/table scrolling, but make it discoverable and verify touch swipes. Consider collapsible or paginated histories and section navigation in Settings.

### P2 — Shared controls remain compact for touch

- **Location:** `src/styles.css:23–38`, `.button-sm`, `.button-icon`, segmented controls and `.shift-inputs`.
- **Evidence:** Small buttons are around 34px tall, icons 39px, primary buttons 42px, shift controls 35px; form text is commonly 11–14px. These sizes appear across account forms, booking, team actions, dashboard filters and settings.
- **Impact:** Frequent controls are less forgiving to tap and form text is small on phones.
- **Recommendation:** Establish approximately 44px touch targets for primary mobile interactions, retaining compact visual icons inside larger hit areas; use comfortably readable form text. A target below 44px is not automatically a WCAG AA failure: spacing and other exceptions require individual assessment. Check iOS focus/zoom on a real device before claiming compatibility.

## Original page coverage

| Page / state | Outcome |
|---|---|
| Landing | Fits 320/390/768; header Sign in wraps at 320. Minor polish. |
| Login and registration | Fit; improve shared touch targets and form readability. |
| Password recovery and verification request | Fit; shared control improvements. |
| Email verification | Token-present confirmation screen fits; no verification submitted. |
| Reset password | Form fits with synthetic token; no reset submitted. |
| Accept invitation | Invalid-link and fixture-backed form fit. |
| Not found | Fits. |
| Public salon/service menu | P1 viewport overflow. |
| Booking time, details and validation | Fit; final recap loses important details. |
| Booking confirmation | Empty and fixture-backed populated states fit. |
| Overview | Metrics and chart reflow; diary table needs horizontal scrolling. |
| Appointments | Page fits; table priorities need work. New/detail/reschedule dialogs fit. |
| Calendar | Day fits; week intentionally scrolls sideways. Improve scroll affordance. |
| Customers | Page and Add client form fit; table actions/contact details sit offscreen. |
| Services | Page, Add service/category forms fit; table text columns become cramped. |
| Team | Cards stack; Add/edit/time-off forms fit; weekly shift controls need restructuring. |
| Reports | Chart and metrics reflow; team performance has small internal overflow at 320. |
| Settings: salon and hours | Page fits; narrow time fields clip. |
| Settings: booking emails/reminders | Form fits; populated history needs horizontal scrolling. |
| Settings: staff schedules | Form and empty history fit; populated history not exercised in this pass. |
| Settings: owner summaries | Form and empty history fit; populated history not exercised in this pass. |
| Settings: follow-ups | Form and empty history fit; populated history not exercised in this pass. |
| Settings: accounts/invitations | Accounts scroll; invitation dialog and empty pending list fit. |
| Shared mobile navigation | Offscreen keyboard focus and missing dismissal/focus management. |

## Original implementation integrity and recommendations

The source detector ran once: **zero primary findings**, 217 advisories (158 colour, 52 font-size, 7 radius). These describe differences from the recorded design-system palette/scale, not 217 mobile defects. Existing breakpoint values and brand variants account for many advisories; they were not counted as independent failures or used to justify a redesign. No design-system files were changed.

Maintain the existing stacked layouts, responsive chart, labelled fields, Radix dialogs and contained table scroll regions. No blocking P0 issue was established. The six grouped findings above comprise two P1 and four P2 findings. Accessibility, performance and theming were not comprehensively scored because this request concerned mobile responsiveness.

Recommended sequence: `$impeccable adapt` for the public menu, time controls, booking recap and table layouts; `$impeccable harden` for drawer focus and keyboard behaviour; `$impeccable polish` for final spacing, readable controls and cross-device verification. These can be addressed together or individually.
