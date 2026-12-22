import {
  applyCommand,
  supplierProjection,
  type StaffRole,
  type Command,
} from "@/modules/admin/model";
import {
  seedProduct,
  setBasket,
  quote,
  placeOrder,
  manageOrder,
  type RetailState,
} from "@/modules/commerce/retail";
import type { Currency, Money } from "@/modules/commerce/model";
import type { ArtisanLocale } from "./locales";

export const crafts = [
  "batik",
  "handloom",
  "jewellery",
  "woodcraft",
  "pottery",
  "woven-home",
  "hand-painted-art",
] as const;
export type Craft = (typeof crafts)[number];
export type Applicant = {
  type: "individual" | "family" | "company";
  district: string;
  craft: Craft;
  verification: boolean;
};
export type Details = {
  description: string;
  materials: string;
  colours: string;
  dimensions: string;
  variation: string;
  origin: string;
  story: string;
  edition: "standard" | "original" | "limited";
  photo: boolean;
  video: boolean;
};
export type PortalMessage = {
  supplierId: string;
  kind: "support" | "replenishment" | "receipt";
  direction: "supplier" | "admin";
  at: string;
  id: string;
  productId?: string;
};
export type PortalData = {
  applications: Record<string, Applicant>;
  details: Record<string, Details>;
  acceptances: { supplierId: string; agreementId: string; at: string }[];
  messages: PortalMessage[];
  sampleLoaded: boolean;
};
export const emptyPortal = (): PortalData => ({
  applications: {},
  details: {},
  acceptances: [],
  messages: [],
  sampleLoaded: false,
});
const fail = (code: string): never => {
  throw new Error(code);
};
function own(s: RetailState, id: string) {
  const p = s.workspace.suppliers.find((x) => x.id === id);
  if (!p || p.status === "rejected" || p.status === "suspended") return fail("access");
  return p;
}
function audit(
  s: RetailState,
  action: string,
  target: string,
  at: string,
  actor: StaffRole = "supplier-review",
): RetailState {
  const w = s.workspace;
  return {
    ...s,
    workspace: {
      ...w,
      audit: [...w.audit, { id: w.audit.length + 1, actor, action, target, at }],
    },
  };
}
export function registerApplicant(
  s: RetailState,
  application: Applicant,
  locale: ArtisanLocale,
  at: string,
) {
  if (
    !["individual", "family", "company"].includes(application.type) ||
    !crafts.includes(application.craft) ||
    ![
      "Colombo",
      "Kandy",
      "Galle",
      "Jaffna",
      "Batticaloa",
      "Kurunegala",
      "Matara",
      "Other demo district",
    ].includes(application.district) ||
    !application.verification
  )
    fail("invalid");
  const n = s.workspace.suppliers.length + 1;
  const workspace = applyCommand(
    s.workspace,
    "admin",
    {
      type: "register",
      supplier: {
        name: "Synthetic applicant " + n,
        brand: "Demo Artisan " + n,
        email: "artisan-demo-" + n + "@example.invalid",
        phone: "DEMO-PHONE-" + n,
        district: application.district,
        locale,
      },
    },
    at,
  );
  const id = workspace.suppliers.at(-1)!.id;
  return {
    ...s,
    workspace,
    portal: { ...s.portal, applications: { ...s.portal.applications, [id]: { ...application } } },
  };
}
export function acceptAgreement(s: RetailState, id: string, agreementId: string, at: string) {
  const p = own(s, id);
  if (p.status !== "approved") fail("access");
  if (
    !s.workspace.agreements.some(
      (a) => a.id === agreementId && a.supplierId === id && a.status === "approved",
    )
  )
    fail("access");
  if (s.portal.acceptances.some((a) => a.agreementId === agreementId && a.supplierId === id))
    return s;
  return audit(
    {
      ...s,
      portal: {
        ...s.portal,
        acceptances: [...s.portal.acceptances, { supplierId: id, agreementId, at }],
      },
    },
    "demo-agreement-acceptance",
    agreementId,
    at,
  );
}
export type Proposal = {
  name: string;
  craft: Craft;
  quantity: number;
  minimum: Money;
  details: Details;
};
export function propose(s: RetailState, id: string, p: Proposal, at: string) {
  const supplier = own(s, id);
  if (
    !crafts.includes(p.craft) ||
    !p.name.trim() ||
    p.name.length > 80 ||
    !Number.isSafeInteger(p.quantity) ||
    p.quantity < 1 ||
    p.quantity > 100 ||
    !["GBP", "LKR", "USD"].includes(p.minimum.currency) ||
    !Number.isSafeInteger(p.minimum.minor) ||
    p.minimum.minor <= 0
  )
    fail("invalid");
  const d = p.details;
  if (
    !["standard", "original", "limited"].includes(d.edition) ||
    [d.description, d.materials, d.colours, d.dimensions, d.variation, d.origin, d.story].some(
      (x) => !x.trim() || x.length > 400,
    ) ||
    ((d.edition === "original" || p.craft === "hand-painted-art") && p.quantity !== 1)
  )
    fail("invalid");
  const workspace = applyCommand(
    s.workspace,
    "supplier-review",
    {
      type: "submit",
      product: {
        supplierId: supplier.id,
        name: p.name.trim(),
        collection: p.craft,
        quantity: p.quantity,
        minimum: { ...p.minimum },
        consent: d.photo || d.video,
      },
    },
    at,
  );
  const product = workspace.submissions.at(-1)!;
  return {
    ...s,
    workspace,
    portal: { ...s.portal, details: { ...s.portal.details, [product.id]: { ...d } } },
  };
}
export function sendMessage(
  s: RetailState,
  id: string,
  kind: PortalMessage["kind"],
  at: string,
  productId?: string,
  role: StaffRole | "supplier" = "supplier",
) {
  own(s, id);
  if (
    !["support", "replenishment", "receipt"].includes(kind) ||
    !(role === "supplier" || role === "admin")
  )
    fail("access");
  if (productId && !s.workspace.submissions.some((p) => p.id === productId && p.supplierId === id))
    fail("access");
  if (kind === "replenishment" && !productId) fail("invalid");
  const message: PortalMessage = {
    supplierId: id,
    kind,
    direction: role === "admin" ? "admin" : "supplier",
    at,
    id: "MSG-" + String(s.portal.messages.length + 1).padStart(4, "0"),
    ...(productId ? { productId } : {}),
  };
  return audit(
    { ...s, portal: { ...s.portal, messages: [...s.portal.messages, message] } },
    "demo-supplier-message",
    message.id,
    at,
    role === "admin" ? "admin" : "supplier-review",
  );
}
// Explicit projections; order/customer/price and mixed consignment internals never returned.
export function portalProjection(s: RetailState, id: string) {
  const p = own(s, id),
    base = supplierProjection(s.workspace, id);
  const products = base.products.map((x) => ({
    ...x,
    details: s.portal.details[x.id] ? { ...s.portal.details[x.id] } : undefined,
    media: s.workspace.submissions.find((p) => p.id === x.id)?.media?.map((a) => ({ ...a })),
  }));
  const sales = s.orders.flatMap((o) =>
    o.lines
      .filter((l) => l.supplierId === id)
      .map((l) => {
        const net = l.dispatched - l.returned,
          pending =
            l.quantity -
            l.cancelled -
            l.dispatched +
            (o.status === "delivered" || o.status === "returned" ? 0 : net);
        const confirmed = o.status === "delivered" || o.status === "returned" ? net : 0;
        return {
          productId: l.productId,
          lotId: l.lotId,
          agreementId: l.agreementId,
          month: o.date.slice(0, 7),
          sold: l.dispatched,
          returned: l.returned,
          terms: l.terms,
          agreed: { ...l.agreed },
          pending: {
            currency: l.agreed.currency,
            minor: l.terms === "consignment" ? pending * l.agreed.minor : 0,
          },
          confirmed: {
            currency: l.agreed.currency,
            minor: l.terms === "consignment" ? confirmed * l.agreed.minor : 0,
          },
        };
      }),
  );
  const shipments = base.shipments.map((x) => {
    const shipment = s.workspace.operations.shipments.find((sh) =>
      sh.lines.some((l) => l.id === x.lineId && l.supplierId === id),
    );
    const lots = s.workspace.operations.lots.filter(
      (l) => l.lineId === x.lineId && l.supplierId === id,
    );
    return {
      ...x,
      tracking: shipment?.tracking ?? "",
      inspection: lots.reduce((n, l) => n + l.balances.inspection, 0),
      damaged: lots.reduce((n, l) => n + l.balances.damaged, 0),
    };
  });
  const ownLots = new Set(base.inventory.map((l) => l.id));
  const movements = s.workspace.operations.movements
    .filter((m) => ownLots.has(m.lotId))
    .map((m) => ({ lotId: m.lotId, from: m.from, to: m.to, quantity: m.quantity, at: m.at }));
  const totals = (key: "pending" | "confirmed") =>
    Object.entries(
      sales.reduce(
        (acc, x) => {
          const m = x[key];
          acc[m.currency] = (acc[m.currency] ?? 0) + m.minor;
          return acc;
        },
        {} as Partial<Record<Currency, number>>,
      ),
    ).map(([currency, minor]) => ({ currency: currency as Currency, minor: minor! }));
  return {
    profile: {
      ...base.profile,
      name: p.name,
      district: p.district,
      email: p.email,
      phone: p.phone,
    },
    products,
    inventory: base.inventory,
    shipments,
    agreements: base.agreements.map((a) => ({
      ...a,
      accepted: s.portal.acceptances.find((x) => x.supplierId === id && x.agreementId === a.id)?.at,
    })),
    application: s.portal.applications[id] ? { ...s.portal.applications[id] } : undefined,
    sales,
    movements,
    pending: totals("pending"),
    confirmed: totals("confirmed"),
    messages: s.portal.messages
      .filter((m) => m.supplierId === id)
      .map(({ id, kind, direction, at, productId }) => ({ id, kind, direction, at, productId })),
  };
}
export type PortalView = ReturnType<typeof portalProjection>;
export function loadSupplierSamples(s: RetailState, at: string): RetailState {
  if (s.portal.sampleLoaded) return s;
  if (s.basket.length) fail("basket");
  let n = s;
  const account = s.accountId;
  n = { ...n, accountId: "" };
  for (const slug of ["batik-sarong", "clay-oil-lamp-set"]) {
    n = seedProduct(n, slug, at);
    n = setBasket(n, slug, 1, at);
  }
  const q = quote(n, "", "standard");
  n = placeOrder(
    n,
    {
      requestId: "DEMO-CHECKOUT-" + n.revision,
      signature: q.signature,
      code: "",
      shipping: "standard",
      addressId: "glasgow",
    },
    at,
  );
  const o = n.orders.at(-1)!;
  n = manageOrder(n, "admin", o.id, { kind: "confirm" }, at);
  n = manageOrder(n, "admin", o.id, { kind: "process" }, at);
  for (const l of o.lines)
    n = manageOrder(n, "admin", o.id, { kind: "dispatch", lineId: l.id, quantity: 1 }, at);
  n = manageOrder(n, "admin", o.id, { kind: "deliver" }, at);
  return { ...n, accountId: account, portal: { ...n.portal, sampleLoaded: true } };
}

// The shared admin demo cannot add new portal applicants' stock before agreement acceptance.
export function validatePortalShipment(s: RetailState, command: Command) {
  if (command.type !== "operation" || command.command.kind !== "line") return;
  const line = command.command;
  const product = s.workspace.submissions.find((p) => p.id === line.productId);
  if (!product) return;
  if (
    s.portal.applications[product.supplierId] &&
    !s.portal.acceptances.some(
      (a) => a.supplierId === product.supplierId && a.agreementId === product.agreedAgreementId,
    )
  )
    throw new Error("Supplier must accept the approved agreement before shipment.");
  if (
    (s.portal.details[product.id]?.edition === "original" ||
      product.collection === "hand-painted-art") &&
    (!line.unique || line.quantity !== 1)
  )
    throw new Error("Original artwork requires a unique one-unit inventory line.");
}
