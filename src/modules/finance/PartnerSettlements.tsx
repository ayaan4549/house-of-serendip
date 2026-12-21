import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LetterheadDocument, LetterheadTitle } from "@/components/Letterhead";
import {
  checkPayout,
  getRemittances,
  openPaymentEvidence,
  prepareMonthlyRemittance,
  recordPayout,
  recordRemittanceTransfer,
  remittanceAction,
} from "@/server/api";

type Data = Awaited<ReturnType<typeof getRemittances>>;
type Rem = Data["remittances"][number];
type It = Rem["items"][number];

const money = (minor: number, cur = "GBP") =>
  `${cur === "GBP" ? "£" : `${cur} `}${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export async function fileToBase64(file: File | undefined | null): Promise<string> {
  if (!file) return "";
  if (file.size > 4 * 1024 * 1024) throw new Error("Files must be smaller than 4 MB.");
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("The file could not be read."));
    r.readAsDataURL(file);
  });
}

async function openFile(id: string) {
  const f = await openPaymentEvidence({ data: { id } });
  const w = window.open();
  if (w)
    w.document.write(
      `<iframe src="data:${f.mime};base64,${f.base64}" style="border:0;width:100%;height:100%"></iframe>`,
    );
}

const STATUS: Record<string, string> = {
  draft: "Draft — awaiting Super Admin approval",
  approved: "Approved — transfer not yet recorded",
  sent: "Sent to partner — artisan payments in progress",
  reconciled: "Reconciled — every artisan paid and checked",
  cancelled: "Cancelled",
  remitted: "With partner — artisan not yet paid",
  paid: "Paid to artisan and checked",
};

/**
 * Monthly remittances to the Sri Lankan partner and the individual artisan payments made from them.
 * `mode` decides the view: UK finance and the Super Admin, or the partner's payment staff.
 */
export function PartnerSettlements({ mode }: { mode: "uk" | "partner" }) {
  const [data, setData] = useState<Data | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [printing, setPrinting] = useState<Rem | null>(null);
  const load = () => getRemittances().then(setData, (e: unknown) => setNote(errText(e)));
  useEffect(() => {
    void load();
  }, []);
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
  if (printing) return <RemittanceStatement r={printing} onClose={() => setPrinting(null)} />;
  if (!data) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-medium">Monthly payments through the Sri Lankan partner</h3>
        <p className="text-sm text-muted-foreground">
          {mode === "uk"
            ? "One transfer a month to the partner's verified business account covers approved artisan settlements, the partner's fees and authorised expenses. Artisans are marked paid only when the partner's payment to each of them has been recorded with evidence and checked by a different person. No money is moved by this system."
            : "Record each payment you make to an artisan, in rupees, with the transaction reference and evidence. The UK team checks every payment; the artisan's settlement shows as paid only after that check."}
        </p>
      </div>
      {note && (
        <p role="status" className="rounded border bg-secondary/40 p-2 text-sm">
          {note}
        </p>
      )}
      {mode === "uk" && data.canPrepare && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Input
            type="month"
            className="w-40"
            aria-label="Remittance month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <Button
            onClick={() =>
              run(
                () => prepareMonthlyRemittance({ data: { month } }),
                "Remittance prepared for approval.",
              )
            }
          >
            Prepare {month} remittance
          </Button>
        </div>
      )}
      {data.remittances.length === 0 && (
        <p className="text-sm text-muted-foreground">No remittances yet.</p>
      )}
      {data.remittances.map((r) => (
        <RemittanceCard
          key={r.id}
          r={r}
          data={data}
          mode={mode}
          run={run}
          onPrint={() => setPrinting(r)}
        />
      ))}
    </section>
  );
}

function RemittanceCard({
  r,
  data,
  mode,
  run,
  onPrint,
}: {
  r: Rem;
  data: Data;
  mode: "uk" | "partner";
  run: (w: () => Promise<unknown>, done: string) => Promise<boolean>;
  onPrint: () => void;
}) {
  const [send, setSend] = useState({
    ref: "",
    date: new Date().toISOString().slice(0, 10),
    amount: "",
  });
  const [sendFile, setSendFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  return (
    <article className="rounded-lg border p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-base font-medium">
          {r.reference} · {r.month}
        </h4>
        <span>{STATUS[r.status] ?? r.status}</span>
      </div>
      {mode === "uk" && (
        <p className="mt-1">
          Artisans {money(r.artisanMinor)} · Partner fees {money(r.feesMinor)} · Authorised expenses{" "}
          {money(r.expensesMinor)} · <strong>Total {money(r.totalMinor)}</strong>
        </p>
      )}
      {r.bankReference && (
        <p className="mt-1 text-muted-foreground">
          Sent {r.sentOn} · bank reference {r.bankReference}
          {r.evidenceId && (
            <Button size="sm" variant="link" onClick={() => openFile(r.evidenceId!)}>
              View transfer evidence
            </Button>
          )}
        </p>
      )}
      {r.note && <p className="mt-1 text-muted-foreground">Note: {r.note}</p>}
      <ul className="mt-3 divide-y">
        {r.items.map((i) => (
          <ItemRow key={i.type + i.id} r={r} i={i} data={data} mode={mode} run={run} />
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={onPrint}>
          Print statement
        </Button>
        {mode === "uk" && data.isOwner && r.status === "draft" && (
          <Button
            size="sm"
            onClick={() =>
              run(
                () => remittanceAction({ data: { id: r.id, action: "approve" } }),
                "Remittance approved.",
              )
            }
          >
            Approve remittance
          </Button>
        )}
        {mode === "uk" && data.isOwner && r.status === "sent" && (
          <Button
            size="sm"
            onClick={() =>
              run(
                () => remittanceAction({ data: { id: r.id, action: "reconcile" } }),
                "Remittance reconciled.",
              )
            }
          >
            Reconcile
          </Button>
        )}
        {mode === "uk" && data.isOwner && ["draft", "approved"].includes(r.status) && (
          <span className="flex flex-wrap gap-1">
            <Input
              className="w-56"
              placeholder="Reason for cancelling"
              aria-label="Reason for cancelling"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () => remittanceAction({ data: { id: r.id, action: "cancel", note: reason } }),
                  "Cancelled. Its items can go into a later remittance.",
                )
              }
            >
              Cancel remittance
            </Button>
          </span>
        )}
      </div>
      {mode === "uk" && data.isOwner && r.status === "approved" && (
        <form
          className="mt-3 grid gap-2 rounded border p-3 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await run(async () => {
              const evidenceBase64 = await fileToBase64(sendFile);
              await recordRemittanceTransfer({
                data: {
                  id: r.id,
                  bankReference: send.ref,
                  sentOn: send.date,
                  amountMinor: Math.round(Number(send.amount) * 100),
                  evidenceBase64,
                },
              });
            }, "Transfer recorded. Settlements are now with the partner; artisans are not yet marked paid.");
          }}
        >
          <p className="sm:col-span-2 font-medium">
            Record the bank transfer to the partner (made outside this system)
          </p>
          <Input
            required
            placeholder="Bank transfer reference"
            aria-label="Bank transfer reference"
            value={send.ref}
            onChange={(e) => setSend({ ...send, ref: e.target.value })}
          />
          <Input
            required
            type="date"
            aria-label="Date sent"
            value={send.date}
            onChange={(e) => setSend({ ...send, date: e.target.value })}
          />
          <Input
            required
            inputMode="decimal"
            placeholder={`Amount sent (must be ${money(r.totalMinor)})`}
            aria-label="Amount sent in pounds"
            value={send.amount}
            onChange={(e) => setSend({ ...send, amount: e.target.value })}
          />
          <label className="text-xs">
            Transfer confirmation (PDF, JPEG or PNG, optional)
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => setSendFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <Button type="submit" className="sm:col-span-2">
            Record transfer to partner
          </Button>
        </form>
      )}
    </article>
  );
}

function ItemRow({
  r,
  i,
  data,
  mode,
  run,
}: {
  r: Rem;
  i: It;
  data: Data;
  mode: "uk" | "partner";
  run: (w: () => Promise<unknown>, done: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [p, setP] = useState({
    lkr: "",
    rate: "",
    method: "bank-transfer",
    date: new Date().toISOString().slice(0, 10),
    ref: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({});
  const isSettlement = i.type === "settlement";
  const canPay =
    isSettlement &&
    data.canRecordPayouts &&
    r.status === "sent" &&
    i.settlementStatus === "remitted";
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{isSettlement ? i.artisan : i.label}</span>
        <span className="flex flex-wrap items-center gap-2">
          <strong>{money(i.amountMinor)}</strong>
          {isSettlement && i.settlementStatus && (
            <span className="text-muted-foreground">
              {STATUS[i.settlementStatus] ?? i.settlementStatus}
            </span>
          )}
          {mode === "uk" && data.canPrepare && r.status === "draft" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () =>
                    remittanceAction({
                      data: { id: r.id, action: "remove-item", itemType: i.type, itemId: i.id },
                    }),
                  "Removed from this remittance.",
                )
              }
            >
              Remove
            </Button>
          )}
        </span>
      </div>
      {isSettlement && r.status !== "draft" && r.status !== "approved" && (
        <p className="text-xs text-muted-foreground">
          Checked as paid {money(i.verifiedMinor)} · awaiting check {money(i.pendingMinor)} · still
          owed {money(i.outstandingMinor)}
        </p>
      )}
      {i.payouts.length > 0 && (
        <table className="mt-1 w-full text-xs">
          <tbody>
            {i.payouts.map((po) => (
              <tr key={po.id} className="border-t">
                <td className="py-1">{po.paidOn}</td>
                <td>{money(po.amountLkrMinor, "LKR")}</td>
                <td>
                  at {po.rate} = {money(po.gbpCoveredMinor)}
                </td>
                <td>{po.method.replace("-", " ")}</td>
                <td className="font-mono">{po.reference}</td>
                <td>
                  {po.evidenceId && (
                    <Button size="sm" variant="link" onClick={() => openFile(po.evidenceId!)}>
                      Evidence
                    </Button>
                  )}
                </td>
                <td>
                  {po.status}
                  {po.note ? ` · ${po.note}` : ""}
                </td>
                <td className="whitespace-nowrap">
                  {mode === "uk" &&
                    data.canPrepare &&
                    po.status === "recorded" &&
                    !po.recordedByMe && (
                      <span className="flex gap-1">
                        <Button
                          size="sm"
                          onClick={() =>
                            run(
                              () => checkPayout({ data: { id: po.id, approve: true, note: "" } }),
                              "Payment checked.",
                            )
                          }
                        >
                          Confirm
                        </Button>
                        <Input
                          className="h-8 w-36"
                          placeholder="Reason"
                          aria-label="Reason for rejecting"
                          value={rejectNote[po.id] ?? ""}
                          onChange={(e) =>
                            setRejectNote({ ...rejectNote, [po.id]: e.target.value })
                          }
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            run(
                              () =>
                                checkPayout({
                                  data: {
                                    id: po.id,
                                    approve: false,
                                    note: rejectNote[po.id] ?? "",
                                  },
                                }),
                              "Payment rejected.",
                            )
                          }
                        >
                          Reject
                        </Button>
                      </span>
                    )}
                  {po.status === "recorded" && po.recordedByMe && (
                    <span className="text-muted-foreground">Another person must check this</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canPay && !open && (
        <Button size="sm" variant="outline" className="mt-1" onClick={() => setOpen(true)}>
          Record payment to this artisan
        </Button>
      )}
      {canPay && open && (
        <form
          className="mt-2 grid gap-2 rounded border p-3 sm:grid-cols-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => {
              const evidenceBase64 = await fileToBase64(file);
              await recordPayout({
                data: {
                  settlementId: i.id,
                  amountLkrMinor: Math.round(Number(p.lkr) * 100),
                  lkrPerGbp: Number(p.rate),
                  method: p.method,
                  paidOn: p.date,
                  transactionRef: p.ref,
                  evidenceBase64,
                },
              });
            }, "Payment recorded. The UK team will check it.");
            if (ok) setOpen(false);
          }}
        >
          <Input
            required
            inputMode="decimal"
            placeholder="Amount paid (LKR)"
            aria-label="Amount paid in rupees"
            value={p.lkr}
            onChange={(e) => setP({ ...p, lkr: e.target.value })}
          />
          <Input
            required
            inputMode="decimal"
            placeholder="Rate used (LKR per £1)"
            aria-label="Exchange rate, rupees per pound"
            value={p.rate}
            onChange={(e) => setP({ ...p, rate: e.target.value })}
          />
          <select
            aria-label="How it was paid"
            className="rounded-md border bg-background px-2 py-2"
            value={p.method}
            onChange={(e) => setP({ ...p, method: e.target.value })}
          >
            <option value="bank-transfer">Bank transfer</option>
            <option value="mobile-wallet">Mobile wallet</option>
            <option value="cheque">Cheque</option>
            <option value="cash">Cash (signed receipt)</option>
          </select>
          <Input
            required
            type="date"
            aria-label="Date paid"
            value={p.date}
            onChange={(e) => setP({ ...p, date: e.target.value })}
          />
          <Input
            required
            placeholder="Transaction or receipt reference"
            aria-label="Transaction reference"
            value={p.ref}
            onChange={(e) => setP({ ...p, ref: e.target.value })}
          />
          <label className="text-xs">
            Evidence (bank slip, receipt or signed acknowledgement) — required
            <input
              required
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            Still owed for this settlement: {money(i.outstandingMinor - i.pendingMinor)}.
            {p.lkr && p.rate && Number(p.rate) > 0
              ? ` This payment covers about ${money(Math.round((Number(p.lkr) * 100) / Number(p.rate)))}.`
              : ""}
          </p>
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit">Record payment</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}

/** Printable remittance statement on the House of Serendip letterhead. */
function RemittanceStatement({ r, onClose }: { r: Rem; onClose: () => void }) {
  const td = "border-b py-1 pr-3";
  return (
    <LetterheadDocument
      docType="Partner remittance statement"
      reference={r.reference}
      status={r.status === "draft" ? "Draft" : undefined}
      actions={
        <>
          <Button size="sm" onClick={() => window.print()}>
            Print
          </Button>
          <Button size="sm" variant="outline" onClick={onClose}>
            Back
          </Button>
        </>
      }
    >
      <LetterheadTitle>Remittance statement · {r.reference}</LetterheadTitle>
      <p>
        Period {r.month} · {STATUS[r.status] ?? r.status}
        {r.bankReference ? ` · sent ${r.sentOn}, bank reference ${r.bankReference}` : ""}
      </p>
      <table className="mt-4 w-full">
        <thead>
          <tr className="text-left">
            <th className={td}>Item</th>
            <th className={td}>Amount</th>
            <th className={td}>Paid and checked</th>
            <th className={td}>Still owed</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((i) => (
            <tr key={i.type + i.id}>
              <td className={td}>{i.type === "settlement" ? `Artisan: ${i.artisan}` : i.label}</td>
              <td className={td}>{money(i.amountMinor)}</td>
              <td className={td}>{i.type === "settlement" ? money(i.verifiedMinor) : "—"}</td>
              <td className={td}>{i.type === "settlement" ? money(i.outstandingMinor) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3">
        <strong>Total {money(r.items.reduce((a, i) => a + i.amountMinor, 0))}</strong>
      </p>
      <div className="mt-10 grid grid-cols-2 gap-10">
        <p className="border-t pt-1">For House of Serendip</p>
        <p className="border-t pt-1">For the Sri Lankan operations partner</p>
      </div>
    </LetterheadDocument>
  );
}
