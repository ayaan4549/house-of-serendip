import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Camera, ImagePlus, ArrowUp, Trash2, Check, X } from "lucide-react";
import { useRetail } from "@/modules/commerce/RetailProvider";
import type { StaffRole, Submission } from "@/modules/admin/model";
import { crafts, type Craft, type Details } from "@/modules/artisan/portal";
import { translate, statusText, type CopyKey } from "@/modules/artisan/portal-copy";
import type { ArtisanLocale } from "@/modules/artisan/locales";
import type { Currency } from "@/modules/commerce/model";
import { MAX_ASSETS, manageMedia, sampleMedia, submitWithMedia } from "./media";
import { localMedia, releaseMedia } from "./local-files";
import { mediaSlug } from "./catalogue";
import type { MediaAsset, MediaDraft, MediaPurpose } from "./types";

const field = "min-h-11 w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm";
const btn =
  "inline-flex items-center justify-center gap-2 min-h-10 rounded-md border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50";
const primary = btn + " bg-primary text-primary-foreground hover:bg-primary/90";
const words = {
  files: ["Test photos and videos", "පරීක්ෂණ ඡායාරූප සහ වීඩියෝ", "சோதனை படங்கள் மற்றும் காணொளிகள்"],
  local: [
    "Test files only. Stay in this browser, disappear on refresh. Do not select genuine or personal media.",
    "පරීක්ෂණ ගොනු පමණි. මෙම බ්‍රවුසරයේ පමණක් පවතී; නැවත පූරණයේදී මැකේ. සැබෑ හෝ පෞද්ගලික ඡායාරූප තෝරන්න එපා.",
    "சோதனை கோப்புகள் மட்டும். இந்த உலாவியில் மட்டுமே இருக்கும்; மீளேற்றத்தில் நீங்கும். உண்மையான அல்லது தனிப்பட்ட ஊடகங்களை தேர்ந்தெடுக்க வேண்டாம்.",
  ],
  sample: [
    "Add illustrative sample photo",
    "ආදර්ශ ඡායාරූපයක් එක් කරන්න",
    "மாதிரி படத்தைச் சேர்க்கவும்",
  ],
  consent: [
    "I confirm permission to use these test images and videos in this demonstration.",
    "මෙම ආදර්ශ ඡායාරූප සහ වීඩියෝ භාවිතයට අවසර ඇති බව තහවුරු කරමි.",
    "இந்த மாதிரி படங்கள் மற்றும் காணொளிகளை பயன்படுத்த அனுமதி உள்ளதை உறுதிப்படுத்துகிறேன்.",
  ],
  purpose: ["Media purpose", "මාධ්‍ය අරමුණ", "ஊடகத்தின் நோக்கம்"],
  product: ["Main product photo", "ප්‍රධාන නිෂ්පාදන ඡායාරූපය", "முதன்மை தயாரிப்பு படம்"],
  detail: ["Craft detail", "ශිල්ප විස්තරය", "கைவினை விவரம்"],
  lifestyle: ["Lifestyle photo", "භාවිතය දැක්වෙන ඡායාරූපය", "பயன்பாட்டு படம்"],
  artisan: ["Artisan photo", "ශිල්පියාගේ ඡායාරූපය", "கைவினைஞர் படம்"],
  "craft-video": ["Craft video", "ශිල්ප වීඩියෝව", "கைவினை காணொளி"],
  receipt: ["Glasgow receipt photo", "ග්ලාස්ගෝ ලැබීම් ඡායාරූපය", "கிளாஸ்கோ வரவு படம்"],
  limits: [
    "JPEG, PNG, WebP ≤ 6 MB; MP4/WebM ≤ 12 MB and 60 seconds. Up to 8 files per product.",
    "JPEG, PNG, WebP ≤ 6 MB; MP4/WebM ≤ 12 MB සහ තත්පර 60. නිෂ්පාදනයකට ගොනු 8 දක්වා.",
    "JPEG, PNG, WebP ≤ 6 MB; MP4/WebM ≤ 12 MB மற்றும் 60 வினாடிகள். தயாரிப்புக்கு 8 கோப்புகள் வரை.",
  ],
  choose: ["Choose test files", "පරීක්ෂණ ගොනු තෝරන්න", "சோதனை கோப்புகளை தேர்வு செய்க"],
  remove: ["Remove", "ඉවත් කරන්න", "அகற்று"],
  processing: ["Preparing local preview…", "පෙරදසුන සකසමින්…", "முன்னோட்டம் தயாராகிறது…"],
  invalid: [
    "Check file type, size, duration, product details and consent.",
    "ගොනු වර්ගය, ප්‍රමාණය, කාලය, විස්තර සහ අවසරය පරීක්ෂා කරන්න.",
    "கோப்பு வகை, அளவு, நேரம், விவரங்கள் மற்றும் சம்மதத்தை சரிபார்க்கவும்.",
  ],
  added: [
    "Media saved in this demonstration.",
    "මාධ්‍ය ආදර්ශයේ සුරැකිණි.",
    "ஊடகம் மாதிரியில் சேமிக்கப்பட்டது.",
  ],
  fill: [
    "Fill sample product details",
    "ආදර්ශ නිෂ්පාදන විස්තර පුරවන්න",
    "மாதிரி தயாரிப்பு விவரங்களை நிரப்பவும்",
  ],
  add: ["Submit test media", "පරීක්ෂණ මාධ්‍ය යවන්න", "சோதனை ஊடகத்தை சமர்ப்பிக்கவும்"],
  media: ["Product media", "නිෂ්පාදන මාධ්‍ය", "தயாரிப்பு ஊடகம்"],
  review: ["Awaiting review", "සමාලෝචනයට බලා සිටී", "மதிப்பாய்வு நிலுவை"],
  approved: ["Approved", "අනුමත", "அனுமதிக்கப்பட்டது"],
  rejected: ["Rejected", "ප්‍රතික්ෂේපිත", "நிராகரிக்கப்பட்டது"],
  noFiles: [
    "No test media attached.",
    "පරීක්ෂණ මාධ්‍ය එක් කර නැත.",
    "சோதனை ஊடகம் இணைக்கப்படவில்லை.",
  ],
  readonly: [
    "Published media must be withdrawn by the administrator before editing.",
    "සංස්කරණය කිරීමට පෙර පරිපාලක විසින් ප්‍රකාශනය ඉවත් කළ යුතුය.",
    "திருத்துவதற்கு முன் நிர்வாகி வெளியீட்டை திரும்பப் பெற வேண்டும்.",
  ],
} as const;
const word = (lang: ArtisanLocale, k: keyof typeof words) =>
  words[k][lang === "si" ? 1 : lang === "ta" ? 2 : 0];
