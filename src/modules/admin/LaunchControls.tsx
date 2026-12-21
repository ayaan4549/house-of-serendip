import { useEffect, useState } from "react";
import { getLaunchStatus, saveAppSettings } from "@/server/api";

type Status = Awaited<ReturnType<typeof getLaunchStatus>>;
const LABELS: [keyof Status["switches"], string, string][] = [
  [
    "artisanRegistration",
    "Artisan registration",
    "Artisans registering themselves, and assisted registration by the Sri Lanka team",
  ],
  ["customerRegistration", "Customer registration", "New retail customer accounts"],
  [
    "wholesaleApplications",
    "Wholesale applications",
    "Businesses applying for a trade account. You approve each one in Orders → Trade applications; approving does not open trade ordering.",
  ],
  ["retailOrdering", "Retail ordering", "Retail customers placing orders"],
  ["wholesaleOrdering", "Wholesale ordering", "Approved trade customers placing orders"],
  [
    "onlinePayments",
    "Online payments",
    "Not connected. Needs a separate approval and a payment provider.",
  ],
];

/** Owner-only: each service has its own switch; nothing opens just because policies are published. */
export function LaunchControls() {
  const [s, setS] = useState<Status | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = () =>
    getLaunchStatus().then(setS, (e) => setNote(e instanceof Error ? e.message : "Could not load"));
  useEffect(() => {
    void load();
  }, []);
  if (!s) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  const toggle = async (key: string, on: boolean) => {
    setNote(null);
    try {
      await saveAppSettings({ data: { [`launch.${key}`]: on ? "true" : "false" } });
      setNote(on ? "Switched on." : "Switched off.");
      await load();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not save");
    }
  };
  return (
    <div className="max-w-xl space-y-4 rounded-lg border bg-card p-5">
      <h3 className="text-lg font-medium">Launch controls</h3>
      <div className="rounded border p-3 text-sm">
        <p className="font-medium">
          1. Policies and trading information {s.open ? "✅ published" : "— not yet published"}
        </p>
        {!s.open && (
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {s.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
        {s.staging && (
          <p className="mt-1 text-muted-foreground">
            Private staging: everything is open for testing.
          </p>
        )}
      </div>
      <p className="text-sm font-medium">2. Your switch for each service</p>
      <p className="text-xs text-muted-foreground">
        A service opens only when the information it needs is published and its switch is on. Trade
        applications need the privacy notice and trading information; everything else needs all five
        policies. Publishing never opens anything by itself.
      </p>
      <ul className="divide-y">
        {LABELS.map(([key, label, help]) => (
          <li key={key} className="flex items-center justify-between gap-3 py-2">
            <span>
              <span className="block text-sm font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{help}</span>
              {!s.staging && s.missingFor[key].length > 0 && key !== "onlinePayments" && (
                <span className="block text-xs text-muted-foreground">
                  Needs: {s.missingFor[key].join(", ")}
                </span>
              )}
            </span>
            <span className="flex items-center gap-2 text-sm">
              <span className={s.services[key] ? "text-primary" : "text-muted-foreground"}>
                {s.services[key] ? "Open" : "Closed"}
              </span>
              <input
                type="checkbox"
                aria-label={`${label} switch`}
                checked={s.switches[key]}
                disabled={key === "onlinePayments"}
                onChange={(e) => void toggle(key, e.target.checked)}
              />
            </span>
          </li>
        ))}
      </ul>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
    </div>
  );
}
