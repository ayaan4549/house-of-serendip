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
  createCatalogueCollection,
  moveCatalogueCollection,
  setCatalogueCollectionImage,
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
                {collectionLabel(data.collections, c)}
                {c.status === "archived" ? " (archived)" : ""}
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

type Col = Data["collections"][number];
/** Collections in tree order (parents first, children indented under them). */
function collectionTree(cols: readonly Col[]): { c: Col; depth: number }[] {
  const out: { c: Col; depth: number }[] = [];
  const slugs = new Set(cols.map((c) => c.slug));
  const walk = (parent: string | null, depth: number) => {
    for (const c of cols.filter((x) =>
      parent ? x.parentSlug === parent : !x.parentSlug || !slugs.has(x.parentSlug),
    )) {
      out.push({ c, depth });
      walk(c.slug, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}
const collectionLabel = (cols: readonly Col[], c: Col): string => {
  const parent = c.parentSlug ? cols.find((x) => x.slug === c.parentSlug) : undefined;
  return parent ? `${collectionLabel(cols, parent)} › ${c.title}` : c.title;
};
const STATUS_HELP: Record<string, string> = {
  published: "Published — shown in the shop",
  upcoming: "Coming soon — shown, products hidden",
  draft: "Draft — hidden",
  archived: "Archived — hidden",
};

function Collections({ data, onChanged }: { data: Data; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const tree = collectionTree(data.collections);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await work();
      setNote(done);
      await onChanged();
      return true;
    } catch (e) {
      setNote(msg(e));
      return false;
    }
  };
  const move = (slug: string, direction: "up" | "down") =>
    run(() => moveCatalogueCollection({ data: { slug, direction } }), "Moved.");
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-medium">Collections ({data.collections.length})</h4>
        <Button size="sm" variant="outline" onClick={() => setAdding(!adding)}>
          {adding ? "Close" : "New collection"}
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Any number of collections and subcollections. Several artisans can supply the same
        collection; each product keeps its own price, stock and earnings.
      </p>
      {adding && (
        <CollectionForm
          cols={data.collections}
          onSave={async (f) => {
            if (await run(() => createCatalogueCollection({ data: f }), "Collection created."))
              setAdding(false);
          }}
        />
      )}
      {note && (
        <p role="status" className="mt-2 text-xs">
          {note}
        </p>
      )}
      <ul className="mt-2 divide-y text-sm">
        {tree.map(({ c, depth }) => (
          <li key={c.slug} className="py-1.5" style={{ paddingLeft: `${depth * 14}px` }}>
            <div className="flex flex-wrap items-center gap-1">
              <button
                className="flex-1 text-left underline-offset-2 hover:underline"
                onClick={() => setOpen(open === c.slug ? null : c.slug)}
              >
                {depth > 0 ? "↳ " : ""}
                {c.title}
              </button>
              <span className="text-xs text-muted-foreground">
                {c.status} · {c.products} products · {c.artisans} artisans
              </span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Move ${c.title} up`}
                onClick={() => move(c.slug, "up")}
              >
                ↑
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Move ${c.title} down`}
                onClick={() => move(c.slug, "down")}
              >
                ↓
              </Button>
            </div>
            {open === c.slug && (
              <div className="mt-2 space-y-2 rounded border p-2">
                <CollectionForm
                  cols={data.collections}
                  editing={c}
                  onSave={(f) =>
                    void run(
                      () =>
                        saveCatalogueCollection({
                          data: {
                            slug: c.slug,
                            title: f.title,
                            introduction: f.introduction,
                            description: f.description,
                            status: f.status,
                            parentSlug: f.parentSlug,
                          },
                        }),
                      "Saved.",
                    )
                  }
                />
                <label className="block text-xs">
                  Cover picture (JPEG, PNG or WebP, under 4 MB)
                  {c.image && (
                    <img src={c.image} alt="" className="mt-1 h-16 rounded object-cover" />
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="mt-1 block"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const base64 = await new Promise<string>((ok, bad) => {
                        const r = new FileReader();
                        r.onload = () => ok(String(r.result).split(",")[1] ?? "");
                        r.onerror = () => bad(new Error("The picture could not be read."));
                        r.readAsDataURL(file);
                      });
                      await run(
                        () => setCatalogueCollectionImage({ data: { slug: c.slug, base64 } }),
                        "Cover picture saved.",
                      );
                    }}
                  />
                </label>
                <a
                  className="text-xs underline"
                  href={`/collections/${c.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on the website
                </a>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

type CollectionFormValues = {
  title: string;
  slug: string;
  introduction: string;
  description: string;
  status: string;
  parentSlug: string;
};

function CollectionForm({
  cols,
  editing,
  onSave,
}: {
  cols: readonly Col[];
  editing?: Col;
  onSave: (f: CollectionFormValues) => void;
}) {
  const [f, setF] = useState<CollectionFormValues>({
    title: editing?.title ?? "",
    slug: "",
    introduction: editing?.introduction ?? "",
    description: editing?.description ?? "",
    status: editing?.status ?? "draft",
    parentSlug: editing?.parentSlug ?? "",
  });
  return (
    <div className="mt-2 space-y-2">
      <Input
        aria-label="Collection title"
        placeholder="Title, e.g. Coconut Shell Crafts"
        value={f.title}
        onChange={(e) => setF({ ...f, title: e.target.value })}
      />
      {!editing && (
        <Input
          aria-label="Web address"
          placeholder="Web address (optional; made from the title)"
          value={f.slug}
          onChange={(e) => setF({ ...f, slug: e.target.value })}
        />
      )}
      <Input
        aria-label="Collection introduction"
        placeholder="Short introduction"
        value={f.introduction}
        onChange={(e) => setF({ ...f, introduction: e.target.value })}
      />
      <Textarea
        aria-label="Collection description"
        placeholder="Description (also used for search engines)"
        rows={3}
        value={f.description}
        onChange={(e) => setF({ ...f, description: e.target.value })}
      />
      <select
        aria-label="Parent collection"
        className="w-full rounded-md border bg-background px-2 py-1 text-sm"
        value={f.parentSlug}
        onChange={(e) => setF({ ...f, parentSlug: e.target.value })}
      >
        <option value="">Top level (no parent)</option>
        {cols
          .filter((x) => x.slug !== editing?.slug)
          .map((x) => (
            <option key={x.slug} value={x.slug}>
              Inside: {collectionLabel(cols, x)}
            </option>
          ))}
      </select>
      <select
        aria-label="Collection status"
        className="w-full rounded-md border bg-background px-2 py-1 text-sm"
        value={f.status}
        onChange={(e) => setF({ ...f, status: e.target.value })}
      >
        {["published", "upcoming", "draft", "archived"].map((st) => (
          <option key={st} value={st}>
            {STATUS_HELP[st]}
          </option>
        ))}
      </select>
      <Button size="sm" onClick={() => onSave(f)}>
        {editing ? "Save collection" : "Create collection"}
      </Button>
    </div>
  );
}
