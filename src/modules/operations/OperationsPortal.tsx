import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Boxes,
  FileText,
  HandCoins,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  PackageCheck,
  Ship,
  UserCog,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import {
  StatCard,
  WorkspaceShell,
  type NavItem as ShellItem,
} from "@/components/workspace/WorkspaceShell";
import { LifecycleTable } from "@/components/workspace/Lifecycle";
import { TeamManager } from "@/modules/admin/TeamManager";
import { PartnerSettlements } from "@/modules/finance/PartnerSettlements";
import { BusinessDocuments } from "@/modules/finance/PartnerDocuments";
import { SignOutButton } from "@/modules/admin/AuthForms";
import { opsText, type OpsLang } from "./ops-copy";
import {
  getOpsDashboard,
  getStockLifecycle,
  getRemuneration,
  opsAcceptAgreement,
  opsActivationCode,
  opsAddProductPhoto,
  opsAddToShipment,
  opsArtisan,
  opsCreateShipment,
  opsDecideExpense,
  opsDecideRecovery,
  opsDecideSupplier,
  opsDispatchShipment,
  opsExpenses,
  opsListArtisans,
  opsNotifyArtisans,
  opsRecordCollection,
  opsRecordConsent,
  opsRegisterArtisan,
  opsRequestRecovery,
  opsRevealIdentity,
  opsSaveLocation,
  opsShipments,
  opsSubmitApplication,
  opsSubmitProduct,
  opsUpdateShipment,
  opsUploadDocument,
  opsVerifyIdentity,
  progressRemuneration,
  recordRemuneration,
  slAddExpense,
  slInspect,
} from "@/server/api";

type Dash = Awaited<ReturnType<typeof getOpsDashboard>>;
type NavItem = ShellItem & { show: boolean };
export type Run = (work: () => Promise<unknown>, done?: string) => Promise<unknown>;
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const sel = "w-full rounded-md border bg-background px-3 py-2 text-base";
const money = (minor: number, cur: string) =>
  `${cur} ${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().slice(0, 10);
const fileBase64 = (file: File) =>
  new Promise<string>((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] ?? "");
    r.onerror = () => bad(new Error("Could not read the file."));
    r.readAsDataURL(file);
  });
const PROVINCES = [
  "Western",
  "Central",
  "Southern",
  "Northern",
  "Eastern",
  "North Western",
  "North Central",
  "Uva",
  "Sabaragamuwa",
];
const EXPENSES = [
  "Domestic transport",
  "Collection centre",
  "Packaging",
  "Local handling",
  "Approved travel",
  "Freight-related",
  "Other approved",
];
const DOCS = [
  "packing-list",
  "commercial-invoice",
  "certificate-of-origin",
  "freight-quotation",
  "export-licence",
  "bill-of-lading",
  "airway-bill",
  "other",
];

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <h3 className="mb-3 text-lg font-medium">{title}</h3>
      {children}
    </section>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
    </label>
  );
}

export function OperationsPortal({ role, email }: { role: string; email: string }) {
  const [lang, setLang] = useState<OpsLang>(() => {
    try {
      return (localStorage.getItem("hos-ops-lang") as OpsLang) || "en";
    } catch {
      return "en";
    }
  });
  const t = opsText(lang);
  const [dash, setDash] = useState<Dash | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = async () => {
    try {
      setDash(await getOpsDashboard());
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const run: Run = async (work, done) => {
    setNote(null);
    try {
      const r = await work();
      setNote(done ?? (typeof r === "string" ? r : "Saved."));
      await load();
      return r;
    } catch (e) {
      setNote(errText(e));
      return undefined;
    }
  };
  const perms = (dash?.permissions ?? []) as string[];
  const has = (...p: string[]) => role === "owner" || p.some((x) => perms.includes(x));
  const head = has("ops.manage");
  const nav: NavItem[] = [
    { value: "overview", label: t("overview"), icon: LayoutDashboard, show: true },
    {
      value: "artisans",
      label: t("artisans"),
      icon: Users,
      group: t("artisans"),
      show: has("ops.artisans", "ops.products"),
    },
    {
      value: "register",
      label: t("register"),
      icon: UserPlus,
      group: t("artisans"),
      show: has("ops.artisans"),
    },
    {
      value: "recovery",
      label: t("recovery"),
      icon: KeyRound,
      group: t("artisans"),
      show: has("ops.artisans", "ops.manage"),
      badge: dash?.recoveries.length,
    },
    {
      value: "receiving",
      label: t("receiving"),
      icon: PackageCheck,
      group: t("stock"),
      show: has("ops.receiving", "ops.inspection", "ops.manage"),
    },
    { value: "lifecycle", label: t("lifecycle"), icon: Boxes, group: t("stock"), show: true },
    {
      value: "shipments",
      label: t("shipments"),
      icon: Ship,
      group: t("stock"),
      show: has("ops.shipments"),
    },
    {
      value: "expenses",
      label: t("expenses"),
      icon: Wallet,
      group: t("money"),
      show: has("ops.expenses", "ops.manage"),
    },
    {
      value: "remuneration",
      label: t("remuneration"),
      icon: HandCoins,
      group: t("money"),
      show: role === "sl_head" || role === "owner",
    },
    {
      value: "payments",
      label: t("artisanPayments"),
      icon: HandCoins,
      group: t("money"),
      show: has("ops.payouts"),
    },
    {
      value: "documents",
      label: t("businessDocuments"),
      icon: FileText,
      group: t("admin"),
      show: has("ops.manage"),
    },
    { value: "team", label: t("team"), icon: UserCog, group: t("admin"), show: role === "sl_head" },
    { value: "help", label: t("help"), icon: LifeBuoy, group: t("admin"), show: true },
  ].filter((n) => n.show);
  const [section, setSection] = useState("overview");
  const roleLabel =
    role === "owner"
      ? "UK owner (oversight)"
      : role === "sl_head"
        ? "Partner & Head of Sri Lankan Operations"
        : "Operations team";
  return (
    <WorkspaceShell
      title={t("title")}
      storageKey="operations"
      subtitle={`${email} · ${roleLabel}`}
      nav={nav}
      value={section}
      onChange={setSection}
      actions={
        <>
          <div
            className="flex overflow-hidden rounded-md border"
            role="group"
            aria-label="Language"
          >
            {(["en", "si", "ta"] as OpsLang[]).map((l) => (
              <button
                key={l}
                className={`px-2.5 py-1.5 text-sm ${l === lang ? "bg-primary text-primary-foreground" : ""}`}
                aria-pressed={l === lang}
                onClick={() => {
                  setLang(l);
                  try {
                    localStorage.setItem("hos-ops-lang", l);
                  } catch {
                    /* ignore */
                  }
                }}
              >
                {l === "en" ? "EN" : l === "si" ? "සිං" : "தமி"}
              </button>
            ))}
          </div>
          {role === "owner" && (
            <a
              href="/admin"
              className="hidden rounded-md border px-3 py-1.5 text-sm sm:inline-block"
            >
              Super Admin
            </a>
          )}
          <SignOutButton />
        </>
      }
    >
      {note && (
        <p
          role="status"
          className="mb-4 whitespace-pre-line rounded border bg-secondary/40 p-3 text-sm"
        >
          {note}
        </p>
      )}
      {!dash ? (
        <p className="text-muted-foreground">…</p>
      ) : (
        <>
          {section === "overview" && <Overview dash={dash} t={t} />}
          {section === "artisans" && (
            <Artisans dash={dash} t={t} run={run} head={head} lang={lang} />
          )}
          {section === "register" && <Register t={t} run={run} />}
          {section === "recovery" && <Recovery dash={dash} run={run} />}
          {section === "receiving" && <Receiving dash={dash} t={t} run={run} head={head} />}
          {section === "lifecycle" && <OpsLifecycle />}
          {section === "shipments" && <Shipments dash={dash} t={t} run={run} />}
          {section === "expenses" && <Expenses t={t} run={run} />}
          {section === "remuneration" && <Remuneration owner={role === "owner"} run={run} />}
          {section === "payments" && <PartnerSettlements mode="partner" />}
          {section === "documents" && <BusinessDocuments owner={role === "owner"} />}
          {section === "team" && <TeamManager scope="head" />}
          {section === "help" && <OpsHelp />}
        </>
      )}
    </WorkspaceShell>
  );
}

function OpsLifecycle() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof getStockLifecycle>>>([]);
  useEffect(() => {
    getStockLifecycle().then(setRows, () => setRows([]));
  }, []);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Where every approved product is, from the artisan to the customer. Sri Lanka stock never
        counts as UK shop stock.
      </p>
      <LifecycleTable rows={rows} />
    </div>
  );
}

function OpsHelp() {
  return (
    <div className="max-w-3xl space-y-4 text-base leading-relaxed">
      <Box title="The monthly cycle">
        <ol className="list-decimal space-y-1 pl-5">
          <li>Register and verify artisans, record consent, and give them an activation code.</li>
          <li>Submit their products for UK approval, with photos.</li>
          <li>
            Create the month's shipment with its collection deadline, then notify the artisans.
          </li>
          <li>
            Receive goods at the collection centre, print the goods received note and labels, and
            inspect them.
          </li>
          <li>Add passed goods to the shipment, upload export documents, and dispatch.</li>
          <li>The UK team receives the shipment; artisans are told automatically.</li>
        </ol>
      </Box>
      <Box title="Rules that protect artisans">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Never ask for, set or write down an artisan's password. They choose it with their
            activation code.
          </li>
          <li>Show the NIC number only when needed; every full view is recorded.</li>
          <li>Recovery always needs a second person to approve.</li>
          <li>Do not keep copies of identity cards unless the UK asks for one.</li>
        </ul>
      </Box>
      <p className="text-sm text-muted-foreground">Questions: info@houseofserendip.com</p>
    </div>
  );
}

type T = ReturnType<typeof opsText>;

function Overview({ dash, t }: { dash: Dash; t: T }) {
  const c = dash.counts;
  const tiles: [string, string | number][] = [
    [t("totalArtisans"), c.artisans],
    [t("pendingVerification"), c.pendingVerification],
    [t("approvedArtisans"), c.approvedArtisans],
    [t("pendingProducts"), c.pendingProducts],
    [t("approvedProducts"), c.approvedProducts],
    [t("localStock"), c.localStock],
    [t("awaitingInspection"), c.awaitingInspection],
    [t("plannedShipments"), c.plannedShipments],
    [t("inTransit"), c.inTransit],
    [
      t("expensesMonth"),
      `${money(c.expensesThisMonthLkrMinor, "LKR")} · ≈ £${(c.expensesThisMonthGbpMinor / 100).toFixed(2)}`,
    ],
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map(([label, value]) => (
          <StatCard key={label} label={label} value={value} />
        ))}
      </div>
      <Box title={t("tasks")}>
        {dash.tasks.length ? (
          <ul className="list-disc space-y-1 pl-5 text-base">
            {dash.tasks.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        ) : (
          <p>{t("noTasks")}</p>
        )}
      </Box>
      <Box title={t("deadlines")}>
        {dash.deadlines.length ? (
          <ul className="space-y-1 text-base">
            {dash.deadlines.map((d) => (
              <li key={d.id}>
                <strong>{d.deadline}</strong> · {d.reference} {d.mode ? `· ${d.mode}` : ""}{" "}
                {d.planned ? `· dispatch ${d.planned}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p>{t("noTasks")}</p>
        )}
      </Box>
      <p className="text-xs text-muted-foreground">
        Sri Lanka stock is shown here only. It becomes UK shop stock after the UK team receives and
        inspects the shipment.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ artisans