function MediaPreview({ asset }: { asset: MediaDraft }) {
  return asset.kind === "video" ? (
    <video
      controls
      preload="metadata"
      src={asset.src}
      className="aspect-video w-full rounded-lg bg-secondary"
    />
  ) : (
    <img
      src={asset.src}
      alt={asset.label}
      className="aspect-square w-full rounded-lg object-contain bg-secondary"
      loading="lazy"
    />
  );
}
function MediaPicker({
  lang,
  category,
  drafts,
  setDrafts,
  limit,
  lotId,
  onBusy,
}: {
  lang: ArtisanLocale;
  category: string;
  drafts: MediaDraft[];
  setDrafts: (a: MediaDraft[]) => void;
  limit: number;
  lotId?: string | undefined;
  onBusy: (v: boolean) => void;
}) {
  const [purpose, setPurpose] = useState<MediaPurpose>(lotId ? "receipt" : "product"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const t = (k: keyof typeof words) => word(lang, k);
  const available = limit - drafts.length;
  const actualPurpose = lotId ? "receipt" : purpose;
  async function select(files: FileList | null) {
    if (!files?.length || busy) return;
    if (files.length > available) {
      setError(true);
      return;
    }
    setBusy(true);
    onBusy(true);
    setError(false);
    const prepared: MediaDraft[] = [];
    try {
      for (const file of Array.from(files))
        prepared.push(await localMedia(file, actualPurpose, lotId));
      if (!alive.current) {
        releaseMedia(prepared);
        return;
      }
      setDrafts([...drafts, ...prepared]);
    } catch {
      releaseMedia(prepared);
      if (alive.current) setError(true);
    } finally {
      if (alive.current) {
        setBusy(false);
        onBusy(false);
      }
    }
  }
  return (
    <div className="space-y-3 rounded-xl border bg-secondary/20 p-3 sm:p-4">
      <div className="flex items-center gap-2 font-semibold">
        <Camera size={18} />
        {t("files")}
      </div>
      <p className="text-sm text-muted-foreground">{t("local")}</p>
      <p className="text-xs text-muted-foreground">{t("limits")}</p>
      <label className="grid gap-1 text-sm font-medium">
        {t("purpose")}
        <select
          value={actualPurpose}
          disabled={!!lotId || busy}
          onChange={(e) => setPurpose(e.target.value as MediaPurpose)}
          className={field}
        >
          {(lotId ? ["receipt"] : ["product", "detail", "lifestyle", "artisan", "craft-video"]).map(
            (k) => (
              <option key={k} value={k}>
                {t(k as MediaPurpose)}
              </option>
            ),
          )}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">
        {t("choose")}
        <input
          type="file"
          multiple
          disabled={busy || available <= 0}
          accept={
            actualPurpose === "craft-video"
              ? "video/mp4,video/webm"
              : "image/jpeg,image/png,image/webp"
          }
          className={field}
          onChange={(e) => {
            void select(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <button
        type="button"
        className={btn}
        disabled={
          busy ||
          available <= 0 ||
          actualPurpose === "craft-video" ||
          category === "hand-painted-art"
        }
        onClick={() =>
          setDrafts([
            ...drafts,
            { ...sampleMedia(category), purpose: actualPurpose, ...(lotId ? { lotId } : {}) },
          ])
        }
      >
        <ImagePlus size={17} />
        {t("sample")}
      </button>
      {busy && <p role="status">{t("processing")}</p>}
      {error && (
        <p role="alert" className="text-red-800 text-sm">
          {t("invalid")}
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {drafts.map((a, i) => (
          <div key={i} className="rounded-lg border bg-card p-2 space-y-2">
            <MediaPreview asset={a} />
            <p className="text-xs break-words">{t(a.purpose)}</p>
            <button
              type="button"
              className={btn + " w-full"}
              disabled={busy}
              onClick={() => {
                releaseMedia([a]);
                setDrafts(drafts.filter((_, j) => j !== i));
              }}
            >
              <Trash2 size={14} />
              {t("remove")}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
function useDrafts() {
  const [drafts, write] = useState<MediaDraft[]>([]),
    latest = useRef<MediaDraft[]>([]);
  function setDrafts(a: MediaDraft[]) {
    latest.current = a;
    write(a);
  }
  useEffect(() => () => releaseMedia(latest.current), []);
  return { drafts, setDrafts };
}
const blank = {
  name: "",
  description: "",
  materials: "",
  colours: "",
  dimensions: "",
  variation: "",
  origin: "",
  story: "",
};
const keys = [
  "description",
  "materials",
  "colours",
  "dimensions",
  "variation",
  "origin",
  "story",
] as const;
const example = {
  name: "Demo artisan collection piece",
  description: "Illustrative handmade product for the media approval workflow.",
  materials: "Cotton",
  colours: "Indigo, natural cream",
  dimensions: "30 × 40 cm (example)",
  variation: "Illustrative variations between handmade pieces",
  origin: "Demo district, Sri Lanka",
  story: "Demonstration story only; not a verified artisan biography.",
};
export function ProductMediaForm({
  lang = "en",
  supplierId,
  role,
}: {
  lang?: ArtisanLocale;
  supplierId?: string;
  role: StaffRole;
}) {
  const { state, update } = useRetail(),
    { drafts, setDrafts } = useDrafts();
  const [selected, setSelected] = useState(
    supplierId ?? state.workspace.suppliers.find((s) => s.status === "approved")?.id ?? "",
  );
  const [craft, setCraft] = useState<Craft>("batik"),
    [form, setForm] = useState(blank),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const t = (k: CopyKey) => translate(lang, k),
    m = (k: keyof typeof words) => word(lang, k);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const v = String(f.get("minimum") ?? "");
      update((s) =>
        submitWithMedia(
          s,
          role,
          supplierId ?? selected,
          {
            name: form.name,
            craft,
            quantity: Number(f.get("quantity")),
            minimum: {
              currency: String(f.get("currency")) as Currency,
              minor: /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN,
            },
            details: {
              ...form,
              edition: String(f.get("edition")) as Details["edition"],
              photo: true,
              video: false,
            },
          },
          drafts,
          f.has("consent"),
          new Date().toISOString(),
        ),
      );
      setDrafts([]);
      setForm(blank);
      e.currentTarget.reset();
      setMessage(t("success"));
    } catch (e) {
      setMessage((e as Error).message === "access" ? t("access") : m("invalid"));
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      {role === "admin" && (
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">
          Registered supplier (create on their behalf)
          <select className={field} value={selected} onChange={(e) => setSelected(e.target.value)}>
            {state.workspace.suppliers
              .filter((s) => ["approved", "pending"].includes(s.status))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.brand} · {s.id}
                </option>
              ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className={btn + " sm:col-span-2 justify-self-start"}
        onClick={() => setForm(example)}
      >
        {m("fill")}
      </button>
      <label className="grid gap-1 text-sm font-medium">
        {t("productName")}
        <input
          required
          maxLength={80}
          className={field}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        {t("craft")}
        <select className={field} value={craft} onChange={(e) => setCraft(e.target.value as Craft)}>
          {crafts.map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
      {keys.map((k) => (
        <label
          key={k}
          className={
            "grid gap-1 text-sm font-medium " +
            (k === "description" || k === "story" ? "sm:col-span-2" : "")
          }
        >
          {t(k)}
          <input
            required
            maxLength={400}
            className={field}
            value={form[k]}
            onChange={(e) => setForm({ ...form, [k]: e.target.value })}
          />
        </label>
      ))}
      <label className="grid gap-1 text-sm font-medium">
        {t("edition")}
        <select name="edition" className={field}>
          {(["standard", "original", "limited"] as const).map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">
        {t("quantity")}
        <input
          type="number"
          name="quantity"
          min={1}
          max={craft === "hand-painted-art" ? 1 : 100}
          defaultValue={1}
          required
          className={field}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        {t("minimum")}
        <input name="minimum" required inputMode="decimal" className={field} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        {t("currency")}
        <select name="currency" className={field}>
          <option>LKR</option>
          <option>GBP</option>
          <option>USD</option>
        </select>
      </label>
      <div className="sm:col-span-2">
        <MediaPicker
          lang={lang}
          category={craft}
          drafts={drafts}
          setDrafts={setDrafts}
          limit={MAX_ASSETS}
          onBusy={setBusy}
        />
      </div>
      <label className="text-sm flex gap-2 items-start sm:col-span-2">
        <input type="checkbox" name="consent" required className="mt-1" />
        {m("consent")}
      </label>
      <button disabled={busy || !drafts.some((a) => a.purpose === "product")} className={primary}>
        {t("submit")}
      </button>
      {message && (
        <p role="status" className="text-sm sm:col-span-2">
          {message}
        </p>
      )}
    </form>
  );
}
export function ProductMediaPanel({
  product,
  role,
  supplierId,
  lang = "en",
}: {
  product: Pick<Submission, "id" | "name" | "status"> & { media?: MediaAsset[] | undefined };
  role: StaffRole;
  supplierId: string;
  lang?: ArtisanLocale;
}) {
  const { state, update } = useRetail(),
    { drafts, setDrafts } = useDrafts();
  const [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState(""),
    [lot, setLot] = useState(""),
    [consent, setConsent] = useState(false);
  const p = state.workspace.submissions.find((p) => p.id === product.id);
  const a = product.media;
  if (!p || !a || (role !== "admin" && p.supplierId !== supplierId)) return null;
  const m = (k: keyof typeof words) => word(lang, k),
    admin = role === "admin",
    editable = p.status !== "published" && (admin || p.status === "review");
  const lots = admin
    ? state.workspace.operations.lots.filter((l) => l.productId === p.id && l.received > 0)
    : [];
  function run(cmd: Parameters<typeof manageMedia>[4]) {
    try {
      update((s) => manageMedia(s, role, supplierId, p!.id, cmd, new Date().toISOString()));
      setFeedback(m("added"));
      return true;
    } catch {
      setFeedback(m("invalid"));
      return false;
    }
  }
  const detail = state.portal.details[p.id];
  return (
    <section className="rounded-lg border p-3 space-y-3 mt-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h4 className="font-semibold">
          {m("media")} · {a.length}/{MAX_ASSETS}
        </h4>
        {admin && (
          <span className="text-xs">
            {p.source === "admin-assisted" ? "Admin-assisted submission" : "Supplier submission"}
          </span>
        )}
      </div>
      {!a.length && <p className="text-sm">{m("noFiles")}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {a.map((x) => (
          <article key={x.id} className="rounded-lg border p-2 space-y-2">
            <MediaPreview asset={x} />
            <p className="text-xs break-words">
              {m(x.purpose)} · {m(x.status)} {x.lotId ?? ""}
            </p>
            {admin && editable && x.purpose !== "receipt" && (
              <div className="flex flex-wrap gap-1">
                <button
                  className={btn}
                  type="button"
                  onClick={() => run({ kind: "moderate", id: x.id, status: "approved" })}
                  disabled={x.status === "approved"}
                >
                  <Check size={14} />
                  Approve
                </button>
                <button
                  className={btn}
                  type="button"
                  onClick={() => run({ kind: "moderate", id: x.id, status: "rejected" })}
                  disabled={x.status === "rejected"}
                >
                  <X size={14} />
                  Reject
                </button>
                {x.kind === "image" && x.purpose === "product" && x.status === "approved" && (
                  <button
                    className={btn}
                    type="button"
                    onClick={() => run({ kind: "first", id: x.id })}
                  >
                    <ArrowUp size={14} />
                    Main photo
                  </button>
                )}
              </div>
            )}
            {((editable && (admin || x.status === "review")) ||
              (admin && x.purpose === "receipt")) && (
              <button
                type="button"
                className={btn}
                onClick={() => run({ kind: "remove", id: x.id })}
              >
                {m("remove")}
              </button>
            )}
          </article>
        ))}
      </div>
      {p.status === "published" && <p className="text-sm">{m("readonly")}</p>}
      {admin && p.status === "published" && (
        <Link to="/shop/$slug" params={{ slug: mediaSlug(p.id) }} className="underline">
          View published demo product
        </Link>
      )}
      {admin && editable && detail && (
        <details className="border rounded p-3">
          <summary className="cursor-pointer font-medium">Edit public product details</summary>
          <form
            className="grid gap-2 mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run({
                kind: "details",
                name: String(f.get("name")),
                details: {
                  ...detail,
                  ...Object.fromEntries(keys.map((k) => [k, String(f.get(k))])),
                },
              });
            }}
          >
            <label className="grid text-sm">
              Product name
              <input name="name" className={field} required defaultValue={p.name} maxLength={80} />
            </label>
            {keys.map((k) => (
              <label key={k} className="grid text-sm capitalize">
                {k}
                <input
                  name={k}
                  required
                  maxLength={400}
                  defaultValue={detail[k]}
                  className={field}
                />
              </label>
            ))}
            <button className={primary}>Save product details</button>
          </form>
        </details>
      )}
      {admin && lots.length > 0 && (
        <label className="grid gap-1 text-sm">
          Glasgow receipt evidence (private to admin and supplier)
          <select
            className={field}
            value={lot}
            disabled={busy || drafts.length > 0}
            onChange={(e) => setLot(e.target.value)}
          >
            <option value="">Product media</option>
            {lots.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id} · {l.received} received
              </option>
            ))}
          </select>
        </label>
      )}
      {(editable || (admin && !!lot)) && a.length < MAX_ASSETS && (
        <>
          <MediaPicker
            key={lot || "product"}
            lang={lang}
            category={p.collection}
            drafts={drafts}
            setDrafts={setDrafts}
            limit={MAX_ASSETS - a.length}
            lotId={lot || undefined}
            onBusy={setBusy}
          />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            {m("consent")}
          </label>
          <button
            type="button"
            className={primary}
            disabled={busy || drafts.length === 0 || !consent}
            onClick={() => {
              if (run({ kind: "add", drafts })) {
                setDrafts([]);
                setConsent(false);
              }
            }}
          >
            {m("add")}
          </button>
        </>
      )}
      {feedback && (
        <p role="status" className="text-sm">
          {feedback}
        </p>
      )}
    </section>
  );
}
