# Service margins

Mode is Operate. This panel extends the existing owner Reports page at `/app/reports`.

## Direction contract

**Thesis.** Show what each service has collected and what remains after supplies and recorded commission.

**Own-world.** Use the dashboard's white ruled panels, warm workspace, forest controls and DM Sans data with tabular numerals.

**Story.** Select the existing report period, compare the service rows, then expand a row to trace the amounts to individual visits and saved product costs.

**First viewport.** Keep Reports navigation and the period controls. Place the Service margins panel below the dashboard metrics and before Payment collections. Use a single ruled list with aligned values on desktop and labelled two-column facts on narrow screens. Put the expansion button in each service heading and reveal visits inline.

**Form.** Code-led extension of the existing Reports page. No seed, decision card or comp applies. Keep motion limited to the disclosure indicator.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Finish review

**Ship.** The reviewer cleared all three findings on recheck. The report identifies products used, explains that their costs are saved at completion, and labels net commission with an explanation of reversals. Paging moves keyboard focus to the **Completed visits** heading. The browser fixture uses fictional records with consistent report totals. [Playwright fixtures](../../e2e/service-margins.spec.ts) · [Checkout guide](../../../backend/docs/CHECKOUT.md#service-margins)

The panel follows Reports metrics and uses the shared flat white panel, fine rules and secondary buttons. The warm inset groups completed visits, and forest ink highlights **Left before overheads**. The Reports heading uses Manrope. Panel labels and values use DM Sans with tabular ZAR figures. The amounts reflow from six columns to three and then two according to panel width. Disclosure, pagination and checkout controls have 44 px minimum targets, and the disclosure chevron respects reduced motion. [Frontend design system](../../DESIGN.md)

The Playwright review captures show the expanded report at [320 px](../review/service-margins-320.png), [390 px](../review/service-margins-390.png), [768 px](../review/service-margins-768.png) and [1440 px](../review/service-margins-1440.png), plus [read error and retry at 390 px](../review/service-margins-error-390.png). These captures are review evidence. The extension uses the existing Lucide chevron.

Verification covered 14 unique Playwright cases across Service margins and checkout. The collections smoke test passed on an isolated rerun after timing out during a concurrent build. Two SQL integration tests, the frontend production build and lint passed. The scoped design detector returned zero findings, and migration `20261119084958_ServiceMargins` was applied locally.

Existing navigation documentation drift predates this panel. The root design document describes a 245 px mobile drawer. The frontend design document and application show a modal drawer up to 300 px, a collapsible desktop rail and 44 px targets in the drawer and collapsed rail. The sidecar still shows the earlier static rail example. [Root design system](../../../DESIGN.md) · [Design sidecar](../../../.impeccable/design.json)