type ArtisanRow = Awaited<ReturnType<typeof opsListArtisans>>[number];
type Detail = Awaited<ReturnType<typeof opsArtisan>>;

function Artisans({
  dash,
  t,
  run,
  head,
  lang,
}: {
  dash: Dash;
  t: T;
  run: Run;
  head: boolean;
  lang: OpsLang;
}) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<ArtisanRow[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const search = async () => setRows(await opsListArtisans({ data: { q } }));
  useEffect(() => {
    void search();
  }, []);
  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
        />
        <Button type="submit">{t("open")}</Button>
      </form>
      <div className="overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>{t("fullName")}</th>
              <th>{t("nic")}</th>
              <th>{t("district")}</th>
              <th>{t("identity")}</th>
              <th>Account</th>
              <th>Supplier</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.accountId}
                className={`border-t ${open === r.accountId ? "bg-muted" : ""}`}
              >
                <td className="py-2">
                  {r.name}
                  {r.business !== r.name && (
                    <span className="block text-xs text-muted-foreground">{r.business}</span>
                  )}
                </td>
                <td className="font-mono text-xs">{r.nic}</td>
                <td>{r.district}</td>
                <td>{r.identity}</td>
                <td>{r.account}</td>
                <td>
                  {r.supplier} · {r.application}
                </td>
                <td>
                  <Button size="sm" variant="outline" onClick={() => setOpen(r.accountId)}>
                    {t("open")}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <ArtisanDetail
          key={open}
          id={open}
          dash={dash}
          t={t}
          run={run}
          head={head}
          lang={lang}
          onChanged={search}
        />
      )}
    </div>
  );
}

