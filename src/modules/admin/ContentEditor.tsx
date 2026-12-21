import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { listContent, publishContent, saveContentDraft, uploadSiteImage } from "@/server/api";
import { CONTENT_GROUPS, FIELDS, type ContentKey } from "@/modules/content/content-fields";

type Entry = Awaited<ReturnType<typeof listContent>>[number];

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";

export function ContentEditor() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setEntries(await listContent());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load content");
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
  if (!entries) return <p className="text-sm text-muted-foreground">Loading website content…</p>;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Edit any section, save it as a draft, then publish. Published text appears on the public
        website within about 15 seconds. Unpublishing returns a section to its original text.
        Optional items (contact details, company details, policies) stay hidden on the website until
        you publish them.
      </p>
      {CONTENT_GROUPS.map((group, gi) => {
        const rows = entries.filter((e) => e.key in group.fields);
        const waiting = rows.filter((e) => e.draft !== null && e.draft !== e.published).length;
        return (
          <details key={group.title} open={gi === 0} className="rounded-lg border bg-background">
            <summary className="cursor-pointer px-4 py-3 font-medium">
              {group.title}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {rows.length} items{waiting ? ` · ${waiting} draft(s) waiting` : ""}
              </span>
            </summary>
            <div className="space-y-4 p-4 pt-0">
              {rows.map((entry) => (
                <ContentRow key={entry.key} entry={entry} onChanged={load} />
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function ContentRow({ entry, onChanged }: { entry: Entry; onChanged: () => Promise<void> }) {
  const [value, setValue] = useState(entry.draft ?? entry.published ?? entry.fallback);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    setValue(entry.draft ?? entry.published ?? entry.fallback);
  }, [entry.version, entry.draft, entry.published, entry.fallback]);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNote(null);
    try {
      await work();
      await onChanged();
      setNote(done);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };
  const field = FIELDS[entry.key as ContentKey];
  const label = field?.label ?? entry.key;
  const draftPending = entry.draft !== null && entry.draft !== entry.published;
  const status =
    entry.published === null
      ? entry.draft
        ? "Draft not yet published"
        : "Original text"
      : draftPending
        ? "Published — newer draft waiting"
        : "Published";
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">
          {label}
          {field?.optional && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">optional</span>
          )}
        </h3>
        <span className="text-xs text-muted-foreground">
          {status}
          {entry.updatedBy ? ` · last edited by ${entry.updatedBy}, ${when(entry.updatedAt)}` : ""}
        </span>
      </div>
      {field?.help && <p className="mt-1 text-xs text-muted-foreground">{field.help}</p>}
      {field?.kind === "image" ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {value ? (
            <img src={value} alt="" className="h-24 w-32 rounded border object-cover" />
          ) : (
            <span className="text-sm text-muted-foreground">Using the built-in picture.</span>
          )}
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={`Upload ${label}`}
            className="max-w-xs"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 4 * 1024 * 1024) {
                setNote("Pictures must be smaller than 4 MB.");
                return;
              }
              const base64 = await new Promise<string>((ok, bad) => {
                const r = new FileReader();
                r.onload = () => ok(String(r.result).split(",")[1] ?? "");
                r.onerror = () => bad(new Error("Could not read the file."));
                r.readAsDataURL(file);
              });
              await run(async () => {
                const path = await uploadSiteImage({ data: { base64 } });
                setValue(String(path));
                await saveContentDraft({
                  data: { key: entry.key, value: String(path), version: entry.version },
                });
              }, "Picture uploaded as a draft. Publish to show it.");
            }}
          />
          {value && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setValue("")}>
              Use built-in picture
            </Button>
          )}
        </div>
      ) : field?.kind === "long" ? (
        <Textarea
          className="mt-3"
          rows={value.length > 600 ? 12 : value.length > 160 ? 5 : 3}
          value={value}
          maxLength={20000}
          onChange={(e) => setValue(e.target.value)}
          aria-label={label}
        />
      ) : (
        <Input
          className="mt-3"
          type={field?.kind === "email" ? "email" : field?.kind === "phone" ? "tel" : "text"}
          value={value}
          maxLength={500}
          onChange={(e) => setValue(e.target.value)}
          aria-label={label}
        />
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={
            busy || value.trim() === (entry.draft ?? entry.published ?? entry.fallback).trim()
          }
          onClick={() =>
            run(
              () => saveContentDraft({ data: { key: entry.key, value, version: entry.version } }),
              "Draft saved.",
            )
          }
        >
          Save draft
        </Button>
        <Button
          size="sm"
          disabled={busy || !draftPending}
          onClick={() =>
            run(
              () => publishContent({ data: { key: entry.key, version: entry.version } }),
              "Published to the website.",
            )
          }
        >
          Publish
        </Button>
        {entry.published !== null && (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() =>
              run(
                () =>
                  publishContent({
                    data: { key: entry.key, version: entry.version, unpublish: true },
                  }),
                "Original text restored.",
              )
            }
          >
            Unpublish
          </Button>
        )}
        {note && (
          <span role="status" className="text-sm text-muted-foreground">
            {note}
          </span>
        )}
      </div>
    </div>
  );
}
