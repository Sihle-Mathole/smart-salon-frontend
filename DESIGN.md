---
name: Smart Salon
description: A calm, precise salon workspace on a warm gallery ground.
colors:
  green: "#245849"
  green-dark: "#193f35"
  sidebar: "#214e40"
  nav-text: "#c2d1bf"
  nav-hover: "#315c4b"
  nav-selected: "#dce6c7"
  nav-selected-text: "#2f5039"
  ground: "#f6f7f3"
  surface: "#ffffff"
  surface-subtle: "#fcfdf9"
  surface-tinted: "#eef2e5"
  ink: "#28352d"
  muted: "#68736b"
  line: "#e5e9e1"
  control-line: "#dce2d6"
  control-text: "#2f3e32"
  placeholder: "#646b64"
  secondary-text: "#38473b"
  secondary-hover: "#eef2e9"
  ghost-text: "#52664f"
  ghost-hover: "#eaf0e5"
  sand: "#f0ebe2"
  focus: "#9aba80"
  field-focus: "#97b590"
  field-focus-line: "#7e9c76"
  danger: "#a23935"
  danger-hover: "#822d29"
  field-error: "#aa3b35"
  pending-bg: "#fbf2dc"
  pending-text: "#84601e"
  confirmed-bg: "#eaf2e6"
  confirmed-text: "#46663d"
  completed-bg: "#e9f0f8"
  completed-text: "#486c88"
  cancelled-bg: "#f8eae7"
  cancelled-text: "#a4554b"
  no-show-bg: "#f0eaf1"
  no-show-text: "#805d87"
typography:
  display:
    fontFamily: "Manrope, sans-serif"
    fontSize: "70px"
    fontWeight: 400
    lineHeight: 1.16
    letterSpacing: "-2.5px"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "25px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "-0.8px"
  metric:
    fontFamily: "Manrope, sans-serif"
    fontSize: "29px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-1px"
  title:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 600
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 600
  caption:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "11px"
    fontWeight: 400
rounded:
  badge: "5px"
  field: "7px"
  button: "8px"
  choice: "9px"
  summary: "12px"
  panel: "14px"
  dialog: "16px"
  circle: "50%"
spacing:
  "6": "6px"
  "10": "10px"
  "12": "12px"
  "16": "16px"
  "18": "18px"
  "20": "20px"
  "23": "23px"
  "25": "25px"
  "38": "38px"
components:
  button-primary:
    backgroundColor: "{colors.green}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  button-primary-hover:
    backgroundColor: "{colors.green-dark}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary-text}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ghost-text}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.control-text}"
    rounded: "{rounded.field}"
    padding: "10px 12px"
  navigation:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.nav-text}"
    rounded: "{rounded.field}"
    padding: "12px 16px"
  badge-confirmed:
    backgroundColor: "{colors.confirmed-bg}"
    textColor: "{colors.confirmed-text}"
    rounded: "{rounded.badge}"
    padding: "5px 8px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
  booking-choice:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.choice}"
    padding: "18px"
---

# Design System: Smart Salon

## Overview

**Creative North Star: "Contemporary South African gallery catalogue"**

Warm off-white ground, forest navigation and measured typography give a busy salon desk a calm working surface. Character comes from Manrope headings and fine rules; compact DM Sans controls keep the diary easy to scan.

The interface uses real controls, restrained motion and a consistent staff/service colour key. Fonts are self-hosted; the interface uses Lucide line icons and no external image assets.

**Key Characteristics:**

- Warm neutral surfaces with a restrained forest accent.
- Generous page gutters around compact working tables and forms.
- Tabular figures, clear status labels and visible keyboard focus.

## Colors

The palette combines warm gallery neutrals with forest and muted olive details. Frontmatter records the implemented primitives; status colours are semantic exceptions to the main accent.

### Primary

- **Forest:** primary actions, selected dates and native selection controls; deeper forest supplies button hover.
- **Navigation forest:** the fixed rail, with pale sage selection and light navigation text.

### Neutral

- **Gallery ground:** the application background, supporting white panels and a subtly lighter business header.
- **Leaf ink and muted ink:** body content and supporting copy.
- **Fine leaf rule:** panel boundaries, section dividers and table structure.
- **Warm sand:** an existing neutral material for supporting surfaces.

Pending, confirmed, completed, cancelled and no-show states pair a quiet tinted fill with a darker label. Keep their words and small dots together so colour is never the sole identifier.

**The Semantic Colour Rule.** Keep status and staff/service colours attached to their meaning across the diary and booking flow.

## Typography

**Display Font:** Manrope, with sans-serif fallback.
**Body Font:** DM Sans, with sans-serif fallback.

Manrope supplies measured headings, branding and key figures. DM Sans supplies the working layer: labels, navigation, table rows and helper text. Both are bundled through Fontsource.

The frontmatter gives desktop reference roles. Large display type belongs to the public landing page; application headings use the smaller headline role. Panel titles use the title role. Most operational copy and table cells are compact captions; form labels and buttons use the label role. Supporting paragraphs use context-specific line heights rather than one global body line height.

**The Tabular Figures Rule.** Use tabular numerals for tables, metrics, chart captions and appointment times; preserve ZAR formatting.

## Layout