function ArtisanDetail({
  id,
  dash,
  t,
  run,
  head,
  lang,
  onChanged,
}: {
  id: string;
  dash: Dash;
  t: T;
  run: Run;
  head: boolean;
  lang: OpsLang;
  onChanged: () => Promise<void>;
}) {
  const [a, setA] = useState<Detail | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<{ nic: string; dob: string } | null>(null);
  const [method, setMethod] = useState("NIC card checked in person");
  const [vnote, setVnote] = useState("");
  const load = async () => setA(await opsArtisan({ data: { id } }));
  useEffect(() => {
    void load();
  }, [id]);
  const act = async (work: () => Promise<unknown>, done?: string) => {
    const r = await run(work, done);
    await load();
    await onChanged();
    return r;
  };
  if (!a) return <p>…</p>;
  return (
    <div className="space-y-4 rounded-lg border-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-medium">
          {a.name}{" "}
          <span className="font-mono text-sm">
            {revealed ? `${revealed.nic} · ${revealed.dob}` : a.nic}
          </span>
        </h3>
        <div className="flex flex-wrap gap-2">
          {head && !revealed && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () =>
                setRevealed(
                  (await act(
                    () => opsRevealIdentity({ data: { id } }),
                    "Shown and recorded in the audit log.",
                  )) as never,
                )
              }
            >
              Show full NIC and date of birth
            </Button>
          )}
          <a
            className="rounded border px-3 py-1 text-sm"
            href={`/operations-statement?id=${id}&lang=${lang}`}
            target="_blank"
            rel="noreferrer"
          >
            {t("statement")}
          </a>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Registered by {a.registeredBy ?? "the artisan"} · identity {a.identity}
        {a.verifiedBy ? ` by ${a.verifiedBy}` : ""} · consent{" "}
        {a.consent ? a.consent.slice(0, 10) : "not recorded"} · account {a.account} · supplier{" "}
        {a.supplierStatus}
        {a.hasEmail ? " · has email" : " · no email"}
      </p>

      <Box title={`1. ${t("identity")}`}>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
          <select
            className={sel}
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            aria-label="How the identity was checked"
          >
            <option>NIC card checked in person</option>
            <option>NIC card checked by video call</option>
            <option>Business registration checked</option>
          </select>
          <Input
            value={vnote}
            onChange={(e) => setVnote(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Note"
          />
          <Button
            onClick={() =>
              act(
                () =>
                  opsVerifyIdentity({ data: { id, decision: "verified", method, note: vnote } }),
                "Identity verified.",
              )
            }
          >
            {t("verify")}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              act(
                () =>
                  opsVerifyIdentity({ data: { id, decision: "rejected", method, note: vnote } }),
                "Identity rejected.",
              )
            }
          >
            {t("reject")}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Do not copy or upload the NIC card unless it is needed. Checking it in person is enough.
        </p>
      </Box>

      <Box title={`2. ${t("consent")}`}>
        <p className="mb-2 text-sm">
          Read the artisan information and privacy notice to the artisan in their language, answer
          their questions, and record their consent.
        </p>
        <Button
          onClick={() =>
            act(
              () => opsRecordConsent({ data: { id, version: "artisan-consent-v1" } }),
              "Consent recorded.",
            )
          }
        >
          {t("consent")}
        </Button>
      </Box>

      <Box title={`3. ${t("activation")}`}>
        {code ? (
          <div className="rounded border-2 border-dashed p-4 text-center">
            <p className="text-sm">
              Give this code to {a.name} only. It works once, within 48 hours, at
              houseofserendip.com/artisan-activate
            </p>
            <p className="mt-2 font-mono text-3xl tracking-widest">{code}</p>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        ) : (
          <Button
            disabled={a.account !== "awaiting activation"}
            onClick={async () =>
              setCode((await act(() => opsActivationCode({ data: { id } }))) as string)
            }
          >
            {t("activation")}
          </Button>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          The artisan chooses their own password. Staff never see or set it.
        </p>
      </Box>

      <Box title={`4. ${t("submitApp")}`}>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              act(() => opsSubmitApplication({ data: { id } }), "Application sent to the UK team.")
            }
          >
            {t("submitApp")}
          </Button>
          {head && dash.delegation.supplierApproval && (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  act(
                    () =>
                      opsDecideSupplier({
                        data: { orgId: a.orgId, decision: "approve", reason: "" },
                      }),
                    "Supplier approved.",
                  )
                }
              >
                {t("approve")} (delegated)
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  act(
                    () =>
                      opsDecideSupplier({
                        data: {
                          orgId: a.orgId,
                          decision: "request-info",
                          reason: "More information needed.",
                        },
                      }),
                    "Information requested.",
                  )
                }
              >
                Request information
              </Button>
            </>
          )}
        </div>
        {!dash.delegation.supplierApproval && (
          <p className="mt-2 text-xs text-muted-foreground">
            The UK Super Admin approves suppliers.
          </p>
        )}
      </Box>

      <Box title={`5. ${t("acceptAgreement")}`}>
        {a.agreements.length ? (
          <ul className="space-y-2">
            {a.agreements.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-2">
                v{g.version} · {g.arrangement} · {g.currency} ·{" "}
                {g.signed
                  ? "signed by both sides"
                  : g.supplierAccepted
                    ? "artisan accepted"
                    : "waiting for the artisan"}
                {!g.supplierAccepted && (
                  <Button
                    size="sm"
                    onClick={() =>
                      act(
                        () => opsAcceptAgreement({ data: { id, agreementId: g.id } }),
                        "Acceptance recorded, with you as the witness.",
                      )
                    }
                  >
                    {t("acceptAgreement")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">The UK team issues the agreement after approving the supplier.</p>
        )}
      </Box>

      <Box title={`6. ${t("addProduct")}`}>
        <ProductForm id={id} dash={dash} act={act} />
        <ul className="mt-3 space-y-2 text-sm">
          {a.products.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 border-t pt-2">
              <strong>{p.title}</strong> · {p.status}
              {p.agreed !== null && ` · agreed ${money(p.agreed, p.currency ?? "")}`}
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="max-w-xs"
                aria-label={`Photo for ${p.title}`}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    await act(
                      async () =>
                        opsAddProductPhoto({
                          data: { id, productId: p.id, base64: await fileBase64(f) },
                        }),
                      "Photo added.",
                    );
                }}
              />
            </li>
          ))}
        </ul>
      </Box>

      <Box title={t("requestRecovery")}>
        <RecoveryRequest id={id} act={act} />
      </Box>
    </div>
  );
}

