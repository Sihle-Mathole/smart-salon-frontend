# Respond to a waitlist offer

## Direction contract

Operate. Keep the existing offer page and private link flow. Group **Accept appointment** and **Decline this time** as the two responses to the same appointment. Use the established forest primary action, outlined secondary action, and responsive stacking. Explain that declining keeps the request on the waitlist before the response buttons. Show **Offer declined** when the action succeeds, focus its heading, and keep the offered appointment details visible for reference.

## Finished behavior

- The private offer page shows the appointment, reply deadline in SAST and price in ZAR. Clients can request the appointment or decline that time and keep their place on the waitlist. While either response is sending, both actions are disabled. If the response is lost, **Refresh offer** recovers the recorded result. The footer directs clients who want to leave the waitlist to their original verification email or the salon. [Client offer page](../../src/pages/WaitlistOffer.tsx)
- After declining, focus moves to **Offer declined**, with the waitlist explanation associated with the heading. The original link reopens the recorded result with the service, time, stylist, offered price and salon contact details. [Client offer page](../../src/pages/WaitlistOffer.tsx) · [Decline behavior](../../../backend/docs/WAITLIST.md#decline-an-appointment-time)
- Reception sees **Offer declined** on the waiting request and **Client declined this time** in its detail, above the labelled email delivery status. For a manual offer on a current or future date, **Open day in calendar** returns to the offered day so reception can use **Fill from waitlist**. For an automatic offer, the worker rechecks the opening for the next eligible client. The original request cannot receive another offer for the same stylist and start time. [Staff waitlist](../../src/pages/Waitlist.tsx) · [Decline behavior](../../../backend/docs/WAITLIST.md#decline-an-appointment-time) · [Automatic matching](../../../backend/docs/WAITLIST_AUTOMATION.md)

## Design comparison

The account-free response follows the product's private email flow. It uses the existing public booking header, warm ground, flat panels, Manrope headings, DM Sans controls, forest primary button and outlined secondary button. The existing appointment and response columns stack on phones, where both actions are full-width and at least 44px tall. The declined state uses a single appointment panel. [Product context](../../../PRODUCT.md) · [Frontend design](../../DESIGN.md) · [Styles](../../src/styles.css)

The root design document still specifies a 245px mobile navigation drawer. The frontend design and CSS use a 300px maximum and leave at least 32px of the viewport outside the drawer. The root sidecar dates to the earlier design pass. [Existing drift record](src-components-diarywaitlist-tsx.md#design-comparison)

## Finish review and evidence

**Verdict: Ship.** The final review confirmed accurate footer guidance, both response buttons above the fold in a 900px-high viewport at 320px and 390px, and a distinct client response and email delivery label in the staff review. [Browser tests](../../e2e/waitlist.spec.ts)

| Final capture | Viewport widths |
| --- | --- |
| Choose a response | [320px](../review/waitlist-decline-choice-320.png) · [390px](../review/waitlist-decline-choice-390.png) · [768px](../review/waitlist-decline-choice-768.png) · [1440px](../review/waitlist-decline-choice-1440.png) |
| Offer declined | [320px](../review/waitlist-declined-320.png) · [390px](../review/waitlist-declined-390.png) · [768px](../review/waitlist-declined-768.png) · [1440px](../review/waitlist-declined-1440.png) |
| Recovery after a lost response | [390px](../review/waitlist-decline-error-390.png) |
| Staff review of a declined offer | [390px](../review/waitlist-declined-staff-390.png) |

All 27 SQL integration tests and 25 Playwright browser checks passed. The three targeted checks for decline and revisit, recovery after a lost response, and reception returning to the diary also passed after review. Lint and build passed. The EF model check found no changes, and the Impeccable detector returned `[]`. [SQL results](../../../.local/decline-waitlist-sql.log) · [Browser results](../../../.local/decline-waitlist-final-browser.log) · [Targeted results](../../../.local/decline-waitlist-verdict-browser.log)
