import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createSupplierAgreement,
  decideSupplierAccount,
  decideSupplierSubmission,
  getAdminSupplier,
  getAdminSuppliers,
  getPrivateMedia,
  sendSupplierMessage,
} from "@/server/api";

type List = Awaited<ReturnType<typeof getAdminSuppliers>>;
type Detail = Awaited<ReturnType<typeof getAdminSupplier>>;
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

/** Opens a private document in a new tab without ever giving it a public address. */
async function openPrivate(id: string) {
  const { mime, base64 } = await getPrivateMedia({ data: { id } });
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  window.open(URL.createObjectURL(new Blob([bytes], { type: mime })), "_blank", "noopener");
}

export function SuppliersManager() {
  const [list, setList] = useState<List | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setList(await getAdminSuppliers());
    } catch (e) {
      setError(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  if (error)
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  if (!list) return <p className="text-sm text-muted-foreground">Loading suppliers…</p>;
  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <ul className="max-h-[75vh] divide-y overflow-auto rounded-lg border bg-card">
        {list.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">
            No suppliers yet. Suppliers register at /artisan.
          </li>
        )}
        {list.map((s) => (
          <li key={s.id}>
            <button
              className={`w-full px-3 py-2 text-left text-sm hover:bg-muted ${selected === s.id ? "bg-muted" : ""}`}
              onClick={() => setSelected(s.id)}
            >
              <span className="block font-medium">
                {s.name}
                {s.mode === "demo" ? " (showcase)" : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {s.status} · application {s.application ?? "—"}
                {s.pending ? ` · ${s.pending} product(s) to review` : ""}
                {s.unread ? ` · ${s.unread} new message(s)` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {selected ? (
        <SupplierDetail key={selected} id={selected} onChanged={load} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Choose a supplier to review their application, documents, agreement, products and
          messages.
        </p>
      )}
    </div>
  );
}

function SupplierDetail({ id, onChanged }: { id: string; onChanged: () => Promise<void> }) {
  const [d, setD] = useState<Detail | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const load = async () => {
    try {
      setD(await getAdminSupplier({ data: { id } }));
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, [id]);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await work();
      setNote(done);
      setReason("");
      await load();
      await onChanged();
    } catch (e) {
      setNote(errText(e));
    }
  };
  if (!d) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  const p = d.profile;
  const decide = (decision: string, done: string) =>
    run(() => decideSupplierAccount({ data: { id, decision, reason } }), done);
  return (
    <div className="space-y-6">
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-xl font-medium">{p["display_name"]}</h3>
        <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
          {(
            [
              ["Account", "org_status"],
              ["Legal name", "legal_name"],
              ["Trading name", "trading_name"],
              ["Brand", "brand_name"],
              ["Craft", "craft"],
              ["District", "district"],
              ["Phone", "phone"],
              ["Registration no.", "business_registration_ref"],
              ["Language", "preferred_language"],
              ["Public brand consent", "attribution_consent_at"],
            ] as const
          ).map(([label, key]) => (
            <div key={key}>
              <dt className="inline text-muted-foreground">{label}: </dt>
              <dd className="inline">{p[key] ?? "—"}</dd>
            </div>
          ))}
        </dl>
        {p["story"] && <p className="mt-2 whitespace-pre-wrap text-sm">{p["story"]}</p>}
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h4 className="font-medium">Application: {d.application?.status ?? "—"}</h4>
        <ul className="mt-2 text-sm">
          {d.documents.map((x) => (
            <li key={x.id}>
              {x.kind} · {x.status} · {date(x.uploadedAt)} ·{" "}
              <button
                className="underline"
                onClick={() => void openPrivate(x.mediaId).catch((e) => setNote(errText(e)))}
              >
                View privately
              </button>
            </li>
          ))}
        </ul>
        <Label htmlFor="reason" className="mt-3 block">
          Reason or note (required for reject, request information and suspend; shown to the
          supplier)
        </Label>
        <Textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => decide("approve", "Supplier approved.")}>
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => decide("request-info", "More information requested.")}
          >
            Request information
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => decide("reject", "Application rejected.")}
          >
            Reject
          </Button>
          {p["org_status"] === "suspended" ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => decide("reinstate", "Supplier reinstated.")}
            >
              Reinstate
            </Button>
          ) : (
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                decide("suspend", "Supplier suspended; their products are hidden from the shop.")
              }
            >
              Suspend
            </Button>
          )}
        </div>
        <ul className="mt-3 text-xs text-muted-foreground">
          {d.events.map((e, i) => (
            <li key={i}>
              {date(e.at)} · {e.status} by {e.by}
              {e.reason ? ` — ${e.reason}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <AgreementSection d={d} id={id} run={run} />

      <section className="rounded-lg border bg-card p-4">
        <h4 className="font-medium">Product submissions</h4>
        {d.submissions.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
        {d.submissions.map((s) => (
          <Submission
            key={s.id}
            s={s}
            run={run}
            currency={d.agreements.find((a) => a.signedAt)?.currency ?? null}
          />
        ))}
      </section>

      <MessagesSection d={d} id={id} run={run} />
    </div>
  );
}

type Run = (work: () => Promise<unknown>, done: string) => Promise<void>;

function AgreementSection({ d, id, run }: { d: Detail; id: string; run: Run }) {
  const [f, setF] = useState({
    arrangement: "consignment",
    currency: "GBP",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    terms: "",
  });
  return (
    <section className="rounded-lg border bg-card p-4">
      <h4 className="font-medium">Commercial agreements</h4>
      <ul className="mt-1 text-sm">
        {d.agreements.map((a) => (
          <li key={a.id}>
            v{a.version} · {a.arrangement} · {a.currency} ·{" "}
            {a.signedAt
              ? `signed by both sides ${date(a.signedAt)}`
              : `${a.acceptances}/2 acceptances`}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <select
          aria-label="Arrangement"
          className="rounded border bg-background px-2 py-2"
          value={f.arrangement}
          onChange={(e) => setF({ ...f, arrangement: e.target.value })}
        >
          <option value="consignment">Consignment</option>
          <option value="purchase">Outright purchase</option>
        </select>
        <select
          aria-label="Currency"
          className="rounded border bg-background px-2 py-2"
          value={f.currency}
          onChange={(e) => setF({ ...f, currency: e.target.value })}
        >
          <option>GBP</option>
          <option>LKR</option>
          <option>USD</option>
        </select>
        <Input
          aria-label="Start date"
          type="date"
          value={f.effectiveFrom}
          onChange={(e) => setF({ ...f, effectiveFrom: e.target.value })}
        />
      </div>
      <Textarea
        className="mt-2"
        rows={5}
        placeholder="Agreement terms: ownership, payment timing, returns, insurance, shipping responsibilities…"
        value={f.terms}
        onChange={(e) => setF({ ...f, terms: e.target.value })}
        aria-label="Agreement terms"
      />
      <Button
        className="mt-2"
        size="sm"
        onClick={() =>
          run(
            () => createSupplierAgreement({ data: { id, ...f } }),
            "Agreement issued; the supplier can now accept it.",
          )
        }
      >
        Issue agreement (you accept on behalf of House of Serendip)
      </Button>
    </section>
  );
}

function Submission({
  s,
  run,
  currency,
}: {
  s: Detail["submissions"][number];
  run: Run;
  currency: string | null;
}) {
  const [agreed, setAgreed] = useState((s.proposedMinor / 100).toFixed(2));
  const [reason, setReason] = useState("");
  const [thumbs, setThumbs] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      s.media.slice(0, 4).map(async (m) => {
        const r = await getPrivateMedia({ data: { id: m } });
        return `data:${r.mime};base64,${r.base64}`;
      }),
    )
      .then((urls) => {
        if (!cancelled) setThumbs(urls);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [s.media]);
  const open = ["submitted", "under-review", "changes-requested"].includes(s.status);
  return (
    <div className="mt-3 border-t pt-3">
      <p className="text-sm">
        <strong>{s.title}</strong> · {s.status} · proposed {s.currency}{" "}
        {(s.proposedMinor / 100).toFixed(2)} · {s.quantity} pieces
      </p>
      <div className="mt-2 flex gap-2">
        {thumbs.map((u, i) => (
          <img
            key={i}
            src={u}
            alt={`${s.title} supplier photo ${i + 1}`}
            className="h-20 w-20 rounded border object-cover"
          />
        ))}
      </div>
      {open && currency && currency !== s.currency && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          The supplier proposed {s.currency}, but their signed agreement is in {currency}. Enter the
          agreed price in {currency}.
        </p>
      )}
      {open && !currency && (
        <p className="mt-2 text-sm text-muted-foreground">
          Approval needs a signed agreement first.
        </p>
      )}
      {open && (
        <div className="mt-2 grid gap-2 sm:grid-cols-[160px_1fr]">
          <Input
            aria-label={`Agreed supplier price in ${currency ?? "agreement currency"}`}
            placeholder={currency ?? ""}
            inputMode="decimal"
            value={agreed}
            onChange={(e) => setAgreed(e.target.value)}
          />
          <Input
            aria-label="Note to supplier"
            placeholder="Note to supplier (required to reject or ask for changes)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button
              size="sm"
              onClick={() =>
                run(
                  () =>
                    decideSupplierSubmission({
                      data: {
                        id: s.id,
                        decision: "approve",
                        reason,
                        agreedMinor: Math.round(Number(agreed) * 100),
                      },
                    }),
                  "Approved with agreed price. Set the selling price and publish it under Products & collections.",
                )
              }
            >
              {`Approve at ${currency ?? ""} ${agreed}`.replace("  ", " ")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () =>
                    decideSupplierSubmission({ data: { id: s.id, decision: "changes", reason } }),
                  "Changes requested.",
                )
              }
            >
              Ask for changes
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () =>
                    decideSupplierSubmission({ data: { id: s.id, decision: "reject", reason } }),
                  "Rejected.",
                )
              }
            >
              Reject
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function MessagesSection({ d, id, run }: { d: Detail; id: string; run: Run }) {
  const [body, setBody] = useState("");
  return (
    <section className="rounded-lg border bg-card p-4">
      <h4 className="font-medium">Messages</h4>
      <Textarea
        className="mt-2"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Message to supplier"
      />
      <Button
        className="mt-2"
        size="sm"
        disabled={!body.trim()}
        onClick={async () => {
          await run(() => sendSupplierMessage({ data: { body, artisanId: id } }), "Message sent.");
          setBody("");
        }}
      >
        Send
      </Button>
      <ul className="mt-3 space-y-2">
        {d.messages.map((m, i) => (
          <li
            key={i}
            className={`rounded border p-2 text-sm ${m.fromSide === "platform" ? "bg-muted" : ""}`}
          >
            <span className="text-xs text-muted-foreground">
              {m.fromSide === "platform" ? "House of Serendip" : "Supplier"} · {date(m.createdAt)}
            </span>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