function ProductForm({ id, dash, act }: { id: string; dash: Dash; act: Run }) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    const form = e.currentTarget;
    const r = await act(
      () =>
        opsSubmitProduct({
          data: {
            id,
            title: g("title"),
            description: g("description"),
            collection: g("collection"),
            materials: g("materials"),
            dimensions: g("dimensions"),
            weightG: Math.round(Number(g("weight") || 0)),
            colour: g("colour"),
            leadTimeDays: Math.round(Number(g("leadTime") || 0)),
            proposedMinor: Math.round(Number(g("price")) * 100),
            currency: g("currency"),
            quantity: Math.round(Number(g("quantity") || 0)),
          },
        }),
      "Product submitted for UK approval. Add photos below.",
    );
    if (r !== undefined) form.reset();
  }
  return (
    <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
      <Field label="Product name">
        <Input name="title" required maxLength={180} />
      </Field>
      <Field label="Collection">
        <select name="collection" className={sel} required>
          {dash.collections.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Description">
          <Textarea name="description" required rows={3} maxLength={5000} />
        </Field>
      </div>
      <Field label="Materials (comma separated)">
        <Input name="materials" maxLength={600} />
      </Field>
      <Field label="Dimensions">
        <Input name="dimensions" maxLength={200} />
      </Field>
      <Field label="Weight of one piece (grams)">
        <Input name="weight" type="number" min={0} />
      </Field>
      <Field label="Colour">
        <Input name="colour" maxLength={80} />
      </Field>
      <Field label="Production lead time (days)">
        <Input name="leadTime" type="number" min={0} max={365} />
      </Field>
      <Field label="Quantity available">
        <Input name="quantity" type="number" min={1} required />
      </Field>
      <Field label="Artisan's proposed price (per piece)">
        <Input name="price" type="number" step="0.01" min={0.01} required />
      </Field>
      <Field label="Currency">
        <select name="currency" className={sel}>
          <option>LKR</option>
          <option>GBP</option>
        </select>
      </Field>
      <Button type="submit" className="sm:col-span-2">
        Submit for approval
      </Button>
    </form>
  );
}

function RecoveryRequest({ id, act }: { id: string; act: Run }) {
  const [check, setCheck] = useState("NIC card checked in person");
  const [note, setNote] = useState("");
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <select
        className={sel}
        value={check}
        onChange={(e) => setCheck(e.target.value)}
        aria-label="Identity check"
      >
        <option>NIC card checked in person</option>
        <option>NIC card checked by video call</option>
      </select>
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note"
        aria-label="Note"
      />
      <Button
        onClick={() =>
          act(
            () => opsRequestRecovery({ data: { id, check, note } }),
            "Request sent. The Head of Operations or UK owner (not you) must approve it.",
          )
        }
      >
        Send for approval
      </Button>
    </div>
  );
}

// ------------------------------------------------------------------ register
function Register({ t, run }: { t: T; run: Run }) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    const form = e.currentTarget;
    const r = await run(
      () =>
        opsRegisterArtisan({
          data: {
            fullName: g("fullName"),
            nic: g("nic"),
            dob: g("dob"),
            mobile: g("mobile"),
            email: g("email"),
            address: g("address"),
            district: g("district"),
            province: g("province"),
            businessName: g("businessName"),
            businessReg: g("businessReg"),
            crafts: g("crafts"),
            language: g("language"),
          },
        }),
      "Artisan registered. Next: verify identity, record consent, then issue an activation code (Artisans tab).",
    );
    if (r !== undefined) form.reset();
  }
  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-3 sm:grid-cols-2">
      <Field label={t("fullName")}>
        <Input name="fullName" required maxLength={180} />
      </Field>
      <Field label={t("nic")}>
        <Input name="nic" required placeholder="853400937V or 198534000937" />
      </Field>
      <Field label={t("dob")}>
        <Input name="dob" type="date" required />
      </Field>
      <Field label={t("mobile")}>
        <Input name="mobile" type="tel" />
      </Field>
      <Field label={t("email")}>
        <Input name="email" type="email" />
      </Field>
      <Field label={t("language")}>
        <select name="language" className={sel} defaultValue="si">
          <option value="si">සිංහල</option>
          <option value="ta">தமிழ்</option>
          <option value="en">English</option>
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label={t("address")}>
          <Textarea name="address" required rows={2} maxLength={500} />
        </Field>
      </div>
      <Field label={t("district")}>
        <Input name="district" required />
      </Field>
      <Field label={t("province")}>
        <select name="province" className={sel} required>
          {PROVINCES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <Field label={t("businessName")}>
        <Input name="businessName" />
      </Field>
      <Field label={t("businessReg")}>
        <Input name="businessReg" />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t("crafts")}>
          <Input name="crafts" required placeholder="Coconut shell, wood carving…" />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2">
        The NIC number and date of birth are encrypted and only shown masked. The artisan is not
        approved automatically.
      </p>
      <Button type="submit" size="lg" className="sm:col-span-2">
        {t("register")}
      </Button>
    </form>
  );
}

