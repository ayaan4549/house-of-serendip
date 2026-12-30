import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getEmailAdmin, saveAppSettings, saveEmailTemplate, sendTestEmail } from "@/server/api";

type Data = Awaited<ReturnType<typeof getEmailAdmin>>;
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

const FIELDS: [string, string, string?][] = [
  ["email.from", "Sender address (From)", "Must be an address at houseofserendip.com"],
  ["email.replyTo", "Reply-to address", "Replies go here (your Hostinger mailbox)"],
  ["email.adminTo", "Staff notifications go to"],
  ["email.name.orders", "Sender name: customer orders"],
  ["email.name.accounts", "Sender name: accounts"],
  ["email.name.security", "Sender name: security"],
  ["email.name.artisan", "Sender name: artisan support"],
  ["email.name.admin", "Sender name: staff notifications"],
  ["site.url", "Website address used in email links"],
  [
    "orders.reservationHours",
    "Hold unpaid orders for (hours)",
    "Unpaid orders are released after this; paid orders never expire",
  ],
];

export function EmailSettings({ canEdit }: { canEdit: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const load = async () => {
    try {
      const d = await getEmailAdmin();
      setData(d);
      setForm({ ...d.settings });
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      const r = await work();
      setNote(typeof r === "string" ? r : done);
      await load();
    } catch (e) {
      setNote(errText(e));
    }
  };
  if (!data) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  const on = form["email.enabled"] === "true";
  return (
    <div className="space-y-8">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      <section className="rounded-lg border bg-card p-4 text-sm">
        <h3 className="text-lg font-medium">Email status</h3>
        <ul className="mt-2 space-y-1">
          <li>
            Resend key in Hostinger (RESEND_API_KEY):{" "}
            {data.keyPresent ? "✅ present" : "⚠️ not set"}
          </li>
          <li>Sending: {data.settings["email.enabled"] === "true" ? "✅ on" : "off"}</li>
          <li>
            Sent today: {data.sentToday} of {data.dailyCap} (Resend free plan: 100 a day, 3,000 a
            month; sending pauses at the limit, nothing is charged)
          </li>
        </ul>
        <p className="mt-2 text-muted-foreground">
          Resend only sends. Replies and normal business email keep arriving in your Hostinger
          mailbox. While sending is off, emails are recorded below as “skipped”, and customers are
          not asked to confirm their address.
        </p>
      </section>

      <section>
        <h3 className="text-lg font-medium">Settings</h3>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={on}
            disabled={!canEdit}
            onChange={(e) =>
              setForm({ ...form, "email.enabled": e.target.checked ? "true" : "false" })
            }
          />
          Send emails through Resend
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {FIELDS.map(([key, label, help]) => (
            <div key={key}>
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                value={form[key] ?? ""}
                disabled={!canEdit}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
              {help && <p className="mt-1 text-xs text-muted-foreground">{help}</p>}
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => run(() => saveAppSettings({ data: form }), "Settings saved.")}>
              Save settings
            </Button>
            <Button variant="outline" onClick={() => run(() => sendTestEmail(), "")}>
              Send a test email
            </Button>
          </div>
        )}
      </section>

      <section>
        <h3 className="text-lg font-medium">Email templates</h3>
        <p className="text-sm text-muted-foreground">
          Text inside {"{{double braces}}"} is filled in automatically. Leave a blank line between
          paragraphs.
        </p>
        <div className="mt-3 space-y-2">
          {data.templates.map((t) => (
            <Template key={t.key} t={t} canEdit={canEdit} run={run} />
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-lg font-medium">Delivery history (latest 200)</h3>
        {data.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No emails yet.</p>
        ) : (
          <div className="mt-2 overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th>When</th>
                  <th>To</th>
                  <th>Email</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((h) => (
                  <tr key={h.id} className="border-t align-top">
                    <td className="whitespace-nowrap py-1 pr-2">
                      {new Date(h.created_at).toLocaleString("en-GB", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="pr-2">{h.recipient}</td>
                    <td className="pr-2">{h.subject}</td>
                    <td>
                      {h.status === "sent"
                        ? "✅ sent"
                        : h.status === "failed"
                          ? "❌ failed"
                          : "skipped"}
                      {h.error && (
                        <span className="block text-xs text-muted-foreground">{h.error}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Template({
  t,
  canEdit,
  run,
}: {
  t: Data["templates"][number];
  canEdit: boolean;
  run: (w: () => Promise<unknown>, done: string) => Promise<void>;
}) {
  const [subject, setSubject] = useState(t.subject);
  const [body, setBody] = useState(t.body);
  useEffect(() => {
    setSubject(t.subject);
    setBody(t.body);
  }, [t.subject, t.body]);
  return (
    <details className="rounded border bg-card">
      <summary className="cursor-pointer px-3 py-2 text-sm">
        <strong>{t.label}</strong>
        <span className="ml-2 text-xs text-muted-foreground">
          {t.category}
          {t.customised ? " · customised" : ""}
        </span>
      </summary>
      <div className="space-y-2 p-3 pt-0">
        <p className="text-xs text-muted-foreground">
          Available: {t.placeholders.map((p) => `{{${p}}}`).join(" ")}
        </p>
        <Input
          aria-label={`${t.label} subject`}
          value={subject}
          disabled={!canEdit}
          onChange={(e) => setSubject(e.target.value)}
        />
        <Textarea
          aria-label={`${t.label} text`}
          rows={9}
          value={body}
          disabled={!canEdit}
          onChange={(e) => setBody(e.target.value)}
        />
        {canEdit && (
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() =>
                run(
                  () => saveEmailTemplate({ data: { key: t.key, subject, body, reset: false } }),
                  "Template saved.",
                )
              }
            >
              Save template
            </Button>
            {t.customised && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  run(
                    () =>
                      saveEmailTemplate({
                        data: { key: t.key, subject: "", body: "", reset: true },
                      }),
                    "Original template restored.",
                  )
                }
              >
                Restore original
              </Button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
