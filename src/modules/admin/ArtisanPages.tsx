import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getArtisanPages, saveArtisanPage, setArtisanPhoto } from "@/server/api";

type Data = Awaited<ReturnType<typeof getArtisanPages>>;
type Artisan = Data["artisans"][number];
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium" });

/** Super Admin → Artisan pages: the owner writes, illustrates and publishes every artisan's public page. */
export function ArtisanPages() {
  const [data, setData] = useState<Data | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setData(await getArtisanPages());
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  if (!data)
    return (
      <p role={error ? "alert" : "status"} className="text-sm text-muted-foreground">
        {error ?? "Loading artisan pages…"}
      </p>
    );
  const artisan = data.artisans.find((a) => a.id === selected);
  return (
    <div className="space-y-5">
      <p className="max-w-3xl text-sm text-muted-foreground">
        Each artisan has their own page with their photo, story and products. Only you can write,
        change or publish these pages. Artisans can't edit them.
      </p>
      {!data.ready && (
        <p
          role="alert"
          className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
        >
          To edit these pages, first install database update 016 in System.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <ul className="max-h-[70vh] divide-y self-start overflow-auto rounded-lg border bg-card">
          {data.artisans.length === 0 && (
            <li className="p-3 text-sm text-muted-foreground">No artisans yet.</li>
          )}
          {data.artisans.map((a) => (
            <li key={a.id}>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-muted ${selected === a.id ? "bg-muted" : ""}`}
                aria-current={selected === a.id ? "true" : undefined}
                onClick={() => setSelected(a.id)}
              >
                <span className="block font-medium">
                  {a.page.title || a.name}
                  {a.mode === "demo" ? " (example)" : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  {a.visible ? "On the website" : "Not on the website"} · {a.products}{" "}
                  {a.products === 1 ? "product" : "products"}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {artisan ? (
          <PageForm key={artisan.id} artisan={artisan} ready={data.ready} reload={load} />
        ) : (
          <p className="text-sm text-muted-foreground">Choose an artisan to edit their page.</p>
        )}
      </div>
    </div>
  );
}

function PageForm({
  artisan: a,
  ready,
  reload,
}: {
  artisan: Artisan;
  ready: boolean;
  reload: () => Promise<void>;
}) {
  const [f, setF] = useState({ ...a.page, consent: a.consentAt !== null });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const real = a.mode === "verified";
  const saved = a.page.version > 0;
  const live = a.page.status === "published";
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNote(null);
    try {
      await work();
      await reload();
      setNote({ ok: true, text: done });
    } catch (e) {
      setNote({ ok: false, text: errText(e) });
    } finally {
      setBusy(false);
    }
  };
  const save = (publish: boolean, done: string) =>
    run(
      () =>
        saveArtisanPage({
          data: {
            id: a.id,
            version: a.page.version,
            title: f.title,
            craft: f.craft,
            region: f.region,
            about: f.about,
            makes: f.makes,
            madeIn: f.madeIn,
            consent: f.consent,
            consentNote: f.consentNote,
            publish,
          },
        }),
      done,
    );
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024)
      return setNote({ ok: false, text: "Choose a picture smaller than 4 MB." });
    const base64 = await new Promise<string>((ok, bad) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(",")[1] ?? "");
      r.onerror = () => bad(new Error("Could not read the file."));
      r.readAsDataURL(file);
    });
    await run(() => setArtisanPhoto({ data: { id: a.id, base64 } }), "Photo added.");
  };
  const canPhoto = ready && saved && (!real || a.consentAt !== null);
  return (
    <form
      className="space-y-5 rounded-lg border bg-card p-4 md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save(true, "Published. The website updates within about 15 seconds.");
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-medium">{a.page.title || a.name}</h3>
          <p className="text-sm text-muted-foreground">
            {a.visible
              ? "This page is on the website."
              : real && a.account !== "approved"
                ? "Not on the website. Approve this artisan in Suppliers & agreements first."
                : "Not on the website."}
          </p>
        </div>
        {a.visible && a.slug && (
          <a
            href={`/artisans/${a.slug}`}
            target="_blank"
            rel="noopener"
            className="text-sm font-medium underline underline-offset-4"
          >
            Open the page
          </a>
        )}
      </div>
      {note && (
        <p
          role={note.ok ? "status" : "alert"}
          className={
            "rounded-md border p-3 text-sm " +
            (note.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900")
          }
        >
          {note.text}
        </p>
      )}
      <fieldset disabled={busy || !ready} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="ap-title">Name on the page</Label>
            <Input id="ap-title" required maxLength={180} value={f.title} onChange={set("title")} />
          </div>
          <div>
            <Label htmlFor="ap-craft">Craft</Label>
            <Input id="ap-craft" maxLength={120} value={f.craft} onChange={set("craft")} />
          </div>
          <div>
            <Label htmlFor="ap-region">Region</Label>
            <Input id="ap-region" maxLength={180} value={f.region} onChange={set("region")} />
          </div>
        </div>
        <div>
          <Label htmlFor="ap-about">About them</Label>
          <Textarea
            id="ap-about"
            rows={6}
            maxLength={4000}
            value={f.about}
            onChange={set("about")}
            aria-describedby="ap-about-hint"
          />
          <p id="ap-about-hint" className="mt-1 text-xs text-muted-foreground">
            Who they are, how they learned their craft and how they work. Use only what the artisan
            has told you.
          </p>
          {a.theirWords && (
            <details className="mt-2 rounded-md border p-3 text-sm">
              <summary className="cursor-pointer font-medium">What they wrote themselves</summary>
              <p className="mt-2 whitespace-pre-line text-muted-foreground">{a.theirWords}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setF((x) => ({ ...x, about: a.theirWords }))}
              >
                Use this text
              </Button>
            </details>
          )}
        </div>
        <div>
          <Label htmlFor="ap-makes">What they make</Label>
          <Textarea
            id="ap-makes"
            rows={3}
            maxLength={2000}
            value={f.makes}
            onChange={set("makes")}
          />
        </div>
        <div>
          <Label htmlFor="ap-made">Where their pieces are made</Label>
          <Input
            id="ap-made"
            maxLength={120}
            value={f.madeIn}
            onChange={set("madeIn")}
            placeholder="For example: Glasgow"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Shown as “Handmade in …” on their page and on every one of their products. It must be
            where the pieces are really made, not where the artisan is from.
          </p>
        </div>
        {real && (
          <div className="rounded-md border p-4">
            <label className="flex items-start gap-3 text-sm font-medium">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4"
                checked={f.consent}
                onChange={(e) => setF((x) => ({ ...x, consent: e.target.checked }))}
              />
              <span>
                The artisan has agreed to their name, story and photo being on the website
                {a.consentAt && (
                  <span className="block font-normal text-muted-foreground">
                    Recorded {day(a.consentAt)}
                  </span>
                )}
              </span>
            </label>
            <div className="mt-3">
              <Label htmlFor="ap-consent">How and when they agreed</Label>
              <Input
                id="ap-consent"
                maxLength={500}
                value={f.consentNote}
                onChange={set("consentNote")}
                placeholder="For example: signed form, 5 January 2027"
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              If they change their mind, untick this and choose Take off the website. Their name,
              story and photo disappear.
            </p>
          </div>
        )}
        <div>
          <p className="text-sm font-medium">Photo</p>
          {a.page.photo && (!real || a.consentAt) && (
            <img
              src={a.page.photo}
              alt={`Current photo for ${a.page.title}`}
              className="mt-2 aspect-[4/3] w-56 rounded-md object-cover"
            />
          )}
          {canPhoto ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose a photo"
                className="max-w-xs"
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {a.page.ownPhoto && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void run(
                      () => setArtisanPhoto({ data: { id: a.id, base64: null } }),
                      "Photo removed.",
                    )
                  }
                >
                  Remove photo
                </Button>
              )}
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {real
                ? "Record their permission and save the page, then add a photo."
                : "Save the page once, then add a photo."}
            </p>
          )}
          {canPhoto && (
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG or WebP under 4 MB. If the page is live, a new photo shows straight away.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3 border-t pt-4">
          <Button type="submit">{live ? "Save changes to the website" : "Publish page"}</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void save(
                false,
                live ? "Taken off the website." : "Draft saved. Visitors can't see it.",
              )
            }
          >
            {live ? "Take off the website" : "Save draft"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