// ------------------------------------------------------------------ receiving
function Receiving({ dash, t, run, head }: { dash: Dash; t: T; run: Run; head: boolean }) {
  const [org, setOrg] = useState("");
  const [lines, setLines] = useState<
    { productId: string; expected: string; received: string; damaged: string; bin: string }[]
  >([]);
  // One id per receipt form: pressing the button twice (or a slow connection) never records it twice.
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [inspect, setInspect] = useState<Record<string, { passed: string; failed: string }>>({});
  const products = dash.artisanProducts.filter((p) => p.artisan_id === org);
  async function receive(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const file = f.get("document") as File | null;
    const documentBase64 = file && file.size ? await fileBase64(file) : "";
    const r = await run(
      () =>
        opsRecordCollection({
          data: {
            operationId,
            documentBase64,
            orgId: org,
            locationId: String(f.get("location") ?? ""),
            importId: String(f.get("importId") ?? ""),
            date: String(f.get("date") ?? ""),
            note: String(f.get("note") ?? ""),
            lines: lines.map((l) => ({
              productId: l.productId,
              expected: Number(l.expected || 0),
              received: Number(l.received || 0),
              damaged: Number(l.damaged || 0),
              bin: l.bin,
            })),
          },
        }),
      "Goods received. Print the goods received note and labels, then inspect them.",
    );
    if (r) {
      setLines([]);
      setOperationId(crypto.randomUUID());
      window.open(`/operations-grn?id=${r}`, "_blank");
    }
  }
  const byCollection = new Map<string, Dash["receipts"]>();
  for (const r of dash.receipts)
    byCollection.set(r.collection_id, [...(byCollection.get(r.collection_id) ?? []), r]);
  return (
    <div className="space-y-6">
      <Box title={t("receiveGoods")}>
        {!dash.locations.some((l) => l.active) ? (
          <p>Add a collection centre first (below).</p>
        ) : (
          <form onSubmit={receive} className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-4">
              <Field label="Artisan">
                <select
                  className={sel}
                  value={org}
                  onChange={(e) => {
                    setOrg(e.target.value);
                    setLines([]);
                  }}
                  required
                >
                  <option value="">Choose…</option>
                  {dash.approvedArtisans.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Collection centre">
                <select name="location" className={sel} required>
                  {dash.locations
                    .filter((l) => l.active)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="For shipment (optional)">
                <select name="importId" className={sel}>
                  <option value="">—</option>
                  {dash.deadlines.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.reference}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Date">
                <Input name="date" type="date" defaultValue={today()} required />
              </Field>
            </div>
            {org && (
              <>
                {lines.map((l, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
                    <select
                      className={sel}
                      value={l.productId}
                      onChange={(e) =>
                        setLines(
                          lines.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)),
                        )
                      }
                      required
                      aria-label="Product"
                    >
                      <option value="">Product…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                    {(["expected", "received", "damaged"] as const).map((k) => (
                      <Input
                        key={k}
                        type="number"
                        min={0}
                        placeholder={t(k)}
                        aria-label={t(k)}
                        value={l[k]}
                        onChange={(e) =>
                          setLines(
                            lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)),
                          )
                        }
                        required={k !== "damaged"}
                      />
                    ))}
                    <Input
                      placeholder="Shelf / bin"
                      aria-label="Storage location"
                      value={l.bin}
                      onChange={(e) =>
                        setLines(lines.map((x, j) => (j === i ? { ...x, bin: e.target.value } : x)))
                      }
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setLines([
                      ...lines,
                      { productId: "", expected: "", received: "", damaged: "0", bin: "" },
                    ])
                  }
                >
                  + Product
                </Button>
              </>
            )}
            <Input name="note" placeholder="Note (optional)" aria-label="Note" />
            <Field label="Photo or document (optional, PDF/JPEG/PNG under 4 MB)">
              <Input name="document" type="file" accept="application/pdf,image/jpeg,image/png" />
            </Field>
            <Button type="submit" size="lg" disabled={!org || !lines.length}>
              {t("receiveGoods")}
            </Button>
          </form>
        )}
      </Box>

      <Box title={`${t("awaitingInspection")} · ${t("grn")}`}>
        {[...byCollection.entries()].map(([cid, rows]) => (
          <div key={cid} className="mb-4 border-t pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                <strong>{rows[0]!.artisan}</strong> · {rows[0]!.collected_on} · {rows[0]!.location}
              </span>
              <a
                className="underline"
                href={`/operations-grn?id=${cid}`}
                target="_blank"
                rel="noreferrer"
              >
                {t("grn")} / {t("labels")}
              </a>
            </div>
            <table className="mt-1 w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th>Label</th>
                  <th>Product</th>
                  <th>{t("expected")}</th>
                  <th>{t("received")}</th>
                  <th>{t("damaged")}</th>
                  <th>{t("missing")}</th>
                  <th>
                    {t("passed")} / {t("failed")}
                  </th>
                  <th>Shipped</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const toInspect = r.quantity - r.damaged_qty;
                  const v = inspect[r.line_id] ?? { passed: String(toInspect), failed: "0" };
                  return (
                    <tr key={r.line_id} className="border-t">
                      <td className="font-mono text-xs">{r.label_code}</td>
                      <td>{r.title}</td>
                      <td>{r.expected_qty}</td>
                      <td>{r.quantity}</td>
                      <td>{r.damaged_qty}</td>
                      <td>{r.expected_qty - r.quantity}</td>
                      <td>
                        {r.passed === null ? (
                          <span className="flex gap-1">
                            <Input
                              className="w-16"
                              type="number"
                              min={0}
                              value={v.passed}
                              aria-label={t("passed")}
                              onChange={(e) =>
                                setInspect({
                                  ...inspect,
                                  [r.line_id]: { ...v, passed: e.target.value },
                                })
                              }
                            />
                            <Input
                              className="w-16"
                              type="number"
                              min={0}
                              value={v.failed}
                              aria-label={t("failed")}
                              onChange={(e) =>
                                setInspect({
                                  ...inspect,
                                  [r.line_id]: { ...v, failed: e.target.value },
                                })
                              }
                            />
                            <Button
                              size="sm"
                              onClick={() =>
                                run(
                                  () =>
                                    slInspect({
                                      data: {
                                        lineId: r.line_id,
                                        passed: Number(v.passed),
                                        failed: Number(v.failed),
                                        note: "",
                                      },
                                    }),
                                  "Inspection recorded.",
                                )
                              }
                            >
                              {t("inspect")}
                            </Button>
                          </span>
                        ) : (
                          `${r.passed} / ${r.failed}`
                        )}
                      </td>
                      <td>{r.shipped}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
        {!dash.receipts.length && <p>{t("noTasks")}</p>}
      </Box>

      <Box title={t("localStock")}>
        <ul className="text-sm">
          {dash.localStock.map((s) => (
            <li key={s.productId}>
              {s.artisan} · {s.title}: <strong>{s.ready}</strong>
            </li>
          ))}
          {!dash.localStock.length && <li>{t("noTasks")}</li>}
        </ul>
      </Box>

      <Box title={t("locations")}>
        <div className="grid gap-3 md:grid-cols-2">
          {dash.locations.map((l) => (
            <div
              key={l.id}
              className={`rounded border p-3 text-sm ${l.active ? "" : "opacity-60"}`}
            >
              <p className="font-medium">
                {l.name} <span className="font-mono text-xs">{l.code}</span>{" "}
                {l.active ? "" : "· closed"}
              </p>
              {l.address && <p>{l.address}</p>}
              {l.contact_name && <p>Contact: {l.contact_name}</p>}
              {l.opening_hours && <p>Hours: {l.opening_hours}</p>}
              {l.instructions && <p className="mt-1 text-muted-foreground">{l.instructions}</p>}
            </div>
          ))}
        </div>
        {head && (
          <form
            className="mt-4 grid gap-2 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const g = (k: string) => String(f.get(k) ?? "");
              void run(
                () =>
                  opsSaveLocation({
                    data: {
                      code: g("code"),
                      name: g("name"),
                      address: g("address"),
                      contact: g("contact"),
                      hours: g("hours"),
                      instructions: g("instructions"),
                      active: f.get("active") === "on",
                    },
                  }),
                "Collection centre saved.",
              );
            }}
          >
            <p className="text-sm text-muted-foreground sm:col-span-3">
              Add a centre, or enter an existing code to update it.
            </p>
            <Field label="Code">
              <Input name="code" placeholder="COLOMBO" required />
            </Field>
            <Field label="Name">
              <Input name="name" required />
            </Field>
            <Field label="Contact person">
              <Input name="contact" />
            </Field>
            <Field label="Address">
              <Input name="address" />
            </Field>
            <Field label="Opening hours">
              <Input name="hours" placeholder="Mon–Sat 9:00–17:00" />
            </Field>
            <label className="flex items-center gap-2 self-end text-sm">
              <input type="checkbox" name="active" defaultChecked /> Open
            </label>
            <div className="sm:col-span-3">
              <Field label="Collection instructions for artisans">
                <Textarea name="instructions" rows={2} maxLength={1000} />
              </Field>
            </div>
            <Button type="submit" className="sm:col-span-3">
              {t("save")}
            </Button>
          </form>
        )}
      </Box>
    </div>
  );
}

// ------------------------------------------------------------------ shipments
type Ship = Awaited<ReturnType<typeof opsShipments>>[number];
function Shipments({ dash, t, run }: { dash: Dash; t: T; run: Run }) {
  const [list, setList] = useState<Ship[]>([]);
  const load = async () => setList(await opsShipments());
  useEffect(() => {
    void load();
  }, []);
  const act: Run = async (w, d) => {
    const r = await run(w, d);
    await load();
    return r;
  };
  return (
    <div className="space-y-6">
      <Box title={t("newShipment")}>
        <ScheduleForm
          locations={dash.locations}
          onSave={(v) => act(() => opsCreateShipment({ data: v }), "Shipment created.")}
        />
      </Box>
      {list.map((s) => (
        <ShipmentCard key={s.id} s={s} dash={dash} t={t} act={act} />
      ))}
    </div>
  );
}

type ScheduleValues = {
  reference: string;
  mode: string;
  deadline: string;
  plannedDispatch: string;
  eta: string;
  forwarder: string;
  cartons: number;
  grossWeightG: number;
  packingNote: string;
  tracking: string;
  cycle: string;
  locationId: string;
  instructions: string;
};
function ScheduleForm({
  initial,
  locations,
  onSave,
  fixedRef,
}: {
  initial?: Partial<ScheduleValues>;
  locations: Dash["locations"];
  onSave: (v: ScheduleValues) => void;
  fixedRef?: boolean;
}) {
  return (
    <form
      className="grid gap-2 sm:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) ?? "");
        onSave({
          reference: g("reference"),
          mode: g("mode"),
          deadline: g("deadline"),
          plannedDispatch: g("plannedDispatch"),
          eta: g("eta"),
          forwarder: g("forwarder"),
          cartons: Number(g("cartons") || 0),
          grossWeightG: Math.round(Number(g("weightKg") || 0) * 1000),
          packingNote: g("packingNote"),
          tracking: g("tracking"),
          cycle: g("cycle"),
          locationId: g("locationId"),
          instructions: g("instructions"),
        });
      }}
    >
      {!fixedRef && (
        <Field label="Reference">
          <Input
            name="reference"
            required
            placeholder="LK-2027-01"
            defaultValue={initial?.reference}
          />
        </Field>
      )}
      <Field label="Monthly cycle">
        <Input name="cycle" placeholder="January 2027" defaultValue={initial?.cycle ?? ""} />
      </Field>
      <Field label="Freight method">
        <select name="mode" className={sel} defaultValue={initial?.mode ?? "air"}>
          <option value="air">Air cargo (primary)</option>
          <option value="sea">Sea freight</option>
        </select>
      </Field>
      <Field label="Collection centre">
        <select name="locationId" className={sel} defaultValue={initial?.locationId ?? ""}>
          <option value="">—</option>
          {locations
            .filter((l) => l.active)
            .map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Collection deadline">
        <Input name="deadline" type="date" defaultValue={initial?.deadline ?? ""} />
      </Field>
      <Field label="Planned dispatch">
        <Input name="plannedDispatch" type="date" defaultValue={initial?.plannedDispatch ?? ""} />
      </Field>
      <Field label="Estimated arrival">
        <Input name="eta" type="date" defaultValue={initial?.eta ?? ""} />
      </Field>
      <Field label="Freight forwarder">
        <Input name="forwarder" defaultValue={initial?.forwarder ?? ""} />
      </Field>
      <Field label="Cartons">
        <Input name="cartons" type="number" min={0} defaultValue={initial?.cartons ?? ""} />
      </Field>
      <Field label="Gross weight (kg)">
        <Input
          name="weightKg"
          type="number"
          step="0.1"
          min={0}
          defaultValue={initial?.grossWeightG ? initial.grossWeightG / 1000 : ""}
        />
      </Field>
      <Field label="Tracking reference">
        <Input name="tracking" defaultValue={initial?.tracking ?? ""} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Packing details">
          <Input name="packingNote" defaultValue={initial?.packingNote ?? ""} />
        </Field>
      </div>
      <div className="sm:col-span-3">
        <Field label="Shipment instructions">
          <Input name="instructions" maxLength={1000} defaultValue={initial?.instructions ?? ""} />
        </Field>
      </div>
      <Button type="submit" className="self-end">
        Save
      </Button>
    </form>
  );
}

function ShipmentCard({ s, dash, t, act }: { s: Ship; dash: Dash; t: T; act: Run }) {
  const [product, setProduct] = useState("");
  const [qty, setQty] = useState("");
  const [weight, setWeight] = useState("");
  const [hs, setHs] = useState("");
  const [docKind, setDocKind] = useState("packing-list");
  const [docRef, setDocRef] = useState("");
  const [dispatchDate, setDispatchDate] = useState(today());
  const [notify, setNotify] = useState<string[]>([]);
  const editable = ["draft", "dispatched", "in-transit"].includes(s.status);
  return (
    <Box title={`${s.reference} · ${s.status}${s.transport_mode ? ` · ${s.transport_mode}` : ""}`}>
      <p className="text-sm text-muted-foreground">
        {s.cycle_label ? `${s.cycle_label} · ` : ""}
        {s.collection_location_id
          ? `${dash.locations.find((l) => l.id === s.collection_location_id)?.name ?? ""} · `
          : ""}
        Deadline {s.deadline ?? "—"} · planned dispatch {s.planned ?? "—"} · dispatched{" "}
        {s.dispatched ?? "—"} · ETA {s.eta ?? "—"} · forwarder {s.forwarder ?? "—"} · cartons{" "}
        {s.cartons ?? "—"} · {s.gross_weight_g ? `${s.gross_weight_g / 1000} kg` : "—"} · tracking{" "}
        {s.tracking_ref ?? "—"}
      </p>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {s.lines.map((l, i) => (
            <tr key={i} className="border-t">
              <td className="py-1">{l.artisan}</td>
              <td>{l.title}</td>
              <td>{l.quantity}</td>
              <td>{l.weightG ? `${l.weightG / 1000} kg` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {editable && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm underline">
            Edit schedule and packing details
          </summary>
          <div className="mt-2">
            <ScheduleForm
              fixedRef
              locations={dash.locations}
              initial={{
                ...s,
                cycle: s.cycle_label ?? "",
                locationId: s.collection_location_id ?? "",
                instructions: s.instructions ?? "",
                mode: s.transport_mode ?? "air",
                plannedDispatch: s.planned ?? "",
                deadline: s.deadline ?? "",
                eta: s.eta ?? "",
                forwarder: s.forwarder ?? "",
                cartons: s.cartons ?? 0,
                grossWeightG: s.gross_weight_g ?? 0,
                packingNote: s.packing_note ?? "",
                tracking: s.tracking_ref ?? "",
              }}
              onSave={(v) =>
                act(
                  () => opsUpdateShipment({ data: { importId: s.id, ...v } }),
                  "Shipment updated.",
                )
              }
            />
          </div>
        </details>
      )}
      {s.status === "draft" && (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            <select
              className={sel}
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              aria-label="Product"
            >
              <option value="">{t("addToShipment")}…</option>
              {dash.localStock.map((p) => (
                <option key={p.productId} value={p.productId}>
                  {p.artisan} · {p.title} ({p.ready})
                </option>
              ))}
            </select>
            <Input
              type="number"
              min={1}
              placeholder="Qty"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              aria-label="Quantity"
            />
            <Input
              type="number"
              min={0}
              placeholder="Weight g"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              aria-label="Total weight in grams"
            />
            <Input
              placeholder="HS code"
              value={hs}
              onChange={(e) => setHs(e.target.value)}
              aria-label="HS code"
            />
            <Button
              disabled={!product}
              onClick={() =>
                act(
                  () =>
                    opsAddToShipment({
                      data: {
                        importId: s.id,
                        productId: product,
                        quantity: Number(qty),
                        weightG: Number(weight || 0),
                        code: hs,
                      },
                    }),
                  "Added to the shipment.",
                )
              }
            >
              {t("addToShipment")}
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field label={t("notify")}>
              <select
                multiple
                className={`${sel} h-24 min-w-64`}
                value={notify}
                onChange={(e) => setNotify([...e.target.selectedOptions].map((o) => o.value))}
              >
                {dash.approvedArtisans.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              variant="outline"
              disabled={!notify.length}
              onClick={() =>
                act(
                  () => opsNotifyArtisans({ data: { importId: s.id, orgIds: notify } }),
                  "Artisans notified.",
                )
              }
            >
              {t("notify")}
            </Button>
            <Input
              type="date"
              value={dispatchDate}
              onChange={(e) => setDispatchDate(e.target.value)}
              className="w-44"
              aria-label="Dispatch date"
            />
            <Button
              onClick={() =>
                act(
                  () => opsDispatchShipment({ data: { importId: s.id, date: dispatchDate } }),
                  "Shipment dispatched. The UK team receives it in Imports & stock.",
                )
              }
            >
              {t("dispatch")}
            </Button>
          </div>
        </>
      )}
      <div className="mt-3">
        <p className="text-sm font-medium">{t("documents")}</p>
        <ul className="text-sm">
          {s.documents.map((d) => (
            <li key={d.mediaId}>
              {d.kind} {d.reference ?? ""}
            </li>
          ))}
        </ul>
        <div className="mt-1 flex flex-wrap gap-2">
          <select
            className="rounded border px-2 py-1 text-sm"
            value={docKind}
            onChange={(e) => setDocKind(e.target.value)}
            aria-label="Document type"
          >
            {DOCS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <Input
            className="w-40"
            placeholder="Reference"
            value={docRef}
            onChange={(e) => setDocRef(e.target.value)}
            aria-label="Document reference"
          />
          <Input
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="max-w-xs"
            aria-label="Upload document"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                await act(
                  async () =>
                    opsUploadDocument({
                      data: {
                        importId: s.id,
                        kind: docKind,
                        reference: docRef,
                        base64: await fileBase64(f),
                      },
                    }),
                  "Document uploaded.",
                );
            }}
          />
        </div>
      </div>
    </Box>
  );
}

// ------------------------------------------------------------------ expenses
type Exp = Awaited<ReturnType<typeof opsExpenses>>[number];
export function Expenses({ t, run }: { t: T; run: Run }) {
  const [list, setList] = useState<Exp[]>([]);
  const [ships, setShips] = useState<Ship[]>([]);
  const load = async () => {
    setList(await opsExpenses());
    setShips(await opsShipments());
  };
  useEffect(() => {
    void load();
  }, []);
  const act: Run = async (w, d) => {
    const r = await run(w, d);
    await load();
    return r;
  };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    const file = (f.get("file") as File | null) ?? null;
    const form = e.currentTarget;
    const r = await act(
      async () =>
        slAddExpense({
          data: {
            category: g("category"),
            description: g("description"),
            amountMinor: Math.round(Number(g("amount")) * 100),
            currency: g("currency"),
            date: g("date"),
            receipt: g("receipt"),
            importId: g("importId"),
            receiptBase64: file && file.size ? await fileBase64(file) : "",
          },
        }),
      "Expense recorded. Someone else must approve it.",
    );
    if (r !== undefined) form.reset();
  }
  return (
    <div className="space-y-6">
      <Box title={t("recordExpense")}>
        <form onSubmit={submit} className="grid gap-2 sm:grid-cols-4">
          <Field label="Category">
            <select name="category" className={sel}>
              {EXPENSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <Input name="description" required maxLength={300} />
            </Field>
          </div>
          <Field label="Date">
            <Input name="date" type="date" defaultValue={today()} required />
          </Field>
          <Field label="Amount">
            <Input name="amount" type="number" step="0.01" min={0.01} required />
          </Field>
          <Field label="Currency">
            <select name="currency" className={sel}>
              <option>LKR</option>
              <option>GBP</option>
            </select>
          </Field>
          <Field label="For shipment (optional)">
            <select name="importId" className={sel}>
              <option value="">— business expense</option>
              {ships.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.reference}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Receipt number">
            <Input name="receipt" />
          </Field>
          <div className="sm:col-span-3">
            <Field label="Receipt photo or PDF (optional)">
              <Input name="file" type="file" accept="application/pdf,image/jpeg,image/png" />
            </Field>
          </div>
          <Button type="submit" className="self-end">
            {t("recordExpense")}
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          LKR amounts are converted with the exchange rate in force on the expense date. Approved
          shipment expenses go into that shipment's landed costs; others go into business expenses.
          Each is posted once.
        </p>
      </Box>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left">
            <th>Date</th>
            <th>Category</th>
            <th>Description</th>
            <th>Amount</th>
            <th>≈ GBP</th>
            <th>Shipment</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.id} className="border-t">
              <td className="py-1">{e.incurred_on}</td>
              <td>{e.category}</td>
              <td>{e.description}</td>
              <td>{money(e.amount_minor, e.currency)}</td>
              <td>{e.gbp_minor === null ? "no rate" : `£${(e.gbp_minor / 100).toFixed(2)}`}</td>
              <td>{e.reference ?? "—"}</td>
              <td>
                {e.status}
                {e.posted_to ? ` → ${e.posted_to}` : ""}
              </td>
              <td className="whitespace-nowrap">
                {e.status === "submitted" && !e.mine && (
                  <>
                    <Button
                      size="sm"
                      onClick={() =>
                        act(
                          () => opsDecideExpense({ data: { id: e.id, approve: true, note: "" } }),
                          "Approved and posted.",
                        )
                      }
                    >
                      Approve
                    </Button>{" "}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        act(
                          () => opsDecideExpense({ data: { id: e.id, approve: false, note: "" } }),
                          "Rejected.",
                        )
                      }
                    >
                      Reject
                    </Button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------ recovery approvals
function Recovery({ dash, run }: { dash: Dash; run: Run }) {
  const [code, setCode] = useState<{ name: string; code: string } | null>(null);
  return (
    <div className="space-y-3">
      {code && (
        <div className="rounded border-2 border-dashed p-4 text-center">
          <p>
            Single-use recovery code for {code.name}, valid for 24 hours. Give it to them in person.
          </p>
          <p className="mt-2 font-mono text-3xl tracking-widest">{code.code}</p>
        </div>
      )}
      {dash.recoveries.length === 0 && <p>No recovery requests waiting.</p>}
      {dash.recoveries.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded border p-3"
        >
          <span>
            <strong>{r.name}</strong> · asked by {r.requester} · {r.check} ·{" "}
            {r.created.slice(0, 10)}
          </span>
          {r.canDecide ? (
            <span className="flex gap-2">
              <Button
                onClick={async () => {
                  const c = await run(
                    () => opsDecideRecovery({ data: { id: r.id, approve: true, note: "" } }),
                    "Approved.",
                  );
                  if (typeof c === "string" && c.includes("-")) setCode({ name: r.name, code: c });
                }}
              >
                Approve
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  run(
                    () => opsDecideRecovery({ data: { id: r.id, approve: false, note: "" } }),
                    "Declined.",
                  )
                }
              >
                Decline
              </Button>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">Needs a different approver</span>
          )}
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ remuneration
type Rem = Awaited<ReturnType<typeof getRemuneration>>[number];
export function Remuneration({ owner, run }: { owner: boolean; run: Run }) {
  const [list, setList] = useState<Rem[]>([]);
  const [ref, setRef] = useState<Record<string, string>>({});
  const load = async () => setList(await getRemuneration());
  useEffect(() => {
    void load();
  }, []);
  const act: Run = async (w, d) => {
    const r = await run(w, d);
    await load();
    return r;
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Recorded by the UK owner only. Nothing is calculated or paid automatically; commissions or
        profit shares need a formal agreement approved by the founder first.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {(["recorded", "approved", "paid"] as const).map((st) => {
          const byCur = new Map<string, number>();
          for (const r of list.filter((x) => x.status === st))
            byCur.set(r.currency, (byCur.get(r.currency) ?? 0) + r.amount_minor);
          return (
            <StatCard
              key={st}
              label={
                st === "recorded"
                  ? "Recorded, awaiting approval"
                  : st === "approved"
                    ? "Approved, not yet paid"
                    : "Paid"
              }
              value={byCur.size ? [...byCur].map(([c, m]) => money(m, c)).join(" · ") : "0.00"}
            />
          );
        })}
      </div>
      {owner && (
        <form
          className="grid gap-2 sm:grid-cols-6"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const g = (k: string) => String(f.get(k) ?? "");
            const form = e.currentTarget;
            const r = await act(
              () =>
                recordRemuneration({
                  data: {
                    kind: g("kind"),
                    description: g("description"),
                    amountMinor: Math.round(Number(g("amount")) * 100),
                    currency: g("currency"),
                    period: g("period"),
                    importId: "",
                  },
                }),
              "Recorded.",
            );
            if (r !== undefined) form.reset();
          }}
        >
          <select name="kind" className={sel} aria-label="Type">
            <option value="management-fee">Management fee</option>
            <option value="shipment-coordination">Shipment coordination fee</option>
            <option value="approved-expense-reimbursement">Expense reimbursement</option>
            <option value="incentive">Approved performance incentive</option>
            <option value="other">Other</option>
          </select>
          <Input
            name="description"
            placeholder="Description"
            required
            className="sm:col-span-2"
            aria-label="Description"
          />
          <Input name="period" placeholder="Period, e.g. 2027-01" aria-label="Period" />
          <Input
            name="amount"
            type="number"
            step="0.01"
            min={0.01}
            placeholder="Amount"
            required
            aria-label="Amount"
          />
          <select name="currency" className={sel} aria-label="Currency">
            <option>GBP</option>
            <option>LKR</option>
          </select>
          <Button type="submit" className="sm:col-span-6">
            Record
          </Button>
        </form>
      )}
      <table className="w-full text-sm">
        <tbody>
          {list.map((r) => (
            <tr key={r.id} className="border-t">
              <td className="py-1">{r.created_at.slice(0, 10)}</td>
              <td>{r.kind}</td>
              <td>{r.description}</td>
              <td>{r.period_label}</td>
              <td>{money(r.amount_minor, r.currency)}</td>
              <td>
                {r.status}
                {r.payment_ref ? ` · ${r.payment_ref}` : ""}
              </td>
              <td className="whitespace-nowrap">
                {owner && r.status === "recorded" && (
                  <Button
                    size="sm"
                    onClick={() =>
                      act(
                        () =>
                          progressRemuneration({
                            data: { id: r.id, action: "approve", reference: "" },
                          }),
                        "Approved.",
                      )
                    }
                  >
                    Approve
                  </Button>
                )}
                {owner && r.status === "approved" && (
                  <span className="flex gap-1">
                    <Input
                      className="w-32"
                      placeholder="Bank ref"
                      value={ref[r.id] ?? ""}
                      onChange={(e) => setRef({ ...ref, [r.id]: e.target.value })}
                      aria-label="Payment reference"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        act(
                          () =>
                            progressRemuneration({
                              data: { id: r.id, action: "paid", reference: ref[r.id] ?? "" },
                            }),
                          "Payment recorded (no money moved by the system).",
                        )
                      }
                    >
                      Record payment
                    </Button>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
