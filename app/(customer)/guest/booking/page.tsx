"use client";

/**
 * Guest booking page (Requirement 21.4). The emailed link is
 * /guest/booking?ref=REFERENCE#token=TOKEN. The token is in the fragment so it
 * is never sent to the server in the URL; it is posted in request bodies.
 */
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";

interface View {
  reference: string;
  status: string;
  vehicle: string | null;
  pickupAt: string | null;
  returnAt: string | null;
  totalAmount: number;
  outstandingAmount: number;
  payments: { id: string; status: string; amountKobo: number }[];
  invoices: { id: string; number: string; kind: string }[];
}

const NOT_FOUND = "We could not find that booking. Check your link and try again.";

export default function GuestBookingPage() {
  const [reference, setReference] = useState("");
  const [token, setToken] = useState("");
  const [view, setView] = useState<View | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      return fetch(`/api/guest/booking/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, token, ...extra }),
      });
    },
    [reference, token],
  );

  const load = useCallback(async () => {
    setBusy(true);
    const res = await call("lookup");
    setBusy(false);
    if (res.ok) {
      setView(await res.json());
      setMessage(null);
    } else {
      setView(null);
      setMessage(res.status === 429 ? "Too many attempts. Please try again later." : NOT_FOUND);
    }
  }, [call]);

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref") ?? "";
    const tok = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") ?? "";
    setReference(ref);
    setToken(tok);
  }, []);

  useEffect(() => {
    if (reference && token) void load();
  }, [reference, token, load]);

  async function pay() {
    setBusy(true);
    const res = await call("pay");
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && json.authorizationUrl) {
      window.location.href = json.authorizationUrl;
    } else {
      setMessage(json.error ?? "Could not start payment.");
    }
  }

  async function cancel() {
    if (!window.confirm("Cancel this booking? Refunds follow the cancellation policy.")) return;
    setBusy(true);
    const res = await call("cancel", { reason: "Cancelled by guest" });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    setMessage(res.ok ? `Booking cancelled. Refund: ${json.refundPercentage}% of the amount paid.` : json.error);
    if (res.ok) await load();
  }

  async function download(action: "invoice" | "receipt", id: string) {
    const res = await call(action, { id });
    if (!res.ok) {
      setMessage("Document not available.");
      return;
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `${action}-${id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-12 text-text-primary">
      <h1 className="font-display text-3xl font-bold">Your booking</h1>
      {view && message && (
        <p
          role="alert"
          className="rounded-lg border border-border bg-surface-raised p-4 text-sm"
        >
          {message}
        </p>
      )}
      {!view && busy && (
        <StateView
          kind="loading"
          title="Loading your booking"
          icon={<Loader2 className="size-6 animate-spin" />}
        />
      )}
      {!view && !busy && message && (
        <StateView
          kind="error"
          title="Booking unavailable"
          description={message}
          icon={<AlertTriangle className="size-6" />}
        />
      )}
      {!view && !message && !busy && (
        <StateView
          kind="empty"
          title="Find your booking"
          description="Open the link from your booking email to view your booking."
          icon={<Mail className="size-6" />}
        />
      )}
      {view && (
        <div className="space-y-4 rounded-xl border border-border bg-surface-raised p-6 shadow-sm">
          <dl className="space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-text-muted">Reference</dt>
              <dd>
                <strong className="font-mono">{view.reference}</strong>{" "}
                <span className="text-text-muted">({view.status})</span>
              </dd>
            </div>
            {view.vehicle && (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-text-muted">Vehicle</dt>
                <dd>{view.vehicle}</dd>
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-text-muted">Total</dt>
              <dd className="font-semibold text-accent-gold">
                NGN {view.totalAmount.toLocaleString("en-NG")}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            {["pending", "awaiting_payment"].includes(view.status) && (
              <Button onClick={pay} disabled={busy} className="min-h-11 px-5">
                Pay now
              </Button>
            )}
            {!["cancelled", "completed", "refunded"].includes(view.status) && (
              <Button variant="outline" onClick={cancel} disabled={busy} className="min-h-11 px-5">
                Cancel booking
              </Button>
            )}
          </div>
          {view.invoices.map((i) => (
            <div key={i.id}>
              <Button
                variant="link"
                onClick={() => download("invoice", i.id)}
                className="min-h-11 px-0 text-accent-blue"
              >
                Download {i.kind.replace("_", " ")} {i.number}
              </Button>
            </div>
          ))}
          {view.payments
            .filter((p) => p.status === "success" || p.status === "partially_refunded")
            .map((p) => (
              <div key={p.id}>
                <Button
                  variant="link"
                  onClick={() => download("receipt", p.id)}
                  className="min-h-11 px-0 text-accent-blue"
                >
                  Download receipt
                </Button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}