The desktop workspace starts beside a fixed rail (236px) with a business header (76px) and page gutters (38px). Main page padding is (35px 38px 28px). Metrics use four equal columns with (16px) gaps; chart and supporting panels use an asymmetric grid. Tables retain horizontal scrolling when their content needs it.

At viewport widths up to (1250px), the rail narrows to (215px); up to (1000px), it narrows to (195px), metrics use two columns and the central dashboard stacks. At up to (760px), navigation becomes a modal drawer (up to 300px, leaving at least 32px outside), the header is (64px), page gutters are (18px), and booking becomes one column with a compact summary above the form. The final booking step retains date, time and specialist in both public and front-desk flows. At up to (430px), staff cards and form grids become single columns and time slots use three columns. At widths from (1600px), the workspace gains (54px) gutters and a content cap (1700px).

On phones, `.responsive-table` presents each row as a labelled record with two detail columns and an in-view primary action. Keep the table/header/cell roles and `data-label` values aligned with role-dependent columns. The week calendar and category tabs retain native horizontal scrolling within their containers. Settings uses section links and displays five history records initially, with explicit controls to reveal more.

Public content uses a wider header/footer cap (1280px) and a main content cap (1170px). Reuse observed spacing values instead of forcing this interface into a new uniform scale.

## Elevation & Depth

Panels are flat white surfaces bounded by fine rules. Tonal fills establish grouping; shadows are reserved for interactive emphasis and overlays. Primary button hover uses (0 4px 12px #193f3516); the selected segmented control uses (0 1px 3px #213b2310); dialogs use (0 24px 70px #14291c29) over a translucent forest scrim.

**The Flat Panel Rule.** Use borders and tonal grouping for resting panels; reserve the substantial shadow for dialogs.

## Shapes

Panels use gently rounded corners, controls use tighter corners, and badges remain small rectangles. Circular avatars, status dots, step numbers and radio indicators provide the rounded exceptions. The frontmatter records the reused radii. Borders are generally a single fine line; panels clip their contents to their outline.

## Components

### Buttons

Confident, compact controls. Primary, secondary, ghost and destructive variants share the button radius, a minimum height (42px), centered contents and an icon gap (9px). Small controls use a minimum height (34px) and padding (7px 12px). Hover changes colour over (.18s); primary hover adds a faint shadow. Disabled buttons reduce opacity (.55). Keyboard focus uses a visible outline (3px) with an offset (3px).

At phone widths, primary/small/icon buttons, segments and time slots have a minimum height of 44px; icon buttons are 44px wide. Keep small visual icons inside the larger interactive area.

### Cards / Containers

Quiet working surfaces. Panels use the white surface, panel radius and fine leaf border. Heading padding is (23px 23px 16px), tightening on phones. Metric cards use padding (20px 21px); a tinted metric highlights a related figure without adding elevation.

### Inputs / Fields

White, outlined fields with the field radius and minimum height (41px). Labels sit above controls with a (6px) field gap. Placeholders use the documented darker neutral. Focus adds a sage outline (2px), offset (1px), and a darker field border. Errors appear as labelled text below the associated field; hints and errors are linked through accessible descriptions.

Phone form controls use 16px text and a 44px minimum height. Time editors use labelled pairs; at widths up to 1000px, the day label sits above two equal-width controls. Staff shifts and breaks form separate pairs. Never shrink native time inputs to fit a single compressed row.

### Navigation

On desktop, the header menu button toggles the expanded rail into a 76px icon rail and grows the workspace into the freed space. Store the user's choice in local browser storage, with an expanded fallback if storage is unavailable. The collapsed rail keeps accessible link names, native hover titles, current-page highlighting, booking/settings links and a sign-out icon. Navigation controls remain at least 44px high. At 760px and below, always use the full modal drawer; preserve the desktop preference when crossing the breakpoint.

The forest rail uses compact text with line icons and a pale sage active item. Hover lightens the item background. On phones Radix Dialog supplies a modal drawer over a scrim, with focus containment, Escape/outside dismissal, focus restoration and expanded-state semantics. Closed mobile navigation is unmounted. Desktop navigation remains an aside. Honour reduced motion for drawer transitions.

### Status badges

Small tinted labels with a current-colour dot, compact text (11px), and the badge radius. Status text remains explicit, including “No-show.” These are information labels, not action controls.

### Booking choices

Full-width outlined service rows use the choice radius and an aligned radio indicator. Selection changes the row to pale green, darkens the border, and fills the indicator with an inset white ring. Time buttons use the field radius and a forest selected fill.

Workspace entry animates only when reduced motion is not requested: (.35s cubic-bezier(.16,1,.3,1)) with a slight clip reveal and opacity change. Loading indicators rotate over (1s linear). No additional motion vocabulary is established.

## Do's and Don'ts

### Do:

- **Do** keep Manrope for headings and figures, and DM Sans for working controls and content.
- **Do** retain visible focus, associated field labels and explicit status words.
- **Do** use warm ground, flat white panels and fine rules for operational screens.
- **Do** preserve compact diary rows, tabular figures and responsive overflow.

### Don't:

- **Don't** use the landing display size for application page headings.
- **Don't** add resting card shadows to ordinary panels.
- **Don't** communicate status or staff identity through colour alone.
