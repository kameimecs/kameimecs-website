const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxvT36VJo5HPH_c1EG-slCYlR1Oyudlk0TYvl_1w-0_v9UY7m59mXrx0DczUoE6GwcK/exec";

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function onRequestPost(context) {
  try {
    const webhookSecret = context.env.RAZORPAY_WEBHOOK_SECRET;
    const forwardSecret = context.env.WEBHOOK_FORWARD_SECRET;
    if (!webhookSecret || !forwardSecret) {
      return Response.json({ success: false, error: "Webhook endpoint is not configured." }, { status: 500 });
    }

    // Verify Razorpay's signature against the exact raw request body before parsing JSON.
    const rawBody = await context.request.text();
    const received = context.request.headers.get("x-razorpay-signature") || "";
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(webhookSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
    const expected = toHex(digest);
    if (!constantTimeEqual(received.toLowerCase(), expected)) {
      return Response.json({ success: false, error: "Invalid webhook signature." }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    // Forward the subscription charge and terminal refund-status events used by this workflow.
    const supportedEvents = ["subscription.charged", "refund.failed", "refund.processed"];
    if (!supportedEvents.includes(event.event)) {
      return Response.json({ success: true, ignored: true });
    }

    const eventId = context.request.headers.get("x-razorpay-event-id") || "";
    if (!eventId) {
      return Response.json({ success: false, error: "Missing Razorpay event ID." }, { status: 400 });
    }
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "processRazorpayWebhook",
        internalSecret: forwardSecret,
        eventId,
        payload: event
      }),
      redirect: "follow"
    });

    const responseText = await response.text();
    let result;
    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error("Apps Script returned an invalid webhook response.");
    }
    // Apps Script wraps successful route results in {success:true,data:...}.
    if (!response.ok || !result || result.success !== true) {
      throw new Error((result && result.error) || ("Apps Script webhook failed: HTTP " + response.status));
    }

    return Response.json({ success: true, data: result.data || null });
  } catch (error) {
    return Response.json(
      { success: false, error: error && error.message ? error.message : "Webhook processing failed." },
      { status: 500 }
    );
  }
}
