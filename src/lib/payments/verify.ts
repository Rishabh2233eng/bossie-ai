import crypto from "node:crypto";

export function hmacHex(secret: string, data: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

// Razorpay checkout signature for subscriptions: HMAC-SHA256 of "payment_id|subscription_id" with the key secret.
export function verifyCheckoutSignature(
  i: { paymentId: string; subscriptionId: string; signature: string },
  secret: string | undefined
): boolean {
  if (!secret || !i.paymentId || !i.subscriptionId || !i.signature) return false;
  return safeEqual(hmacHex(secret, i.paymentId + "|" + i.subscriptionId), i.signature);
}

// Webhook signature: HMAC-SHA256 of the exact raw request body with the webhook secret.
export function verifyWebhookSignature(rawBody: string, signature: string | null, secret: string | undefined): boolean {
  if (!secret || !signature) return false;
  return safeEqual(hmacHex(secret, rawBody), signature);
}
