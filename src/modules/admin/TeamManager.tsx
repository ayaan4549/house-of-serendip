import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getAuditLog,
  getEmailAdmin,
  getTeam,
  inviteTeam,
  saveAppSettings,
  setStaffAccess,
  setTeamStatus,
} from "@/server/api";
import { JOB_TITLES, PERMISSIONS, type Permission } from "@/lib/permissions";

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export function TeamManager({ scope = "owner" }: { scope?: "owner" | "head" }) {
  const [team, setTeam] = useState<Awaited<ReturnType<typeof getTeam>>>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [titles, setTitles] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const titleChoices = Object.entries(JOB_TITLES).filter(
    ([k, v]) => scope === "owner" || (v.region === "lk" && k !== "sl-head"),
  );
  const load = async () => {
    try {
      setTeam(await getTeam());
      if (scope === "owner") setSettings((await getEmailAdmin()).settings);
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
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-lg font-medium">Invite a team member</h3>
        <p className="text-sm text-muted-foreground">
          Choose one or more job titles; one person may hold several. They receive a single-use link
          (also shown here) to set their own password and authenticator app.
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_2fr]">
          <div>
            <label className="text-sm font-medium" htmlFor="invite-email">
              Email
            </label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button
              className="mt-3"
              disabled={!email || !titles.length}
              onClick={async () => {
                const l = await run(
                  () => inviteTeam({ data: { email, titles } }),
                  "Invitation created.",
                );
                if (typeof l === "string") {
                  setLink(l);
                  setEmail("");
                  setTitles([]);
                }
              }}
            >
              Send invitation
            </Button>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Job titles</legend>
            <div className="mt-1 grid gap-1 sm:grid-cols-2">
              {titleChoices.map(([k, v]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={titles.includes(k)}
                    onChange={() =>
                      setTitles(titles.includes(k) ? titles.filter((x) => x !== k) : [...titles, k])
                    }
                  />
                  {v.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        {link && (
          <p className="mt-3 break-all rounded border bg-secondary/40 p-2 text-sm">
            Invitation link (single use, 72 hours): <span className="font-mono">{link}</span>
          </p>
        )}
      </section>

      <section>
        <h3 className="text-lg font-medium">Team</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-2">Email</th>
                <th>Job titles</th>
                <th>Status</th>
                <th>Authenticator</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {team.map((m) => (
                <tr key={m.id} className="border-t align-top">
                  <td className="py-2">{m.email}</td>
                  <td>
                    {m.role === "owner"
                      ? m.roleLabel
                      : m.titles.length
                        ? m.titles.map((t) => JOB_TITLES[t]?.label ?? t).join(", ")
                        : m.roleLabel}
                    {m.customised && (
                      <span className="ml-1 text-xs text-muted-foreground">
                        (custom permissions)
                      </span>
                    )}
                  </td>
                  <td>{m.status}</td>
                  <td>{m.mfa ? "Set up" : "Not set up"}</td>
                  <td className="whitespace-nowrap">
                    {m.role !== "owner" && (
                      <span className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(editing === m.id ? null : m.id)}
                        >
                          Access
                        </Button>
                        {m.status === "suspended" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              run(
                                () => setTeamStatus({ data: { id: m.id, action: "reactivate" } }),
                                "Reinstated.",
                              )
                            }
                          >
                            Reinstate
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
                        )}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {editing && (
          <AccessEditor
            key={editing}
            member={team.find((m) => m.id === editing)!}
            scope={scope}
            onSave={(t, p) =>
              run(
                () => setStaffAccess({ data: { id: editing, titles: t, permissions: p } }),
                "Access updated.",
              )
            }
          />
        )}
      </section>

      {scope === "owner" && (
        <section>
          <h3 className="text-lg font-medium">Delegated approvals</h3>
          <p className="text-sm text-muted-foreground">
            Off by default. The UK keeps product approval, publication, retail and wholesale
            pricing, landed-cost approval, settlement payments, security and roles.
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
        </section>
      )}
    </div>
  );
}

type Member = Awaited<ReturnType<typeof getTeam>>[number];
function AccessEditor({
  member,
  scope,
  onSave,
}: {
  member: Member;
  scope: "owner" | "head";
  onSave: (titles: string[], perms: string[]) => void;
}) {
  const [titles, setTitles] = useState<string[]>(member.titles);
  const [perms, setPerms] = useState<string[]>(member.permissions);
  const choices = Object.entries(JOB_TITLES).filter(
    ([k, v]) => scope === "owner" || (v.region === "lk" && k !== "sl-head"),
  );
  const permChoices = (Object.keys(PERMISSIONS) as Permission[]).filter(
    (p) => scope === "owner" || (p.startsWith("ops.") && p !== "ops.manage"),
  );
  return (
    <div className="mt-4 rounded-lg border-2 p-4">
      <h4 className="font-medium">Access for {member.email}</h4>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <fieldset>
          <legend className="text-sm font-medium">Job titles (presets)</legend>
          {choices.map(([k, v]) => (
            <label key={k} className="mt-1 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={titles.includes(k)}
                onChange={() => {
                  const next = titles.includes(k) ? titles.filter((x) => x !== k) : [...titles, k];
                  setTitles(next);
                  setPerms([...new Set(next.flatMap((t) => JOB_TITLES[t]?.permissions ?? []))]);
                }}
              />
              {v.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium">Exact permissions</legend>
          {permChoices.map((p) => (
            <label key={p} className="mt-1 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={perms.includes(p)}
                onChange={() =>
                  setPerms(perms.includes(p) ? perms.filter((x) => x !== p) : [...perms, p])
                }
              />
              {PERMISSIONS[p]}
            </label>
          ))}
        </fieldset>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Changes apply on the person's next action. If the job titles move them between UK and Sri
        Lanka roles, they are signed out.
      </p>
      <Button className="mt-3" onClick={() => onSave(titles, perms)}>
        Save access
      </Button>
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
