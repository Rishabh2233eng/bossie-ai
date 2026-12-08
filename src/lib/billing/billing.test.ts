import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { effectivePlanCode, type SubRow } from "./status";
import { subscriptionPatch, paymentRow } from "./sync";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../payments/verify";

const NOW = new Date("2026-12-06T00:00:00Z");
const sub = (o: Partial<NonNullable<SubRow>>): SubRow => ({
  plan_code: "starter", status: "active", current_period_end: "2026-12-20T00:00:00Z", cancel_at_period_end: false, ...o,
});

describe("effectivePlanCode", () => {
  it("is free without a subscription", () => expect(effectivePlanCode(null, NOW)).toBe("free"));
  it("grants the plan only when active", () => {
    expect(effectivePlanCode(sub({}), NOW)).toBe("starter");
    expect(effectivePlanCode(sub({ status: "created" }), NOW)).toBe("free");
    expect(effectivePlanCode(sub({ status: "authenticated" }), NOW)).toBe("free");
    expect(effectivePlanCode(sub({ status: "expired" }), NOW)).toBe("free");
    expect(effectivePlanCode(sub({ status: "completed" }), NOW)).toBe("free");
  });
  it("allows active with no period end recorded yet", () => {
    expect(effectivePlanCode(sub({ current_period_end: null }), NOW)).toBe("starter");
  });
  it("downgrades active subscriptions long past their period end", () => {
    expect(effectivePlanCode(sub({ current_period_end: "2026-12-04T00:00:00Z" }), NOW)).toBe("starter");
    expect(effectivePlanCode(sub({ current_period_end: "2026-11-30T00:00:00Z" }), NOW)).toBe("free");
  });
  it("keeps paid-through access for cancelled or pending, until the period ends", () => {
    expect(effectivePlanCode(sub({ status: "cancelled" }), NOW)).toBe("starter");
    expect(effectivePlanCode(sub({ status: "pending" }), NOW)).toBe("starter");
    expect(effectivePlanCode(sub({ status: "cancelled", current_period_end: "2026-12-01T00:00:00Z" }), NOW)).toBe("free");
    expect(effectivePlanCode(sub({ status: "cancelled", current_period_end: null }), NOW)).toBe("free");
  });
});

describe("subscriptionPatch", () => {
  it("maps status, plan and period end", () => {
    const p = subscriptionPatch({ id: "sub_1", plan_id: "plan_1", status: "active", current_end: 1800000000 }, false)!;
    expect(p.status).toBe("active");
    expect(p.razorpay_plan_id).toBe("plan_1");
    expect(p.current_period_end).toBe(new Date(1800000000 * 1000).toISOString());
    expect(p.cancel_at_period_end).toBe(false);
  });
  it("ignores unknown statuses and does not erase the period end", () => {
    expect(subscriptionPatch({ id: "s", status: "weird" }, false)).toBeNull();
    expect(subscriptionPatch({ id: "s" }, false)).toBeNull();
    expect("current_period_end" in subscriptionPatch({ id: "s", status: "authenticated", current_end: null }, false)!).toBe(false);
  });
  it("remembers scheduled cancellation", () => {
    expect(subscriptionPatch({ id: "s", status: "active" }, true)!.cancel_at_period_end).toBe(true);
    expect(subscriptionPatch({ id: "s", status: "active", has_scheduled_changes: true }, false)!.cancel_at_period_end).toBe(true);
    expect(subscriptionPatch({ id: "s", status: "cancelled" }, false)!.cancel_at_period_end).toBe(true);
  });
});

describe("paymentRow", () => {
  it("normalises amounts and dates", () => {
    const r = paymentRow("u1", "sub_1", { id: "pay_1", amount: 49900, status: "captured", method: "upi", created_at: 1800000000 });
    expect(r.amount_paise).toBe(49900);
    expect(r.currency).toBe("INR");
    expect(r.paid_at).toBe(new Date(1800000000 * 1000).toISOString());
    expect(paymentRow("u1", null, { id: "p", amount: -5 }).amount_paise).toBe(0);
  });
});

describe("signatures", () => {
  const secret = "test_secret";
  const h = (d: string, s = secret) => crypto.createHmac("sha256", s).update(d).digest("hex");
  it("verifies the checkout signature and rejects tampering", () => {
    const sig = h("pay_1|sub_1");
    expect(verifyCheckoutSignature({ paymentId: "pay_1", subscriptionId: "sub_1", signature: sig }, secret)).toBe(true);
    expect(verifyCheckoutSignature({ paymentId: "pay_2", subscriptionId: "sub_1", signature: sig }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ paymentId: "pay_1", subscriptionId: "sub_2", signature: sig }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ paymentId: "pay_1", subscriptionId: "sub_1", signature: h("pay_1|sub_1", "other") }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ paymentId: "pay_1", subscriptionId: "sub_1", signature: "" }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ paymentId: "pay_1", subscriptionId: "sub_1", signature: "abc" }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ paymentId: "pay_1", subscriptionId: "sub_1", signature: sig }, undefined)).toBe(false);
  });
  it("verifies webhook bodies exactly", () => {
    const body = '{"event":"subscription.activated"}';
    expect(verifyWebhookSignature(body, h(body), secret)).toBe(true);
    expect(verifyWebhookSignature(body + " ", h(body), secret)).toBe(false);
    expect(verifyWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyWebhookSignature(body, h(body), "")).toBe(false);
  });
});
