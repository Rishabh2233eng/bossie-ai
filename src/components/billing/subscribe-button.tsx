"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { startCheckoutAction, verifyPaymentAction } from "@/app/dashboard/billing/actions";

type Rzp = { open(): void; on(event: string, cb: (r: unknown) => void): void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => Rzp;
  }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function SubscribeButton({ planCode, label, brand, disabled }: { planCode: string; label: string; brand: string; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function go() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const init = await startCheckoutAction(planCode);
      if (init.error || !init.subscriptionId || !init.keyId) {
        setError(init.error ?? "Could not start checkout.");
        setBusy(false);
        return;
      }
      if (!(await loadCheckout()) || !window.Razorpay) {
        setError("Could not load the payment window. Check your connection and try again.");
        setBusy(false);
        return;
      }
      const rzp = new window.Razorpay({
        key: init.keyId,
        subscription_id: init.subscriptionId,
        name: brand,
        description: init.planName + " plan, billed monthly",
        prefill: { name: init.name, email: init.email },
        theme: { color: "#2563eb" },
        handler: async (r: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => {
          const v = await verifyPaymentAction({
            paymentId: r.razorpay_payment_id, subscriptionId: r.razorpay_subscription_id, signature: r.razorpay_signature,
          });
          if (v.error) setError(v.error);
          else setMessage(v.message ?? "Done.");
          setBusy(false);
          router.refresh();
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on("payment.failed", () => {
        setError("The payment failed. You have not been charged for a plan. Please try again.");
        setBusy(false);
      });
      rzp.open();
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="accent" className="w-full" disabled={busy || disabled} onClick={go}>{busy ? "Please wait…" : label}</Button>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-2 text-xs text-green-800">{message}</p>}
    </div>
  );
}
