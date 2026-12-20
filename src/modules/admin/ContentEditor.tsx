import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { listContent, publishContent, saveContentDraft } from "@/server/api";

type Entry = Awaited<ReturnType<typeof listContent>>[number];

const LABELS: Record<string, string> = {
  banner: "Header message",
  homeTitle: "Homepage heading (line 1)",
  homeTitleSecond: "Homepage heading (line 2)",
  homeIntro: "Homepage introduction",
  homePurpose: "Homepage purpose",
  title: "Our Story heading",
  intro: "Our Story introduction",
  founder: "Founder",
  opportunity: "Artisan opportunity",
  craft: "Craft and culture",
  nameHistory: "Meaning of Serendip",
  namePurpose: "Meaning to our brand",
  mission: "Mission",
  vision: "Vision",
  business: "Business model",
  consignment: "Consignment",
  launch: "Launch plan",
  impact: "Social impact",
};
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
      </p>
      {entries.map((entry) => (
        <ContentRow key={entry.key} entry={entry} onChanged={load} />
      ))}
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
        <h3 className="font-medium">{LABELS[entry.key] ?? entry.key}</h3>
        <span className="text-xs text-muted-foreground">
          {status}
          {entry.updatedBy ? ` · last edited by ${entry.updatedBy}, ${when(entry.updatedAt)}` : ""}
        </span>
      </div>
      <Textarea
        className="mt-3"
        rows={entry.fallback.length > 160 ? 5 : 2}
        value={value}
        maxLength={5000}
        onChange={(e) => setValue(e.target.value)}
        aria-label={LABELS[entry.key] ?? entry.key}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy || value.trim() === (entry.draft ?? "")}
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
