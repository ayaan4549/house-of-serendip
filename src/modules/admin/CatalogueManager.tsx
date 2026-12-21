import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  addCatalogueImage,
  getAdminCatalogue,
  importShowcaseCatalogue,
  removeCatalogueImage,
  saveCatalogueCollection,
  saveCatalogueProduct,
  setCataloguePrice,
  setCatalogueProductStatus,
} from "@/server/api";

type Data = Awaited<ReturnType<typeof getAdminCatalogue>>;
type P = Data["products"][number];
const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const gbp = (m: number | null) => (m === null ? "—" : `£${(m / 100).toFixed(2)}`);
const toMinor = (v: string) => Math.round(Number(v.replace(/[£,\s]/g, "")) * 100);

export function CatalogueManager() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | "new" | null>(null);
  const [filter, setFilter] = useState("");
  const load = async () => {
    try {
      setData(await getAdminCatalogue());
      setError(null);
    } catch (e) {
      setError(msg(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const products = useMemo(
    () =>
      (data?.products ?? []).filter((p) =>
        `${p.title} ${p.sku} ${p.artisanName}`.toLowerCase().includes(filter.toLowerCase()),
      ),
    [data, filter],
  );
  if (error)
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Loading catalogue…</p>;

  if (!data.products.length) return <ImportShowcase onDone={load} />;
  const current =
    selected === "new" ? null : (data.products.find((p) => p.id === selected) ?? null);
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-3">
        <div className="flex gap-2">
          <Input
            placeholder="Search products"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Search products"
          />
          <Button onClick={() => setSelected("new")}>New</Button>
        </div>
        <ul className="max-h-[70vh] divide-y overflow-auto rounded-lg border bg-card">
          {products.map((p) => (
            <li key={p.id}>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-muted ${selected === p.id ? "bg-muted" : ""}`}
                onClick={() => setSelected(p.id)}
              >
                <span className="block font-medium">{p.title}</span>
                <span className="text-xs text-muted-foreground">
                  {p.status}
                  {p.mode === "demo" ? " · showcase" : ""} · {gbp(p.retailMinor)} · {p.artisanName}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <Collections data={data} onChanged={load} />
      </aside>
      <section>
        {selected ? (
          <ProductEditor
            key={current?.id ?? "new"}
            product={current}
            data={data}
            onSaved={async (id) => {
              await load();
              setSelected(id);
            }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Choose a product, or create a new one. Showcase items stay labelled as examples on the
            website and cannot be bought.
          </p>
        )}
      </section>
    </div>
  );
}

function ImportShowcase({ onDone }: { onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="max-w-xl rounded-lg border bg-card p-6">
      <h3 className="text-lg font-medium">Set up the catalogue</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Copy the current website showcase (7 collections, 17 example products, their photos and
        prices) into the database so you can edit it here. They stay labelled as showcase examples
        until you replace them with genuine products.
      </p>
      <Button
        className="mt-4"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await importShowcaseCatalogue();
            await onDone();
          } catch (e) {
            setNote(msg(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Importing…" : "Import showcase catalogue"}
      </Button>
      {note && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {note}
        </p>
      )}
    </div>
  );
}

function ProductEditor({
  product,
  data,
  onSaved,
}: {
  product: P | null;
  data: Data;
  onSaved: (id: string) => Promise<void>;
}) {
  const [form, setForm] = useState({
    title: product?.title ?? "",
    short: product?.short ?? "",
    description: product?.description ?? "",
    variation: product?.variation ?? "",
    materials: (product?.materials ?? []).join(", "),
    dimensions: product?.dimensions ?? "",
    colours: product?.colours ?? "",
    collection: product?.collection ?? data.collections[0]?.slug ?? "",
    artisanId: product?.artisanId ?? data.artisans.find((a) => a.status === "approved")?.id ?? "",
    featured: product?.featured ?? false,
    unique: product?.unique ?? false,
  });
  const pv = (v: number | null | undefined) => (v ? String(v) : "");
  const [parcel, setParcel] = useState({
    weightG: pv(product?.parcel.weightG),
    lengthCm: pv(product?.parcel.lengthCm),
    widthCm: pv(product?.parcel.widthCm),
    heightCm: pv(product?.parcel.heightCm),
  });
  const [retail, setRetail] = useState(
    product?.retailMinor ? (product.retailMinor / 100).toFixed(2) : "",
  );
  const [wholesale, setWholesale] = useState(
    product?.wholesaleMinor ? (product.wholesaleMinor / 100).toFixed(2) : "",
  );
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const run = async (work: () => Promise<unknown>, done: string, reloadId?: string) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await work();
      setNote(done);
      await onSaved(reloadId ?? (typeof r === "string" ? r : (product?.id ?? "")));
    } catch (e) {
      setNote(msg(e));
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    run(
      () =>
        saveCatalogueProduct({
          data: {
            ...(product ? { id: product.id } : {}),
            ...form,
            materials: form.materials
              .split(",")
              .map((m) => m.trim())
              .filter(Boolean),
            parcel: {
              weightG: Number(parcel.weightG) || 0,
              lengthCm: Number(parcel.lengthCm) || 0,
              widthCm: Number(parcel.widthCm) || 0,
              heightCm: Number(parcel.heightCm) || 0,
            },
          },
        }),
      "Saved.",
    );
  const upload = async (file: File | undefined) => {
    if (!file || !product) return;
    if (file.size > 4 * 1024 * 1024) {
      setNote("Photos must be smaller than 4 MB.");
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    await run(
      () => addCatalogueImage({ data: { id: product.id, base64 } }),
      "Photo added.",
      product.id,
    );
  };
  return (
    <div className="space-y-6 rounded-lg border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-medium">{product ? product.title : "New product"}</h3>
        {product && (
          <span className="text-xs text-muted-foreground">
            SKU {product.sku} · {product.status}
            {product.mode === "demo" ? " · showcase example" : ""} · stock {product.available}
          </span>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="t">Title</Label>
          <Input id="t" value={form.title} onChange={set("title")} maxLength={180} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="s">Short summary</Label>
          <Input id="s" value={form.short} onChange={set("short")} maxLength={500} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="d">Description</Label>
          <Textarea
            id="d"
            rows={5}
            value={form.description}
            onChange={set("description")}
            maxLength={5000}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="v">What makes each piece different</Label>
          <Textarea
            id="v"
            rows={2}
            value={form.variation}
            onChange={set("variation")}
            maxLength={2000}
          />
        </div>
        <div>
          <Label htmlFor="m">Materials (comma separated)</Label>
          <Input id="m" value={form.materials} onChange={set("materials")} />
        </div>
        <div>
          <Label htmlFor="dim">Dimensions</Label>
          <Input id="dim" value={form.dimensions} onChange={set("dimensions")} />
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium">Packed for delivery</legend>
          <p className="text-xs text-muted-foreground">
            Weight and size of the piece once packed. Used to work out the delivery charge; a piece
            without these cannot be ordered online.
          </p>
          <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["weightG", "Weight (g)"],
                ["lengthCm", "Length (cm)"],
                ["widthCm", "Width (cm)"],
                ["heightCm", "Height (cm)"],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <Label htmlFor={`parcel-${k}`}>{label}</Label>
                <Input
                  id={`parcel-${k}`}
                  type="number"
                  min={0}
                  step={k === "weightG" ? 1 : 0.1}
                  inputMode="decimal"
                  value={parcel[k]}
                  onChange={(e) => setParcel({ ...parcel, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="col">Colours</Label>
          <Input id="col" value={form.colours} onChange={set("colours")} />
        </div>
        <div>
          <Label htmlFor="c">Collection</Label>
          <select
            id="c"
            className="w-full rounded-md border bg-background px-3 py-2"
            value={form.collection}
            onChange={set("collection")}
          >
            {data.collections.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="a">Supplier</Label>
          <select
            id="a"
            className="w-full rounded-md border bg-background px-3 py-2"
            value={form.artisanId}
            onChange={set("artisanId")}
            disabled={!!product}
          >
            {data.artisans.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.mode === "demo" ? " (showcase)" : ""}
                {a.status !== "approved" ? ` — ${a.status}` : ""}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
          />{" "}
          Featured on homepage
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.unique}
            onChange={(e) => setForm((f) => ({ ...f, unique: e.target.checked }))}
          />{" "}
          One-of-a-kind piece
        </label>
      </div>
      <Button disabled={busy} onClick={save}>
        {product ? "Save changes" : "Create product (as draft)"}
      </Button>

      {product && (
        <>
          <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="rp">Retail price (GBP, incl. any VAT)</Label>
              <div className="flex gap-2">
                <Input
                  id="rp"
                  inputMode="decimal"
                  value={retail}
                  onChange={(e) => setRetail(e.target.value)}
                  placeholder="0.00"
                />
                <Button
                  variant="outline"
                  disabled={busy || !(toMinor(retail) > 0)}
                  onClick={() =>
                    run(
                      () =>
                        setCataloguePrice({
                          data: { id: product.id, channel: "retail", amountMinor: toMinor(retail) },
                        }),
                      "Retail price updated.",
                    )
                  }
                >
                  Set
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Current: {gbp(product.retailMinor)}. Older prices are kept in history.
              </p>
            </div>
            <div>
              <Label htmlFor="wp">Wholesale price (GBP)</Label>
              <div className="flex gap-2">
                <Input
                  id="wp"
                  inputMode="decimal"
                  value={wholesale}
                  onChange={(e) => setWholesale(e.target.value)}
                  placeholder="0.00"
                />
                <Button
                  variant="outline"
                  disabled={busy || !(toMinor(wholesale) > 0)}
                  onClick={() =>
                    run(
                      () =>
                        setCataloguePrice({
                          data: {
                            id: product.id,
                            channel: "wholesale",
                            amountMinor: toMinor(wholesale),
                          },
                        }),
                      "Wholesale price updated.",
                    )
                  }
                >
                  Set
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Current: {gbp(product.wholesaleMinor)}. Only approved trade accounts see this.
              </p>
            </div>
          </div>
          <div className="border-t pt-5">
            <h4 className="font-medium">Photos</h4>
            <div className="mt-3 flex flex-wrap gap-3">
              {product.images.map((m, i) => (
                <figure key={m.id} className="w-28">
                  <img
                    src={m.url}
                    alt={`${product.title} photo ${i + 1}`}
                    className="h-28 w-28 rounded border object-cover"
                  />
                  <button
                    className="mt-1 text-xs text-destructive underline"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => removeCatalogueImage({ data: { id: product.id, mediaId: m.id } }),
                        "Photo removed.",
                      )
                    }
                  >
                    Remove
                  </button>
                </figure>
              ))}
            </div>
            <Label htmlFor="up" className="mt-3 block">
              Add a photo (JPEG, PNG or WebP, under 4 MB)
            </Label>
            <Input
              id="up"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2 border-t pt-5">
            {product.status !== "published" && (
              <Button
                disabled={busy}
                onClick={() =>
                  run(
                    () =>
                      setCatalogueProductStatus({ data: { id: product.id, status: "published" } }),
                    "Published to the website.",
                  )
                }
              >
                Publish
              </Button>
            )}
            {product.status === "published" && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(
                    () =>
                      setCatalogueProductStatus({
                        data: { id: product.id, status: "unpublished" },
                      }),
                    "Removed from the website.",
                  )
                }
              >
                Unpublish
              </Button>
            )}
            {product.status !== "archived" && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  run(
                    () =>
                      setCatalogueProductStatus({ data: { id: product.id, status: "archived" } }),
                    "Archived.",
                  )
                }
              >
                Archive
              </Button>
            )}
          </div>
        </>
      )}
      {note && (
        <p role="status" className="text-sm text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  );
}

function Collections({ data, onChanged }: { data: Data; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState<string | null>(null);
  const c = data.collections.find((x) => x.slug === open);
  const [form, setForm] = useState({
    title: "",
    introduction: "",
    description: "",
    status: "published",
  });
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (c)
      setForm({
        title: c.title,
        introduction: c.introduction,
        description: c.description,
        status: c.status,
      });
  }, [c]);
  return (
    <div className="rounded-lg border bg-card p-3">
      <h4 className="text-sm font-medium">Collections</h4>
      <select
        className="mt-2 w-full rounded-md border bg-background px-2 py-1 text-sm"
        value={open ?? ""}
        onChange={(e) => setOpen(e.target.value || null)}
        aria-label="Edit collection"
      >
        <option value="">Edit a collection…</option>
        {data.collections.map((x) => (
          <option key={x.slug} value={x.slug}>
            {x.title} ({x.status})
          </option>
        ))}
      </select>
      {c && (
        <div className="mt-3 space-y-2">
          <Input
            aria-label="Collection title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            aria-label="Collection introduction"
            value={form.introduction}
            onChange={(e) => setForm({ ...form, introduction: e.target.value })}
          />
          <Textarea
            aria-label="Collection description"
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <select
            aria-label="Collection status"
            className="w-full rounded-md border bg-background px-2 py-1 text-sm"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            {["published", "upcoming", "draft", "archived"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <Button
            size="sm"
            onClick={async () => {
              try {
                await saveCatalogueCollection({ data: { slug: c.slug, ...form } });
                setNote("Saved.");
                await onChanged();
              } catch (e) {
                setNote(msg(e));
              }
            }}
          >
            Save collection
          </Button>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
      )}
    </div>
  );
}
