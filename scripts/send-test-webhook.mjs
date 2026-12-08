// Local simulation of a Razorpay webhook (signed with YOUR webhook secret). It is not a real Razorpay event.
// Usage: node --env-file=.env.local scripts/send-test-webhook.mjs <subscription_id> [event]
import crypto from "node:crypto";

const [subId, event = "subscription.activated"] = process.argv.slice(2);
const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
if (!subId || !secret) {
  console.log("Usage: node --env-file=.env.local scripts/send-test-webhook.mjs <subscription_id> [event]");
  console.log("Needs RAZORPAY_WEBHOOK_SECRET in .env.local. Events: subscription.activated, .charged, .pending, .halted, .cancelled");
  process.exit(1);
}
const now = Math.floor(Date.now() / 1000);
const short = event.replace("subscription.", "");
const status = { activated: "active", charged: "active" }[short] ?? short;
const payload = {
  event,
  payload: {
    subscription: { entity: { id: subId, status, current_end: now + 30 * 86400, has_scheduled_changes: false } },
    ...(event === "subscription.charged"
      ? { payment: { entity: { id: "pay_local_" + now, amount: 49900, currency: "INR", status: "captured", method: "upi", created_at: now } } }
      : {}),
  },
};
const body = JSON.stringify(payload);
const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");
const res = await fetch("http://localhost:3000/api/razorpay/webhook", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-razorpay-signature": signature, "x-razorpay-event-id": "evt_local_" + now },
  body,
});
console.log("Status:", res.status, await res.text());
const bad = await fetch("http://localhost:3000/api/razorpay/webhook", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-razorpay-signature": "0".repeat(64) },
  body,
});
console.log("With a wrong signature (expect 400):", bad.status);
