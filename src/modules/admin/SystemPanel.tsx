import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  archiveDemoRecords,
  createStandardCollections,
  getDatabaseStatus,
  getDemoRecords,
  installDatabaseUpdates,
} from "@/server/api";

export function SystemPanel() {
  const [status, setStatus] = useState<{ applied: string[]; pending: string[] } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<Awaited<ReturnType<typeof getDemoRecords>> | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const load = async () => {
    try {
      setStatus(await getDatabaseStatus());
      setDemo(await getDemoRecords().catch(() => null));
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
      {demo && (
        <>
          <h3 className="pt-3 text-lg font-medium">Demonstration records</h3>
          {demo.products + demo.suppliers === 0 ? (
            <p className="text-sm text-muted-foreground">
              No demonstration products or suppliers are active. Archived ones are kept for the
              record and never shown publicly.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {demo.products} showcase product(s) and {demo.suppliers} showcase supplier(s) from
                the original demonstration import are still active. Archiving hides them everywhere
                public and stops them being approved or published. Nothing is deleted: the records,
                their history and the audit trail stay.
              </p>
              {!demo.ready ? (
                <p className="text-sm">Install the waiting database update first.</p>
              ) : !confirmArchive ? (
                <Button variant="outline" disabled={busy} onClick={() => setConfirmArchive(true)}>
                  Archive demonstration records…
                </Button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        setNote(await archiveDemoRecords());
                        setConfirmArchive(false);
                        await load();
                      } catch (e) {
                        setNote(e instanceof Error ? e.message : "Failed");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Confirm: archive {demo.products} products and {demo.suppliers} suppliers
                  </Button>
                  <Button variant="outline" onClick={() => setConfirmArchive(false)}>
                    Cancel
                  </Button>
                </div>
              )}
            </>
          )}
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
