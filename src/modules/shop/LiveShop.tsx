// Real shopping: basket kept on this device, prices and stock always re-checked by the server,
// orders placed "awaiting payment" with stock reserved (online payment is not switched on).
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VerifyEmailBanner } from "./VerifyEmailBanner";
import { LAUNCH_MESSAGE, useLaunchOpen } from "./useLaunch";
import type { Product } from "@/data/products";
import {
  getMyAccount,
  getReservationHours,
  getSession,
  placeMyOrder,
  quoteMyBasket,
  registerCustomerAccount,
  saveMyAddress,
  signIn,
  signOut,
} from "@/server/api";

const KEY = "hos-basket-v1";
type Line = { slug: string; quantity: number };
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const gbp = (m: number) => `£${(m / 100).toFixed(2)}`;

function readBasket(): Line[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v)
      ? v
          .filter(
            (l) => typeof l?.slug === "string" && Number.isInteger(l?.quantity) && l.quantity > 0,
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
function writeBasket(lines: Line[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
    window.dispatchEvent(new Event("hos-basket"));
  } catch {
    /* storage unavailable */
  }
}

export function useLiveBasket() {
  const [lines, setLines] = useState<Line[]>([]);
  useEffect(() => {
    const sync = () => setLines(readBasket());
    sync();
    window.addEventListener("hos-basket", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hos-basket", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const update = useCallback((next: Line[]) => {
    const clean = next.filter((l) => l.quantity > 0);
    writeBasket(clean);
    setLines(clean);
  }, []);
  return { lines, update };
}

export function LiveProductActions({ product }: { product: Product }) {
  const { lines, update } = useLiveBasket();
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const stock = product.available ?? 0;
  if (stock <= 0)
    return (
      <p className="mt-6 text-sm text-muted-foreground">Out of stock — please check back soon.</p>
    );
  return (
    <div className="mt-6 space-y-2">
      <p className="text-sm text-muted-foreground">{stock} available</p>
      <div className="flex gap-2">
        <Input
          aria-label="Quantity"
          type="number"
          min={1}
          max={stock}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Math.min(stock, Number(e.target.value) || 1)))}
          className="w-20"
        />
        <Button
          onClick={() => {
            const existing = lines.find((l) => l.slug === product.slug);
            update(
              existing
                ? lines.map((l) =>
                    l.slug === product.slug
                      ? { ...l, quantity: Math.min(stock, l.quantity + qty) }
                      : l,
                  )
                : [...lines, { slug: product.slug, quantity: qty }],
            );
            setMsg("Added to your basket.");
          }}
        >
          Add to basket
        </Button>
        <Link to="/basket" className="self-center text-sm underline">
          View basket
        </Link>
      </div>
      {msg && (
        <p role="status" className="text-sm">
          {msg}
        </p>
      )}
    </div>
  );
}

type Quote = Awaited<ReturnType<typeof quoteMyBasket>>;
function useQuote(lines: Line[]) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!lines.length) {
      setQuote(null);
      return;
    }
    let live = true;
    quoteMyBasket({ data: { lines } })
      .then((q) => {
        if (live) {
          setQuote(q);
          setError(null);
        }
      })
      .catch((e) => {
        if (live) setError(errText(e));
      });
    return () => {
      live = false;
    };
  }, [JSON.stringify(lines)]);
  return { quote, error };
}

