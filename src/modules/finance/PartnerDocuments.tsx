import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getBusinessDocuments,
  getDocumentArtisans,
  getPartner,
  openBusinessDoc,
  savePartnerDetails,
  setPartnerAgreementStatus,
  uploadBusinessDoc,
  verifyPartnerDetails,
} from "@/server/api";
import { fileToBase64 } from "./PartnerSettlements";

type Partner = NonNullable<Awaited<ReturnType<typeof getPartner>>>;
type Doc = Awaited<ReturnType<typeof getBusinessDocuments>>[number];
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const AGREEMENT: Record<string, string> = {
  "draft-pending-signature": "Draft prepared — pending review and signature",
  signed: "Signed",
  terminated: "Ended",
};
const KINDS: Record<string, string> = {
  "partner-agreement": "Partner agreement",
  "artisan-agreement": "Artisan agreement",
  "operational-checklist": "Operational checklist",
  other: "Other",
};

/** The Sri Lankan operations partner's record. Owner edits; finance and the partner's head can read. */
export function PartnerRecord({ owner }: { owner: boolean }) {
  const [p, setP] = useState<Partner | null>(null);
  const [form, setForm] = useState<Partner | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [check, setCheck] = useState({ company: "", bank: "" });
  const [agreementDoc, setAgreementDoc] = useState("");
  const load = async () => {
    const r = await getPartner();
    setP(r);
    setForm(r);
    setDocs((await getBusinessDocuments()).filter((d) => d.kind === "partner-agreement"));
  };
  useEffect(() => {
    load().catch((e: unknown) => setNote(errText(e)));
  }, []);
  const run = async (w: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await w();
      setNote(done);
      await load();
    } catch (e) {
      setNote(errText(e));
    }
  };
  if (!p || !form) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  const field = (k: keyof Partner, label: string, wide = false) => (
    <label className={`text-sm ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      <Input
        disabled={!owner}
        value={String(form[k] ?? "")}
        onChange={(e) => setForm({ ...form, [k]: e.target.value })}
      />
    </label>
  );
  return (
    <section className="space-y-4 rounded-lg border p-4">
      <div>
        <h3 className="text-lg font-medium">Sri Lankan operations partner</h3>
        <p className="text-sm text-muted-foreground">
          Agreement: <strong>{AGREEMENT[p.agreementStatus] ?? p.agreementStatus}</strong> · Company{" "}
          {p.companyVerified
            ? `independently verified (${p.companyVerificationNote})`
            : "not independently verified"}{" "}
          · Bank account {p.bankVerified ? `verified (${p.bankVerificationNote})` : "not verified"}
        </p>
        <p className="text-sm text-muted-foreground">
          No money can be recorded as sent to the partner until the agreement is signed and the bank
          account is verified.
        </p>
      </div>
      {note && (
        <p role="status" className="rounded border bg-secondary/40 p-2 text-sm">
          {note}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {field("legalName", "Registered company name", true)}
        {field("registrationNo", "Registration number")}
        {field("registeredAddress", "Registered address")}
        {field("role", "Role", true)}
        {field("bankName", "Bank")}
        {field("bankAccountHolder", "Account holder (must be the company)")}
        {field("bankAccountLast4", "Account number — last four digits only")}
      </div>
      {owner && (
        <Button
          onClick={() =>
            run(
              () =>
                savePartnerDetails({
                  data: {
                    legalName: form.legalName,
                    registrationNo: form.registrationNo,
                    registeredAddress: form.registeredAddress,
                    role: form.role,
                    bankName: form.bankName,
                    bankAccountHolder: form.bankAccountHolder,
                    bankAccountLast4: form.bankAccountLast4,
                  },
                }),
              "Saved. Changing bank details clears the bank verification.",
            )
          }
        >
          Save partner details
        </Button>
      )}
      {owner && (
        <div className="grid gap-3 border-t pt-3 text-sm sm:grid-cols-2">
          {(["company", "bank"] as const).map((what) => {
            const done = what === "company" ? p.companyVerified : p.bankVerified;
            return (
              <div key={what} className="space-y-1">
                <p className="font-medium">
                  {what === "company"
                    ? "Company registration check"
                    : "Business bank account check"}
                </p>
                {done ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      run(
                        () => verifyPartnerDetails({ data: { what, verified: false, note: "" } }),
                        "Verification removed.",
                      )
                    }
                  >
                    Remove verification
                  </Button>
                ) : (
                  <>
                    <Input
                      placeholder={
                        what === "company"
                          ? "How it was checked, e.g. Registrar of Companies search, date"
                          : "How it was checked, e.g. bank letter and test transfer, date"
                      }
                      aria-label="How it was checked"
                      value={check[what]}
                      onChange={(e) => setCheck({ ...check, [what]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        run(
                          () =>
                            verifyPartnerDetails({
                              data: { what, verified: true, note: check[what] },
                            }),
                          "Verification recorded.",
                        )
                      }
                    >
                      Record as verified
                    </Button>
                  </>
                )}
              </div>
            );
          })}
          <div className="space-y-1 sm:col-span-2">
            <p className="font-medium">Agreement status</p>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Signed partner agreement"
                className="rounded-md border bg-background px-2 py-2"
                value={agreementDoc}
                onChange={(e) => setAgreementDoc(e.target.value)}
              >
                <option value="">Choose the signed agreement…</option>
                {docs
                  .filter((d) => d.status === "signed")
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} · signed {d.signed_on}
                    </option>
                  ))}
              </select>
              <Button
                size="sm"
                disabled={!agreementDoc}
                onClick={() =>
                  run(
                    () =>
                      setPartnerAgreementStatus({
                        data: { status: "signed", documentId: agreementDoc },
                      }),
                    "Agreement recorded as signed.",
                  )
                }
              >
                Record agreement as signed
              </Button>
              {p.agreementStatus !== "draft-pending-signature" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    run(
                      () =>
                        setPartnerAgreementStatus({
                          data: { status: "draft-pending-signature", documentId: "" },
                        }),
                      "Agreement set back to draft.",
                    )
                  }
                >
                  Set back to draft
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Upload the signed agreement under Documents first. It must be on the approved
              letterhead.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

/** Secure storage for signed agreements and completed checklists. Every opening is recorded. */
export function BusinessDocuments({ owner }: { owner: boolean }) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [artisans, setArtisans] = useState<{ id: string; name: string }[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [f, setF] = useState({
    kind: "operational-checklist",
    title: "",
    artisanId: "",
    status: "completed",
    signedOn: "",
    note: "",
    letterhead: false,
  });
  const [file, setFile] = useState<File | null>(null);
  const load = () => getBusinessDocuments().then(setDocs, (e: unknown) => setNote(errText(e)));
  useEffect(() => {
    void load();
    getDocumentArtisans().then(setArtisans, () => setArtisans([]));
  }, []);
  const open = async (id: string) => {
    try {
      const d = await openBusinessDoc({ data: { id } });
      const w = window.open();
      if (w)
        w.document.write(
          `<title>${d.title.replace(/[<>&]/g, "")}</title><iframe src="data:${d.mime};base64,${d.base64}" style="border:0;width:100%;height:100%"></iframe>`,
        );
    } catch (e) {
      setNote(errText(e));
    }
  };
  const kinds = Object.entries(KINDS).filter(([k]) => owner || k !== "partner-agreement");
  return (
    <section className="space-y-4 rounded-lg border p-4">
      <div>
        <h3 className="text-lg font-medium">Documents</h3>
        <p className="text-sm text-muted-foreground">
          Signed partner and artisan agreements and completed operational checklists. Files are
          private: only authorised staff can open them, and each opening is recorded. Sri Lankan
          official documents must be on the approved House of Serendip letterhead.
        </p>
      </div>
      {note && (
        <p role="status" className="rounded border bg-secondary/40 p-2 text-sm">
          {note}
        </p>
      )}
      <form
        className="grid gap-2 text-sm sm:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setNote(null);
          try {
            if (!file) throw new Error("Choose the file to upload.");
            await uploadBusinessDoc({
              data: {
                kind: f.kind,
                title: f.title,
                artisanId: f.kind === "artisan-agreement" ? f.artisanId : "",
                status: f.status,
                signedOn: f.status === "signed" ? f.signedOn : "",
                note: f.note,
                letterheadConfirmed: f.letterhead,
                base64: await fileToBase64(file),
              },
            });
            setNote("Document stored.");
            setF({ ...f, title: "", note: "", letterhead: false });
            setFile(null);
            (e.target as HTMLFormElement).reset();
            await load();
          } catch (err) {
            setNote(errText(err));
          }
        }}
      >
        <select
          aria-label="Document type"
          className="rounded-md border bg-background px-2 py-2"
          value={f.kind}
          onChange={(e) =>
            setF({
              ...f,
              kind: e.target.value,
              status: e.target.value === "operational-checklist" ? "completed" : "signed",
            })
          }
        >
          {kinds.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <Input
          required
          placeholder="Title, e.g. Collection centre checklist, Galle, Jan 2027"
          aria-label="Title"
          className="sm:col-span-2"
          value={f.title}
          onChange={(e) => setF({ ...f, title: e.target.value })}
        />
        {f.kind === "artisan-agreement" && (
          <select
            required
            aria-label="Artisan"
            className="rounded-md border bg-background px-2 py-2"
            value={f.artisanId}
            onChange={(e) => setF({ ...f, artisanId: e.target.value })}
          >
            <option value="">Choose the artisan…</option>
            {artisans.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Status"
          className="rounded-md border bg-background px-2 py-2"
          value={f.status}
          onChange={(e) => setF({ ...f, status: e.target.value })}
        >
          <option value="draft">Draft</option>
          <option value="signed">Signed</option>
          <option value="completed">Completed</option>
          <option value="superseded">Superseded</option>
        </select>
        {f.status === "signed" && (
          <Input
            required
            type="date"
            aria-label="Date signed"
            value={f.signedOn}
            onChange={(e) => setF({ ...f, signedOn: e.target.value })}
          />
        )}
        <Input
          placeholder="Note (optional)"
          aria-label="Note"
          value={f.note}
          onChange={(e) => setF({ ...f, note: e.target.value })}
        />
        <label className="text-xs sm:col-span-2">
          File (PDF, JPEG or PNG, under 4 MB)
          <input
            required
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <label className="flex items-start gap-2 sm:col-span-3">
          <input
            type="checkbox"
            checked={f.letterhead}
            onChange={(e) => setF({ ...f, letterhead: e.target.checked })}
          />
          This document is on the approved House of Serendip letterhead
          {f.kind !== "other" ? " (required)" : ""}
        </label>
        <Button type="submit" className="sm:col-span-3">
          Store document
        </Button>
      </form>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="py-1">Document</th>
            <th>Type</th>
            <th>Status</th>
            <th>Letterhead</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id} className="border-t">
              <td className="py-1">
                {d.title}
                {d.artisan ? ` · ${d.artisan}` : ""}
                {d.note ? (
                  <span className="block text-xs text-muted-foreground">{d.note}</span>
                ) : null}
              </td>
              <td>{KINDS[d.kind] ?? d.kind}</td>
              <td>
                {d.status}
                {d.signed_on ? ` ${d.signed_on}` : ""}
              </td>
              <td>{d.letterhead_confirmed ? "Confirmed" : "—"}</td>
              <td>
                <Button size="sm" variant="outline" onClick={() => open(d.id)}>
                  Open
                </Button>
              </td>
            </tr>
          ))}
          {docs.length === 0 && (
            <tr>
              <td colSpan={5} className="py-2 text-muted-foreground">
                No documents stored yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
