# Edit waitlist preferences

Mode is Operate. A client returns through their private waitlist email because their availability changed.

## Direction contract

- Use the existing private booking layout, warm ground, forest actions, fine rules and familiar form fields.
- Start with the joined request and its current preferences. Put **Edit preferences** before **Leave waitlist**.
- Fill the inline form with the current stylist, dates and SAST times. Use paired fields where they fit and stacked fields on the narrowest phones.
- When saving would close an offer, give the offered date, time and stylist the focus of the next step. **Back to editing** restores the draft.
- Return to the updated request summary and confirm that the client kept their place.
- This is a code-led extension of the existing private link page.

## Finished flow

The private link opens the joined request with **Edit preferences** above **Leave waitlist** in the action order. The inline editor shows the service and salon alongside the prefilled stylist, date range and SAST time range. Clients can choose any eligible stylist or **Any available specialist**. Dates and times stack below 380px, and actions are full width through 480px. [Page implementation](../../src/pages/WaitlistSignup.tsx)

A compatible offer stays open. If saving would close an offer, focus moves to a compact confirmation with the exact date, SAST start and end times, and stylist. **Save and close offer** applies to that specific offer. **Back to editing** restores the draft, and a replacement offer requires fresh confirmation. A successful save returns focus to **Edit preferences** in the updated summary and announces that the client kept their queue position. [Waitlist behavior](../../../backend/docs/WAITLIST.md)

## Design comparison

The editor and confirmation follow the existing private request page's type hierarchy, warm neutral ground and single-column layout. Fine `#e5e9e1` rules group the content, white fields retain the `#dce2d6` outline and 7px radius, and the shared primary button uses forest `#245849`. The existing public ground `#fbfcf8` is a local stylesheet value outside the design system's documented palette. The flow ships with native form controls and no new raster assets. [Incumbent request](../review/public-waitlist-confirm-390.png) · [Design system](../../DESIGN.md) · [Stylesheet](../../src/styles.css)

## Verification

Finish review disposition was **ship** with no material fixes. Review confirmed the incumbent visual treatment and exact offer details across four widths. The Impeccable detector returned `[]`. Frontend lint and production build passed, and EF reported no pending model changes.

The SQL integration suite passed 28 tests. The browser waitlist suite passed 30 tests, and the public waitlist suite passed 12 tests after the compact mobile confirmation update. [SQL log](../../../.local/edit-waitlist-sql.log) · [Browser log](../../../.local/edit-waitlist-browser.log) · [Final browser log](../../../.local/edit-waitlist-browser-final.log)

### Synthetic review captures

- Editor at [320px](../review/public-waitlist-edit-preferences-320.png), [390px](../review/public-waitlist-edit-preferences-390.png), [768px](../review/public-waitlist-edit-preferences-768.png) and [1440px](../review/public-waitlist-edit-preferences-1440.png)
- Offer closure confirmation at [320px](../review/public-waitlist-confirm-preferences-320.png), [390px](../review/public-waitlist-confirm-preferences-390.png), [768px](../review/public-waitlist-confirm-preferences-768.png) and [1440px](../review/public-waitlist-confirm-preferences-1440.png)
- Updated summary after saving at [390px](../review/public-waitlist-saved-preferences-390.png)