export function LiveBasketPage() {
  const { lines, update } = useLiveBasket();
  const { quote, error } = useQuote(lines);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-3xl">Your basket</h1>
      {!lines.length && (
        <p className="mt-6 text-muted-foreground">
          Your basket is empty.{" "}
          <Link
            to="/shop"
            search={{ category: "all", q: "", sort: "featured" }}
            className="underline"
          >
            Browse the collections
          </Link>
          .
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {quote && (
        <>
          <ul className="mt-6 divide-y">
            {quote.lines.map((l) => (
              <li key={l.slug} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  {l.title}
                  {l.problem && <span className="block text-sm text-destructive">{l.problem}</span>}
                </span>
                <span className="flex items-center gap-2">
                  <Input
                    aria-label={`Quantity of ${l.title}`}
                    type="number"
                    min={0}
                    className="w-20"
                    value={l.quantity}
                    onChange={(e) =>
                      update(
                        lines.map((x) =>
                          x.slug === l.slug
                            ? { ...x, quantity: Math.max(0, Number(e.target.value) || 0) }
                            : x,
                        ),
                      )
                    }
                  />
                  <span className="w-20 text-right">
                    {l.ok ? gbp(l.unitMinor * l.quantity) : "—"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <OrderTotals quote={quote} />
          <div className="mt-6 text-right">
            <Link to="/checkout">
              <Button disabled={!!quote.blocker}>Continue to checkout</Button>
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

/** Goods, delivery and the full total, shown before the order is placed. Calculated by the server. */
function OrderTotals({ quote }: { quote: Awaited<ReturnType<typeof quoteMyBasket>> }) {
  const row = "flex justify-between gap-4";
  return (
    <div className="ml-auto mt-4 max-w-sm space-y-1 text-sm">
      <p className={row}>
        <span>Items{quote.channel === "wholesale" ? " (trade prices)" : ""}</span>
        <span>{gbp(quote.goodsMinor)}</span>
      </p>
      <p className={row}>
        <span>Delivery{quote.delivery.ok ? ` · ${quote.delivery.band}` : ""}</span>
        <span>{quote.delivery.ok ? gbp(quote.delivery.priceMinor) : "—"}</span>
      </p>
      <p className={`${row} border-t pt-1 text-lg`}>
        <span>Total to pay</span>
        <strong>{gbp(quote.totalMinor)}</strong>
      </p>
      <p className="text-xs text-muted-foreground">
        No VAT is charged. Delivery to England, Scotland and Wales.
      </p>
      {quote.minimum && (
        <p className="text-xs text-muted-foreground">
          Minimum trade order {gbp(quote.minimum.requiredMinor)} ({quote.minimum.basis}).
        </p>
      )}
      {quote.blocker && (
        <p role="alert" className="text-sm text-destructive">
          {quote.blocker}
        </p>
      )}
    </div>
  );
}

function AuthPanel({ onDone }: { onDone: () => Promise<void> }) {
  const [mode, setMode] = useState<"in" | "retail" | "wholesale">("in");
  const [error, setError] = useState<string | null>(null);
  const customerOpen = useLaunchOpen("customerRegistration");
  const tradeOpen = useLaunchOpen("wholesaleApplications");
  // /account?apply=trade (from the Wholesale page) opens the trade application directly.
  useEffect(() => {
    if (tradeOpen && new URLSearchParams(window.location.search).get("apply") === "trade")
      setMode("wholesale");
  }, [tradeOpen]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    setError(null);
    try {
      if (mode === "in")
        await signIn({ data: { email: g("email"), password: g("password"), code: "" } });
      else
        await registerCustomerAccount({
          data: {
            kind: mode,
            email: g("email"),
            password: g("password"),
            name: g("name"),
            business: g("business"),
          },
        });
      await onDone();
    } catch (err) {
      setError(errText(err));
    }
  }
  return (
    <section className="mt-6 max-w-md">
      <div className="flex flex-wrap gap-2">
        <Button variant={mode === "in" ? "default" : "outline"} onClick={() => setMode("in")}>
          Sign in
        </Button>
        {customerOpen && (
          <Button
            variant={mode === "retail" ? "default" : "outline"}
            onClick={() => setMode("retail")}
          >
            Create account
          </Button>
        )}
        {tradeOpen && (
          <Button
            variant={mode === "wholesale" ? "default" : "outline"}
            onClick={() => setMode("wholesale")}
          >
            Apply for a trade account
          </Button>
        )}
      </div>
      {customerOpen === false && tradeOpen === false && (
        <p className="mt-3 text-sm text-muted-foreground">{LAUNCH_MESSAGE}</p>
      )}
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div>
          <Label htmlFor="ce">Email</Label>
          <Input id="ce" name="email" type="email" autoComplete="username" required />
        </div>
        <div>
          <Label htmlFor="cp">Password{mode !== "in" ? " (at least 12 characters)" : ""}</Label>
          <Input
            id="cp"
            name="password"
            type="password"
            minLength={mode !== "in" ? 12 : undefined}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
          />
        </div>
        {mode !== "in" && (
          <div>
            <Label htmlFor="cn">Your name</Label>
            <Input id="cn" name="name" required />
          </div>
        )}
        {mode === "wholesale" && (
          <div>
            <Label htmlFor="cb">Business name</Label>
            <Input id="cb" name="business" required />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full">
          {mode === "in" ? "Sign in" : mode === "retail" ? "Create account" : "Apply"}
        </Button>
        {mode === "in" && (
          <a
            href="/reset-password"
            className="block text-center text-sm underline underline-offset-4"
          >
            Forgot your password?
          </a>
        )}
        {mode === "wholesale" && (
          <p className="text-xs text-muted-foreground">
            Trade prices appear once we have approved your business.
          </p>
        )}
      </form>
    </section>
  );
}

function useSessionState() {
  const [session, setSession] = useState<Awaited<ReturnType<typeof getSession>> | null>(null);
  const refresh = useCallback(async () => {
    setSession(await getSession());
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { session, refresh };
}

export function LiveCheckoutPage() {
  const retailOpen = useLaunchOpen("retailOrdering");
  const wholesaleOpen = useLaunchOpen("wholesaleOrdering");
  const [hours, setHours] = useState(72);
  useEffect(() => {
    getReservationHours()
      .then((h) => setHours(Number(h) || 72))
      .catch(() => undefined);
  }, []);
  const { lines, update } = useLiveBasket();
  const { quote, error } = useQuote(lines);
  const { session, refresh } = useSessionState();
  const [account, setAccount] = useState<Awaited<ReturnType<typeof getMyAccount>> | null>(null);
  const [addressId, setAddressId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [placed, setPlaced] = useState<string | null>(null);
  const isCustomer = session?.user && ["retail", "wholesale"].includes(session.user.role);
  const launchOpen = session?.user?.role === "wholesale" ? wholesaleOpen : retailOpen;
  useEffect(() => {
    if (isCustomer)
      getMyAccount()
        .then((a) => {
          setAccount(a);
          setAddressId(a.addresses[0]?.id ?? "");
        })
        .catch((e) => setMsg(errText(e)));
  }, [isCustomer]);
  if (placed)
    return (
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="font-serif text-3xl">Thank you</h1>
        <p className="mt-4">
          Your order <span className="font-mono">{placed.slice(0, 8)}</span> has been received and
          the items are reserved for you for {hours} hours. Online payment is not available yet — we
          will contact you to arrange payment and delivery. We have also emailed you a confirmation.
        </p>
        <Link to="/account" className="mt-4 inline-block underline">
          View your orders
        </Link>
      </main>
    );
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-serif text-3xl">Checkout</h1>
      {!session ? (
        <p className="mt-4 text-sm">…</p>
      ) : !isCustomer ? (
        <AuthPanel onDone={refresh} />
      ) : (
        <>
          {error && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {error}
            </p>
          )}
          {quote && (
            <div className="mt-4">
              <p>{quote.lines.length} item(s)</p>
              <OrderTotals quote={quote} />
            </div>
          )}
          <VerifyEmailBanner />
          <h2 className="mt-6 text-lg font-medium">Delivery address (UK)</h2>
          {account?.addresses.map((a) => (
            <label key={a.id} className="mt-2 flex gap-2 text-sm">
              <input
                type="radio"
                name="addr"
                checked={addressId === a.id}
                onChange={() => setAddressId(a.id)}
              />
              {a.name}, {a.line1}, {a.city} {a.postcode}
            </label>
          ))}
          <AddressForm
            onSaved={async (id) => {
              setAddressId(id);
              setAccount(await getMyAccount());
            }}
          />
          {msg && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {msg}
            </p>
          )}
          <Button
            className="mt-6 w-full"
            disabled={!launchOpen || !addressId || !quote || !!quote.blocker}
            onClick={async () => {
              setMsg(null);
              try {
                const id = await placeMyOrder({ data: { lines, addressId } });
                update([]);
                setPlaced(String(id));
              } catch (e) {
                setMsg(errText(e));
              }
            }}
          >
            Place order (pay later)
          </Button>
          {launchOpen === false && <p className="mt-2 text-sm">{LAUNCH_MESSAGE}</p>}
          <p className="mt-2 text-xs text-muted-foreground">
            No payment is taken online. Your items are reserved for {hours} hours while we arrange
            payment with you; unpaid orders are then released.
          </p>
        </>
      )}
    </main>
  );
}

function AddressForm({ onSaved }: { onSaved: (id: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!open)
    return (
      <button className="mt-2 text-sm underline" onClick={() => setOpen(true)}>
        Add a new address
      </button>
    );
  return (
    <form
      className="mt-3 grid gap-2 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) ?? "");
        try {
          const id = await saveMyAddress({
            data: {
              name: g("name"),
              line1: g("line1"),
              line2: g("line2"),
              city: g("city"),
              postcode: g("postcode"),
              phone: g("phone"),
            },
          });
          setOpen(false);
          await onSaved(String(id));
        } catch (err) {
          setMsg(errText(err));
        }
      }}
    >
      {[
        ["name", "Full name"],
        ["line1", "Address line 1"],
        ["line2", "Address line 2 (optional)"],
        ["city", "Town or city"],
        ["postcode", "Postcode"],
        ["phone", "Phone (optional)"],
      ].map(([k, l]) => (
        <div key={k}>
          <Label htmlFor={`a-${k}`}>{l}</Label>
          <Input id={`a-${k}`} name={k} required={!["line2", "phone"].includes(k!)} />
        </div>
      ))}
      {msg && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {msg}
        </p>
      )}
      <Button type="submit" className="sm:col-span-2">
        Save address
      </Button>
    </form>
  );
}

export function LiveAccountPage() {
  const router = useRouter();
  const { session, refresh } = useSessionState();
  const [account, setAccount] = useState<Awaited<ReturnType<typeof getMyAccount>> | null>(null);
  const isCustomer = session?.user && ["retail", "wholesale"].includes(session.user.role);
  useEffect(() => {
    if (isCustomer) void getMyAccount().then(setAccount);
  }, [isCustomer]);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-3xl">My account</h1>
      {!session ? null : !session.user ? (
        <AuthPanel onDone={refresh} />
      ) : !isCustomer ? (
        <p className="mt-4">
          You are signed in with a {session.user.role} account.{" "}
          <Button
            variant="link"
            onClick={async () => {
              await signOut();
              await refresh();
              await router.invalidate();
            }}
          >
            Sign out
          </Button>
        </p>
      ) : (
        account && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {account.email}
              {account.trade ? ` · Trade account: ${account.trade.approval_status}` : ""} ·{" "}
              <button
                className="underline"
                onClick={async () => {
                  await signOut();
                  await refresh();
                }}
              >
                Sign out
              </button>
            </p>
            <VerifyEmailBanner />
            <h2 className="mt-6 text-lg font-medium">Orders</h2>
            {account.orders.length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              <ul className="divide-y">
                {account.orders.map((o) => (
                  <li key={o.id} className="py-2 text-sm">
                    {new Date(o.createdAt).toLocaleDateString("en-GB")} ·{" "}
                    <span className="font-mono">{o.id.slice(0, 8)}</span> · {gbp(o.totalMinor)} ·{" "}
                    <strong>{o.status}</strong>
                    {o.tracking ? ` · tracking ${o.tracking}` : ""}
                  </li>
                ))}
              </ul>
            )}
            <h2 className="mt-6 text-lg font-medium">Addresses</h2>
            <ul className="text-sm">
              {account.addresses.map((a) => (
                <li key={a.id}>
                  {a.name}, {a.line1}, {a.city} {a.postcode}
                </li>
              ))}
            </ul>
            <AddressForm onSaved={async () => setAccount(await getMyAccount())} />
          </>
        )
      )}
    </main>
  );
}
