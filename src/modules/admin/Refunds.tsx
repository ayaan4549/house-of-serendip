import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cancelOrderRefund,
  decideOrderRefund,
  getRefunds,
  openRefundEvidence,
  payOrderRefund,
  requestOrderRefund,
} from "@/server/api";
import { fileToBase64 } from "@/modules/finance/PartnerSettlements";

type Data = Awaited<ReturnType<typeof getRefunds>>;
type Refund = Data["refunds"][number];

const gbp = (m: number) => `£${(m / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const toMinor = (v: string) => {
  const t = v.trim();
  if (!t) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) throw new Error("Enter amounts like 12.50");
  return Math.round(Number(t) * 100);
};
const STATUS: Record<string, string> = {
  requested: "Waiting for owner approval",
  approved: "Approved — payment not yet recorded",
  paid: "Paid",
  rejected: "Rejected",
  cancelled: "Withdrawn",
};

async function openFile(id: string) {
  const f = await openRefundEvidence({ data: { id } });
  const w = window.open();
  if (w)
    w.document.write(
      `<iframe src="data:${f.mime};base64,${f.base64}" style="border:0;width:100%;height:100%"></iframe>`,
    );
}

function useRefunds(orderId = "") {
  const [data, setData] = useState<Data | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = async () => {
    try {
      setData(await getRefunds({ data: { orderId } }));
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, [orderId]);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await work();
      setNote(done);
      await load();
      return true;
    } catch (e) {
      setNote(errText(e));
      return false;
    }
  };
  return { data, note, run };
}

/** One refund with the actions the signed-in person may take. */
function RefundRow({
  r,
  data,
  run,
  showOrder,
}: {
  r: Refund;
  data: Extract<Data, { installed: true }>;
  run: (w: () => Promise<unknown>, done: string) => Promise<boolean>;
  showOrder?: boolean;
}) {
  const [decision, setDecision] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const [pay, setPay] = useState({ paidOn: today, method: "", reference: "" });
  const [file, setFile] = useState<File | null>(null);
  return (
    <li className="rounded border p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">
          {r.reference} · {gbp(r.totalMinor)} ·{" "}
          {r.kind === "full" ? "Full refund" : "Partial refund"}
        </p>
        <p className={r.status === "paid" ? "text-emerald-700" : "text-muted-foreground"}>
          {STATUS[r.status] ?? r.status}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        {showOrder && `Order ${r.orderId.slice(0, 8)} · ${r.buyer} · `}
        Goods {gbp(r.goodsMinor)} · Delivery {gbp(r.deliveryMinor)}
        {r.items.length > 0 && ` · ${r.items.map((i) => `${i.quantity} × ${i.title}`).join(", ")}`}
      </p>
      <p className="mt-1">Reason: {r.reason}</p>
      {r.decisionNote && <p className="text-xs">Decision note: {r.decisionNote}</p>}
      {r.status === "paid" && (
        <p className="text-xs">
          Paid {r.paidOn} by {r.method}, reference {r.paymentReference}
          {r.evidenceId && (
            <Button size="sm" variant="link" onClick={() => openFile(r.evidenceId!)}>
              View payment evidence
            </Button>
          )}
        </p>
      )}
      {data.canDecide && r.status === "requested" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Input
            aria-label="Decision note"
            placeholder="Note (required to reject)"
            className="w-64"
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
          />
          <Button
            size="sm"
            onClick={() =>
              run(
                () => decideOrderRefund({ data: { id: r.id, approve: true, note: decision } }),
                `${r.reference} approved. Record the payment once it has been made.`,
              )
            }
          >
            Approve refund
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              run(
                () => decideOrderRefund({ data: { id: r.id, approve: false, note: decision } }),
                `${r.reference} rejected.`,
              )
            }
          >
            Reject
          </Button>
        </div>
      )}
      {data.canDecide && r.status === "approved" && (
        <form
          className="mt-2 grid gap-2 rounded bg-muted/40 p-2 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await run(async () => {
              const evidenceBase64 = await fileToBase64(file);
              await payOrderRefund({
                data: { id: r.id, ...pay, amountMinor: r.totalMinor, evidenceBase64 },
              });
            }, `${r.reference} recorded as paid. The customer has been emailed.`);
          }}
        >
          <p className="text-xs sm:col-span-2">
            Make the refund through your bank or card provider first, then record it here.{" "}
            <strong>Amount: {gbp(r.totalMinor)}</strong>
          </p>
          <label className="grid gap-1 text-xs">
            Date paid
            <Input
              type="date"
              max={today}
              value={pay.paidOn}
              onChange={(e) => setPay({ ...pay, paidOn: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            How it was paid
            <select
              className="h-10 rounded-md border bg-background px-2 text-sm"
              value={pay.method}
              onChange={(e) => setPay({ ...pay, method: e.target.value })}
            >
              <option value="">Choose…</option>
              {data.methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs">
            Payment or transaction reference
            <Input
              value={pay.reference}
              onChange={(e) => setPay({ ...pay, reference: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Evidence (PDF, JPEG or PNG, under 4 MB)
            <Input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <div className="sm:col-span-2">
            <Button size="sm" type="submit">
              Record refund paid
            </Button>
          </div>
        </form>
      )}
      {(r.status === "requested" || r.status === "approved") && (
        <Button
          size="sm"
          variant="link"
          className="px-0"
          onClick={() =>
            run(() => cancelOrderRefund({ data: { id: r.id } }), `${r.reference} withdrawn.`)
          }
        >
          Withdraw this refund
        </Button>
      )}
    </li>
  );
}

const NotInstalled = () => (
  <p className="text-sm text-muted-foreground">
    Refunds need database update 015. The owner installs it in Super Admin → System.
  </p>
);

/** Refunds for one order: what was paid, what is refunded or waiting, and a request form. */
export function OrderRefunds({ orderId }: { orderId: string }) {
  const { data, note, run } = useRefunds(orderId);
  const [kind, setKind] = useState<"full" | "partial">("partial");
  const [qty, setQty] = useState<Record<string, string>>({});
  const [goods, setGoods] = useState("");
  const [delivery, setDelivery] = useState("");
  const [returnId, setReturnId] = useState("");
  const [reason, setReason] = useState("");
  if (!data) return <p className="text-xs text-muted-foreground">{note ?? "Loading refunds…"}</p>;
  if (!data.installed) return <NotInstalled />;
  const o = data.order!;
  return (
    <div className="space-y-3 text-sm">
      {note && (
        <p role="status" className="rounded border p-2">
          {note}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Paid: goods {gbp(o.goodsMinor)}, delivery {gbp(o.deliveryMinor)} · Refunded so far{" "}
        {gbp(o.refundedMinor)} · Still refundable: goods {gbp(o.goodsLeftMinor)}, delivery{" "}
        {gbp(o.deliveryLeftMinor)}
      </p>
      {data.refunds.length > 0 && (
        <ul className="space-y-2">
          {data.refunds.map((r) => (
            <RefundRow key={r.id} r={r} data={data} run={run} />
          ))}
        </ul>
      )}
      {!o.paid ? (
        <p className="text-xs text-muted-foreground">
          No payment has been recorded for this order, so there is nothing to refund.
        </p>
      ) : o.goodsLeftMinor + o.deliveryLeftMinor <= 0 ? (
        <p className="text-xs text-muted-foreground">
          Everything paid on this order is already refunded or waiting.
        </p>
      ) : (
        <form
          className="space-y-2 rounded border p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => {
              await requestOrderRefund({
                data: {
                  orderId,
                  kind,
                  lines: o.lines
                    .map((l) => ({ lineId: l.id, quantity: Number(qty[l.id] || 0) }))
                    .filter((l) => l.quantity > 0),
                  goodsMinor: kind === "partial" && goods.trim() ? toMinor(goods) : null,
                  deliveryMinor: kind === "partial" ? toMinor(delivery) : 0,
                  reason,
                  returnId,
                  operationId: crypto.randomUUID(),
                },
              });
            }, "Refund requested. The owner approves it before it is paid.");
            if (ok) {
              setQty({});
              setGoods("");
              setDelivery("");
              setReason("");
              setReturnId("");
            }
          }}
        >
          <p className="font-medium">Request a refund</p>
          <div className="flex gap-4">
            {(["partial", "full"] as const).map((k) => (
              <label key={k} className="flex items-center gap-1">
                <input type="radio" checked={kind === k} onChange={() => setKind(k)} />
                {k === "full"
                  ? `Full refund (${gbp(o.goodsMinor + o.deliveryMinor)})`
                  : "Partial refund"}
              </label>
            ))}
          </div>
          {kind === "partial" && (
            <>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left">
                    <th>Item</th>
                    <th>Paid</th>
                    <th>Units to refund</th>
                  </tr>
                </thead>
                <tbody>
                  {o.lines.map((l) => (
                    <tr key={l.id} className="border-t">
                      <td className="py-1">{l.title}</td>
                      <td>
                        {l.quantity} × {gbp(Math.round(l.netMinor / l.quantity))}
                      </td>
                      <td>
                        <Input
                          aria-label={`Units of ${l.title} to refund`}
                          className="h-8 w-16"
                          inputMode="numeric"
                          disabled={l.refundable <= 0}
                          placeholder={`0–${l.refundable}`}
                          value={qty[l.id] ?? ""}
                          onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex flex-wrap gap-3">
                <label className="grid gap-1 text-xs">
                  Goods amount £ (optional — leave blank to use the units above)
                  <Input
                    className="w-40"
                    inputMode="decimal"
                    value={goods}
                    onChange={(e) => setGoods(e.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-xs">
                  Delivery refund £ (up to {gbp(o.deliveryLeftMinor)})
                  <Input
                    className="w-40"
                    inputMode="decimal"
                    value={delivery}
                    onChange={(e) => setDelivery(e.target.value)}
                  />
                </label>
              </div>
            </>
          )}
          {o.returns.length > 0 && (
            <label className="grid gap-1 text-xs">
              Linked return (optional)
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={returnId}
                onChange={(e) => setReturnId(e.target.value)}
              >
                <option value="">None</option>
                {o.returns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.created_on}: {r.quantity} × {r.slug} ({r.status})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="grid gap-1 text-xs">
            Reason
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Button size="sm" type="submit">
            Request refund
          </Button>
        </form>
      )}
    </div>
  );
}

/** All refunds, newest first: the owner approves and records payments here. */
export function RefundsQueue() {
  const { data, note, run } = useRefunds("");
  const [show, setShow] = useState<"open" | "all">("open");
  if (!data) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  if (!data.installed) return <NotInstalled />;
  const list = data.refunds.filter(
    (r) => show === "all" || r.status === "requested" || r.status === "approved",
  );
  return (
    <div className="space-y-2">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      <div className="flex gap-2 text-sm">
        <Button
          size="sm"
          variant={show === "open" ? "default" : "outline"}
          onClick={() => setShow("open")}
        >
          Waiting (
          {data.refunds.filter((r) => r.status === "requested" || r.status === "approved").length})
        </Button>
        <Button
          size="sm"
          variant={show === "all" ? "default" : "outline"}
          onClick={() => setShow("all")}
        >
          All refunds
        </Button>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {show === "open" ? "No refunds waiting." : "No refunds recorded yet."}
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((r) => (
            <RefundRow key={r.id} r={r} data={data} run={run} showOrder />
          ))}
        </ul>
      )}
    </div>
  );
}
