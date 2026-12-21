import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getAuditLog,
  getEmailAdmin,
  getTeam,
  inviteTeam,
  saveAppSettings,
  setTeamRole,
  setTeamStatus,
} from "@/server/api";

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const ROLES: [string, string][] = [
  ["sl_head", "Sri Lanka Head of Operations"],
  ["sl_officer", "Sri Lanka Operations Officer"],
  ["staff", "UK staff"],
  ["warehouse", "UK warehouse"],
  ["finance", "UK finance"],
];

export function TeamManager() {
  const [team, setTeam] = useState<Awaited<ReturnType<typeof getTeam>>>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("sl_officer");
  const load = async () => {
    try {
      setTeam(await getTeam());
      setSettings((await getEmailAdmin()).settings);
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
      setNote(done);
      await load();
      return r;
    } catch (e) {
      setNote(errText(e));
      return undefined;
    }
  };
  const toggle = (key: string) =>
    run(
      () => saveAppSettings({ data: { [key]: settings[key] === "true" ? "false" : "true" } }),
      "Delegation updated.",
    );
  return (
    <div className="space-y-8">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      <section>
        <h3 className="text-lg font-medium">Invite a team member</h3>
        <p className="text-sm text-muted-foreground">
          They receive a single-use link (also shown here) to choose their own password and set up
          an authenticator app. You never see their password.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Input
            className="max-w-xs"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email"
          />
          <select
            className="rounded-md border bg-background px-2 py-2 text-sm"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Role"
          >
            {ROLES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <Button
            onClick={async () => {
              const l = await run(
                () => inviteTeam({ data: { email, role } }),
                "Invitation created.",
              );
              if (typeof l === "string") setLink(l);
            }}
          >
            Invite
          </Button>
        </div>
        {link && (
          <p className="mt-2 break-all rounded border bg-secondary/40 p-2 text-sm">
            Invitation link (single use, 72 hours): <span className="font-mono">{link}</span>
          </p>
        )}
      </section>

      <section>
        <h3 className="text-lg font-medium">Team</h3>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Authenticator</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {team.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="py-1">{m.email}</td>
                <td>
                  {m.role === "owner" ? (
                    m.roleLabel
                  ) : (
                    <select
                      className="rounded border px-1 py-1"
                      value={m.role}
                      onChange={(e) =>
                        run(
                          () => setTeamRole({ data: { id: m.id, role: e.target.value } }),
                          "Role changed; they have been signed out.",
                        )
                      }
                      aria-label={`Role for ${m.email}`}
                    >
                      {ROLES.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td>{m.status}</td>
                <td>{m.mfa ? "✅" : "not set up"}</td>
                <td>
                  {m.role !== "owner" &&
                    (m.status === "suspended" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          run(
                            () => setTeamStatus({ data: { id: m.id, action: "reactivate" } }),
                            "Reactivated.",
                          )
                        }
                      >
                        Reactivate
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          run(
                            () => setTeamStatus({ data: { id: m.id, action: "suspend" } }),
                            "Suspended and signed out.",
                          )
                        }
                      >
                        Suspend
                      </Button>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h3 className="text-lg font-medium">Delegated responsibilities</h3>
        <p className="text-sm text-muted-foreground">
          Off by default. The UK keeps product approval, publication, retail and wholesale pricing,
          landed-cost approval, settlement payments, security and roles.
        </p>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings["ops.delegate.supplierApproval"] === "true"}
            onChange={() => toggle("ops.delegate.supplierApproval")}
          />
          Head of Operations may approve, reject or ask for more information on supplier
          applications (identity must be verified first)
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings["ops.delegate.expenseApproval"] === "true"}
            onChange={() => toggle("ops.delegate.expenseApproval")}
          />
          Head of Operations may approve local operational expenses recorded by someone else
        </label>
        <p className="mt-3 text-sm">
          Full oversight of Sri Lanka operations:{" "}
          <a href="/operations" className="underline">
            open the operations dashboard
          </a>{" "}
          (you have access as owner).
        </p>
      </section>
    </div>
  );
}

export function AuditLog() {
  const [filter, setFilter] = useState("ops.");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof getAuditLog>>>([]);
  const [note, setNote] = useState<string | null>(null);
  const load = async () => {
    try {
      setRows(await getAuditLog({ data: { filter } }));
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <select
          className="rounded-md border bg-background px-2 py-2 text-sm"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter"
        >
          <option value="ops.">Sri Lanka operations</option>
          <option value="team.">Team</option>
          <option value="auth.">Sign-ins</option>
          <option value="artisan.">Artisan accounts</option>
          <option value="partner.">Partner remuneration</option>
          <option value="media.">Private file views</option>
          <option value="">Everything</option>
        </select>
        <Button onClick={() => void load()}>Show</Button>
      </div>
      {note && <p className="text-sm">{note}</p>}
      <table className="w-full text-sm">
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t">
              <td className="whitespace-nowrap py-1 pr-2">
                {r.created_at.replace("T", " ").slice(0, 16)}
              </td>
              <td className="pr-2">{r.actor ?? "system"}</td>
              <td className="pr-2">{r.action}</td>
              <td className="pr-2">{r.object_type}</td>
              <td>{r.outcome}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
