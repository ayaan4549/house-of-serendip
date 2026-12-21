import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { createStandardCollections, getDatabaseStatus, installDatabaseUpdates } from "@/server/api";

export function SystemPanel() {
  const [status, setStatus] = useState<{ applied: string[]; pending: string[] } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    try {
      setStatus(await getDatabaseStatus());
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not load status");
    }
  };
  useEffect(() => {
    void load();
  }, []);
  if (!status) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  return (
    <div className="max-w-xl space-y-3 rounded-lg border bg-card p-5">
      <h3 className="text-lg font-medium">Database</h3>
      <p className="text-sm">
        {status.applied.length} updates installed
        {status.pending.length ? `, ${status.pending.length} waiting` : " — up to date"}.
      </p>
      {status.pending.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            New features need these database updates: {status.pending.join(", ")}. Installing only
            adds tables and columns; it never deletes data.
          </p>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await installDatabaseUpdates();
                setNote(`Installed ${r.applied.length} update(s).`);
                await load();
              } catch (e) {
                setNote(e instanceof Error ? e.message : "Failed");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Installing…" : "Install database updates"}
          </Button>
        </>
      )}
      <h3 className="pt-3 text-lg font-medium">Collections</h3>
      <p className="text-sm text-muted-foreground">
        On a new database, set up the seven collections (Batik, Handloom, Jewellery, Woodcraft,
        Pottery &amp; Clay, Woven &amp; Home, Hand-Painted Art) so suppliers can submit products.
        This adds no products and leaves existing collections unchanged.
      </p>
      <Button
        variant="outline"
        disabled={busy || status.pending.length > 0}
        onClick={async () => {
          setBusy(true);
          try {
            const n = await createStandardCollections();
            setNote(n ? `${n} collection(s) created.` : "All seven collections already exist.");
          } catch (e) {
            setNote(e instanceof Error ? e.message : "Failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        Set up the seven collections
      </Button>
      {note && (
        <p role="status" className="text-sm text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  );
}
