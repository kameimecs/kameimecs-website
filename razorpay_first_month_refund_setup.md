# Razorpay First-Month Refund Webhook Setup

This integration automatically issues one **normal partial refund** after the first successful recurring subscription charge for an **EARLY** registration.

## What the handler does

- Accepts only Razorpay's `subscription.charged` event.
- Cloudflare verifies `X-Razorpay-Signature` against the exact raw request body using the Razorpay webhook secret.
- Cloudflare forwards the verified event to Apps Script using a separate shared secret.
- Apps Script checks the invitation token stored in the subscription notes, the invitation's subscription ID and EARLY mode, the first-charge counter, the live subscription, captured payment, INR currency, recurring plan amount and invoice-to-subscription relationship.
- Refund amount is calculated from the stored original monthly fee in paise: `Math.round(originalMonthlyFeePaise * 0.025)`.
- A normal refund is created with Razorpay's `X-Refund-Idempotency` header. The key is deterministic for the payment, so retries do not create a second refund.
- Refund ID, amount, status, payment ID and event ID are stored in the Invitations sheet; a transaction record is also added.
- LATE registrations are excluded because their one-time payment already receives the first-month discount.

## Required secrets (never commit these values to Git)

### Cloudflare Pages project

Add these as encrypted environment variables for the Pages project:

- `RAZORPAY_WEBHOOK_SECRET`: the webhook secret configured for this endpoint in Razorpay.
- `WEBHOOK_FORWARD_SECRET`: a long random shared secret used only between Cloudflare and Apps Script.

Set them for the environment you are testing (Preview or Production) and redeploy.

### Google Apps Script

In the Apps Script project, open **Project Settings → Script Properties** and add:

- `WEBHOOK_FORWARD_SECRET`: exactly the same value as the Cloudflare variable.

Do not use the Razorpay API key secret as the webhook secret. They are different credentials.

## Razorpay Dashboard

Create a webhook with this URL:

`https://YOUR-PAGES-DOMAIN/api/razorpay-webhook`

Subscribe to the `subscription.charged` event. Use the same webhook secret entered as Cloudflare's `RAZORPAY_WEBHOOK_SECRET`.

## Important deployment note

The endpoint currently forwards to the Apps Script development deployment URL, matching the existing `functions/api.js` proxy. Before production use, confirm that the Pages project is intentionally using the development Apps Script deployment or update both endpoints to the intended production Apps Script URL.

## Test before live use

1. Configure separate Test Mode webhook credentials and secrets.
2. Use a test subscription and confirm a `subscription.charged` event reaches the endpoint.
3. Verify that the recorded refund amount is exactly 2.5% of the original fee, rounded to the nearest paisa.
4. Replay the same event and confirm that the same refund is returned/recorded, not duplicated.
5. Confirm a LATE invitation is skipped.
6. Only after successful testing should the production webhook be configured.

No live refund or deployment is performed by committing these files.
