# Dashboard low-stock panel

Mode is Operate. This panel extends the owner dashboard at `/app`.

## Direction contract

**Thesis.** Show owners the stock exceptions that need a purchasing decision.

**Own-world.** Use the dashboard's white ruled panels, forest actions, warm work surface, Manrope headings and DM Sans controls.

**Story.** Read the product, compare stock with its threshold, then check units due and open the relevant order or start a draft.

**First viewport.** Keep the existing overview metrics first, followed by a full-width Needs reorder panel. Use compact table rows on desktop and the dashboard's labelled row layout on phones. Keep the action beside each product's counts.

**Form.** Prescribed local extension of the dashboard using its existing panel and responsive table. No concept seed or comp applies.

## Finish review

The scoped review reached a ship verdict after moving the linked order or draft reference into the action cell. **Units due** now has its own value and represents the outstanding quantity across all placed and partially received orders. The synthetic review records include one product with multiple outstanding orders and one with only a draft.

The panel keeps Manrope for the dashboard heading and uses DM Sans for the panel title, rows and controls. Fine rules and a tonal table header structure the flat white panel on the warm workspace ground. The stock figures use tabular numerals. Product actions use the shared secondary button, **View inventory** uses the shared ghost button, and the phone layout uses labelled records with 44 px minimum action targets. [Frontend design system](../../DESIGN.md)

The final full-page captures come from the low-stock browser tests with synthetic product and order records. [Browser fixtures](../../e2e/low-stock.spec.ts), [finish review](../../../.local/low-stock-finish-review.md), [320 px](../review/low-stock-320.png), [390 px](../review/low-stock-390.png), [768 px](../review/low-stock-768.png), [1440 px](../review/low-stock-1440.png).
