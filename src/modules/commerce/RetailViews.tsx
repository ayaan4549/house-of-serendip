import { useCatalogue } from "@/modules/catalogue/catalogue-context";
import { useLiveBasket } from "@/modules/shop/LiveShop";
import { sessionProduct } from "@/modules/media/catalogue";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart, ShoppingBag } from "lucide-react";
import { type Product } from "@/data/products";
import { formatGBP } from "@/lib/cart";
import { useOptionalRetail, useRetail } from "./RetailProvider";
import {
  DEMO_ADDRESSES,
  SHIPPING,
  offer,
  quote,
  placeOrder,
  setBasket,
  manageOrder,
  requestReturn,
  supplierSales,
  isUnique,
  type RetailOrder,
  type RetailLine,
  type Shipping,
  type OrderAction,
  type RetailState,
} from "./retail";
import type { StaffRole } from "@/modules/admin/model";
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50";
const primary = button + " bg-primary text-primary-foreground hover:bg-primary/90";
const box = "rounded-lg border bg-card p-4 sm:p-6";
const field = "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2";
const shopSearch = { category: "all" as const, q: "", sort: "featured" as const };
const now = () => new Date().toISOString();
const demoNotice = (
  <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
    Demonstration only. All addresses, accounts, stock and transactions are synthetic and reset on
    reload. No actual payments, orders or shipments. Do not enter personal information.
  </p>
);
function Message({ message }: { message: string }) {
  return message ? (
    <p role="status" className="mt-2 text-sm text-muted-foreground">
      {message}
    </p>
  ) : null;
}
function price(n: number) {
  return formatGBP(n);
}
export function BasketLink() {
  const store = useOptionalRetail();
  const live = useCatalogue().source === "database";
  const { lines } = useLiveBasket();
  const count = live
    ? lines.reduce((n, l) => n + l.quantity, 0)
    : (store?.state.basket.reduce((n, l) => n + l.quantity, 0) ?? 0);
  return (
    <Link to="/basket" aria-label="Basket" className="flex min-h-10 items-center gap-1 px-1">
      <ShoppingBag size={19} />
      <span className="text-xs tabular-nums">{count}</span>
    </Link>
  );
}
export function ProductActions({ product }: { product: Product }) {
  const store = useOptionalRetail();
  const [message, setMessage] = useState("");
  if (!store) return null;
  const o = offer(store.state, product.slug);
  const qty = store.state.basket.find((l) => l.slug === product.slug)?.quantity ?? 0;
  const wished = store.state.wishlist.includes(product.slug);
  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm">
        {o?.available ?? 0} demonstration units available
        {isUnique(product) ? " · one-of-one example" : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className={primary}
          disabled={!o || qty >= o.available}
          onClick={() => {
            try {
              store.update((s) =>
                setBasket(
                  s,
                  product.slug,
                  (s.basket.find((l) => l.slug === product.slug)?.quantity ?? 0) + 1,
                  now(),
                ),
              );
              setMessage("Added to demo basket.");
            } catch (e) {
              setMessage(String(e instanceof Error ? e.message : e));
            }
          }}
        >
          Add to demo basket
        </button>
        <button
          className={button}
          aria-pressed={wished}
          onClick={() =>
            store.update((s) => ({
              ...s,
              wishlist: wished
                ? s.wishlist.filter((x) => x !== product.slug)
                : [...s.wishlist, product.slug],
            }))
          }
        >
          <Heart size={17} fill={wished ? "currentColor" : "none"} />
          {wished ? "Saved" : "Save"}
        </button>
      </div>
      <Message message={message} />
      <Link to="/basket" className="text-sm underline">
        View basket
      </Link>
    </div>
  );
}
function Totals({
  subtotal,
  discount,
  shippingMinor,
  tax,
  gross,
}: {
  subtotal: number;
  discount: number;
  shippingMinor: number;
  tax: number;
  gross: number;
}) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt>Items (tax inclusive)</dt>
        <dd>{price(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Discount</dt>
        <dd>−{price(discount)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Delivery</dt>
        <dd>{price(shippingMinor)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Illustrative tax included</dt>
        <dd>{price(tax)}</dd>
      </div>
      <div className="flex justify-between border-t pt-3 text-lg font-semibold">
        <dt>Total</dt>
        <dd>{price(gross)}</dd>
      </div>
    </dl>
  );
}
export function BasketPage() {
  const { state, update } = useRetail();
  const [message, setMessage] = useState("");
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-10 sm:px-8">
      <h1 className="text-4xl">Your basket</h1>
      {demoNotice}
      {!state.basket.length ? (
        <p>
          Your demonstration basket is empty.{" "}
          <Link to="/shop" search={shopSearch} className="underline">
            Discover the collections
          </Link>
        </p>
      ) : (
        <>
          {state.basket.map((l) => {
            const p = sessionProduct(state, l.slug);
            if (!p)
              return (
                <article key={l.slug} className={box}>
                  <p>This listing is no longer available.</p>
                  <button
                    className={button}
                    onClick={() => update((s) => setBasket(s, l.slug, 0, now()))}
                  >
                    Remove unavailable item
                  </button>
                </article>
              );
            const o = offer(state, l.slug);
            return (
              <article key={l.slug} className={box + " flex flex-wrap items-center gap-4"}>
                <img
                  src={p.image}
                  alt={p.name + " illustrative"}
                  className="size-20 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <Link to="/shop/$slug" params={{ slug: l.slug }} className="text-lg underline">
                    {p.name}
                  </Link>
                  <p className="text-sm">
                    {price(o?.unitGross ?? p.pricePence)} · {o?.available ?? 0} demo units available
                  </p>
                </div>
                <label className="text-sm">
                  Quantity{" "}
                  <input
                    className={field + " max-w-20"}
                    aria-label={"Quantity " + p.name}
                    type="number"
                    min={1}
                    max={o?.available ?? 0}
                    value={l.quantity}
                    onChange={(e) => {
                      try {
                        update((s) => setBasket(s, l.slug, Number(e.target.value), now()));
                        setMessage("");
                      } catch (e) {
                        setMessage((e as Error).message);
                      }
                    }}
                  />
                </label>
                <button
                  className={button}
                  onClick={() => update((s) => setBasket(s, l.slug, 0, now()))}
                >
                  Remove
                </button>
              </article>
            );
          })}
          <p className="text-right text-xl">
            Items:{" "}
            {price(
              state.basket.reduce(
                (sum, l) => sum + (offer(state, l.slug)?.unitGross ?? 0) * l.quantity,
                0,
              ),
            )}
          </p>
          <div className="flex flex-wrap justify-between gap-3">
            <Link to="/shop" search={shopSearch} className={button}>
              Continue shopping
            </Link>
            <Link to="/checkout" className={primary}>
              Demo checkout
            </Link>
          </div>
        </>
      )}
      <Message message={message} />
    </main>
  );
}
export function CheckoutPage() {
  const { state, update } = useRetail();
  const [address, setAddress] = useState("glasgow"),
    [shipping, setShipping] = useState<Shipping>("standard"),
    [code, setCode] = useState(""),
    [applied, setApplied] = useState(""),
    [message, setMessage] = useState(""),
    [confirmation, setConfirmation] = useState("");
  let q: ReturnType<typeof quote> | undefined;
  let error = "";
  try {
    q = quote(state, applied, shipping);
  } catch (e) {
    error = (e as Error).message;
  }
  if (confirmation)
    return (
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-12">
        <h1 className="text-4xl">Demonstration order received</h1>
        {demoNotice}
        <section className={box}>
          <p>Reference</p>
          <p className="text-2xl font-semibold">{confirmation}</p>
          <p className="mt-3">
            Stock has been reserved in the demonstration warehouse. No payment was taken.
          </p>
          <Link to="/account" className={primary + " mt-5"}>
            View demo orders
          </Link>
          <Link to="/admin" className={button + " mt-5 ml-2"}>
            Review in demo Admin
          </Link>
        </section>
      </main>
    );
  const account = state.accounts.find((a) => a.id === state.accountId),
    addresses = DEMO_ADDRESSES.filter((a) => !account || account.addresses.includes(a.id));
  const selectedAddress = addresses.some((a) => a.id === address)
    ? address
    : (addresses[0]?.id ?? "");
  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-8">
      <h1 className="text-4xl">Demonstration checkout</h1>
      {demoNotice}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className={box + " space-y-4"}>
          <h2 className="text-2xl">Delivery details</h2>
          <p>{account ? account.name : "Guest checkout"} · UK delivery from Glasgow</p>
          <label className="block text-sm">
            Synthetic delivery address
            <select
              className={field}
              value={selectedAddress}
              onChange={(e) => setAddress(e.target.value)}
            >
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Delivery option
            <select
              className={field}
              value={shipping}
              onChange={(e) => setShipping(e.target.value as Shipping)}
            >
              {Object.entries(SHIPPING).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} · {price(v.minor)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">
            Europe is not enabled. Times and rates are illustrative, not courier quotations.
          </p>
          <label className="block text-sm">
            Demo discount code
            <input
              className={field}
              value={code}
              placeholder="DEMO10"
              maxLength={12}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <button
            className={button}
            onClick={() => {
              try {
                quote(state, code, shipping);
                setApplied(code);
                setMessage("Demonstration discount updated.");
              } catch (e) {
                setMessage((e as Error).message);
              }
            }}
          >
            Apply discount
          </button>
          <h2 className="text-2xl">Payment simulation</h2>
          <p>No card information required or accepted.</p>
        </div>
        <section className={box + " h-fit space-y-4"}>
          <h2 className="text-2xl">Order summary</h2>
          {q ? (
            <>
              <ul className="space-y-2 text-sm">
                {q.lines.map((l) => (
                  <li key={l.slug} className="flex justify-between gap-2">
                    <span>
                      {sessionProduct(state, l.slug)?.name} × {l.quantity}
                    </span>
                    <span>{price(l.base)}</span>
                  </li>
                ))}
              </ul>
              <Totals {...q} />
              <button
                className={primary + " w-full"}
                disabled={!selectedAddress}
                onClick={() => {
                  try {
                    let id = "";
                    update((s) => {
                      const n = placeOrder(
                        s,
                        {
                          requestId: "DEMO-CHECKOUT-" + state.revision,
                          signature: q!.signature,
                          code: applied,
                          shipping,
                          addressId: selectedAddress,
                        },
                        now(),
                      );
                      id = n.orders.find(
                        (o) => o.requestId === "DEMO-CHECKOUT-" + state.revision,
                      )!.id;
                      return n;
                    });
                    setConfirmation(id);
                  } catch (e) {
                    setMessage((e as Error).message);
                  }
                }}
              >
                Place simulated order
              </button>
            </>
          ) : (
            <p role="alert">{error}</p>
          )}
          <Link to="/basket" className="text-sm underline">
            Back to basket
          </Link>
          <Message message={message} />
        </section>
      </div>
    </main>
  );
}
function OrderSummary({ order, admin = false }: { order: RetailOrder; admin?: boolean }) {
  const refunded =
    order.lines.reduce((n, l) => n + l.refunded, 0) +
    (order.status === "cancelled" ? order.shippingMinor : 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-semibold">{order.id}</h3>
        <span className="rounded-full bg-secondary px-3 py-1 text-sm capitalize">
          {order.status}
        </span>
      </div>
      <p className="text-sm">
        {order.date.slice(0, 10)} · {DEMO_ADDRESSES.find((a) => a.id === order.addressId)?.label} ·{" "}
        {order.shipping}
      </p>
      {order.lines.map((l) => (
        <div key={l.id} className="border-t py-2 text-sm">
          <p>
            {l.title} × {l.quantity} · {price(l.gross)}
          </p>
          <p className="text-muted-foreground">
            {l.dispatched} dispatched · {l.cancelled} cancelled · {l.returned} returned
            {l.requested ? " · " + l.requested + " return requested" : ""}
          </p>
          {admin && (
            <p className="break-words text-xs">
              {l.supplierId} · {l.lotId} · {l.agreementId} · {l.sku} · {l.location} · {l.terms}
            </p>
          )}
        </div>
      ))}
      <p className="text-sm">
        Total {price(order.gross)} · included illustrative tax {price(order.tax)} · simulated refund{" "}
        {price(refunded)}
      </p>
      {order.tracking.map((t) => (
        <p key={t} className="break-all text-sm">
          Tracking: {t}
        </p>
      ))}
    </div>
  );
}
export function AccountPage() {
  const { state, update } = useRetail();
  const [message, setMessage] = useState("");
  const account = state.accounts.find((a) => a.id === state.accountId);
  const orders = state.orders.filter((o) => o.customerId === (account?.id ?? "DEMO-GUEST"));
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-10 sm:px-8">
      <h1 className="text-4xl">Your House of Serendip</h1>
      {demoNotice}
      <section className={box + " space-y-3"}>
        <h2 className="text-2xl">{account ? "Demo profile" : "Demonstration account"}</h2>
        {account ? (
          <>
            <p>
              {account.name} · {account.email}
            </p>
            <h3 className="font-semibold">Synthetic address book</h3>
            {DEMO_ADDRESSES.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={account.addresses.includes(a.id)}
                  onChange={() =>
                    update((s) => ({
                      ...s,
                      accounts: s.accounts.map((x) =>
                        x.id !== account.id
                          ? x
                          : {
                              ...x,
                              addresses: x.addresses.includes(a.id)
                                ? x.addresses.filter((id) => id !== a.id)
                                : [...x.addresses, a.id],
                            },
                      ),
                    }))
                  }
                />
                {a.address}
              </label>
            ))}
            <button className={button} onClick={() => update((s) => ({ ...s, accountId: "" }))}>
              Sign out of demo
            </button>
          </>
        ) : (
          <>
            <p>
              Try sample sign-in or create an automatically generated demo identity. No credentials
              are collected.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
                onClick={() => update((s) => ({ ...s, accountId: "DEMO-CUSTOMER-1" }))}
              >
                Sign in as sample customer
              </button>
              <button
                className={button}
                onClick={() =>
                  update((s) => {
                    const n = s.accounts.length + 1;
                    const id = "DEMO-CUSTOMER-" + n;
                    return {
                      ...s,
                      accountId: id,
                      accounts: [
                        ...s.accounts,
                        {
                          id,
                          name: "Demo Customer " + n,
                          email: "customer" + n + "@example.invalid",
                          addresses: ["glasgow", "london"],
                        },
                      ],
                    };
                  })
                }
              >
                Register synthetic account
              </button>
            </div>
          </>
        )}
      </section>
      <section className={box + " space-y-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl">Order history & tracking</h2>
          <Link to="/admin" className={button}>
            Review in demo Admin
          </Link>
        </div>
        {!orders.length ? (
          <p>No demonstration orders yet.</p>
        ) : (
          orders.map((o) => (
            <article className="rounded border p-4 space-y-3" key={o.id}>
              <OrderSummary order={o} />
              {o.status === "delivered" &&
                o.lines
                  .filter((l) => l.dispatched - l.returned - l.requested > 0)
                  .map((l) => (
                    <button
                      key={l.id}
                      className={button}
                      onClick={() => {
                        try {
                          update((s) => requestReturn(s, o.id, l.id, 1, now()));
                          setMessage("Synthetic return requested.");
                        } catch (e) {
                          setMessage((e as Error).message);
                        }
                      }}
                    >
                      Request return: {l.title} (1)
                    </button>
                  ))}
            </article>
          ))
        )}
        <Message message={message} />
      </section>
      <section className={box + " space-y-3"}>
        <h2 className="text-2xl">Wishlist</h2>
        {!state.wishlist.length ? (
          <p>No saved showcase products.</p>
        ) : (
          state.wishlist.map((slug) => {
            const p = sessionProduct(state, slug);
            return p ? (
              <div key={slug} className="flex justify-between gap-2">
                <Link to="/shop/$slug" params={{ slug }} className="underline">
                  {p.name}
                </Link>
                <button
                  className={button}
                  onClick={() =>
                    update((s) => ({ ...s, wishlist: s.wishlist.filter((x) => x !== slug) }))
                  }
                >
                  Remove
                </button>
              </div>
            ) : null;
          })
        )}
      </section>
    </main>
  );
}
function LineActions({
  line,
  order,
  act,
}: {
  line: RetailLine;
  order: RetailOrder;
  act: (action: OrderAction) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const outstanding = line.quantity - line.dispatched - line.cancelled;
  return (
    <div className="rounded border p-3 text-sm space-y-2">
      <p>
        {line.title} · {outstanding} reserved · {line.requested} return requested
      </p>
      <label>
        Units{" "}
        <input
          className={field + " max-w-20"}
          type="number"
          min={1}
          max={Math.max(outstanding, line.requested, 1)}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {order.status === "processing" && outstanding > 0 && (
          <button
            className={button}
            onClick={() => act({ kind: "dispatch", lineId: line.id, quantity })}
          >
            Dispatch units
          </button>
        )}
        {["pending", "confirmed", "processing"].includes(order.status) && outstanding > 0 && (
          <button
            className={button}
            onClick={() => act({ kind: "cancel", lineId: line.id, quantity })}
          >
            Cancel unshipped units
          </button>
        )}
        {order.status === "delivered" && line.requested > 0 && (
          <button
            className={button}
            onClick={() => act({ kind: "return", lineId: line.id, quantity })}
          >
            Receive return / simulate refund
          </button>
        )}
      </div>
    </div>
  );
}
function PrintDocument({ order, kind }: { order: RetailOrder; kind: string }) {
  return (
    <section className="demo-print-document rounded border p-4">
      <h3 className="font-semibold">DEMONSTRATION ONLY · {kind}</h3>
      <p>
        {order.id} · {order.date.slice(0, 10)}
      </p>
      <p className="text-sm">
        {DEMO_ADDRESSES.find((a) => a.id === order.addressId)?.address} · {order.shipping}
      </p>
      {order.lines.map((l) => (
        <p key={l.id} className="text-sm">
          {l.sku} · {l.title} ·{" "}
          {kind === "Picking list"
            ? l.quantity - l.dispatched - l.cancelled
            : kind === "Packing slip"
              ? l.dispatched
              : l.quantity}{" "}
          units{" "}
          {kind === "Picking list"
            ? "· " + l.location
            : kind === "Packing slip"
              ? ""
              : "· " + price(l.gross)}
        </p>
      ))}
      {!["Picking list", "Packing slip"].includes(kind) && (
        <p>
          Items and delivery total {price(order.gross)} · tax included {price(order.tax)} · discount{" "}
          {price(order.discount)} · not a tax invoice or proof of payment
        </p>
      )}
      <button className={button + " mt-3 print:hidden"} onClick={() => window.print()}>
        Print demonstration document
      </button>
    </section>
  );
}
export function RetailAdmin({ tab, role }: { tab: "Orders" | "Customers"; role: StaffRole }) {
  const store = useOptionalRetail();
  const [selected, setSelected] = useState(""),
    [message, setMessage] = useState(""),
    [document, setDocument] = useState("Picking list");
  if (!store) return <p>Retail demonstration available in the integrated application.</p>;
  if (role !== "admin") return <p>Restricted workspace.</p>;
  const { state, update } = store;
  const retailOrders = state.orders.filter((o) => !o.trade);
  const order = retailOrders.find((o) => o.id === selected) ?? retailOrders.at(-1);
  function act(action: OrderAction) {
    if (!order) return;
    try {
      update((s) => manageOrder(s, role, order.id, action, now()));
      setMessage("Demonstration order updated.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <section className={box + " space-y-4"}>
      <h3 className="text-2xl">
        {tab === "Orders" ? "Retail order management" : "Synthetic customer records"}
      </h3>
      {tab === "Customers" ? (
        <>
          {state.accounts.map((a) => (
            <div key={a.id} className="border-b pb-2">
              <p>
                {a.id} · {a.name}
              </p>
              <p className="text-sm">
                {a.email} · {a.addresses.length} demo addresses ·{" "}
                {state.orders.filter((o) => o.customerId === a.id).length} orders
              </p>
            </div>
          ))}
          <p>
            Guest demonstration orders:{" "}
            {state.orders.filter((o) => o.customerId === "DEMO-GUEST").length}
          </p>
        </>
      ) : (
        <>
          {!order ? (
            <p>
              No demonstration orders.{" "}
              <Link to="/shop" search={shopSearch} className="underline">
                Try shopping first
              </Link>
              .
            </p>
          ) : (
            <>
              <label className="block text-sm">
                Order
                <select
                  className={field}
                  value={order.id}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {retailOrders.map((o) => (
                    <option key={o.id}>{o.id}</option>
                  ))}
                </select>
              </label>
              <OrderSummary order={order} admin />
              <div className="flex flex-wrap gap-2">
                {order.status === "pending" && (
                  <button className={primary} onClick={() => act({ kind: "confirm" })}>
                    Confirm order
                  </button>
                )}
                {order.status === "confirmed" && (
                  <button className={primary} onClick={() => act({ kind: "process" })}>
                    Start processing
                  </button>
                )}
                {order.status === "dispatched" && (
                  <button className={primary} onClick={() => act({ kind: "deliver" })}>
                    Mark delivered
                  </button>
                )}
              </div>
              {order.lines.map((l) => (
                <LineActions key={l.id} line={l} order={order} act={act} />
              ))}
              <label className="block text-sm">
                Document
                <select
                  className={field}
                  value={document}
                  onChange={(e) => setDocument(e.target.value)}
                >
                  {["Picking list", "Packing slip", "Invoice", "Receipt"].map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <PrintDocument order={order} kind={document} />
              <h4 className="font-semibold">Dispatch & order history</h4>
              {order.events.map((e, i) => (
                <p key={i} className="text-sm">
                  {e.at.slice(0, 19)} · {e.summary}
                </p>
              ))}
              <h4 className="font-semibold">Synthetic supplier earnings basis</h4>
              {[...new Set(order.lines.map((l) => l.supplierId))].flatMap((id) =>
                supplierSales({ ...state, orders: [order] }, id).map((l, i) => (
                  <p key={id + i} className="text-sm">
                    {id} · {l.quantity} units · {l.terms} · {l.earnings.currency}{" "}
                    {(l.earnings.minor / 100).toFixed(2)} (not posted or paid)
                  </p>
                )),
              )}
            </>
          )}
          <Message message={message} />
        </>
      )}
    </section>
  );
}
